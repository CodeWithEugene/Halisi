import "./env.js";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { mockGateway } from "./mock-gateway.js";

const { appReady } = await import("../src/db/app-tables.js");
const { db } = await import("../src/db/client.js");
const { resetCatalogCache } = await import("../src/market/catalog.js");
const { curatedSnapshots } = await import("../src/routes/markets.js");

beforeAll(() => appReady);

describe("markets list on a cold server", () => {
  it("saves a fresh build, then serves it when True Markets is slow", async () => {
    mockGateway();
    resetCatalogCache();
    const fresh = await curatedSnapshots();
    expect(fresh.some((s) => s.ticker === "AAPL" && s.check.listings.length)).toBe(true);
    await vi.waitFor(async () => expect((await db.query("select 1 from saved_snapshots where key = 'markets'")).rows).toHaveLength(1));

    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {}))); // True Markets never answers
    resetCatalogCache();
    const served = await curatedSnapshots(50);
    expect(served.map((s) => s.ticker)).toEqual(fresh.map((s) => s.ticker));
  });

  it("keeps a stock's saved snapshot when all its price fetches fail", async () => {
    const tsla = { ticker: "TSLA", name: "Tesla", check: { listings: [{ symbol: "TSLAX", price: "399.82" }] } };
    await db.query("update saved_snapshots set body = $1 where key = 'markets'", [JSON.stringify([tsla])]);
    mockGateway(); // the mock has no TSLA prices, and none were ever fetched
    resetCatalogCache();
    const list = await curatedSnapshots();
    expect(list.find((s) => s.ticker === "TSLA")!.check.listings).toHaveLength(1);
    expect(list.find((s) => s.ticker === "AAPL")!.check.listings.length).toBeGreaterThan(0);
  });
});
