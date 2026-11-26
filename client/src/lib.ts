// Small shared helpers: data hook, formatting, language. Money arrives as decimal strings; Number is display-only.
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { api, ApiError } from "./api";

/** GET with loading / error / reload. A 401 sends the user to sign in again. */
export function useApi<T>(path: string | null, poll?: number) {
  const [state, set] = useState<{ data?: T; error?: ApiError; loading: boolean }>({ loading: !!path });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => {
    if (!path) return;
    let live = true;
    set((s) => ({ ...s, loading: true }));
    api<T>(path).then(
      (data) => live && set({ data, loading: false }),
      (error: ApiError) => {
        if (!live) return;
        if (error.status === 401) { location.assign("/app/login?expired=1"); return; }
        set((s) => ({ data: s.data, error, loading: false }));
      });
    return () => { live = false; };
  }, [path, tick]);
  useEffect(() => {
    if (!poll || !path) return;
    const id = setInterval(reload, poll);
    return () => clearInterval(id);
  }, [poll, path, reload]);
  return { ...state, reload };
}

// ---- Language: English by default, Kiswahili toggle; t(en, sw) keeps both strings side by side. ----
export type Lang = "en" | "sw";
const listeners = new Set<() => void>();
let lang: Lang = (() => { try { return localStorage.getItem("lang") === "sw" ? "sw" : "en"; } catch { return "en"; } })();
export function setLang(l: Lang) {
  lang = l;
  try { localStorage.setItem("lang", l); } catch {}
  document.documentElement.lang = l;
  listeners.forEach((f) => f());
}
export function useLang() {
  const l = useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, () => lang);
  return { lang: l, t: (en: string, sw: string) => (l === "sw" ? sw : en) };
}
document.documentElement.lang = lang;

// ---- Formatting ----
// shortcut: fixed KSh hint rate; read a live FX rate if the hint ever drives money (it never does: trades are in USD).
export const KES_PER_USD = 129;
const usdFmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const money = (s: string | number | null | undefined) => usdFmt.format(Number(s ?? 0));
export const kes = (usd: string | number) => `KSh ${Math.round(Number(usd) * KES_PER_USD).toLocaleString("en-KE")}`;
export const shares = (s: string) => { const n = Number(s); return n >= 1 ? n.toFixed(4).replace(/\.?0+$/, "") : n.toPrecision(3); };
export const pct = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(2)}%`;
export const signedMoney = (s: string | number) => `${Number(s) >= 0 ? "+" : "−"}${money(Math.abs(Number(s)))}`;
const eat = new Intl.DateTimeFormat("en-KE", { timeZone: "Africa/Nairobi", dateStyle: "medium", timeStyle: "short" });
export const timeEAT = (iso: string) => `${eat.format(new Date(iso))} EAT`;
export const isAmount = (s: string) => /^\d{1,9}(\.\d{1,2})?$/.test(s);

export function marketLine(status: { open: boolean; nextChange: string }, t: (en: string, sw: string) => string) {
  const ms = Date.parse(status.nextChange) - Date.now();
  const h = Math.floor(ms / 3_600_000), m = Math.max(0, Math.round((ms % 3_600_000) / 60_000));
  const when = new Intl.DateTimeFormat("en-KE", { timeZone: "Africa/Nairobi", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(status.nextChange));
  const dur = h >= 24 ? when : `${h} h ${m} m (${when.split(" ").at(-1)} EAT)`;
  return status.open
    ? t(`U.S. market open · closes in ${dur}`, `Soko la Marekani liko wazi · linafunga baada ya ${dur}`)
    : t(`U.S. market opens in ${dur}`, `Soko la Marekani litafunguliwa baada ya ${dur}`);
}

// ---- Shared API types (mirror server responses) ----
export type Badge = "real" | "check" | "differ" | "closed";
export type CheckedListing = { assetId: string; symbol: string; chain: string; price: string; deviationBps: number; outlier: boolean };
export type Stock = {
  ticker: string; name: string; icon: string | null; tags: string[]; price: string; changePct: number; spark: string[]; listingCount: number;
  check: { consensus: string; badge: Badge; maxDeviationBps: number; listings: CheckedListing[]; chosen: string | null; reason: string };
};
export type MarketStatus = { open: boolean; nextChange: string };
export type Receipt = {
  publicId: string; mode: "demo" | "live"; side: "buy" | "sell"; ticker: string; name: string; estimated: boolean; qty: string; amountUsd: string;
  fee: string; fill: string; reference: string; slippageBps: number; listing: { symbol: string; chain: string; chainName: string }; route: string;
  listings: { symbol: string; chain: string; price: string; stale?: boolean }[]; savedVsWorst: string; at: string; txUrl: string | null;
  referenceFrom?: "gateway" | "quote"; quotedAt?: string; // absent on receipts stored before 26 Nov
};
export type Holding = { ticker: string; name: string; icon: string | null; qty: string; price: string; value: string; cost: string | null; pnl: string | null; changePct: number; badge: Badge | null };
export type Portfolio = { mode: "demo" | "live"; cash: string; total: string; invested: string; unrealized: string; realized: string; today: string; holdings: Holding[] };
export type Activity = { items: ({ kind: "buy" | "sell"; id: string; publicId: string | null; mode: string; ticker: string; status: string; amountUsd: string | null; qty: string | null; at: string } | { kind: "deposit"; id: string; amountUsd: string; chain: string; txHash: string; at: string; status: string })[]; nextCursor: string | null };
export const CHAINS: Record<string, string> = { solana: "Solana", base: "Base", robinhood: "Robinhood chain" };
