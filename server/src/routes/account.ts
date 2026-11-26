// Signed-in reads and settings: portfolio (S18–S19), activity (S20), funding (S21–S25), account (S28–S29).
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db/client.js";
import { env } from "../env.js";
import * as gw from "../gateway/client.js";
import { AppError } from "../lib/http.js";
import { D, usd } from "../lib/money.js";
import { catalog } from "../market/catalog.js";
import { groupOf, snapshot } from "../market/prices.js";
import { demoCash, demoPositions } from "../services/demo.js";
import { DEMO_CAP_USD } from "../services/trading.js";
import { countryGate, requireUser, type Env, type User } from "./auth.js";

const Mode = z.enum(["demo", "live"]);

async function demoPortfolio(u: User) {
  const positions = (await demoPositions(u.id)).filter((p) => D(p.qty).gt(0) || D(p.realized).abs().gt(0));
  const holdings = await Promise.all(positions.filter((p) => D(p.qty).gt(0)).map(async (p) => {
    const snap = await snapshot(await groupOf(p.ticker));
    const value = D(p.qty).times(snap.price);
    return { ticker: p.ticker, name: snap.name, icon: snap.icon, qty: p.qty, price: snap.price, value: usd(value), cost: p.cost,
      pnl: usd(value.minus(p.cost)), changePct: snap.changePct, badge: snap.check.badge };
  }));
  const cash = await demoCash(u.id);
  const invested = holdings.reduce((s, h) => s.plus(h.value), D(0));
  return {
    mode: "demo" as const, cash: usd(cash), total: usd(cash.plus(invested)), invested: usd(invested),
    unrealized: usd(holdings.reduce((s, h) => s.plus(h.pnl), D(0))),
    realized: usd(positions.reduce((s, p) => s.plus(p.realized), D(0))),
    today: usd(holdings.reduce((s, h) => s.plus(D(h.value).times(h.changePct).div(100 + h.changePct)), D(0))),
    holdings,
  };
}

async function livePortfolio(u: User, requestId: string) {
  const [p, groups] = await Promise.all([gw.portfolio(u.tm_user_id, requestId), catalog()]);
  const byAsset = new Map([...groups.values()].flatMap((g) => g.listings.map((l) => [l.assetId, g] as const)));
  const merged = new Map<string, { ticker: string; name: string; icon: string | null; qty: ReturnType<typeof D>; value: ReturnType<typeof D> }>();
  for (const b of p.balances) {
    const g = b.asset_id ? byAsset.get(b.asset_id) : undefined;
    if (!g || D(b.total).lte(0)) continue;
    const h = merged.get(g.ticker) ?? { ticker: g.ticker, name: g.name, icon: g.icon, qty: D(0), value: D(0) };
    h.qty = h.qty.plus(b.total); h.value = h.value.plus(b.value ?? 0);
    merged.set(g.ticker, h);
  }
  const holdings = [...merged.values()].map((h) => ({ ticker: h.ticker, name: h.name, icon: h.icon, qty: h.qty.toString(), value: usd(h.value),
    price: h.qty.gt(0) ? h.value.div(h.qty).toFixed(4) : "0", cost: null, pnl: null, changePct: 0, badge: null }));
  const invested = holdings.reduce((s, h) => s.plus(h.value), D(0));
  return {
    mode: "live" as const, cash: usd(D(p.cash_usd ?? 0)), total: usd(D(p.total_usd ?? D(p.cash_usd ?? 0).plus(invested))), invested: usd(invested),
    unrealized: usd(D(p.unrealized_pnl_usd ?? 0)), realized: usd(D(p.realized_pnl_usd ?? 0)), today: "0.00", holdings,
  };
}

async function usdcByChain(u: User, requestId: string) {
  const bal = await gw.balances(u.tm_user_id, requestId);
  const usdc = bal.filter((b) => b.symbol === "USDC");
  const on = (chain: string) => usd(usdc.filter((b) => b.chain === chain).reduce((s, b) => s.plus(b.available), D(0)));
  return { solana: on("solana"), base: on("base"), total: usd(usdc.reduce((s, b) => s.plus(b.available), D(0))) };
}

