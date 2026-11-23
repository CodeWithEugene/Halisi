// Practice balances: sums over practice_ledger plus the starting credit. Never mixed with live money.
import { db } from "../db/client.js";
import { env } from "../env.js";
import { Big, D } from "../lib/money.js";

export async function practiceCash(userId: string) {
  const { rows } = await db.query<{ s: string | null }>("select sum(usdc_delta) s from practice_ledger where user_id = $1", [userId]);
  return D(env.PRACTICE_START_USD).plus(rows[0].s ?? 0);
}

export async function practiceHolding(userId: string, ticker: string) {
  const { rows } = await db.query<{ s: string | null }>("select sum(qty) s from practice_ledger where user_id = $1 and ticker = $2", [userId, ticker]);
  return D(rows[0].s ?? 0);
}

export type Position = { ticker: string; qty: string; cost: string; realized: string; assetIds: string[] };

/** Average-cost positions from the ledger, oldest first (pure over rows so it is testable). */
export function positions(rows: { ticker: string; asset_id: string; qty: string; usdc_delta: string }[]): Position[] {
  const by = new Map<string, { qty: Big; cost: Big; realized: Big; assets: Set<string> }>();
  for (const r of rows) {
    const p = by.get(r.ticker) ?? { qty: D(0), cost: D(0), realized: D(0), assets: new Set<string>() };
    const q = D(r.qty), cash = D(r.usdc_delta);
    if (q.gt(0)) { p.qty = p.qty.plus(q); p.cost = p.cost.minus(cash); }
    else if (p.qty.gt(0)) {
      const share = q.abs().div(p.qty), costOut = p.cost.times(share);
      p.realized = p.realized.plus(cash.minus(costOut));
      p.cost = p.cost.minus(costOut); p.qty = p.qty.plus(q);
    }
    p.assets.add(r.asset_id);
    by.set(r.ticker, p);
  }
  return [...by].map(([ticker, p]) => ({ ticker, qty: p.qty.toString(), cost: p.cost.toFixed(2), realized: p.realized.toFixed(2), assetIds: [...p.assets] }));
}

export async function practicePositions(userId: string) {
  const { rows } = await db.query<{ ticker: string; asset_id: string; qty: string; usdc_delta: string }>(
    "select ticker, asset_id, qty::text, usdc_delta::text from practice_ledger where user_id = $1 order by id", [userId]);
  return positions(rows);
}
