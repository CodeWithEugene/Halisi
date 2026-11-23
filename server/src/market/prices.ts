// Per-listing prices from True Markets market data (candles; no key), plus the per-group Real-Price snapshot.
import { candles, type Candle } from "../gateway/client.js";
import { AppError } from "../lib/http.js";
import { D, bps } from "../lib/money.js";
import { catalog, type Group, type Listing } from "./catalog.js";
import { marketStatus } from "./hours.js";
import { realPriceCheck, type Check } from "./realprice.js";

type Latest = { price: string; open24: string; spark: string[] };
const cache = new Map<string, { at: number; value: Promise<Latest | null> }>();

/** Last 24 h of hourly candles for one listing, cached 60 s. A listing with no trades gives null (not an error). */
export function latest(l: Listing): Promise<Latest | null> {
  const hit = cache.get(l.assetId);
  if (hit && Date.now() - hit.at < 60_000) return hit.value;
  const value = candles(l.chain, l.address, "1d", "1h")
    .then((cs) => (cs.length ? { price: cs.at(-1)!.close, open24: cs[0].open, spark: cs.map((c) => c.close) } : null))
    .catch(() => null);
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
    priced.filter((x) => x.p).map(({ l, p }) => ({ assetId: l.assetId, symbol: l.symbol, chain: l.chain, price: p!.price })),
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
export async function chart(l: Listing, range: string): Promise<Pick<Candle, "t" | "close">[]> {
  const [w, r] = RANGES[range] ?? RANGES["1D"];
  return (await candles(l.chain, l.address, w, r).catch(() => [])).map(({ t, close }) => ({ t, close }));
}
