// Runs in code AFTER the model: the client only ever sees guarded plans (solution-architecture §5.5).
import { Big, D, usd } from "../lib/money.js";
import type { Badge } from "../market/realprice.js";

export type RawPlan = {
  language: "en" | "sw"; summary: string; horizon: string; risk_level: "low" | "medium" | "high";
  first_amount_usd: number; monthly_amount_usd: number | null;
  allocations: { ticker: string; percent: number; rationale: string }[]; risks: string[];
};
export type Universe = Map<string, { name: string; badge: Badge }>;

const DISCLAIMER = {
  en: "Mshauri explains options; it is education, not financial advice. Tokenized stocks aren't shares, prices move, and you can lose money. You approve every trade yourself.",
  sw: "Mshauri anaeleza chaguo; ni elimu, si ushauri wa kifedha. Hisa za kidijitali si hisa halisi, bei hubadilika, na unaweza kupoteza pesa. Wewe ndiye unayeidhinisha kila biashara.",
};
export const PLAN_MINUTES = 10;

export function guard(raw: RawPlan, o: { universe: Universe; capUsd: string; cashUsd: Big; now?: Date }) {
  // 1. Allowlist only, never a listing whose prices disagree (🔴), one row per ticker.
  const seen = new Set<string>();
  const kept = raw.allocations
    .map((a) => ({ ...a, ticker: a.ticker.trim().toUpperCase() }))
    .filter((a) => {
      const u = o.universe.get(a.ticker);
      if (!u || u.badge === "differ" || seen.has(a.ticker) || !(a.percent > 0)) return false;
      seen.add(a.ticker); return true;
    })
    .slice(0, 6);
  if (!kept.length) return null;

  // 2. Whole percentages summing to exactly 100 (remainder on the largest).
  const total = kept.reduce((s, a) => s + a.percent, 0);
  const pct = kept.map((a) => Math.max(1, Math.floor((a.percent / total) * 100)));
  const largest = pct.indexOf(Math.max(...pct));
  pct[largest] += 100 - pct.reduce((s, p) => s + p, 0);

  // 3. Amounts: never above the cash on hand; each order card under the per-trade cap; drop cards under $1.
  let first = D(Number.isFinite(raw.first_amount_usd) && raw.first_amount_usd > 0 ? raw.first_amount_usd.toFixed(2) : "10");
  if (first.gt(o.cashUsd)) first = o.cashUsd;
  const allocations = kept.map((a, i) => ({ ticker: a.ticker, name: o.universe.get(a.ticker)!.name, badge: o.universe.get(a.ticker)!.badge, percent: pct[i], rationale: a.rationale.slice(0, 200) }));
  const orders = allocations
    .map((a) => {
      let amt = first.times(a.percent).div(100);
      if (amt.gt(o.capUsd)) amt = D(o.capUsd);
      return { ticker: a.ticker, name: a.name, badge: a.badge, amountUsd: usd(amt) };
    })
    .filter((x) => D(x.amountUsd).gte(1));

  const lang = raw.language === "sw" ? "sw" : "en";
  return {
    language: lang, summary: raw.summary.slice(0, 600), horizon: raw.horizon.slice(0, 80), riskLevel: raw.risk_level,
    monthlyAmountUsd: raw.monthly_amount_usd && raw.monthly_amount_usd > 0 ? usd(D(raw.monthly_amount_usd.toFixed(2))) : null,
    allocations, orders, risks: raw.risks.slice(0, 5).map((r) => r.slice(0, 200)), disclaimer: DISCLAIMER[lang],
    expiresAt: new Date((o.now ?? new Date()).getTime() + PLAN_MINUTES * 60_000).toISOString(),
  };
}
export type Plan = NonNullable<ReturnType<typeof guard>>;
