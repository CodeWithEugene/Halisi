// Trade flow, one code path for both modes (solution-architecture §5.2, §5.6):
// preview (real True Markets quote) → approve with passkey → demo: book to the ledger · live: create → sign → execute → poll → receipt.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { db } from "../db/client.js";
import { env } from "../env.js";
import * as gw from "../gateway/client.js";
import { AppError, log } from "../lib/http.js";
import { Big, D, bps, isAmount, qty as fmtQty, usd } from "../lib/money.js";
import { groupOf, snapshot } from "../market/prices.js";
import { chainName } from "../market/realprice.js";
import type { User } from "../routes/auth.js";
import { computeReceipt, type Receipt } from "./receipts.js";
import { demoCash, demoHolding } from "./demo.js";

export const DEMO_CAP_USD = "100";
const QUOTE_SECONDS = 110; // True Markets quotes last about 2 minutes
const FINAL = new Set(["complete", "failed", "canceled"]);

export type PreviewInput = { ticker: string; side: "buy" | "sell"; amountUsd?: string; qty?: string; planId?: string };
type PreviewRow = {
  id: string; user_id: string; mode: "demo" | "live"; ticker: string; asset_id: string; side: "buy" | "sell";
  amount_usd: string | null; qty: string | null; est_qty: string; fee: string; reference_price: string;
  snapshot: { name: string; listing: { symbol: string; chain: string }; listings: { assetId: string; symbol: string; chain: string; price: string; at?: string }[] };
  quote: gw.TmQuote | null; challenge: string; plan_id: string | null; expires_at: string; used_at: string | null; created_at: string;
};

const preferChain = (u: User) => (u.wallets.some((w) => w.chain_family === "solana") ? "solana" : "base");

async function liveSpentToday(userId: string) {
  const { rows } = await db.query<{ s: string | null }>(
    `select sum((receipt->>'amountUsd')::numeric) s from orders where user_id = $1 and mode = 'live' and side = 'buy'
     and status <> 'failed' and created_at > now() - interval '1 day'`, [userId]);
  return D(rows[0].s ?? 0);
}

async function liveHolding(u: User, assetId: string, requestId: string) {
  const b = (await gw.balances(u.tm_user_id, requestId)).find((x) => x.asset_id === assetId);
  return D(b?.available ?? 0);
}
async function liveUsdc(u: User, requestId: string) {
  return (await gw.balances(u.tm_user_id, requestId)).filter((b) => b.symbol === "USDC").reduce((s, b) => s.plus(b.available), D(0));
}

/**
 * A real True Markets price for this listing and size, normalised to { qty (base), notional (USD before fee), fee, issues }.
 * /quotes answers 403 for DeFi stock listings with our org token (23 Nov), so demo falls back to create-order:
 * on an unfunded wallet it is quote-only (empty order_id, no payloads). Demo never executes anything.
 */
async function realQuote(body: Omit<gw.OrderBody, "type">, u: User, requestId: string): Promise<gw.TmQuote> {
  try {
    return await gw.quote(body, u.tm_user_id, requestId);
  } catch (e) {
    if (u.mode !== "demo" || !(e instanceof AppError) || e.code !== "tm_error") throw e;
    const r = await gw.createOrder({ ...body, type: "market" }, u.tm_user_id, requestId);
    if (r.order_id) log({ level: "warn", requestId, note: "demo preview created an initialized order on a funded wallet; it is never executed" });
    const qt = r.quote;
    if (!qt?.qty_out || !qt.fee) throw e;
    const issues = (qt.issues ?? []).filter((i) => !/insufficient balance/i.test(i)); // expected in demo
    return body.side === "buy"
      ? { qty: qt.qty_out, notional: D(body.qty).minus(qt.fee).toFixed(8), fee: qt.fee, issues }
      : { qty: body.qty, notional: qt.qty_out, fee: qt.fee, issues };
  }
}

