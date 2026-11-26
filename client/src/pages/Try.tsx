// Judge path: a public checklist that walks a first-time visitor through Halisi in about two minutes, ticking steps from real data.
import { useEffect } from "react";
import { Link, useLoaderData } from "react-router";
import type { Me } from "../api";
import { useApi, useLang, type Activity } from "../lib";
import "./ErrorScreen.css";

export function Try() {
  const me = useLoaderData() as Me | null;
  const { t } = useLang();
  useEffect(() => { document.title = t("Try Halisi in two minutes · Halisi", "Jaribu Halisi kwa dakika mbili · Halisi"); }, [t]);
  const act = useApi<Activity>(me ? "/activity" : null);
  const plans = useApi<unknown[]>(me ? "/mshauri/plans" : null);
  const firstReceipt = act.data?.items.find((i) => i.kind !== "deposit" && "publicId" in i && i.publicId);
  const steps = [
    { done: !!me, title: t("Create your wallet", "Fungua pochi yako"), body: t("One fingerprint or Face ID tap creates a real True Markets wallet that only your passkey can sign. No email, no password.", "Mguso mmoja wa kidole au Face ID unafungua pochi halisi ya True Markets ambayo passkey yako pekee inaweza kusaini."), to: "/login?tab=create&next=/try", cta: t("Create wallet", "Fungua pochi") },
    { done: !!firstReceipt, title: t("Buy $10 of a stock in demo mode", "Nunua hisa ya $10 kwa majaribio"), body: t("You start with $1,000 of pretend money. The price is a live True Markets quote.", "Unaanza na $1,000 za majaribio. Bei ni nukuu halisi ya True Markets."), to: "/markets/AAPL", cta: t("Open Apple", "Fungua Apple") },
    { done: false, title: t("Open your receipt and share it", "Fungua risiti yako uishiriki"), body: t("See your fill, the price you were quoted, the fee and every listing's price at that moment. The share link works without an account.", "Ona bei uliyopata, ada na bei ya kila orodha wakati huo. Kiungo kinafanya kazi bila akaunti."), to: firstReceipt && "publicId" in firstReceipt ? `/r/${firstReceipt.publicId}` : "/activity", cta: t("Open receipt", "Fungua risiti") },
    { done: !!plans.data?.length, title: t("Ask Mshauri for a plan", "Muulize Mshauri mpango"), body: t("Type a goal in English or Kiswahili, like \"Nataka kuanza na $10\". You approve each order yourself.", "Andika lengo kwa Kiingereza au Kiswahili. Unaidhinisha kila agizo wewe mwenyewe."), to: "/mshauri", cta: t("Open Mshauri", "Fungua Mshauri") },
  ];
  const next = steps.findIndex((s) => !s.done);
  return (
    <main className="err on-indigo">
      <div className="err-card">
        <div className="err-head">
          <a href="/" className="err-logo">
            <img className="for-light" src="/brand/halisi-lockup.svg" alt="Halisi home" height="32" />
            <img className="for-dark" src="/brand/halisi-lockup-on-dark.svg" alt="Halisi home" height="32" />
          </a>
          <p className="err-tag">{t("2 minutes", "Dakika 2")}</p>
        </div>
        <h1>{t("Try Halisi", "Jaribu Halisi")}</h1>
        <p className="muted">{t("Four steps. Everything in demo mode is labelled DEMO and no real money moves.", "Hatua nne. Kila kitu cha majaribio kimeandikwa DEMO na hakuna pesa halisi inayotumika.")}</p>
        <ol className="try-steps">
          {steps.map((s, i) => (
            <li key={s.title} aria-current={i === next ? "step" : undefined}>
              <p><b>{s.done ? "✓ " : `${i + 1}. `}{s.title}</b></p>
              <p className="muted small">{s.body}</p>
              {(i === next || (!me && i === 0)) && <Link className="btn btn-primary" to={s.to}>{s.cta}</Link>}
              {s.done && i > 0 && <Link className="link small" to={s.to}>{t("Open again", "Fungua tena")}</Link>}
            </li>
          ))}
        </ol>
        {me && next === -1 && <p className="notice" role="status">{t("All done. Thank you for trying Halisi.", "Umemaliza. Asante kwa kujaribu Halisi.")}</p>}
        {me && <Link className="btn btn-ghost" to="/">{t("Go to the app", "Nenda kwenye programu")}</Link>}
      </div>
    </main>
  );
}
