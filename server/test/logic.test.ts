import "./env.js";
import { describe, expect, it } from "vitest";
import { guard, type RawPlan, type Universe } from "../src/ai/guard.js";
import { D } from "../src/lib/money.js";
import { positions } from "../src/services/demo.js";
import { computeReceipt } from "../src/services/receipts.js";

const snap = [{ assetId: "a", symbol: "AAPLX", chain: "solana", price: "350" }, { assetId: "b", symbol: "AAPLC", chain: "base", price: "352" }];
const base = { publicId: "abcdefghij", mode: "live" as const, ticker: "AAPL", name: "Apple", listing: { symbol: "AAPLX", chain: "solana" }, at: "2026-11-23T12:00:00Z", snapshot: snap, referenceFrom: "quote" as const, quotedAt: "2026-11-23T11:59:50Z" };

describe("computeReceipt", () => {
  it("buy: fill, slippage (positive = worse), savings vs the priciest listing, explorer link", () => {
    const r = computeReceipt({ ...base, side: "buy", qty: "0.02", notional: "7.007", fee: "0.003", reference: "350", routeReason: "best_price", txHash: "SIG" });
    expect(r.fill).toBe("350.3500");
    expect(r.slippageBps).toBe(10);
    expect(r.savedVsWorst).toBe("0.03"); // (352 − 350.35) × 0.02
    expect(r.txUrl).toBe("https://solscan.io/tx/SIG");
    expect(r.fee).toBe("0.003"); // under a cent: shown as is, not "0.00"
    expect(r.route).toMatch(/Best price/);
  });
  it("sell: a lower fill is worse; compares against the cheapest listing", () => {
    const r = computeReceipt({ ...base, side: "sell", qty: "1", notional: "349", fee: "0.1", reference: "350" });
    expect(r.slippageBps).toBe(28.6);
    expect(r.savedVsWorst).toBe("0.00"); // 349 < 350: no saving to claim
  });
  it("demo: no tx link, plain route note, explorer_url wins when given", () => {
    const r = computeReceipt({ ...base, mode: "demo", side: "buy", qty: "0.028", notional: "9.72", fee: "0.004", reference: "350", estimated: true });
    expect(r.txUrl).toBeNull();
    expect(r.route).toMatch(/Demo: estimated/);
    expect(r.estimated).toBe(true);
    expect(computeReceipt({ ...base, side: "buy", qty: "1", notional: "350", fee: "0", reference: "350", explorerUrl: "https://x/tx" }).txUrl).toBe("https://x/tx");
  });
  it("a listing price over 2 h old is flagged and never used for savings", () => {
    const old = [snap[0], { ...snap[1], price: "400", at: "2026-11-22T00:00:00Z" }];
    const r = computeReceipt({ ...base, snapshot: old, side: "buy", qty: "1", notional: "350", fee: "0", reference: "350" });
    expect(r.listings[1].stale).toBe(true);
    expect(r.savedVsWorst).toBe("0.00"); // would be 50.00 against the stale $400
    expect(r.referenceFrom).toBe("quote");
  });
});

const universe: Universe = new Map([["SPY", { name: "SPDR S&P 500", badge: "real" }], ["QQQ", { name: "Invesco QQQ", badge: "check" }], ["NVDA", { name: "NVIDIA", badge: "differ" }]]);
const raw = (over: Partial<RawPlan> = {}): RawPlan => ({
  language: "en", summary: "s", horizon: "3 years", risk_level: "low", first_amount_usd: 20, monthly_amount_usd: 20,
  allocations: [{ ticker: "spy", percent: 50, rationale: "r" }, { ticker: "QQQ", percent: 30, rationale: "r" }, { ticker: "NVDA", percent: 10, rationale: "r" }, { ticker: "DOGE", percent: 10, rationale: "r" }],
  risks: ["prices move"], ...over,
});

describe("Mshauri guard", () => {
  it("drops non-allowlisted and 🔴 tickers, normalises to 100", () => {
    const p = guard(raw(), { universe, capUsd: "25", cashUsd: D(1000) })!;
    expect(p.allocations.map((a) => [a.ticker, a.percent])).toEqual([["SPY", 63], ["QQQ", 37]]);
    expect(p.orders.map((o) => o.amountUsd)).toEqual(["12.60", "7.40"]);
    expect(p.disclaimer).toMatch(/not financial advice/);
  });
  it("clips each card to the per-trade cap and the whole plan to cash", () => {
    expect(guard(raw({ first_amount_usd: 500 }), { universe, capUsd: "25", cashUsd: D(1000) })!.orders.map((o) => o.amountUsd)).toEqual(["25.00", "25.00"]);
    expect(guard(raw({ first_amount_usd: 500 }), { universe, capUsd: "25", cashUsd: D(10) })!.orders.map((o) => o.amountUsd)).toEqual(["6.30", "3.70"]);
  });
  it("drops cards under $1, expires in 10 minutes, Swahili disclaimer", () => {
    const now = new Date("2026-11-23T12:00:00Z");
    const p = guard(raw({ first_amount_usd: 2, language: "sw" }), { universe, capUsd: "25", cashUsd: D(1000), now })!;
    expect(p.orders.map((o) => o.ticker)).toEqual(["SPY"]);
    expect(p.expiresAt).toBe("2026-11-23T12:10:00.000Z");
    expect(p.disclaimer).toMatch(/si ushauri/);
  });
  it("nothing allowed → null", () => {
    expect(guard(raw({ allocations: [{ ticker: "NVDA", percent: 100, rationale: "r" }] }), { universe, capUsd: "25", cashUsd: D(100) })).toBeNull();
  });
});

describe("demo positions (average cost)", () => {
  it("realizes P&L on a partial sell", () => {
    const [p] = positions([
      { ticker: "AAPL", asset_id: "a", qty: "2", usdc_delta: "-700" },
      { ticker: "AAPL", asset_id: "a", qty: "-1", usdc_delta: "360" },
    ]);
    expect(p).toMatchObject({ qty: "1", cost: "350.00", realized: "10.00" });
  });
});
