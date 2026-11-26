// S15 Halisi Receipt (in app) and S32 public receipt /r/:id (no login, no personal data).
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { money, shares, timeEAT, useApi, useLang, type Receipt } from "../lib";
import { CopyButton, ErrorState, Loading } from "../ui";

export function ReceiptCard({ r }: { r: Receipt }) {
  const { t } = useLang();
  const verb = r.side === "buy" ? t("You bought", "Ulinunua") : t("You sold", "Uliuza");
  return (
    <article className={`receipt${r.mode === "demo" ? " is-demo" : ""}`} aria-labelledby={`rc-${r.publicId}`}>
      <p className="proof-chip">✓ Halisi Receipt</p>
      {r.mode === "demo" && <p className="watermark" aria-label={t("Demo receipt", "Risiti ya majaribio")}>{t("DEMO", "MAJARIBIO")}</p>}
      <h2 id={`rc-${r.publicId}`}>{verb} <span className="num">{shares(r.qty)}</span> {r.name} {t("for", "kwa")} <span className="num">{money(r.amountUsd)}</span></h2>
      <dl className="mono receipt-rows">
        <div><dt>{t("Reference", "Rejea")}</dt><dd>{r.publicId}</dd></div>
        <div><dt>{t("Your fill", "Bei yako")}</dt><dd>{money(r.fill)} / {r.ticker}</dd></div>
        <div><dt>{r.referenceFrom === "gateway" ? t("True Markets reference", "Bei rejea ya True Markets") : t("Price you were quoted", "Bei uliyonukuliwa")}</dt>
          <dd>{money(r.reference)}{r.quotedAt && r.referenceFrom !== "gateway" ? ` · ${timeEAT(r.quotedAt)}` : ""}</dd></div>
        <div><dt>{t("Slippage", "Tofauti")}</dt><dd>{r.slippageBps > 0 ? "+" : ""}{r.slippageBps} bps</dd></div>
        <div><dt>{t("Fee", "Ada")}</dt><dd>{money(r.fee)}</dd></div>
        <div><dt>{t("Listing", "Orodha")}</dt><dd>{r.listing.symbol} on {r.listing.chainName}</dd></div>
        <div><dt>{t("Route", "Njia")}</dt><dd>{r.route}</dd></div>
        <div className="span"><dt>{t("Listings at that moment", "Orodha wakati huo")}</dt>
          <dd><ul>{r.listings.map((l) => <li key={l.symbol}>{l.symbol} · {l.chain} · {l.stale ? <><s>{money(l.price)}</s> {t("(old price, not compared)", "(bei ya zamani, haikulinganishwa)")}</> : money(l.price)}{l.symbol === r.listing.symbol ? " ✓" : ""}</li>)}</ul>
            {Number(r.savedVsWorst) > 0 && <span>{t(`You saved ${money(r.savedVsWorst)} vs the ${r.side === "buy" ? "priciest" : "cheapest"} listing.`, `Uliokoa ${money(r.savedVsWorst)} ukilinganisha na orodha ghali zaidi.`)}</span>}</dd></div>
        <div><dt>{t("Time", "Saa")}</dt><dd>{timeEAT(r.at)}</dd></div>
        <div><dt>{t("On-chain", "Kwenye mnyororo")}</dt><dd>{r.txUrl ? <a href={r.txUrl} target="_blank" rel="noopener noreferrer">{t("View transaction", "Tazama muamala")} ↗</a> : t("None: demo trade", "Hakuna: biashara ya majaribio")}</dd></div>
        <div><dt>{t("Approved", "Imeidhinishwa")}</dt><dd>{t("with your passkey", "kwa passkey yako")}</dd></div>
      </dl>
      {r.estimated && <p className="muted small">{t("Estimate: priced from market data.", "Makadirio: bei kutoka data ya soko.")}</p>}
    </article>
  );
}

function Share({ id }: { id: string }) {
  const { t } = useLang();
  const url = `${location.origin}/app/r/${id}`;
  const canShare = typeof navigator.share === "function";
  return canShare
    ? <button type="button" className="btn btn-primary" onClick={() => navigator.share({ title: "Halisi Receipt", text: t("My Halisi Receipt: proof of the real price.", "Risiti yangu ya Halisi: uthibitisho wa bei halisi."), url }).catch(() => {})}>{t("Share", "Shiriki")}</button>
    : <CopyButton text={url} label={t("Copy receipt link", "Nakili kiungo cha risiti")}>{t("Copy link", "Nakili kiungo")}</CopyButton>;
}

/** In-app receipt page (signed in). */
export function ReceiptPage() {
  const { id = "" } = useParams();
  const { t } = useLang();
  const r = useApi<Receipt>(`/receipts/${encodeURIComponent(id)}`);
  useEffect(() => { document.title = "Halisi Receipt"; }, []);
  return (
    <div className="page narrow">
      <Link className="back" to="/activity"><span aria-hidden="true">←</span> {t("Activity", "Shughuli")}</Link>
      {r.error ? <ErrorState error={r.error} onRetry={r.reload} /> : !r.data ? <Loading rows={6} /> : <>
        <ReceiptCard r={r.data} />
        <div className="flow-actions"><Share id={r.data.publicId} /><Link className="btn btn-ghost" to={`/trade/${r.data.ticker}`}>{t("Buy more", "Nunua zaidi")}</Link></div>
      </>}
    </div>
  );
}

/** S32: public, indexable-by-choice receipt. No account data is ever in a receipt. */
export function PublicReceipt() {
  const { id = "" } = useParams();
  const { t } = useLang();
  const r = useApi<Receipt>(`/receipts/${encodeURIComponent(id)}`);
  const [title] = useState("Halisi Receipt");
  useEffect(() => {
    document.title = r.data ? `${r.data.side === "buy" ? "Bought" : "Sold"} ${r.data.name} · ${title}` : title;
    const robots = document.querySelector('meta[name="robots"]');
    robots?.setAttribute("content", "index"); // the only indexable app route (UI/web.md)
    return () => robots?.setAttribute("content", "noindex");
  }, [r.data, title]);
  return (
    <div className="public">
      <header className="public-head on-indigo">
        <a href="/"><img src="/brand/halisi-lockup-on-indigo.svg" alt="Halisi home" height="36" /></a>
        <a className="btn btn-lime" href="/app/login?tab=create">{t("Get Halisi", "Pata Halisi")}</a>
      </header>
      <main className="page narrow">
        {r.error ? <ErrorState error={r.error} /> : !r.data ? <Loading rows={6} /> : <>
          <ReceiptCard r={r.data} />
          <p className="muted small">{t("A Halisi Receipt checks the price you got against every listing of the same stock. Tokenized stocks aren't shares. Halisi is a prototype, not a licensed service.",
            "Risiti ya Halisi inalinganisha bei uliyopata na kila orodha ya hisa hiyo. Hisa za kidijitali si hisa halisi. Halisi ni mfano, si huduma yenye leseni.")}</p>
          <div className="flow-actions"><Share id={r.data.publicId} /><a className="btn btn-ghost" href="/">{t("What is Halisi?", "Halisi ni nini?")}</a></div>
        </>}
      </main>
    </div>
  );
}
