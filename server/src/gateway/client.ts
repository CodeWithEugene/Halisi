// Every True Markets HTTP call goes through here: org token, TM-On-Behalf-Of, X-Request-Id, error mapping.
// Never logs tokens, payloads or full responses.
import { env } from "../env.js";
import { AppError, log } from "../lib/http.js";
import { orgToken } from "./tm.js";

// Plain-word messages for the codes services branch on (solution-architecture §6).
const MESSAGES: Record<string, [number, string]> = {
  quote_stale: [409, "The price moved while you approved. Here's the new one."],
  insufficient_balance: [409, "Not enough money in your wallet for this trade."],
  country_restricted: [403, "This stock isn't available in your country."],
  already_submitted: [409, "This order was already sent."],
  amount_below_minimum: [400, "That amount is below the minimum for this stock."],
  order_not_open: [409, "This order is finished."],
};

type Opts = { body?: unknown; onBehalfOf?: string; requestId?: string; auth?: boolean; retries?: number; timeoutMs?: number; showMessage?: boolean };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function tm<T>(method: "GET" | "POST", path: string, o: Opts = {}): Promise<T> {
  const auth = o.auth ?? true;
  let retries = o.retries ?? (method === "GET" ? 2 : 0); // never auto-retry POSTs (execute especially)
  for (let reminted = false; ;) {
    const headers: Record<string, string> = { accept: "application/json" };
    if (o.body !== undefined) headers["content-type"] = "application/json";
    if (o.requestId) headers["x-request-id"] = o.requestId;
    if (auth) headers.authorization = `Bearer ${(await orgToken()).value}`;
    if (o.onBehalfOf) headers["tm-on-behalf-of"] = o.onBehalfOf;
    let res: Response;
    try {
      res = await fetch(`${env.TM_API_BASE}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body), signal: AbortSignal.timeout(o.timeoutMs ?? 15_000) });
    } catch {
      if (retries-- > 0) { await sleep(300); continue; }
      throw new AppError(502, "tm_unreachable", "We couldn't reach our trading partner. Try again.");
    }
    if (res.ok) return (await res.json()) as T;
    if (res.status === 401 && auth && !reminted) { reminted = true; await orgToken(true); continue; }
    if ([429, 500, 503].includes(res.status) && retries-- > 0) { await sleep(500); continue; }
    const e = (await res.json().catch(() => ({}))) as { code?: string; type?: string; message?: string; request_id?: string };
    const tmRequestId = e.request_id ?? res.headers.get("x-request-id") ?? undefined;
    log({ level: "warn", requestId: o.requestId, tmRequestId, tm: path.split("?")[0], status: res.status, code: e.code ?? e.type, tmMessage: e.message?.slice(0, 160) });
    const known = e.code ? MESSAGES[e.code] : undefined;
    if (known) throw new AppError(known[0] as never, e.code!, known[1], tmRequestId);
    if (res.status === 429) throw new AppError(429, "rate_limited", "Slow down a little. Try again in a minute.", tmRequestId);
    // Ramp preconditions (phone check, provider terms, limits) are only explained in True Markets' own message.
    if (o.showMessage && res.status < 500 && e.message) throw new AppError(422, e.code ?? e.type ?? "tm_rejected", e.message.slice(0, 200), tmRequestId);
    throw new AppError(502, "tm_error", "Our trading partner couldn't do that right now. Try again.", tmRequestId);
  }
}

// ---- Response shapes we read (only the fields we use) ----
export type TmAsset = {
  id: string; chain: string | null; address: string | null; symbol: string; name: string; venue: string;
  status: string; tradeable: boolean; order_types: string[]; icon?: string; issuer?: string;
};
export type Candle = { t: string; open: string; high: string; low: string; close: string };
export type TmQuote = { qty?: string; qty_out?: string; price?: string; notional?: string; fee?: string; fee_asset?: string; issues?: string[] };
export type TmCreateOrder = { order_id: string; status?: string; venue?: string; route_reason?: string; payloads?: { digest: string; payload: string }[]; quote?: TmQuote };
export type TmOrder = {
  order_id: string; status: string; side: string; price?: string; qty?: string; executed_qty?: string; executed_vwap?: string;
  fee?: string; tx_hash?: string; explorer_url?: string; failure_reason?: string; venue?: string; chain?: string;
};
export type TmBalance = { asset_id?: string; symbol: string; chain?: string | null; total: string; available: string };

// ---- Endpoints ----
export type TmRestriction = { venue?: string; product_type?: string; asset_class?: string; countries: { code: string; name: string }[] };
export const restrictions = () => tm<{ data: TmRestriction[] }>("GET", "/v1/gateway/assets/restrictions", { auth: false }).then((r) => r.data);
export const listStockAssets = () => tm<{ data: TmAsset[] }>("GET", "/v1/gateway/assets?asset_class=stock", { auth: false }).then((r) => r.data);

export const candles = (chain: string, address: string, window: string, resolution: string) =>
  tm<{ candles: Candle[] }>("GET", `/v1/defi/market/assets/candles?chain=${chain}&address=${chain === "solana" ? address : address.toLowerCase()}&window=${window}&resolution=${resolution}`, { auth: false, retries: 0, timeoutMs: 8000 })
    .then((r) => r.candles);

export const balances = (tmUserId: string, requestId?: string) =>
  tm<{ data: TmBalance[] }>("GET", "/v1/gateway/balances", { onBehalfOf: tmUserId, requestId }).then((r) => r.data);

export const portfolio = (tmUserId: string, requestId?: string) =>
  tm<{ total_usd: string | null; cash_usd: string | null; unrealized_pnl_usd: string | null; realized_pnl_usd: string | null; balances: (TmBalance & { value?: string | null; price?: string | null })[] }>(
    "GET", "/v1/gateway/portfolio", { onBehalfOf: tmUserId, requestId });

export const transactions = (tmUserId: string, requestId?: string) =>
  tm<{ data: { id: string; type: string; status: string; created_at: string; received_transfer?: { amount: string; token_symbol: string; chain: string; tx_hash: string } }[] }>(
    "GET", "/v1/gateway/transactions?limit=50", { onBehalfOf: tmUserId, requestId }).then((r) => r.data);

export type TmRamp = { id: string; status: string; amount: string; asset_symbol?: string | null; asset_amount?: string | null; fiat_amount?: string | null; fiat_currency?: string | null; fee_amount?: string | null; tx_hash?: string | null; redirect_url?: string | null; failure_reason?: string | null };
export const createRamp = (body: { payment_method: "PAYPAL" | "GOOGLE_PAY"; direction: "onramp"; amount: string; channel: "web" | "android" }, tmUserId: string, requestId?: string) =>
  tm<{ id: string; redirect_url: string }>("POST", "/v1/gateway/ramps", { body, onBehalfOf: tmUserId, requestId, showMessage: true });
export const getRamp = (id: string, tmUserId: string, requestId?: string) =>
  tm<TmRamp>("GET", `/v1/gateway/ramps/${encodeURIComponent(id)}`, { onBehalfOf: tmUserId, requestId });

export type OrderBody = { asset_id: string; qty: string; qty_unit: "quote" | "base"; side: "buy" | "sell"; type: "market" };
export const quote = (body: Omit<OrderBody, "type">, tmUserId: string, requestId?: string) =>
  tm<TmQuote>("POST", "/v1/gateway/quotes", { body, onBehalfOf: tmUserId, requestId });
export const createOrder = (body: OrderBody, tmUserId: string, requestId?: string) =>
  tm<TmCreateOrder>("POST", "/v1/gateway/orders", { body, onBehalfOf: tmUserId, requestId });
export const executeOrder = (id: string, signatures: string[], tmUserId: string, requestId?: string) =>
  tm<{ status: string }>("POST", `/v1/gateway/orders/${encodeURIComponent(id)}/execute`, { body: { signatures, auth_type: "web_authn" }, onBehalfOf: tmUserId, requestId });
export const getOrder = (id: string, tmUserId: string, requestId?: string) =>
  tm<TmOrder>("GET", `/v1/gateway/orders/${encodeURIComponent(id)}`, { onBehalfOf: tmUserId, requestId });