// requireUser per route: this router is mounted at "/", so a blanket .use would turn unknown paths into 401s.
export const account = new Hono<Env>()
  .get("/portfolio", requireUser, async (c) => {
    const mode = Mode.catch(c.var.user.mode).parse(c.req.query("mode"));
    return c.json(mode === "live" ? await livePortfolio(c.var.user, c.get("requestId")) : await demoPortfolio(c.var.user));
  })
  .get("/activity", requireUser, async (c) => {
    const filter = z.enum(["all", "buys", "sells", "deposits", "demo"]).catch("all").parse(c.req.query("filter"));
    const cursor = z.iso.datetime().optional().catch(undefined).parse(c.req.query("cursor"));
    const where = ["user_id = $1"], args: unknown[] = [c.var.user.id];
    if (filter === "buys") where.push("side = 'buy'");
    if (filter === "sells") where.push("side = 'sell'");
    if (filter === "demo") where.push("mode = 'demo'");
    if (cursor) { args.push(cursor); where.push(`created_at < $${args.length}`); }
    const rows = filter === "deposits" ? [] : (await db.query<{ id: string; public_id: string; mode: string; ticker: string; side: string; status: string; receipt: { amountUsd: string; qty: string } | null; created_at: string }>(
      `select id, public_id, mode, ticker, side, status, receipt, created_at from orders where ${where.join(" and ")} order by created_at desc limit 20`, args)).rows;
    const items = rows.map((r) => ({ kind: r.side, id: r.id, publicId: r.receipt ? r.public_id : null, mode: r.mode, ticker: r.ticker, status: r.status,
      amountUsd: r.receipt?.amountUsd ?? null, qty: r.receipt?.qty ?? null, at: new Date(r.created_at).toISOString() }));
    let deposits: { kind: "deposit"; id: string; amountUsd: string; chain: string; txHash: string; at: string; status: string }[] = [];
    if (!cursor && (filter === "all" || filter === "deposits")) {
      deposits = (await gw.transactions(c.var.user.tm_user_id, c.get("requestId")).catch(() => []))
        .filter((t) => t.type === "received_transfer" && t.received_transfer)
        .map((t) => ({ kind: "deposit" as const, id: t.id, amountUsd: t.received_transfer!.amount, chain: t.received_transfer!.chain, txHash: t.received_transfer!.tx_hash, at: t.created_at, status: "complete" }));
    }
    const all = [...items, ...deposits].sort((a, b) => b.at.localeCompare(a.at));
    return c.json({ items: all, nextCursor: rows.length === 20 ? new Date(rows.at(-1)!.created_at).toISOString() : null });
  })
  .get("/fund", requireUser, async (c) => {
    const u = c.var.user;
    const usdc = await usdcByChain(u, c.get("requestId")).catch(() => null); // the address still works when balances can't be read
    return c.json({ wallets: u.wallets, usdc, mode: u.mode });
  })
  // M-Pesa → PayPal (or a card through Google Pay) → True Markets onramp → USDC in the user's own wallet.
  .post("/fund/ramps", requireUser, async (c) => {
    await countryGate(c);
    const r = z.object({
      amountUsd: z.string().regex(/^\d{1,4}(\.\d{1,2})?$/).refine((a) => D(a).gte(5) && D(a).lte(500), "between $5 and $500"),
      method: z.enum(["PAYPAL", "GOOGLE_PAY"]).default("PAYPAL"),
      channel: z.enum(["web", "android"]).default("web"),
    }).safeParse(await c.req.json().catch(() => null));
    if (!r.success) throw new AppError(400, "bad_request", "Enter an amount between $5 and $500.");
    const ramp = await gw.createRamp({ payment_method: r.data.method, direction: "onramp", amount: r.data.amountUsd, channel: r.data.channel }, c.var.user.tm_user_id, c.get("requestId"));
    const url = z.url({ protocol: /^https$/ }).safeParse(ramp.redirect_url);
    if (!url.success) throw new AppError(502, "tm_error", "The payment page link looked wrong. Try again.");
    return c.json({ id: ramp.id, redirectUrl: url.data }, 201);
  })
  .get("/fund/ramps/:id", requireUser, async (c) => {
    const id = z.uuid().safeParse(c.req.param("id"));
    if (!id.success) throw new AppError(404, "not_found", "We couldn't find that top-up.");
    const r = await gw.getRamp(id.data, c.var.user.tm_user_id, c.get("requestId"));
    return c.json({ id: r.id, status: r.status, amountUsd: r.amount, usdc: r.asset_amount ?? null, fee: r.fee_amount ?? null, txHash: r.tx_hash ?? null, failureReason: r.failure_reason ?? null });
  })
  .get("/account", requireUser, async (c) => {
    const u = c.var.user;
    const { rows } = await db.query<{ id: string; transports: string[]; created_at: string }>("select id, transports, created_at from credentials where user_id = $1 order by created_at", [u.id]);
    return c.json({
      displayName: u.display_name, wallets: u.wallets, mode: u.mode, createdAt: u.created_at,
      limits: { tradeCapUsd: env.TRADE_CAP_USD, dailyCapUsd: env.DAILY_CAP_USD, demoCapUsd: DEMO_CAP_USD, demoStartUsd: env.DEMO_START_USD },
      passkeys: rows.map((r) => ({ id: r.id.slice(0, 8), transports: r.transports, createdAt: r.created_at })),
    });
  })
  .post("/account/mode", requireUser, async (c) => {
    const r = z.object({ mode: Mode }).safeParse(await c.req.json().catch(() => null));
    if (!r.success) throw new AppError(400, "bad_request", "Something went wrong. Try again.");
    if (r.data.mode === "live") {
      const usdc = await usdcByChain(c.var.user, c.get("requestId"));
      if (D(usdc.total).lte(0)) throw new AppError(409, "no_funds", "Add USDC to your wallet before going live.");
    }
    await db.query("update users set mode = $1 where id = $2", [r.data.mode, c.var.user.id]);
    return c.json({ mode: r.data.mode });
  })
  .post("/account/name", requireUser, async (c) => {
    const r = z.object({ displayName: z.string().trim().max(40) }).safeParse(await c.req.json().catch(() => null));
    if (!r.success) throw new AppError(400, "bad_request", "Keep your name under 40 characters.");
    await db.query("update users set display_name = $1 where id = $2", [r.data.displayName || null, c.var.user.id]);
    return c.json({ displayName: r.data.displayName || null });
  });

