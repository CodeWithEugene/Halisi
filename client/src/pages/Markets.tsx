// S08 Markets: search, filter chips, sortable table that stacks into rows on narrow screens.
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { marketLine, money, useApi, useLang, type MarketStatus, type Stock } from "../lib";
import { Badge, Change, Empty, ErrorState, Line, Loading, Logo } from "../ui";

// Watchlist is a per-device convenience (never money state), so localStorage is fine.
const KEY = "watchlist";
export function readWatchlist(): string[] { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } }
export function toggleWatch(ticker: string) {
  const w = readWatchlist();
  const next = w.includes(ticker) ? w.filter((x) => x !== ticker) : [...w, ticker];
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  return next;
}

type Filter = "all" | "etf" | "tech" | "kenya" | "watch";
type Sort = "name" | "price" | "change";

export function Markets() {
  const { t } = useLang();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<{ by: Sort; dir: 1 | -1 } | null>(null);
  const m = useApi<{ stocks: Stock[]; status: MarketStatus }>("/markets", 60_000);
  useEffect(() => { document.title = "Markets · Halisi"; }, []);

  const rows = useMemo(() => {
    const watch = readWatchlist();
    let list = (m.data?.stocks ?? []).filter((s) =>
      (!q || `${s.ticker} ${s.name}`.toLowerCase().includes(q.toLowerCase())) &&
      (filter === "all" || (filter === "watch" ? watch.includes(s.ticker) : s.tags.includes(filter))));
    if (sort) list = [...list].sort((a, b) => sort.dir * (sort.by === "name" ? a.name.localeCompare(b.name) : sort.by === "price" ? Number(a.price) - Number(b.price) : a.changePct - b.changePct));
    return list;
  }, [m.data, q, filter, sort]);

  const chips: [Filter, string][] = [["all", t("All", "Zote")], ["etf", "ETFs"], ["tech", t("Tech", "Teknolojia")], ["kenya", t("Popular in Kenya", "Maarufu Kenya")], ["watch", t("Watchlist", "Orodha yangu")]];
  const th = (by: Sort, label: string) => (
    <th scope="col" aria-sort={sort?.by === by ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
      <button type="button" className="sort" onClick={() => setSort((s) => ({ by, dir: s?.by === by && s.dir === 1 ? -1 : 1 }))}>{label}<span aria-hidden="true">{sort?.by === by ? (sort.dir === 1 ? " ↑" : " ↓") : " ↕"}</span></button>
    </th>
  );

  return (
    <div className="page">
      <header className="band band-short on-indigo"><h1>{t("Markets", "Masoko")}</h1>{m.data && <p className="band-sub">{marketLine(m.data.status, t)}</p>}</header>
      <div className="sheet-body">
        <form role="search" className="search" onSubmit={(e) => e.preventDefault()}>
          <label className="visually-hidden" htmlFor="mq">{t("Search by name or ticker", "Tafuta kwa jina au alama")}</label>
          <input id="mq" type="search" value={q} placeholder={t("Search by name or ticker", "Tafuta kwa jina au alama")}
            onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} />
        </form>
        <div className="chips" role="group" aria-label={t("Filter", "Chuja")}>
          {chips.map(([f, label]) => <button key={f} type="button" className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>{label}</button>)}
        </div>
        {m.error ? <ErrorState error={m.error} onRetry={m.reload} /> : !m.data ? <Loading rows={8} label={t("Loading markets", "Inapakia masoko")} /> : rows.length === 0 ? (
          <Empty>{filter === "watch" ? t("Tap ☆ on a stock to add it to your watchlist.", "Gusa ☆ kwenye hisa kuiongeza.") : t(`No stock matches "${q}".`, `Hakuna hisa inayolingana na "${q}".`)}</Empty>
        ) : (
          <div className="table-wrap" role="region" aria-labelledby="mk-cap" tabIndex={0}>
            <table className="mk-table">
              <caption id="mk-cap" className="visually-hidden">{t("Stocks with their Real-Price Check", "Hisa na ukaguzi wa bei halisi")}</caption>
              <thead><tr>{th("name", t("Stock", "Hisa"))}{th("price", t("Price", "Bei"))}{th("change", "1D")}<th scope="col">{t("Real price", "Bei halisi")}</th><th scope="col">{t("Listings", "Orodha")}</th><th scope="col">24 h</th></tr></thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.ticker}>
                    <th scope="row"><Link to={`/markets/${s.ticker}`} className="mk-name"><Logo ticker={s.ticker} icon={s.icon} /><span><b>{s.name}</b><span className="muted block small">{s.ticker}</span></span></Link></th>
                    <td className="num">{money(s.price)}</td>
                    <td><Change value={s.changePct} /></td>
                    <td><Badge badge={s.check.badge} /></td>
                    <td className="num">{s.listingCount}</td>
                    <td><Line values={s.spark.map(Number)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