export async function preview(u: User, input: PreviewInput, requestId: string) {
  const g = await groupOf(input.ticker);
  const snap = await snapshot(g, preferChain(u));
  const chosen = snap.check.listings.find((l) => l.assetId === snap.check.chosen);
  if (!chosen) throw new AppError(409, "no_price", "There's no reliable price for this stock right now. Try again soon.");
  const mode = u.mode;

  // Amount: buys spend dollars; sells take shares, or dollars converted at the listing price.
  let amount: Big | undefined, q: Big | undefined;
  if (input.side === "buy") {
    if (!input.amountUsd || !isAmount(input.amountUsd)) throw new AppError(400, "bad_amount", "Enter an amount in dollars.");
    amount = D(input.amountUsd);
  } else {
    if (input.qty && isAmount(input.qty)) q = D(input.qty);
    else if (input.amountUsd && isAmount(input.amountUsd)) q = D(input.amountUsd).div(chosen.price).round(8, Big.roundDown);
    else throw new AppError(400, "bad_amount", "Enter how much to sell.");
    amount = q.times(chosen.price);
  }
  // True Markets refuses any trade under $1 ("Trade size below minimum of $1.00"), whole holdings included.
  if (amount.lt(1)) throw new AppError(400, "amount_below_minimum", input.side === "sell"
    ? `The minimum trade is $1, and this is worth $${amount.round(2, Big.roundDown).toFixed(2)}. Buy a little more, then sell it all.`
    : "The minimum is $1.");
  const cap = mode === "live" ? env.TRADE_CAP_USD : DEMO_CAP_USD;
  if (input.side === "buy" && amount.gt(cap)) throw new AppError(400, "over_cap", `Up to $${cap} per trade for now.`);

  if (input.side === "buy") {
    const cash = mode === "live" ? await liveUsdc(u, requestId) : await demoCash(u.id);
    if (amount.gt(cash)) throw new AppError(409, "insufficient_balance", mode === "live" ? "Not enough USDC in your wallet. Add money first." : "Not enough demo money left for this trade.");
    if (mode === "live" && (await liveSpentToday(u.id)).plus(amount).gt(env.DAILY_CAP_USD))
      throw new AppError(400, "over_daily_cap", `Up to $${env.DAILY_CAP_USD} a day for now.`);
  } else if (mode === "demo" && q!.gt(await demoHolding(u.id, g.ticker))) {
    // Demo holdings are per company (any listing); live holdings are checked per listing below.
    throw new AppError(409, "insufficient_balance", "You don't hold that much of this stock.");
  }

  // A real quote (no order is created; works on unfunded wallets). True Markets may refuse to quote a listing
  // (e.g. permission_denied on some chains): then try the next closest, and say so.
  const candidates = [chosen, ...snap.check.listings.filter((l) => !l.outlier && l !== chosen).sort((a, b) => Math.abs(a.deviationBps) - Math.abs(b.deviationBps))];
  let quote: gw.TmQuote | null = null, picked = chosen, lastError: unknown;
  for (const c of candidates.slice(0, 3)) {
    const l = g.listings.find((x) => x.assetId === c.assetId)!;
    if (mode === "live" && input.side === "sell" && q!.gt(await liveHolding(u, l.assetId, requestId))) continue;
    try {
      quote = await realQuote({ asset_id: l.assetId, qty: input.side === "buy" ? usd(amount) : fmtQty(q!), qty_unit: input.side === "buy" ? "quote" : "base", side: input.side }, u, requestId);
      picked = c;
      break;
    } catch (e) {
      if (e instanceof AppError && e.code !== "tm_error" && e.status < 500) throw e; // a known answer (restricted, below minimum) applies to every listing
      lastError = e;
    }
  }
  if (!quote && mode === "live") throw lastError ?? new AppError(409, "insufficient_balance", "You don't hold that much of this stock.");
  const estimated = !quote; // demo only: priced from market data, labelled "estimate"
  const listing = g.listings.find((l) => l.assetId === picked.assetId)!;
  const reason = picked === chosen ? snap.check.reason
    : `${chosen.symbol} on ${chainName(chosen.chain)} was closest, but True Markets couldn't quote it for you right now. ${picked.symbol} is the next closest (${Math.abs(picked.deviationBps)} bps from the real price).`;
  const fee = D(quote?.fee ?? amount.times("0.001"));
  const estQty = input.side === "buy" ? D(quote?.qty ?? amount.minus(fee).div(picked.price)) : q!;
  const notional = D(quote?.notional ?? (input.side === "buy" ? amount.minus(fee) : amount));
  const fill = estQty.gt(0) ? notional.div(estQty) : D(picked.price);

  const id = randomUUID();
  const challenge = createHash("sha256").update(`${id}|${usd(amount)}|${listing.assetId}|${randomBytes(8).toString("hex")}`).digest("base64url");
  const expiresAt = new Date(Date.now() + QUOTE_SECONDS * 1000).toISOString();
  await db.query(
    `insert into previews (id, user_id, mode, ticker, asset_id, side, amount_usd, qty, est_qty, fee, reference_price, snapshot, quote, estimated, challenge, plan_id, expires_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
    [id, u.id, mode, g.ticker, listing.assetId, input.side, input.side === "buy" ? usd(amount) : null, q ? fmtQty(q) : null, fmtQty(estQty), fee.toFixed(8),
      snap.check.consensus, JSON.stringify({ name: g.name, listing: { symbol: listing.symbol, chain: listing.chain }, listings: snap.check.listings.filter((l) => !l.outlier) }),
      quote ? JSON.stringify(quote) : null, estimated, challenge, input.planId ?? null, expiresAt]);

  return {
    previewId: id, mode, ticker: g.ticker, name: g.name, side: input.side, estimated,
    amountUsd: usd(input.side === "buy" ? amount : notional), qty: fmtQty(estQty), fee: usd(fee), price: fill.toFixed(4),
    reference: snap.check.consensus, bpsVsReference: input.side === "buy" ? bps(fill, D(snap.check.consensus)) : -bps(fill, D(snap.check.consensus)),
    listing: { symbol: listing.symbol, chain: listing.chain, chainName: chainName(listing.chain), reason },
    badge: snap.check.badge, issues: quote?.issues ?? [], expiresAt, challenge,
  };
}

async function takePreview(u: User, previewId: string) {
  const { rows } = await db.query<PreviewRow>("select * from previews where id = $1 and user_id = $2", [previewId, u.id]);
  const p = rows[0];
  if (!p) throw new AppError(404, "not_found", "We couldn't find that preview.");
  if (p.used_at) throw new AppError(409, "already_submitted", "This order was already sent.");
  if (Date.parse(p.expires_at) < Date.now()) throw new AppError(409, "quote_stale", "The price moved while you approved. Here's the new one.");
  if (p.mode !== u.mode) throw new AppError(409, "quote_stale", "Your mode changed. Here's a new preview.");
  // `returning` instead of rowCount: the db wrapper only exposes rows, and this works on PGlite and pg alike.
  const { rows: used } = await db.query("update previews set used_at = now() where id = $1 and used_at is null returning id", [p.id]);
  if (!used.length) throw new AppError(409, "already_submitted", "This order was already sent.");
  return p;
}

const publicId = () => randomBytes(8).toString("base64url").slice(0, 10);

/** Demo: the passkey assertion is checked by the route; book the fill at the real quote. */
export async function bookDemo(u: User, previewId: string) {
  const p = await takePreview(u, previewId);
  if (p.mode !== "demo") throw new AppError(409, "wrong_mode", "This preview is for a live trade.");
  const qty = D(p.est_qty), fee = D(p.fee);
  const notional = D(p.quote?.notional ?? (p.side === "buy" ? D(p.amount_usd!).minus(fee) : qty.times(p.reference_price)));
  // Re-check money at booking time (two tabs could race the same balance).
  if (p.side === "buy" && notional.plus(fee).gt(await demoCash(u.id))) throw new AppError(409, "insufficient_balance", "Not enough demo money left for this trade.");
  if (p.side === "sell" && qty.gt(await demoHolding(u.id, p.ticker))) throw new AppError(409, "insufficient_balance", "You don't hold that much of this stock.");

  const id = randomUUID(), pub = publicId(), at = new Date().toISOString();
  const receipt = computeReceipt({
    publicId: pub, mode: "demo", side: p.side, ticker: p.ticker, name: p.snapshot.name, listing: p.snapshot.listing,
    qty: qty.toString(), notional: notional.toString(), fee: fee.toString(), reference: p.reference_price, snapshot: p.snapshot.listings, at,
    estimated: !p.quote, referenceFrom: "quote", quotedAt: new Date(p.created_at).toISOString(),
  });
  const delta = p.side === "buy" ? notional.plus(fee).neg() : notional.minus(fee);
  await db.transaction(async (tx) => {
    await tx.query(`insert into orders (id, public_id, user_id, preview_id, mode, ticker, asset_id, side, status, receipt, final_at)
      values ($1,$2,$3,$4,'demo',$5,$6,$7,'complete',$8, now())`, [id, pub, u.id, p.id, p.ticker, p.asset_id, p.side, JSON.stringify(receipt)]);
    await tx.query(`insert into demo_ledger (user_id, order_id, ticker, asset_id, side, qty, usdc_delta, fee) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [u.id, id, p.ticker, p.asset_id, p.side, (p.side === "buy" ? qty : qty.neg()).toString(), delta.toString(), fee.toString()]);
  });
  return { orderId: id, status: "complete", receipt };
}

