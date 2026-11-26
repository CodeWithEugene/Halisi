// Public Developer API v1 (no key): the app's market and receipt services in snake_case (marketing/content/en/developers.md).
import { Hono, type Context } from "hono";
import { z } from "zod";
import { AppError, log } from "../lib/http.js";
import { D } from "../lib/money.js";
import { catalog, curatedTickers } from "../market/catalog.js";
import { marketStatus } from "../market/hours.js";
import { chart, groupOf, snapshot, type Snapshot } from "../market/prices.js";
import { publicReceipt } from "../services/trading.js";
import { openapi } from "./v1-openapi.js";
import type { Env } from "./auth.js";

const Ticker = z.string().regex(/^[A-Za-z0-9.]{1,12}$/);
const BADGE = { real: "real_price", check: "check", differ: "listings_differ", closed: "market_closed" } as const;
const pct = (bps: number) => (bps / 100).toFixed(2);

function market() {
  const s = marketStatus();
  return { status: s.open ? "open" : "closed", [s.open ? "next_close" : "next_open"]: s.nextChange };
}

function realPrice(s: Snapshot) {
  return {
    ticker: s.ticker, name: s.name, consensus_price: s.price, badge: BADGE[s.check.badge],
    max_deviation_pct: pct(s.check.maxDeviationBps), change_24h_pct: s.changePct.toFixed(2), market: market(),
    listings: s.check.listings.map((l) => ({
      symbol: l.symbol, chain: l.chain, price: D(l.price).toFixed(4), deviation_pct: pct(l.deviationBps), outlier: l.outlier,
      chosen: l.assetId === s.check.chosen, ...(l.assetId === s.check.chosen ? { reason: s.check.reason } : {}), as_of: l.at ?? null,
    })),
    as_of: new Date().toISOString(),
  };
}

async function curated() {
  const groups = await catalog();
  const list = curatedTickers().map((t) => groups.get(t)).filter((g) => !!g);
  return (await Promise.all(list.map((g) => snapshot(g)))).filter((s) => s.check.listings.length);
}

async function tickerSnapshot(c: Context) {
  const t = Ticker.safeParse(c.req.param("ticker"));
  if (!t.success) throw new AppError(404, "not_found", "Unknown ticker.");
  const g = await groupOf(t.data).catch(() => { throw new AppError(404, "not_found", "Unknown ticker."); });
  return { g, s: await snapshot(g) };
}

export const v1 = new Hono<Env>()
  .use(async (c, next) => { await next(); if (c.req.method === "GET" && c.res.ok) c.header("cache-control", "public, max-age=15, s-maxage=30, stale-while-revalidate=86400"); })
  .get("/health", (c) => c.json({ ok: true, version: "v1" }))
  .get("/openapi.json", (c) => c.json(openapi))
  .get("/market-hours", (c) => c.json({ ...market(), timezone_note: "Times are UTC. EAT is UTC+3." }))
  .get("/markets", async (c) => c.json({ data: (await curated()).map(realPrice), market: market() }))
  .get("/markets/:ticker", async (c) => {
    const { g, s } = await tickerSnapshot(c);
    const chosen = g.listings.find((l) => l.assetId === s.check.chosen) ?? g.listings[0];
    return c.json({ ...realPrice(s), candles_1d: await chart(chosen, "1D") });
  })
  .get("/real-price/:ticker", async (c) => c.json(realPrice((await tickerSnapshot(c)).s)))
  // Gaps right now between listings of the same company (the 23 Nov report used the same maths over a week of samples).
  .get("/price-gaps", async (c) => {
    const rows = (await curated()).filter((s) => s.check.listings.length > 1).map((s) => {
      const prices = s.check.listings.filter((l) => !l.outlier).map((l) => D(l.price));
      const lo = prices.reduce((a, b) => (a.lt(b) ? a : b)), hi = prices.reduce((a, b) => (a.gt(b) ? a : b));
      return { ticker: s.ticker, name: s.name, listings: s.check.listings.length, low: lo.toFixed(4), high: hi.toFixed(4), max_gap_pct: hi.minus(lo).div(lo).times(100).toFixed(2), badge: BADGE[s.check.badge] };
    }).sort((a, b) => Number(b.max_gap_pct) - Number(a.max_gap_pct));
    if (c.req.query("format") === "csv") {
      c.header("content-type", "text/csv; charset=utf-8");
      return c.body(["ticker,name,listings,low,high,max_gap_pct,badge", ...rows.map((r) => [r.ticker, `"${r.name.replace(/"/g, "'")}"`, r.listings, r.low, r.high, r.max_gap_pct, r.badge].join(","))].join("\n"));
    }
    return c.json({ window: "now", as_of: new Date().toISOString(), data: rows });
  })
  .get("/receipts/:id", async (c) => {
    const id = c.req.param("id");
    if (!/^[A-Za-z0-9_-]{10}$/.test(id)) throw new AppError(404, "not_found", "Unknown receipt.");
    const r = await publicReceipt(id);
    const recomputed = D(r.qty).gt(0) ? D(r.amountUsd).div(r.qty) : D(0);
    return c.json({
      ...r,
      verification: {
        recomputed_fill: recomputed.toFixed(4),
        // amountUsd and qty are rounded for display, so allow 0.1% for rounding.
        fill_consistent: D(r.fill).gt(0) && recomputed.minus(r.fill).abs().div(r.fill).lte("0.001"),
        on_chain: r.txUrl, mode: r.mode,
      },
    });
  })
  .notFound((c) => c.json({ error: { code: "not_found", message: "Not found.", request_id: c.get("requestId") } }, 404))
  .onError((err, c) => {
    if (!(err instanceof AppError)) log({ level: "error", requestId: c.get("requestId"), route: c.req.path, status: 500, cause: err.name, message: err.message.slice(0, 200) });
    const status = err instanceof AppError ? err.status : 500;
    const code = err instanceof AppError ? err.code : "internal";
    return c.json({ error: { code, message: err instanceof AppError ? err.message : "Something went wrong.", request_id: c.get("requestId") } }, status);
  });
