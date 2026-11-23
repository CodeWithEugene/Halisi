// S18 Portfolio (Live | Practice, never mixed), S19 Holding detail, S20 Activity.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { api, ApiError } from "../api";
import { useMe } from "../Layout";
import { CHAINS, money, shares, signedMoney, timeEAT, useApi, useLang, type Activity as ActivityT, type Portfolio as PortfolioT } from "../lib";
import { AllocationBar, Badge, Change, Empty, ErrorState, Loading, Logo } from "../ui";

function useMode() {
  const me = useMe();
  const [mode, setMode] = useState<"practice" | "live">(me.mode);
  return [mode, setMode] as const;
}

function ModeTabs({ mode, setMode }: { mode: string; setMode: (m: "practice" | "live") => void }) {
  const { t } = useLang();
  return (
    <div className="segmented on-band" role="group" aria-label={t("Which money", "Pesa ipi")}>
      <button type="button" aria-pressed={mode === "live"} onClick={() => setMode("live")}>{t("Live", "Halisi")}</button>
      <button type="button" aria-pressed={mode === "practice"} onClick={() => setMode("practice")}>{t("Practice", "Mazoezi")}</button>
    </div>
  );
}

export function Portfolio() {
  const { t } = useLang();
  const [mode, setMode] = useMode();
  const p = useApi<PortfolioT>(`/portfolio?mode=${mode}`);
  useEffect(() => { document.title = "Portfolio · Halisi"; }, []);
  const d = p.data;
  return (
    <div className="page">
      <header className="band on-indigo">
        <div className="band-top"><h1>{t("Portfolio", "Mali yangu")}</h1><ModeTabs mode={mode} setMode={setMode} /></div>
        <p className="band-label">{t("Total value", "Thamani yote")}</p>
        <p className="band-total num">{d ? money(d.total) : "…"}</p>
        {d && <dl className="band-stats">
          <div><dt>{t("Unrealized", "Haijapatikana")}</dt><dd className="num">{signedMoney(d.unrealized)}</dd></div>
          <div><dt>{t("Realized", "Imepatikana")}</dt><dd className="num">{signedMoney(d.realized)}</dd></div>
          <div><dt>{t("Cash", "Pesa taslimu")}</dt><dd className="num">{money(d.cash)}</dd></div>
        </dl>}
      </header>
      <div className="sheet-body split">
        <section className="card" aria-labelledby="h-title">
          <h2 id="h-title">{t("Holdings", "Mali")}</h2>
          {p.error ? <ErrorState error={p.error} onRetry={p.reload} /> : !d ? <Loading rows={4} /> : d.holdings.length === 0 ? (
            <Empty>{mode === "live" ? <>{t("No live holdings yet.", "Hakuna mali halisi bado.")} <Link to="/fund">{t("Add USDC to start", "Ongeza USDC kuanza")}</Link></> : <>{t("No practice holdings yet.", "Hakuna mali ya mazoezi bado.")} <Link to="/markets/SPY">{t("Try $1 of the S&P 500", "Jaribu $1 ya S&P 500")}</Link></>}</Empty>
          ) : <>
            <AllocationBar items={[...d.holdings.map((h) => ({ label: h.ticker, percent: (Number(h.value) / Number(d.total)) * 100 })), { label: t("Cash", "Pesa"), percent: (Number(d.cash) / Number(d.total)) * 100 }]} />
            <ul className="rows">{d.holdings.map((h) => (
              <li key={h.ticker}><Link className="stock-row" to={`/portfolio/${h.ticker}`}>
                <Logo ticker={h.ticker} icon={h.icon} />
                <span className="stock-name"><b>{h.name}</b><span className="muted">{shares(h.qty)} {h.ticker}</span></span>
                <span className="stock-price"><b className="num">{money(h.value)}</b>{h.pnl !== null ? <span className={Number(h.pnl) >= 0 ? "gain" : "loss"}>{signedMoney(h.pnl)}</span> : <Change value={h.changePct} />}</span>
              </Link></li>
            ))}</ul>
          </>}
        </section>
        <ActivityFeed compact />
      </div>
    </div>
  );
}