/** Live: create the order now (the quote lasts ~2 min); the browser stamps each payload with the passkey. */
export async function placeLive(u: User, previewId: string, requestId: string) {
  const p = await takePreview(u, previewId);
  if (p.mode !== "live") throw new AppError(409, "wrong_mode", "This preview is for a demo trade.");
  const body: gw.OrderBody = p.side === "buy"
    ? { asset_id: p.asset_id, qty: D(p.amount_usd!).toFixed(2), qty_unit: "quote", side: "buy", type: "market" }
    : { asset_id: p.asset_id, qty: p.qty!, qty_unit: "base", side: "sell", type: "market" };
  const r = await gw.createOrder(body, u.tm_user_id, requestId);
  if (!r.order_id) throw new AppError(409, "insufficient_balance", (r.quote?.issues ?? []).join(". ") || "Not enough money in your wallet for this trade.");
  // An order with nothing to sign and issues listed can't be executed (e.g. under True Markets' $1 minimum).
  if (!r.payloads?.length && r.quote?.issues?.length) throw new AppError(409, "order_refused", r.quote.issues.join(". "));
  const id = randomUUID();
  // venue, route_reason and quote exist only on this response: persist them now.
  await db.query(`insert into orders (id, public_id, user_id, preview_id, mode, tm_order_id, ticker, asset_id, side, status, payloads, venue, route_reason)
    values ($1,$2,$3,$4,'live',$5,$6,$7,$8,$9,$10,$11,$12)`,
    [id, publicId(), u.id, p.id, r.order_id, p.ticker, p.asset_id, p.side, r.status ?? "initialized", JSON.stringify(r.payloads ?? []), r.venue ?? null, r.route_reason ?? null]);
  return { orderId: id, status: r.status ?? "initialized", payloads: (r.payloads ?? []).map((x) => x.payload), credentialIds: await credentialIds(u) };
}

