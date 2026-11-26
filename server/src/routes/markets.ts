// Markets (S08), stock detail + Real-Price Check (S09), market hours. Public: no account needed.
import { Hono } from "hono";
import { z } from "zod";
import { env } from "../env.js";
import { AppError } from "../lib/http.js";
import { catalog, curatedTickers, ETF_TICKERS } from "../market/catalog.js";
import { marketStatus } from "../market/hours.js";
import { chart, groupOf, snapshot } from "../market/prices.js";
import type { Env } from "./auth.js";

const Ticker = z.string().regex(/^[A-Za-z0-9.]{1,12}$/);
const Range = z.enum(["1D", "1W", "1M", "1Y"]).catch("1D");

export async function curatedSnapshots() {
  const groups = await catalog();
  const list = curatedTickers().map((t) => groups.get(t)).filter((g) => !!g);
  return Promise.all(list.map((g) => snapshot(g)));
}

export const markets = new Hono<Env>()
  .get("/market-hours", (c) => c.json(marketStatus()))
  // Help (S31): are our partners answering?
  .get("/status", async (c) => c.json({
    trueMarkets: await catalog().then(() => "ok", () => "down"),
    mshauri: env.ANTHROPIC_API_KEY ? "ok" : "offline",
    market: marketStatus(),
  }))
  .get("/markets", async (c) => {
    // Same for everyone, and a cold build takes many seconds: let Vercel's CDN serve it and refresh behind the scenes.
    c.header("cache-control", "public, max-age=15, s-maxage=30, stale-while-revalidate=86400");
    return c.json({ status: marketStatus(), stocks: (await curatedSnapshots()).filter((s) => s.check.listings.length) });
  })
  .get("/markets/:ticker", async (c) => {
    const t = Ticker.safeParse(c.req.param("ticker"));
    if (!t.success) throw new AppError(404, "unknown_stock", "We couldn't find that stock.");
    const g = await groupOf(t.data);
    const snap = await snapshot(g);
    return c.json({
      ...snap, etf: ETF_TICKERS.has(g.ticker), status: marketStatus(),
      listings: g.listings.map((l) => ({ symbol: l.symbol, chain: l.chain, issuer: l.issuer, assetId: l.assetId })),
    });
  })
  // Separate from the detail so a slow chart never holds up the Real-Price Check.
  .get("/markets/:ticker/chart", async (c) => {
    const t = Ticker.safeParse(c.req.param("ticker"));
    if (!t.success) throw new AppError(404, "unknown_stock", "We couldn't find that stock.");
    const g = await groupOf(t.data);
    const range = Range.parse(c.req.query("range"));
    const snap = await snapshot(g);
    const chosen = g.listings.find((l) => l.assetId === snap.check.chosen) ?? g.listings[0];
    c.header("cache-control", "private, max-age=60");
    return c.json({ range, points: await chart(chosen, range) });
  });
