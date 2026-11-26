import "./env.js";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { groupAssets, tickerOf } from "../src/market/catalog.js";
import { marketStatus } from "../src/market/hours.js";
import { realPriceCheck } from "../src/market/realprice.js";
import { stockBlockedFrom } from "../src/market/restrictions.js";

const assets = JSON.parse(readFileSync(new URL("./fixtures/assets-stock-2026-11-23.json", import.meta.url), "utf8")).data;

describe("catalog grouping (real 23 Nov catalog)", () => {
  const groups = groupAssets(assets);
  it("groups one company across chains", () => {
    expect(groups.get("NVDA")!.listings.map((l) => l.symbol).sort()).toEqual(["NVDA", "NVDAC", "NVDAX", "NVDAon"]);
    expect(groups.get("AAPL")!.listings.map((l) => l.symbol).sort()).toEqual(["AAPLC", "AAPLX"]);
    expect(groups.get("SPY")!.listings.map((l) => l.chain).sort()).toEqual(["robinhood", "solana"]);
  });
  it("skips CeFi listings (no chain) and keeps plain robinhood symbols", () => {
    expect([...groups.values()].flatMap((g) => g.listings).every((l) => l.chain && l.address)).toBe(true);
    expect(tickerOf({ symbol: "COST", chain: "robinhood" })).toBe("COST");
  });
  it("finds the 18 multi-chain companies (the 17 measured on 23 Nov + INTC)", () => {
    expect([...groups.values()].filter((g) => g.listings.length > 1)).toHaveLength(18);
    expect(groups.get("INTC")!.listings).toHaveLength(2);
  });
});

const L = (symbol: string, chain: string, price: string) => ({ assetId: symbol, symbol, chain, price });
describe("realPriceCheck", () => {
  it("gives no price when two listings are >10% apart (NFLX, 26 Nov)", () => {
    const c = realPriceCheck([L("NFLXX", "solana", "100"), L("NFLXon", "solana", "250")], true);
    expect(c.listings).toEqual([]);
    expect(c.chosen).toBeNull();
  });
  it("drops a broken print (NVDAon $244 vs ~$152) and picks the closest", () => {
    const c = realPriceCheck([L("NVDA", "robinhood", "151.80"), L("NVDAC", "base", "151.32"), L("NVDAon", "solana", "244.71"), L("NVDAX", "solana", "152.52")], true);
    expect(c.listings.find((l) => l.symbol === "NVDAon")!.outlier).toBe(true);
    expect(c.consensus).toBe("151.8000");
    expect(c.chosen).toBe("NVDA");
    expect(c.badge).toBe("real"); // kept listings within 47 bps
  });
  it("badges by max deviation: ≤50 bps real, ≤200 check, else differ", () => {
    expect(realPriceCheck([L("A", "solana", "100"), L("B", "base", "100.4")], true).badge).toBe("real");
    expect(realPriceCheck([L("A", "solana", "100"), L("B", "base", "101.5")], true).badge).toBe("check");
    expect(realPriceCheck([L("A", "solana", "100"), L("B", "base", "105")], true).badge).toBe("differ");
  });
  it("caps green at 'closed' when the U.S. market is shut", () => {
    expect(realPriceCheck([L("A", "solana", "100"), L("B", "base", "100.1")], false).badge).toBe("closed");
  });
  it("prefers the user's USDC chain when within 5 bps of the best", () => {
    const c = realPriceCheck([L("A", "robinhood", "100.00"), L("B", "solana", "100.04"), L("C", "base", "99.9")], true);
    expect(c.chosen).toBe("B");
    expect(c.reason).toMatch(/where your USDC is/);
  });
  it("one listing can't be compared", () => {
    expect(realPriceCheck([L("A", "solana", "100")], true).badge).toBe("check");
  });
});

describe("marketStatus (NYSE, DST from the zone)", () => {
  it("open on a normal Monday afternoon (EST)", () => {
    expect(marketStatus(new Date("2026-11-23T16:00:00Z"))).toEqual({ open: true, nextChange: "2026-11-23T21:00:00.000Z" });
  });
  it("closed on Thanksgiving, next open Friday 9:30 ET", () => {
    expect(marketStatus(new Date("2026-11-26T16:00:00Z"))).toEqual({ open: false, nextChange: "2026-11-27T14:30:00.000Z" });
  });
  it("early close at 13:00 ET the day after Thanksgiving", () => {
    expect(marketStatus(new Date("2026-11-27T15:00:00Z")).nextChange).toBe("2026-11-27T18:00:00.000Z");
  });
  it("weekend → Monday open; summer time uses EDT", () => {
    expect(marketStatus(new Date("2026-06-13T12:00:00Z"))).toEqual({ open: false, nextChange: "2026-06-15T13:30:00.000Z" });
  });
  it("before the bell the same day", () => {
    expect(marketStatus(new Date("2026-11-24T06:00:00Z")).nextChange).toBe("2026-11-24T14:30:00.000Z");
  });
});

describe("stockBlockedFrom", () => {
  it("blocks stock and CeFi countries, not perp-only ones", () => {
    const b = stockBlockedFrom([
      { asset_class: "stock", countries: [{ code: "US", name: "United States" }, { code: "TZ", name: "Tanzania" }] },
      { venue: "cefi", countries: [{ code: "GB", name: "United Kingdom" }] },
      { product_type: "perp", countries: [{ code: "CA", name: "Canada" }] },
    ]);
    expect([...b].sort()).toEqual(["GB", "TZ", "US"]);
    expect(b.has("KE")).toBe(false);
  });
});
