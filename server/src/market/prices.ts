// Per-listing prices from True Markets market data (candles; no key), plus the per-group Real-Price snapshot.
import { candles, type Candle } from "../gateway/client.js";
import { AppError } from "../lib/http.js";
import { D, bps } from "../lib/money.js";
import { catalog, type Group, type Listing } from "./catalog.js";
import { marketStatus } from "./hours.js";
import { realPriceCheck, type Check } from "./realprice.js";

type Latest = { price: string; at: string; open24: string; spark: string[] };
const cache = new Map<string, { at: number; value: Promise<Latest | null> }>();
const lastGood = new Map<string, Latest>();

// Market data times out when hit with dozens of requests at once: keep a few in flight.
const MAX_IN_FLIGHT = 6;
let active = 0;
const waiting: (() => void)[] = [];
async function limited<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= MAX_IN_FLIGHT) await new Promise<void>((r) => waiting.push(r));
  active++;
  try { return await fn(); } finally { active--; waiting.shift()?.(); }
}

/** Last 24 h of hourly candles for one listing, cached 60 s. No trades → null. A failed fetch is never cached: it falls back to the last good price. */
export function latest(l: Listing): Promise<Latest | null> {
  const hit = cache.get(l.assetId);
  if (hit && Date.now() - hit.at < 60_000) return hit.value;
  // Stale-while-revalidate: some listings take seconds to answer, so serve the last good price and refresh behind it.
  const stale = lastGood.get(l.assetId);
  if (stale) { refresh(l); return Promise.resolve(stale); }
  return refresh(l);
}

function refresh(l: Listing): Promise<Latest | null> {
  const value = limited(() => candles(l.chain, l.address, "1d", "1h"))
    .then((cs) => {
      const v = cs.length ? { price: cs.at(-1)!.close, at: cs.at(-1)!.t, open24: cs[0].open, spark: cs.map((c) => c.close) } : null;
      if (v) lastGood.set(l.assetId, v);
      return v;
    })
    .catch(() => { cache.delete(l.assetId); return lastGood.get(l.assetId) ?? null; });
  cache.set(l.assetId, { at: Date.now(), value });
  return value;
}

export type Snapshot = {
  ticker: string; name: string; icon: string | null; tags: string[]; price: string; changePct: number;
  spark: string[]; check: Check; listingCount: number;
};

export async function snapshot(g: Group, preferChain = "solana"): Promise<Snapshot> {
  const priced = await Promise.all(g.listings.map(async (l) => ({ l, p: await latest(l) })));
  const check = realPriceCheck(
    priced.filter((x) => x.p).map(({ l, p }) => ({ assetId: l.assetId, symbol: l.symbol, chain: l.chain, price: p!.price, at: p!.at })),
    marketStatus().open, preferChain);
  const chosen = priced.find((x) => x.l.assetId === check.chosen)?.p;
  return {
    ticker: g.ticker, name: g.name, icon: g.icon, tags: g.tags, price: check.consensus,
    changePct: chosen ? bps(D(chosen.price), D(chosen.open24)) / 100 : 0,
    spark: chosen?.spark ?? [], check, listingCount: g.listings.length,
  };
}

export async function groupOf(ticker: string) {
  const g = (await catalog()).get(ticker.toUpperCase());
  if (!g) throw new AppError(404, "unknown_stock", "We couldn't find that stock.");
  return g;
}

const RANGES: Record<string, [string, string]> = { "1D": ["1d", "15m"], "1W": ["7d", "1h"], "1M": ["30d", "4h"], "1Y": ["365d", "1d"] };
const charts = new Map<string, { at: number; value: Promise<Pick<Candle, "t" | "close">[]> }>();
export function chart(l: Listing, range: string): Promise<Pick<Candle, "t" | "close">[]> {
  const [w, r] = RANGES[range] ?? RANGES["1D"];
  const key = `${l.assetId}:${w}`, hit = charts.get(key);
  if (hit && Date.now() - hit.at < 5 * 60_000) return hit.value;
  const value = limited(() => candles(l.chain, l.address, w, r))
    .then((cs) => cs.map(({ t, close }) => ({ t, close })))
    .catch(() => { charts.delete(key); return []; });
  charts.set(key, { at: Date.now(), value });
  return value;
}
