// S26 Mshauri (goal) + S27 Plan. Mshauri plans; you approve each order card with your passkey through the normal trade flow.
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api, ApiError } from "../api";
import { money, useApi, useLang, type Badge as BadgeT } from "../lib";
import { AllocationBar, Badge, Dialog, Empty, ErrorState, FingerprintIcon, Loading } from "../ui";
import { TradeFlow } from "./Trade";

type Plan = {
  id: string; goal: string; language: "en" | "sw"; summary: string; horizon: string; riskLevel: "low" | "medium" | "high"; monthlyAmountUsd: string | null;
  allocations: { ticker: string; name: string; badge: BadgeT; percent: number; rationale: string }[];
  orders: { ticker: string; name: string; badge: BadgeT; amountUsd: string }[]; risks: string[]; disclaimer: string; expiresAt: string;
};

export function Mshauri() {
  const { t } = useLang();
  const { id } = useParams();
  const navigate = useNavigate();
  const [goal, setGoal] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const history = useApi<{ id: string; goal: string; summary: string; createdAt: string }[]>("/mshauri/plans");
  const plan = useApi<Plan>(id ? `/mshauri/plans/${id}` : null);
  useEffect(() => { document.title = "Mshauri · Halisi"; }, []);

  async function ask(text = goal) {
    if (text.trim().length < 3) return;
    setBusy(true); setError(null);
    try { const p = await api<Plan>("/mshauri/plan", { goal: text.trim() }); history.reload(); navigate(`/mshauri/${p.id}`); }
    catch (e) { setError(e as ApiError); }
    finally { setBusy(false); }
  }
  const examples = [t("Save $20 a month for 3 years", "Kuweka $20 kila mwezi kwa miaka 3"), "Nataka kuanza na $10", t("Low risk, long term", "Hatari ndogo, muda mrefu")];

  return (
    <div className="page">
      <header className="band band-short on-indigo"><h1>Mshauri</h1><p className="band-sub">{t("I plan, you decide. I can't trade for you.", "Mimi napanga, wewe unaamua. Siwezi kufanya biashara kwa niaba yako.")}</p></header>
      <div className="sheet-body split plan-split">
        <section className="card" aria-labelledby="goal-title">
          <h2 id="goal-title">{t("What's your goal?", "Lengo lako ni nini?")}</h2>
          <form onSubmit={(e) => { e.preventDefault(); ask(); }}>
            <label className="visually-hidden" htmlFor="goal">{t("Your goal, in English or Kiswahili", "Lengo lako, kwa Kiingereza au Kiswahili")}</label>
            <textarea id="goal" rows={4} maxLength={1000} value={goal} onChange={(e) => setGoal(e.target.value)} placeholder={t("e.g. I want to save for my child's school fees in 5 years", "mf. Nataka kuweka akiba ya karo ya mtoto wangu kwa miaka 5")} />
            <div className="chips">{examples.map((x) => <button key={x} type="button" className="chip" onClick={() => { setGoal(x); ask(x); }} disabled={busy}>{x}</button>)}</div>
            {error && <ErrorState error={error} />}
            <button className="btn btn-primary btn-block" type="submit" disabled={busy || goal.trim().length < 3} aria-busy={busy}>
              {busy ? <><span className="spinner" aria-hidden="true" /> {t("Mshauri is thinking…", "Mshauri anafikiri…")}</> : t("Make a plan", "Tengeneza mpango")}
            </button>
          </form>
          <h3>{t("Past plans", "Mipango iliyopita")}</h3>
          {history.error ? <ErrorState error={history.error} onRetry={history.reload} /> : !history.data ? <Loading rows={2} /> : history.data.length === 0 ? <Empty>{t("Your plans will appear here.", "Mipango yako itaonekana hapa.")}</Empty> : (
            <ul className="rows">{history.data.map((h) => <li key={h.id}><Link className="act-row" to={`/mshauri/${h.id}`} aria-current={h.id === id ? "page" : undefined}><span><b>{h.goal}</b><span className="muted small block clamp-2">{h.summary}</span></span></Link></li>)}</ul>
          )}
        </section>
        <div>
          {!id ? <Empty>{t("Ask Mshauri and your plan appears here: an allocation, the reasons, the risks, and order cards you approve one by one.", "Muulize Mshauri na mpango wako utaonekana hapa.")}</Empty>
            : plan.error ? <ErrorState error={plan.error} onRetry={plan.reload} /> : !plan.data ? <Loading rows={6} /> : <PlanView p={plan.data} onAgain={() => ask(plan.data!.goal)} />}
        </div>
      </div>
    </div>
  );
}

function PlanView({ p, onAgain }: { p: Plan; onAgain: () => void }) {
  const { t } = useLang();
  const navigate = useNavigate();
  const [open, setOpen] = useState<Plan["orders"][number] | null>(null);
  const [left, setLeft] = useState(0);
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, Math.round((Date.parse(p.expiresAt) - Date.now()) / 1000)));
    tick(); const id = setInterval(tick, 1000); return () => clearInterval(id);
  }, [p.expiresAt]);
  const expired = left === 0;
  const risk = { low: t("Low risk", "Hatari ndogo"), medium: t("Medium risk", "Hatari ya kati"), high: t("High risk", "Hatari kubwa") }[p.riskLevel];
  function approve(o: Plan["orders"][number]) {
    if (matchMedia("(min-width: 1024px)").matches) setOpen(o);
    else navigate(`/trade/${o.ticker}?amount=${o.amountUsd}&plan=${p.id}`);
  }
  return (
    <section className="card plan" aria-labelledby="plan-title" lang={p.language}>
      <h2 id="plan-title">{t("Your plan", "Mpango wako")}</h2>
      <p>{p.summary}</p>
      <p className="muted small">{p.horizon} · {risk}{p.monthlyAmountUsd && ` · ${money(p.monthlyAmountUsd)} ${t("a month", "kwa mwezi")}`}</p>
      <AllocationBar items={p.allocations.map((a) => ({ label: a.ticker, percent: a.percent }))} />
      <ul className="rows">{p.allocations.map((a) => <li key={a.ticker} className="alloc-row"><b>{a.name}</b> <span className="num">{a.percent}%</span><span className="muted small block">{a.rationale}</span></li>)}</ul>
      <h3>{t("Order cards", "Kadi za oda")}</h3>
      <ul className="order-cards">{p.orders.map((o) => (
        <li key={o.ticker} className="order-card">
          <span><b>{o.name}</b><span className="num block">{money(o.amountUsd)}</span></span>
          <Badge badge={o.badge} />
          <button type="button" className="btn btn-primary" disabled={expired} onClick={() => approve(o)}><FingerprintIcon /> {t("Approve with passkey", "Idhinisha kwa passkey")}</button>
        </li>
      ))}</ul>
      <p className="muted small" aria-live="off">{expired ? t("This plan expired: prices move.", "Mpango huu umeisha muda: bei hubadilika.") : <>{t("Plan valid for", "Mpango unadumu kwa")} <span className="num">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span></>}</p>
      <button type="button" className="btn btn-ghost" onClick={onAgain}>{t("Ask again", "Uliza tena")}</button>
      <h3>{t("Risks", "Hatari")}</h3>
      <ul>{p.risks.map((r) => <li key={r}>{r}</li>)}</ul>
      <p className="notice small">{p.disclaimer}</p>
      <Dialog open={!!open} onClose={() => setOpen(null)} title={open ? `${t("Buy", "Nunua")} ${open.name}` : ""}>
        {open && <TradeFlow ticker={open.ticker} amount={open.amountUsd} planId={p.id} compact />}
      </Dialog>
    </section>
  );
}
