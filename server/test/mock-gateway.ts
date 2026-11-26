// In-process stand-in for True Markets: the real catalog fixture, flat candles per listing, quotes and orders.
import { readFileSync } from "node:fs";
import { vi } from "vitest";

const assets = JSON.parse(readFileSync(new URL("./fixtures/assets-stock-2026-11-23.json", import.meta.url), "utf8"));
const jwt = (claims: object) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.y`;

export type MockState = {
  prices: Record<string, string>; // symbol → latest close
  balances: { asset_id?: string; symbol: string; chain: string; total: string; available: string }[];
  order: { status: string; executed_qty?: string; executed_vwap?: string; tx_hash?: string };
  executeStatus?: number;
  quoteDenied?: string[]; // symbols True Markets refuses to quote (permission_denied)
  rampError?: string; // True Markets refuses the onramp with this message (e.g. phone not verified)
  orderQuoteOnly?: boolean; // unfunded wallet: create-order answers with a quote and an empty order_id
  calls: { method: string; path: string; body?: unknown; onBehalfOf?: string | null }[];
};

export function mockGateway(over: Partial<MockState> = {}) {
  const s: MockState = {
    prices: { AAPLX: "350.00", AAPLC: "351.00", NVDA: "150.00", NVDAC: "150.50", NVDAX: "150.20", NVDAon: "244.00", SPY: "700.00", SPYX: "701.00" },
    balances: [], order: { status: "complete", executed_qty: "0.028", executed_vwap: "350.10", tx_hash: "5abc" }, calls: [], ...over,
  };
  const bySymbolAddr = new Map<string, string>(assets.data.filter((a: any) => a.address).map((a: any) => [a.address.toLowerCase(), a.symbol]));
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
    const u = new URL(url);
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    const headers = new Headers(init.headers);
    s.calls.push({ method: init.method ?? "GET", path: u.pathname, body, onBehalfOf: headers.get("tm-on-behalf-of") });
    const p = u.pathname;
    if (p === "/v1/auth/api-key/token")
      return Response.json({ access_token: jwt({ tm: { organization_id: "org1" } }), expires_in: new Date(Date.now() + 3600e3).toISOString() });
    if (p === "/v1/gateway/assets") return Response.json(assets);
    if (p === "/v1/gateway/ramps" && init.method === "POST")
      return s.rampError ? Response.json({ type: "failed_precondition", code: "phone_unverified", message: s.rampError, request_id: "tm-r2" }, { status: 422 })
        : Response.json({ id: "7d0c8f8e-1b8a-4d36-9a52-6f2a1c1e0a11", redirect_url: "https://pay.example.com/r/1" }, { status: 201 });
    if (p.startsWith("/v1/gateway/ramps/"))
      return Response.json({ id: p.split("/").pop(), status: "completed", amount: "10.00", asset_symbol: "USDC", asset_amount: "9.61", fee_amount: "0.39", tx_hash: "5ramp" });
    if (p === "/v1/gateway/assets/restrictions")
      return Response.json({ data: [{ asset_class: "stock", countries: [{ code: "US", name: "United States" }, { code: "TZ", name: "Tanzania" }] }, { product_type: "perp", countries: [{ code: "CA", name: "Canada" }] }] });
    if (p === "/v1/defi/market/assets/candles") {
      const sym = bySymbolAddr.get(u.searchParams.get("address")!.toLowerCase());
      const price = sym && s.prices[sym];
      if (!price) return Response.json({ type: "not_found", message: "no trades" }, { status: 404 });
      return Response.json({ candles: [{ t: "2026-11-22T13:00:00Z", open: price, high: price, low: price, close: price }, { t: "2026-11-23T12:00:00Z", open: price, high: price, low: price, close: price }] });
    }
    if (p === "/v1/gateway/quotes") {
      const asset = assets.data.find((a: any) => a.id === body.asset_id);
      if (s.quoteDenied?.includes(asset.symbol)) return Response.json({ type: "permission_denied", message: "denied" }, { status: 403 });
      const price = Number(s.prices[asset.symbol]);
      if (body.side === "buy") {
        const notional = Number(body.qty) * 0.99;
        return Response.json({ qty: (notional / price).toFixed(6), price: String(price), notional: notional.toFixed(6), fee: (notional * 0.0004).toFixed(8) });
      }
      const notional = Number(body.qty) * price;
      return Response.json({ qty: body.qty, price: String(price), notional: notional.toFixed(6), fee: (notional * 0.0004).toFixed(8) });
    }
    if (p === "/v1/gateway/balances") return Response.json({ data: s.balances });
    if (p === "/v1/gateway/transactions") return Response.json({ data: [] });
    if (p === "/v1/gateway/orders" && s.orderQuoteOnly)
      return Response.json({ order_id: "", quote: { qty: body.qty, qty_out: body.side === "buy" ? "0.0285" : "3.49", fee: "0.004", fee_asset: "USDC", issues: ["Insufficient balance"] } }, { status: 201 });
    if (p === "/v1/gateway/orders")
      return Response.json({ order_id: "tm-o1", status: "initialized", venue: "defi", route_reason: "best_price", payloads: [{ digest: "d1", payload: "p1" }], quote: {} }, { status: 201 });
    if (p.endsWith("/execute")) {
      if (s.executeStatus) return Response.json({ code: "quote_stale", type: "x", request_id: "tm-r1" }, { status: s.executeStatus });
      return Response.json({ status: "complete" });
    }
    if (p.startsWith("/v1/gateway/orders/")) return Response.json({ order_id: "tm-o1", side: "buy", price: "350.00", fee: "0.004", ...s.order });
    return Response.json({ type: "not_found" }, { status: 404 });
  }));
  return s;
}
