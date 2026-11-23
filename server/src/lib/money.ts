// Decimal-string money maths (never Number for amounts). Number is only for display-side ratios like bps.
import Big from "big.js";

export const D = (v: string | number | Big) => new Big(v);
export const usd = (v: Big) => v.round(2, Big.roundHalfEven).toFixed(2);
export const qty = (v: Big) => v.round(8, Big.roundDown).toFixed(8).replace(/\.?0+$/, "") || "0";
export const price = (v: Big) => v.round(4, Big.roundHalfEven).toFixed(4);
/** (a − b) / b in basis points, rounded to 1 dp. */
export const bps = (a: Big, b: Big) => (b.eq(0) ? 0 : Number(a.minus(b).div(b).times(10_000).toFixed(1)));
export const isAmount = (s: string) => /^\d{1,9}(\.\d{1,8})?$/.test(s);
export { Big };
