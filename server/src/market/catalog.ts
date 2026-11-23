// Stock catalog: True Markets listings grouped by underlying company (one group per ticker, many chains).
import { listStockAssets, type TmAsset } from "../gateway/client.js";

export type Listing = { assetId: string; symbol: string; chain: string; address: string; issuer: string };
export type Group = { ticker: string; name: string; icon: string | null; listings: Listing[]; tags: string[] };

// Curated groups shown in Markets (bounded so pricing stays a few dozen calls). Tags drive the filter chips.
// shortcut: hand-picked list; widen once prices come from a batch endpoint.
const CURATED: Record<string, string[]> = {
  SPY: ["etf", "kenya"], QQQ: ["etf", "kenya"], SLV: ["etf"], SGOV: ["etf"], SOXX: ["etf"], XLK: ["etf"], GLD: ["etf"],
  AAPL: ["tech", "kenya"], NVDA: ["tech", "kenya"], MSFT: ["tech"], GOOGL: ["tech", "kenya"], AMZN: ["tech", "kenya"],
  META: ["tech"], TSLA: ["tech", "kenya"], AMD: ["tech"], AVGO: ["tech"], NFLX: ["tech"], PLTR: ["tech"], MU: ["tech"],
  ORCL: ["tech"], COIN: ["kenya"], MSTR: [], CRCL: [], HOOD: [], GME: [], COST: [], LLY: [], XOM: [], SNDK: ["tech"], SPCX: [],
};
export const ETF_TICKERS = new Set(Object.entries(CURATED).filter(([, t]) => t.includes("etf")).map(([k]) => k));

/** AAPLX (Solana xStocks) → AAPL, AAPLC (Base, Coinbase) → AAPL, NVDAon → NVDA; Robinhood chain symbols are already plain. */
export function tickerOf(a: Pick<TmAsset, "symbol" | "chain">) {
  if (a.symbol.endsWith("on") && a.symbol.length > 2) return a.symbol.slice(0, -2);
  if (a.chain === "solana" && a.symbol.endsWith("X")) return a.symbol.slice(0, -1);
  if (a.chain === "base" && a.symbol.endsWith("C")) return a.symbol.slice(0, -1);
  return a.symbol;
}

export function groupAssets(assets: TmAsset[]): Map<string, Group> {
  const groups = new Map<string, Group>();
  for (const a of assets) {
    if (a.venue !== "defi" || !a.chain || !a.address || !a.tradeable || a.status !== "active" || !a.order_types.includes("market")) continue;
    const ticker = tickerOf(a);
    const g = groups.get(ticker) ?? { ticker, name: a.name, icon: a.icon ?? null, listings: [], tags: CURATED[ticker] ?? [] };
    // Issuers name things differently ("SP500" vs "SPDR S&P 500 ETF Trust"): Robinhood's full names read best.
    if (a.chain === "robinhood") { g.name = a.name; g.icon = a.icon ?? g.icon; }
    g.listings.push({ assetId: a.id, symbol: a.symbol, chain: a.chain, address: a.address, issuer: a.issuer ?? "" });
    groups.set(ticker, g);
  }
  return groups;
}

let cache: { at: number; groups: Map<string, Group> } | undefined;
export async function catalog() {
  if (!cache || Date.now() - cache.at > 10 * 60_000) cache = { at: Date.now(), groups: groupAssets(await listStockAssets()) };
  return cache.groups;
}
export const curatedTickers = () => Object.keys(CURATED);
export function resetCatalogCache() { cache = undefined; }
