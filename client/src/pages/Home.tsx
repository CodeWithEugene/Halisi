// S07 Home (+ S05 "Wallet ready" after sign-up): header band with totals and quick actions, then holdings, real-price watch, receipts.
import { useEffect } from "react";
import { Link, useSearchParams } from "react-router";
import { useMe } from "../Layout";
import { marketLine, money, shares, signedMoney, timeEAT, useApi, useLang, type Activity, type MarketStatus, type Portfolio, type Stock } from "../lib";
import { CopyButton, Empty, ErrorState, Loading, Logo, StockRow } from "../ui";

const WATCH = ["SPY", "AAPL", "NVDA", "TSLA"];

export function Home() {
  const me = useMe();
  const { t } = useLang();
  const [q, setQ] = useSearchParams();
  const port = useApi<Portfolio>(`/portfolio?mode=${me.mode}`);
  const markets = useApi<{ stocks: Stock[]; status: MarketStatus }>("/markets", 60_000);
  const act = useApi<Activity>("/activity");
  useEffect(() => { document.title = "Home · Halisi"; }, []);
  const receipts = act.data?.items.filter((i) => i.kind !== "deposit" && i.publicId).slice(0, 2) ?? [];
  const welcome = q.get("welcome") === "1";

  return (
    <div className="page">
      <section className="band on-indigo" aria-labelledby="home-title">
        <div className="band-top">
          <span className="avatar" aria-hidden="true">{(me.displayName ?? "H").slice(0, 1).toUpperCase()}</span>
          <h1 id="home-title">Karibu{me.displayName ? `, ${me.displayName}` : ""}</h1>
        </div>
        <p className="band-label">{t("Total value", "Thamani yote")}</p>
        <p className="band-total num">{port.data ? money(port.data.total) : "…"}</p>
        {port.data && <p className="band-sub">{signedMoney(port.data.today)} {t("today", "leo")} · {t("cash", "pesa taslimu")} {money(port.data.cash)}</p>}
        <nav className="quick" aria-label={t("Quick actions", "Vitendo vya haraka")}>
          <Link to="/markets"><span aria-hidden="true">＋</span>{t("Buy", "Nunua")}</Link>
          <Link to="/fund"><span aria-hidden="true">↓</span>{t("Fund", "Weka pesa")}</Link>
          <Link to="/mshauri"><span aria-hidden="true">✦</span>Mshauri</Link>
          <Link to="/activity"><span aria-hidden="true">✓</span>{t("Receipts", "Risiti")}</Link>
        </nav>
      </section>

      <div className="sheet-body home-grid">
        {welcome && (
          <section className="card welcome" aria-labelledby="ready-title">
            <p className="stamp" aria-hidden="true">✓</p>
            <h2 id="ready-title">{t("Your wallet is ready", "Pochi yako iko tayari")}</h2>
            <ul className="addr-mini">
              {me.wallets.map((w) => (
                <li key={w.address}><b>{w.chain_family === "solana" ? "Solana" : "EVM"}</b><span className="mono addr">{w.address}</span><CopyButton text={w.address} label={`${t("Copy", "Nakili")} ${w.chain_family} address`} /></li>
              ))}
            </ul>
            <p><b>{t("$1,000 practice USDC added.", "USDC 1,000 za mazoezi zimeongezwa.")}</b> {t("Try everything risk-free.", "Jaribu kila kitu bila hatari.")}</p>
            <div className="flow-actions">
              <Link className="btn btn-primary" to="/markets">{t("Explore markets", "Gundua masoko")}</Link>
              <Link className="btn btn-ghost" to="/fund">{t("Add real money", "Ongeza pesa halisi")}</Link>
              <button type="button" className="btn btn-ghost" onClick={() => setQ({})}>{t("Close", "Funga")}</button>
            </div>
          </section>
        )}

        {me.mode === "practice" && (
          <p className="banner">{t("Practice mode: prices are real, money isn't.", "Hali ya mazoezi: bei ni halisi, pesa si halisi.")} <Link to="/fund">{t("Go live with $1 →", "Anza halisi kwa $1 →")}</Link></p>
        )}

        <section className="card" aria-labelledby="hold-title">
          <div className="card-head"><h2 id="hold-title">{t("Your holdings", "Mali zako")}</h2><Link to="/portfolio">{t("See all", "Ona zote")}</Link></div>
          {port.error ? <ErrorState error={port.error} onRetry={port.reload} /> : !port.data ? <Loading /> : port.data.holdings.length === 0 ? (
            <Empty>{t("Nothing yet.", "Bado hakuna.")} <Link to="/markets/SPY">{t("Start with $1 of the S&P 500", "Anza na $1 ya S&P 500")}</Link></Empty>
          ) : (
            <ul className="rows">{port.data.holdings.slice(0, 3).map((h) => (
              <li key={h.ticker}><Link className="stock-row" to={`/portfolio/${h.ticker}`}>
                <Logo ticker={h.ticker} icon={h.icon} />
                <span className="stock-name"><b>{h.name}</b><span className="muted">{shares(h.qty)} {h.ticker}</span></span>
                <span className="stock-price"><b className="num">{money(h.value)}</b>{h.pnl !== null && <span className={Number(h.pnl) >= 0 ? "gain" : "loss"}>{signedMoney(h.pnl)}</span>}</span>
              </Link></li>
            ))}</ul>
          )}
        </section>

        <section className="card" aria-labelledby="watch-title">
          <div className="card-head"><h2 id="watch-title">{t("Real-price watch", "Ufuatiliaji wa bei halisi")}</h2><Link to="/markets">{t("Markets", "Masoko")}</Link></div>
          {markets.error ? <ErrorState error={markets.error} onRetry={markets.reload} /> : !markets.data ? <Loading rows={4} /> : (
            <ul className="rows">{WATCH.map((tk) => markets.data!.stocks.find((s) => s.ticker === tk)).filter((s) => !!s).map((s) => <StockRow key={s.ticker} s={s} />)}</ul>
          )}
        </section>

        <section className="card" aria-labelledby="rc-title">
          <div className="card-head"><h2 id="rc-title">{t("Latest receipts", "Risiti za karibuni")}</h2><Link to="/activity">{t("Activity", "Shughuli")}</Link></div>
          {act.error ? <ErrorState error={act.error} onRetry={act.reload} /> : !act.data ? <Loading rows={2} /> : receipts.length === 0 ? (
            <Empty>{t("Your Halisi Receipts appear here after your first trade.", "Risiti zako zitaonekana hapa baada ya biashara yako ya kwanza.")}</Empty>
          ) : (
            <ul className="rows">{receipts.map((i) => i.kind !== "deposit" && (
              <li key={i.id}><Link className="act-row" to={`/receipts/${i.publicId}`}>
                <span className="act-icon" aria-hidden="true">✓</span>
                <span><b>{i.kind === "buy" ? t("Bought", "Ulinunua") : t("Sold", "Uliuza")} {i.ticker}</b><span className="muted small block">{timeEAT(i.at)}{i.mode === "practice" ? ` · ${t("practice", "mazoezi")}` : ""}</span></span>
                <b className="num">{money(i.amountUsd)}</b>
              </Link></li>
            ))}</ul>
          )}
        </section>

        {markets.data && <p className="muted small market-line">{marketLine(markets.data.status, t)}</p>}
      </div>
    </div>
  );
}