// The wallet only accepts the passkey it was created with; another Halisi passkey on the same device would fail the order.
const credentialIds = async (u: User) => (await db.query<{ id: string }>("select id from credentials where user_id = $1", [u.id])).rows.map((r) => r.id);
const stampCredential = (s: string) => { try { return String(JSON.parse(s).credentialId ?? ""); } catch { return ""; } };

type OrderRow = { id: string; public_id: string; user_id: string; preview_id: string; mode: string; tm_order_id: string | null; ticker: string; side: string; status: string; route_reason: string | null; receipt: Receipt | null; failure_reason: string | null };
async function ownOrder(u: User, id: string) {
  const { rows } = await db.query<OrderRow>("select * from orders where id = $1 and user_id = $2", [id, u.id]);
  if (!rows[0]) throw new AppError(404, "not_found", "We couldn't find that order.");
  return rows[0];
}

export async function executeLive(u: User, id: string, signatures: string[], requestId: string) {
  const o = await ownOrder(u, id);
  if (o.mode !== "live" || !o.tm_order_id) throw new AppError(409, "wrong_mode", "This order doesn't need signing.");
  if (o.status !== "initialized") return refresh(u, id, requestId);
  const mine = await credentialIds(u);
  if (!signatures.length || !signatures.every((s) => mine.includes(stampCredential(s))))
    throw new AppError(400, "wrong_passkey", "That passkey belongs to a different Halisi account. Approve with the passkey you created this wallet with.");
  try {
    await gw.executeOrder(o.tm_order_id, signatures, u.tm_user_id, requestId);
  } catch (e) {
    // Never re-execute: on an unknown outcome or "already sent", read the order instead.
    if (!(e instanceof AppError) || e.code === "already_submitted" || e.status >= 500) return refresh(u, id, requestId);
    throw e;
  }
  return refresh(u, id, requestId);
}

