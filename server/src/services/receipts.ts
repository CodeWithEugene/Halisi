// Halisi Receipt: proof of the price you got (pure maths, solution-architecture §5.3). Receipts hold no personal data.
import { Big, D, bps, price, qty as fmtQty, usd } from "../lib/money.js";
import { chainName, type PricedListing } from "../market/realprice.js";

const ROUTES: Record<string, string> = {
  best_price: "Best price after fees across True Markets' order book and on-chain markets.",
  only_venue: "The only venue open to you for this stock.",
  cefi_no_market: "True Markets' order book couldn't price it, so it went on-chain.",
  cefi_unavailable: "True Markets' order book was busy, so it went on-chain.",
  defi_unavailable: "On-chain markets couldn't price it, so it used True Markets' order book.",
  no_market: "Neither venue could price it, so it used the listing you chose.",
  limit_order: "A limit order on True Markets' order book.",
};
const EXPLORERS: Record<string, string> = { solana: "https://solscan.io/tx/", base: "https://basescan.org/tx/" };

export type ReceiptInput = {
  publicId: string; mode: "demo" | "live"; side: "buy" | "sell"; ticker: string; name: string;
  listing: { symbol: string; chain: string }; qty: string; notional: string; fee: string; reference: string;
  snapshot: PricedListing[]; routeReason?: string | null; txHash?: string | null; explorerUrl?: string | null;
  at: string; estimated?: boolean;
  referenceFrom: "gateway" | "quote"; quotedAt: string; // gateway price is often null on real fills, so we fall back to the quote
};

// A fee under a cent shows its real size (True Markets charged $0.005 on a $1 buy), never "$0.00".
const feeText = (f: Big) => (f.gt(0) && f.lt("0.01") ? f.round(4, Big.roundUp).toFixed(4).replace(/0+$/, "") : usd(f));

// A listing price older than this is not compared (market data feeds can stop for hours).
const STALE_MS = 2 * 60 * 60_000;

export function computeReceipt(r: ReceiptInput) {
  const q = D(r.qty), notional = D(r.notional), ref = D(r.reference);
  const fill = q.gt(0) ? notional.div(q) : D(0);
  // Positive slippage = worse for you.
  const slippageBps = r.side === "buy" ? bps(fill, ref) : -bps(fill, ref);
  const stale = (l: PricedListing) => !!l.at && Date.parse(r.at) - Date.parse(l.at) > STALE_MS;
  const prices = r.snapshot.filter((l) => !stale(l)).map((l) => D(l.price)).filter((p) => p.gt(0));
  const worst = prices.length ? (r.side === "buy" ? prices.reduce((a, b) => (a.gt(b) ? a : b)) : prices.reduce((a, b) => (a.lt(b) ? a : b))) : fill;
  const saved = r.side === "buy" ? worst.minus(fill).times(q) : fill.minus(worst).times(q);
  return {
    publicId: r.publicId, mode: r.mode, side: r.side, ticker: r.ticker, name: r.name, estimated: !!r.estimated,
    qty: fmtQty(q), amountUsd: usd(notional), fee: feeText(D(r.fee)), fill: price(fill), reference: price(ref), slippageBps,
    listing: { ...r.listing, chainName: chainName(r.listing.chain) },
    route: r.mode === "demo"
      ? r.estimated ? "Demo: estimated from live market prices for this listing; no order was placed."
        : "Demo: priced from a real True Markets quote for this listing; no order was placed."
      : ROUTES[r.routeReason ?? ""] ?? "Routed by True Markets.",
    listings: r.snapshot.map((l) => ({ symbol: l.symbol, chain: chainName(l.chain), price: price(D(l.price)), priceAt: l.at ?? null, stale: stale(l) })),
    referenceFrom: r.referenceFrom, quotedAt: r.quotedAt,
    savedVsWorst: usd(saved.gt(0) ? saved : D(0)),
    at: r.at,
    txUrl: r.explorerUrl ?? (r.txHash && EXPLORERS[r.listing.chain] ? EXPLORERS[r.listing.chain] + r.txHash : null),
  };
}
export type Receipt = ReturnType<typeof computeReceipt>;
