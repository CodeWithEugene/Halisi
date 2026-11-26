// Countries True Markets refuses stock trades from (GET /v1/gateway/assets/restrictions), cached 1 h.
import { restrictions, type TmRestriction } from "../gateway/client.js";

const FALLBACK = new Set(["US", "GB"]); // used only until the first successful fetch
let cache: { at: number; value: Set<string> } | undefined;

/** Stocks are blocked by the `asset_class: stock` rule; we also honour `venue: cefi`, since True Markets may route a stock order to its order book. */
export function stockBlockedFrom(rules: TmRestriction[]) {
  return new Set(rules.filter((r) => r.asset_class === "stock" || r.venue === "cefi").flatMap((r) => r.countries.map((c) => c.code.toUpperCase())));
}

export async function blockedCountries(): Promise<Set<string>> {
  if (cache && Date.now() - cache.at < 3_600_000) return cache.value;
  try {
    cache = { at: Date.now(), value: stockBlockedFrom(await restrictions()) };
  } catch {
    if (!cache) return FALLBACK; // retry on the next request
  }
  return cache.value;
}

export async function isBlocked(country: string | null) {
  return !!country && (await blockedCountries()).has(country);
}