/** Reads the order from True Markets; on a final status, stores the receipt. Demo orders are already final. */
export async function refresh(u: User, id: string, requestId: string) {
  const o = await ownOrder(u, id);
  if (FINAL.has(o.status) || !o.tm_order_id) return { orderId: o.id, status: o.status, receipt: o.receipt, failureReason: o.failure_reason };
  const t = await gw.getOrder(o.tm_order_id, u.tm_user_id, requestId);
  let receipt: Receipt | null = null;
  if (t.status === "complete") {
    const { rows } = await db.query<PreviewRow>("select * from previews where id = $1", [o.preview_id]);
    const p = rows[0];
    const q = D(t.executed_qty ?? p.est_qty);
    receipt = computeReceipt({
      publicId: o.public_id, mode: "live", side: p.side, ticker: p.ticker, name: p.snapshot.name, listing: p.snapshot.listing,
      qty: q.toString(), notional: q.times(t.executed_vwap ?? D(0)).toString(), fee: t.fee ?? p.fee,
      reference: t.price ?? p.reference_price, referenceFrom: t.price ? "gateway" : "quote", quotedAt: new Date(p.created_at).toISOString(),
      snapshot: p.snapshot.listings, routeReason: o.route_reason,
      txHash: t.tx_hash, explorerUrl: t.explorer_url, at: new Date().toISOString(),
    });
  }
  await db.query(`update orders set status = $2, receipt = coalesce($3, receipt), failure_reason = $4, final_at = case when $5 then now() else final_at end where id = $1`,
    [o.id, t.status, receipt ? JSON.stringify(receipt) : null, t.failure_reason ?? null, FINAL.has(t.status)]);
  return { orderId: o.id, status: t.status, receipt, failureReason: t.failure_reason ?? null };
}

export async function publicReceipt(publicIdValue: string) {
  const { rows } = await db.query<{ receipt: Receipt | null }>("select receipt from orders where public_id = $1", [publicIdValue]);
  if (!rows[0]?.receipt) throw new AppError(404, "not_found", "We couldn't find that receipt.");
  return rows[0].receipt;
}
