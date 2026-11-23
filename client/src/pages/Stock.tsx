// S09 Stock detail + S10 Real-Price explainer. Desktop: the trade flow sits in a sticky side panel (UI/web.md).
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useMe } from "../Layout";
import { CHAINS, money, shares, signedMoney, useApi, useLang, type MarketStatus, type Portfolio, type Stock as StockT } from "../lib";
import { Badge, Change, Dialog, ErrorState, Line, Loading, Logo } from "../ui";
import { readWatchlist, toggleWatch } from "./Markets";
import { TradeFlow } from "./Trade";

type Detail = StockT & { etf: boolean; status: MarketStatus; listings: { symbol: string; chain: string; issuer: string; assetId: string }[] };
const RANGES = ["1D", "1W", "1M", "1Y"];
const ISSUERS: Record<string, string> = { robinhood: "Robinhood", coinbase: "Coinbase" };
const issuerOf = (l: { issuer: string; chain: string }) => ISSUERS[l.issuer] ?? (l.chain === "solana" ? "xStocks" : l.issuer || "its issuer");

export function Stock() {
  const { ticker = "" } = useParams();
  const me = useMe();
  const { t } = useLang();
  const navigate = useNavigate();
  const [range, setRange] = useState("1D");
  const [explain, setExplain] = useState(false);
  const [watch, setWatch] = useState(() => readWatchlist().includes(ticker.toUpperCase()));
  const d = useApi<Detail>(`/markets/${encodeURIComponent(ticker)}`);
  const ch = useApi<{ range: string; points: { t: string; close: string }[] }>(`/markets/${encodeURIComponent(ticker)}/chart?range=${range}`);
  const port = useApi<Portfolio>(`/portfolio?mode=${me.mode}`);
  const holding = port.data?.holdings.find((h) => h.ticker === ticker.toUpperCase());
  const wide = matchMedia("(min-width: 1024px)").matches;

  useEffect(() => { document.title = `${d.data?.name ?? ticker.toUpperCase()} · Halisi`; }, [d.data, ticker]);
  useEffect(() => {
    // Keyboard: B buys (UI/web.md), unless typing in a field.
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "b" || e.metaKey || e.ctrlKey || (e.target as HTMLElement).closest("input, textarea, select")) return;
      if (wide) document.querySelector<HTMLInputElement>(".trade-panel input")?.focus(); else navigate(`/trade/${ticker}`);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [ticker, wide, navigate]);

  if (d.error && !d.data) return <div className="page narrow"><Link className="back" to="/markets">← {t("Markets", "Masoko")}</Link><ErrorState error={d.error} onRetry={d.reload} /></div>;
  if (!d.data) return <div className="page narrow"><Loading rows={8} label={t("Loading stock", "Inapakia hisa")} /></div>;
  const s = d.data;
  const closes = ch.data?.points.map((c) => Number(c.close)) ?? [];
  const kept = s.check.listings.filter((l) => !l.outlier);
  const first = closes[0], last = closes.at(-1);

  return (
    <div className="page stock-page">
      <div className="stock-main">
        <div className="appbar">
          <Link className="back" to="/markets"><span aria-hidden="true">←</span> {t("Markets", "Masoko")}</Link>
          <button type="button" className="icon-btn" aria-pressed={watch} aria-label={t("Watchlist", "Orodha yangu")} onClick={() => setWatch(toggleWatch(s.ticker).includes(s.ticker))}>{watch ? "★" : "☆"}</button>
        </div>
        <header className="stock-head">
          <Logo ticker={s.ticker} icon={s.icon} />
          <div><h1>{s.name}</h1><p className="muted">{s.ticker} · {s.etf ? "ETF" : t("Company", "Kampuni")}</p></div>
        </header>
        <p className="stock-price-big num">{money(s.price)} <Change value={s.changePct} /></p>
        <div className="segmented" role="group" aria-label={t("Chart range", "Kipindi cha chati")}>
          {RANGES.map((r) => <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>{r}</button>)}
        </div>
        <figure className="chart">
          {ch.loading && !ch.data ? <Loading rows={1} label={t("Loading chart", "Inapakia chati")} /> : closes.length > 1 ? <Line values={closes} width={600} height={180} label={t(`Price chart, ${range}`, `Chati ya bei, ${range}`)} /> : <p className="muted">{t("No chart data for this range.", "Hakuna data ya chati.")}</p>}
          {closes.length > 1 && <figcaption className="muted small">{t(`${range}: from ${money(first!)} to ${money(last!)}`, `${range}: kutoka ${money(first!)} hadi ${money(last!)}`)}</figcaption>}
        </figure>

        <section className="card rpc" aria-labelledby="rpc-title">
          <div className="card-head"><h2 id="rpc-title">{t("Real-Price Check", "Ukaguzi wa bei halisi")}</h2><Badge badge={s.check.badge} /></div>
          <p>{kept.length < 2 ? t("Only one listing to compare right now.", "Kuna orodha moja tu ya kulinganisha sasa.")
            : s.check.badge === "differ"
              ? t(`These ${kept.length} listings differ by up to ${(s.check.maxDeviationBps / 100).toFixed(2)}% from the real price. Check before you trade.`, `Orodha hizi ${kept.length} zinatofautiana hadi ${(s.check.maxDeviationBps / 100).toFixed(2)}% na bei halisi. Kagua kabla ya kununua.`)
              : t(`All ${kept.length} listings agree within ${(s.check.maxDeviationBps / 100).toFixed(2)}%.`, `Orodha zote ${kept.length} zinakubaliana ndani ya ${(s.check.maxDeviationBps / 100).toFixed(2)}%.`)}
            {!s.status.open && ` ${t("The U.S. market is closed, so prices can drift.", "Soko la Marekani limefungwa, kwa hiyo bei zinaweza kuhama.")}`}</p>
          <div className="table-wrap" role="region" aria-labelledby="lt-cap" tabIndex={0}>
            <table className="listing-table">
              <caption id="lt-cap" className="visually-hidden">{t("Listings of this stock", "Orodha za hisa hii")}</caption>
              <thead><tr><th scope="col">{t("Listing", "Orodha")}</th><th scope="col">{t("Price", "Bei")}</th><th scope="col">{t("vs real price", "dhidi ya bei halisi")}</th></tr></thead>
              <tbody>
                {s.check.listings.map((l) => (
                  <tr key={l.assetId} className={l.outlier ? "outlier" : undefined}>
                    <th scope="row">{l.symbol}{l.assetId === s.check.chosen && <b className="chosen"> ✓ {t("Chosen", "Imechaguliwa")}</b>}<span className="muted block small">{CHAINS[l.chain] ?? l.chain}</span></th>
                    <td className="num">{money(l.price)}</td>
                    <td className="num">{l.outlier ? t("Ignored: broken price", "Imepuuzwa: bei mbovu") : `${l.deviationBps > 0 ? "+" : ""}${(l.deviationBps / 100).toFixed(2)}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small">{s.check.reason}</p>
          <button type="button" className="link" onClick={() => setExplain(true)}>{t("What is this?", "Hii ni nini?")}</button>
        </section>

        <section className="card" aria-labelledby="about-title">
          <h2 id="about-title">{t("About", "Kuhusu")}</h2>
          <p>{t(`You own a token that tracks one ${s.ticker} ${s.etf ? "fund unit" : "share"}'s price, issued on-chain by ${[...new Set(s.listings.map(issuerOf))].join(", ")}. It is not a share: no votes, and the issuer holds the real stock.`,
            `Unamiliki tokeni inayofuata bei ya ${s.ticker}, iliyotolewa na ${[...new Set(s.listings.map(issuerOf))].join(", ")}. Si hisa halisi: huna kura, na mtoaji ndiye anashikilia hisa halisi.`)}</p>
          <p className="muted small">{t("Tokenized stocks trade 24/7, but prices follow the U.S. market, which is closed nights and weekends.", "Hisa za kidijitali zinauzwa saa 24, lakini bei hufuata soko la Marekani.")}</p>
        </section>

        {holding && (
          <section className="card" aria-labelledby="pos-title">
            <div className="card-head"><h2 id="pos-title">{t("Your position", "Nafasi yako")}</h2><Link to={`/portfolio/${s.ticker}`}>{t("Details", "Maelezo")}</Link></div>
            <p className="num"><b>{money(holding.value)}</b> · {shares(holding.qty)} {s.ticker}{holding.pnl !== null && <> · <span className={Number(holding.pnl) >= 0 ? "gain" : "loss"}>{signedMoney(holding.pnl)}</span></>}</p>
          </section>
        )}
      </div>

      {wide ? (
        <aside className="trade-panel card" aria-label={t("Trade", "Biashara")}><TradeFlow key={s.ticker} ticker={s.ticker} compact /></aside>
      ) : (
        <div className="sticky-actions">
          <Link className="btn btn-primary" to={`/trade/${s.ticker}`}>{t("Buy", "Nunua")}</Link>
          {holding && <Link className="btn btn-ghost" to={`/trade/${s.ticker}?side=sell`}>{t("Sell", "Uza")}</Link>}
        </div>
      )}

      <Dialog open={explain} onClose={() => setExplain(false)} title={t("How the Real-Price Check works", "Jinsi ukaguzi wa bei unavyofanya kazi")}>
        <div className="prose">
          <p>{t("The same U.S. stock is sold as different tokens on different blockchains (Solana, Base, Robinhood chain). Their prices can drift apart.", "Hisa moja ya Marekani inauzwa kama tokeni tofauti kwenye minyororo tofauti. Bei zao zinaweza kutofautiana.")}</p>
          <p>{t("Halisi reads every listing's latest price, takes the middle one as the real price (ignoring any listing more than 10% away, which is a broken print), and picks the listing closest to it.", "Halisi inasoma bei ya kila orodha, inachukua ya kati kama bei halisi, na kuchagua orodha iliyo karibu nayo zaidi.")}</p>
          <ul>
            <li><Badge badge="real" /> {t("all listings within 0.5%", "orodha zote ndani ya 0.5%")}</li>
            <li><Badge badge="check" /> {t("within 2%, or only one listing", "ndani ya 2%, au orodha moja tu")}</li>
            <li><Badge badge="differ" /> {t("more than 2% apart: you must confirm before trading", "zaidi ya 2%: lazima uthibitishe")}</li>
            <li><Badge badge="closed" /> {t("the U.S. market is closed, so prices can move when it opens", "soko limefungwa; bei inaweza kubadilika likifunguliwa")}</li>
          </ul>
          <p><a href="/learn/tokenized-stock-price-gaps">{t("See our weekly price-gap data", "Ona data yetu ya kila wiki")}</a></p>
        </div>
      </Dialog>
    </div>
  );
}
