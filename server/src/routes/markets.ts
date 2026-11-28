// Markets (S08), stock detail + Real-Price Check (S09), market hours. Public: no account needed.
import { Hono } from "hono";
import { z } from "zod";
import { env } from "../env.js";
import { AppError } from "../lib/http.js";
import { db } from "../db/client.js";
import { catalog, curatedTickers, ETF_TICKERS } from "../market/catalog.js";
import { marketStatus } from "../market/hours.js";
import { chart, groupOf, snapshot, type Snapshot } from "../market/prices.js";
import type { Env } from "./auth.js";

const Ticker = z.string().regex(/^[A-Za-z0-9.]{1,12}$/);
const Range = z.enum(["1D", "1W", "1M", "1Y"]).catch("1D");

async function buildSnapshots() {
  const groups = await catalog();
  const list = curatedTickers().map((t) => groups.get(t)).filter((g) => !!g);
  return Promise.all(list.map((g) => snapshot(g)));
}

let savedAt = 0;
function save(s: Snapshot[]) {
  if (Date.now() - savedAt < 60_000 || !s.some((x) => x.check.listings.length)) return;
  savedAt = Date.now();
  db.query(`insert into saved_snapshots (key, body, at) values ('markets', $1, now())
    on conflict (key) do update set body = excluded.body, at = now()`, [JSON.stringify(s)]).catch(() => { savedAt = 0; });
}

/** A cold server needs ~35 s to price every listing. If that takes longer than waitMs, serve the last full list saved in the DB; the fresh build carries on and replaces it.
 *  A stock whose price fetches all failed keeps its saved snapshot, so it doesn't drop off Markets. */
export async function curatedSnapshots(waitMs = 4000): Promise<Snapshot[]> {
  const saved = db.query<{ body: Snapshot[] }>("select body from saved_snapshots where key = 'markets'").then((r) => r.rows[0]?.body, () => undefined);
  const fresh = buildSnapshots().then(async (s) => {
    const old = await saved;
    const merged = s.map((x) => (x.check.listings.length ? x : old?.find((o) => o.ticker === x.ticker) ?? x));
    save(merged);
    return merged;
  });
  const quick = await Promise.race([fresh.catch(() => null), new Promise<null>((r) => setTimeout(r, waitMs, null))]);
  return quick ?? (await saved) ?? fresh;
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
