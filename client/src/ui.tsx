// UI kit from UI/README.md §5: badges, rows, charts, states, copy, QR, dialog, allocation bar.
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { encode } from "uqr";
import type { ApiError } from "./api";
import { type Badge as BadgeT, money, pct, type Stock, useLang } from "./lib";

export function Badge({ badge }: { badge: BadgeT }) {
  const { t } = useLang();
  const label = { real: t("Real price", "Bei halisi"), check: t("Check price", "Kagua bei"), differ: t("Prices differ", "Bei zinatofautiana"), closed: t("Market closed", "Soko limefungwa") }[badge];
  const icon = { real: "✓", check: "!", differ: "✕", closed: "⏸" }[badge];
  return <span className={`badge badge-${badge}`}><span aria-hidden="true">{icon}</span> {label}</span>;
}

export function Change({ value }: { value: number }) {
  const { t } = useLang();
  const up = value >= 0;
  return (
    <span className={up ? "gain" : "loss"} aria-label={`${up ? t("up", "juu") : t("down", "chini")} ${Math.abs(value).toFixed(2)} ${t("percent", "asilimia")}`}>
      <span aria-hidden="true">{up ? "▲" : "▼"} {pct(value)}</span>
    </span>
  );
}

export function ModeChip({ mode }: { mode: "practice" | "live" }) {
  const { t } = useLang();
  return <span className={`mode-chip mode-${mode}`}>{mode === "live" ? t("Live", "Halisi") : t("Practice", "Mazoezi")}</span>;
}

export function Logo({ ticker, icon }: { ticker: string; icon: string | null }) {
  const [broken, setBroken] = useState(false);
  return icon && !broken
    ? <img className="logo" src={icon} alt="" width="40" height="40" loading="lazy" onError={() => setBroken(true)} />
    : <span className="logo logo-fallback" aria-hidden="true">{ticker.slice(0, 2)}</span>;
}

/** Line only, no fill (brand: flat, no gradients). */
export function Line({ values, width = 96, height = 32, label }: { values: number[]; width?: number; height?: number; label?: string }) {
  if (values.length < 2) return null;
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * width).toFixed(1)},${(height - 2 - ((v - min) / span) * (height - 4)).toFixed(1)}`).join(" ");
  const up = values.at(-1)! >= values[0];
  return (
    <svg className={`line ${up ? "gain" : "loss"}`} viewBox={`0 0 ${width} ${height}`} width={width} height={height} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} preserveAspectRatio="none">
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

export function StockRow({ s }: { s: Stock }) {
  return (
    <li>
      <Link className="stock-row" to={`/markets/${s.ticker}`}>
        <Logo ticker={s.ticker} icon={s.icon} />
        <span className="stock-name"><b>{s.name}</b><span className="muted">{s.ticker} · {s.listingCount} {s.listingCount === 1 ? "listing" : "listings"}</span></span>
        <span className="stock-price"><b className="num">{money(s.price)}</b><Change value={s.changePct} /></span>
        <Badge badge={s.check.badge} />
      </Link>
    </li>
  );
}

export function Loading({ label = "Loading", rows = 3 }: { label?: string; rows?: number }) {
  return <div className="skeleton" aria-busy="true" aria-label={label}>{Array.from({ length: rows }, (_, i) => <span key={i} />)}</div>;
}

export function ErrorState({ error, onRetry }: { error: ApiError; onRetry?: () => void }) {
  const { t } = useLang();
  return (
    <div className="notice error" role="alert">
      {error.code === "rate_limited" ? t("Slow down a little. Try again in a minute.", "Punguza kasi kidogo. Jaribu tena baada ya dakika moja.") : error.message}
      {error.requestId && <span className="ref">{t("Error code", "Nambari ya hitilafu")}: <span className="mono">{error.requestId}</span></span>}
      {onRetry && <button type="button" className="btn btn-ghost btn-small" onClick={onRetry}>{t("Try again", "Jaribu tena")}</button>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

/** Copy button with its own live status bubble (outside the button so it is announced). */
export function CopyButton({ text, label, children }: { text: string; label: string; children?: ReactNode }) {
  const { t } = useLang();
  const [msg, setMsg] = useState("");
  const timer = useRef<number>(undefined);
  async function copy() {
    clearTimeout(timer.current);
    try { await navigator.clipboard.writeText(text); setMsg(t("Copied", "Imenakiliwa")); }
    catch { setMsg(t("Copy failed", "Imeshindwa kunakili")); }
    timer.current = window.setTimeout(() => setMsg(""), 2000);
  }
  return (
    <span className="copy">
      <button type="button" className="btn btn-ghost btn-small" aria-label={children ? undefined : label} onClick={copy}>{children ?? t("Copy", "Nakili")}</button>
      <span className="tip" role="status">{msg}</span>
    </span>
  );
}

export function QR({ text, label }: { text: string; label: string }) {
  const { data, size } = encode(text, { ecc: "M", border: 2 });
  let d = "";
  data.forEach((row, y) => row.forEach((on, x) => { if (on) d += `M${x} ${y}h1v1h-1z`; }));
  return (
    <svg className="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#fff" /><path d={d} fill="#121218" />
    </svg>
  );
}

/** Modal sheet: showModal for focus trap + Esc, closedby="any" for light dismiss (with a click fallback for Safari). */
export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => {
    const d = ref.current!;
    const onClick = (e: MouseEvent) => {
      if ("closedBy" in HTMLDialogElement.prototype || e.target !== d) return;
      const r = d.getBoundingClientRect();
      if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) d.close();
    };
    d.addEventListener("click", onClick);
    return () => d.removeEventListener("click", onClick);
  }, []);
  return (
    <dialog ref={ref} className="sheet" aria-labelledby={id} onClose={onClose} {...({ closedby: "any" } as object)}>
      <div className="sheet-head"><h2 id={id}>{title}</h2><button type="button" className="icon-btn" aria-label="Close" onClick={() => ref.current!.close()}>✕</button></div>
      {open && children}
    </dialog>
  );
}

const SEGMENT = ["var(--indigo)", "var(--lime)", "var(--ink-soft)", "var(--gain)", "var(--warn)", "var(--muted)"];
export function AllocationBar({ items }: { items: { label: string; percent: number }[] }) {
  return (
    <figure className="alloc">
      <div className="alloc-bar" aria-hidden="true">{items.map((a, i) => <span key={a.label} style={{ flexGrow: a.percent, background: SEGMENT[i % SEGMENT.length] }} />)}</div>
      <figcaption><ul className="alloc-legend">{items.map((a, i) => <li key={a.label}><span className="dot" style={{ background: SEGMENT[i % SEGMENT.length] }} aria-hidden="true" />{a.label} <b className="num">{a.percent.toFixed(0)}%</b></li>)}</ul></figcaption>
    </figure>
  );
}

export const FingerprintIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M12 11v3a8 8 0 0 1-1.5 4.5M8.5 7.5A5 5 0 0 1 17 11v2a12 12 0 0 1-.6 3.8M7 11a5 5 0 0 1 .4-2M7 14.5a9 9 0 0 1-.3 2.5M5 6.5A8 8 0 0 1 19.5 9M4 10.5V12a11 11 0 0 1-.4 3M14.5 20a15 15 0 0 0 1-3" />
  </svg>
);