export function Holding() {
  const { ticker = "" } = useParams();
  const { t } = useLang();
  const me = useMe();
  const p = useApi<PortfolioT>(`/portfolio?mode=${me.mode}`);
  const a = useApi<ActivityT>("/activity");
  const h = p.data?.holdings.find((x) => x.ticker === ticker.toUpperCase());
  useEffect(() => { document.title = `${ticker.toUpperCase()} · Portfolio · Halisi`; }, [ticker]);
  const mine = a.data?.items.filter((i) => i.kind !== "deposit" && i.ticker === ticker.toUpperCase()) ?? [];
  return (
    <div className="page narrow">
      <Link className="back" to="/portfolio"><span aria-hidden="true">←</span> {t("Portfolio", "Mali yangu")}</Link>
      {p.error ? <ErrorState error={p.error} onRetry={p.reload} /> : !p.data ? <Loading rows={5} /> : !h ? (
        <Empty>{t("You don't hold this stock in this mode.", "Humiliki hisa hii katika hali hii.")} <Link to={`/markets/${ticker}`}>{t("View stock", "Tazama hisa")}</Link></Empty>
      ) : <>
        <header className="stock-head"><Logo ticker={h.ticker} icon={h.icon} /><div><h1>{h.name}</h1><p className="muted">{shares(h.qty)} {h.ticker}</p></div>{h.badge && <Badge badge={h.badge} />}</header>
        <dl className="pv-rows card">
          <div><dt>{t("Value", "Thamani")}</dt><dd className="num">{money(h.value)}</dd></div>
          <div><dt>{t("Price", "Bei")}</dt><dd className="num">{money(h.price)}</dd></div>
          {h.cost !== null && <div><dt>{t("Cost basis", "Gharama")}</dt><dd className="num">{money(h.cost)}</dd></div>}
          {h.pnl !== null && <div><dt>{t("Profit / loss", "Faida / hasara")}</dt><dd className={`num ${Number(h.pnl) >= 0 ? "gain" : "loss"}`}>{signedMoney(h.pnl)}</dd></div>}
        </dl>
        <section className="card"><h2>{t("Receipts", "Risiti")}</h2>
          {mine.length === 0 ? <Empty>{t("No receipts yet.", "Hakuna risiti bado.")}</Empty> : <ActivityRows items={mine} />}
        </section>
        <div className="flow-actions">
          <Link className="btn btn-primary" to={`/trade/${h.ticker}`}>{t("Buy more", "Nunua zaidi")}</Link>
          <Link className="btn btn-ghost" to={`/trade/${h.ticker}?side=sell`}>{t("Sell", "Uza")}</Link>
        </div>
      </>}
    </div>
  );
}

function ActivityRows({ items }: { items: ActivityT["items"] }) {
  const { t } = useLang();
  return (
    <ul className="rows">{items.map((i) => {
      const body = <>
        <span className="act-icon" aria-hidden="true">{i.kind === "deposit" ? "↓" : i.kind === "buy" ? "＋" : "−"}</span>
        <span><b>{i.kind === "deposit" ? t(`Deposit on ${CHAINS[i.chain] ?? i.chain}`, `Amana kwenye ${CHAINS[i.chain] ?? i.chain}`) : `${i.kind === "buy" ? t("Bought", "Ulinunua") : t("Sold", "Uliuza")} ${i.ticker}`}</b>
          <span className="muted small block">{timeEAT(i.at)}{"mode" in i && i.mode === "practice" ? ` · ${t("practice", "mazoezi")}` : ""} · {i.status}</span></span>
        <b className="num">{i.amountUsd ? money(i.amountUsd) : "—"}</b>
      </>;
      return <li key={i.id}>{i.kind !== "deposit" && i.publicId ? <Link className="act-row" to={`/receipts/${i.publicId}`}>{body}</Link>
        : i.kind === "deposit" ? <a className="act-row" href={`https://solscan.io/tx/${i.txHash}`} target="_blank" rel="noopener noreferrer">{body}</a>
        : <div className="act-row">{body}</div>}</li>;
    })}</ul>
  );
}

const FILTERS = ["all", "buys", "sells", "deposits", "practice"] as const;
export function ActivityFeed({ compact }: { compact?: boolean }) {
  const { t } = useLang();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const first = useApi<ActivityT>(`/activity?filter=${filter}`);
  const [more, setMore] = useState<ActivityT["items"]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  useEffect(() => { setMore([]); setCursor(first.data?.nextCursor ?? null); }, [first.data]);
  const labels = { all: t("All", "Zote"), buys: t("Buys", "Manunuzi"), sells: t("Sells", "Mauzo"), deposits: t("Deposits", "Amana"), practice: t("Practice", "Mazoezi") };
  async function loadMore() {
    try { const r = await api<ActivityT>(`/activity?filter=${filter}&cursor=${encodeURIComponent(cursor!)}`); setMore((m) => [...m, ...r.items]); setCursor(r.nextCursor); }
    catch (e) { setError(e as ApiError); }
  }
  const items = [...(first.data?.items ?? []), ...more];
  return (
    <section className={compact ? "card" : ""} aria-labelledby="act-title">
      {compact ? <h2 id="act-title">{t("Activity", "Shughuli")}</h2> : <h1 id="act-title">{t("Activity", "Shughuli")}</h1>}
      <div className="chips" role="group" aria-label={t("Filter", "Chuja")}>
        {FILTERS.map((f) => <button key={f} type="button" className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>{labels[f]}</button>)}
      </div>
      {first.error ? <ErrorState error={first.error} onRetry={first.reload} /> : !first.data ? <Loading rows={4} /> : items.length === 0 ? (
        <Empty>{t("Nothing here yet.", "Hakuna kitu hapa bado.")}</Empty>
      ) : <ActivityRows items={items} />}
      {error && <ErrorState error={error} />}
      {cursor && <button type="button" className="btn btn-ghost btn-block" onClick={loadMore}>{t("Show more", "Onyesha zaidi")}</button>}
    </section>
  );
}

export function ActivityPage() {
  useEffect(() => { document.title = "Activity · Halisi"; }, []);
  return <div className="page narrow"><ActivityFeed /></div>;
}
