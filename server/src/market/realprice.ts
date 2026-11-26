// The Real-Price Check: compare one stock's listings across chains (pure; solution-architecture §5.4).
import { Big, D, bps } from "../lib/money.js";

export type Badge = "real" | "check" | "differ" | "closed";
export type PricedListing = { assetId: string; symbol: string; chain: string; price: string; at?: string }; // at: time of that price
export type CheckedListing = PricedListing & { deviationBps: number; outlier: boolean };
export type Check = {
  consensus: string; badge: Badge; maxDeviationBps: number; listings: CheckedListing[];
  chosen: string | null; reason: string;
};

const OUTLIER_BPS = 1000; // >10% from the median is a broken print, not a price
const median = (xs: Big[]) => {
  const s = [...xs].sort((a, b) => a.cmp(b));
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : s[m - 1].plus(s[m]).div(2);
};
const CHAIN_NAME: Record<string, string> = { solana: "Solana", base: "Base", robinhood: "Robinhood chain" };
export const chainName = (c: string) => CHAIN_NAME[c] ?? c;

export function realPriceCheck(listings: PricedListing[], marketOpen: boolean, preferChain = "solana"): Check {
  const priced = listings.filter((l) => D(l.price).gt(0));
  if (!priced.length) return { consensus: "0", badge: "check", maxDeviationBps: 0, listings: [], chosen: null, reason: "No live price right now." };
  const mid = median(priced.map((l) => D(l.price)));
  const kept = priced.filter((l) => Math.abs(bps(D(l.price), mid)) <= OUTLIER_BPS);
  // Two listings >10% apart: no way to tell which print is broken, so no price.
  if (!kept.length) return { consensus: "0", badge: "differ", maxDeviationBps: 0, listings: [], chosen: null, reason: "Its listings disagree by more than 10%, so there's no reliable price right now." };
  const consensus = median(kept.map((l) => D(l.price)));
  const checked = priced.map((l) => {
    const deviationBps = bps(D(l.price), consensus);
    return { ...l, deviationBps, outlier: Math.abs(bps(D(l.price), mid)) > OUTLIER_BPS };
  });
  const maxDeviationBps = Math.max(...checked.filter((l) => !l.outlier).map((l) => Math.abs(l.deviationBps)));
  let badge: Badge = kept.length < 2 ? "check" : maxDeviationBps <= 50 ? "real" : maxDeviationBps <= 200 ? "check" : "differ";
  if (!marketOpen && badge === "real") badge = "closed";

  // Closest to consensus wins; within 5 bps, prefer the chain the user's USDC is on (no bridge).
  const candidates = checked.filter((l) => !l.outlier).sort((a, b) => Math.abs(a.deviationBps) - Math.abs(b.deviationBps));
  const best = candidates[0];
  const pick = candidates.find((l) => l.chain === preferChain && Math.abs(l.deviationBps) - Math.abs(best.deviationBps) <= 5) ?? best;
  const reason = candidates.length === 1
    ? `Only listing with a reliable price (${chainName(pick.chain)}).`
    : pick === best
      ? `Closest to the real price: ${Math.abs(pick.deviationBps)} bps from consensus.`
      : `As close as the best (${Math.abs(pick.deviationBps)} bps) and on ${chainName(pick.chain)}, where your USDC is.`;
  return { consensus: consensus.toFixed(4), badge, maxDeviationBps, listings: checked, chosen: pick.assetId, reason };
}
