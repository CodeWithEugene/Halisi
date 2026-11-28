// S11–S17 trade flow: amount → preview → approve with passkey → progress → Halisi Receipt (S16 problems inline).
// Used full-screen on phones (/trade/:ticker) and as the sticky side panel on the desktop stock page.
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useRevalidator, useSearchParams } from "react-router";
import { api, ApiError } from "../api";
import { useMe } from "../Layout";
import { isAmount, KES_PER_USD, kes, money, shares, useApi, useLang, type Badge as BadgeT, type Portfolio, type Receipt } from "../lib";
import { approve, passkeyMessage, stampPayloads } from "../passkey";
import { Badge, ErrorState, FingerprintIcon, ModeChip } from "../ui";
import { ReceiptCard } from "./Receipt";

type Preview = {
  previewId: string; mode: "demo" | "live"; ticker: string; name: string; side: "buy" | "sell"; estimated: boolean;
  amountUsd: string; qty: string; fee: string; price: string; reference: string; bpsVsReference: number;
  listing: { symbol: string; chain: string; chainName: string; reason: string }; badge: BadgeT; issues: string[]; expiresAt: string;
  approve: PublicKeyCredentialRequestOptionsJSON | null;
};
type Step = "amount" | "preview" | "working" | "done" | "problem";
const CHIPS = ["1", "5", "10", "25"];
const STAGES = ["Placed", "Signed", "Executed", "Settled"];

export function TradeFlow({ ticker, side: initialSide, amount: initialAmount = "", planId, compact }: { ticker: string; side?: "buy" | "sell"; amount?: string; planId?: string; compact?: boolean }) {
  const { t } = useLang();
  const me = useMe();
  const revalidate = useRevalidator();
  const [side, setSide] = useState<"buy" | "sell">(initialSide ?? "buy");
  const [unit, setUnit] = useState<"usd" | "kes" | "shares">("usd");
  const [amount, setAmount] = useState(initialAmount);
  const [step, setStep] = useState<Step>("amount");
  const [p, setP] = useState<Preview | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [ack, setAck] = useState(false);
  const [stage, setStage] = useState(0);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const port = useApi<Portfolio>(`/portfolio?mode=${me.mode}`);
  const holding = port.data?.holdings.find((h) => h.ticker === ticker);
  const cap = me.mode === "live" ? 25 : 100;

  // Amount in dollars sent to the server; KSh is a hint only.
  const usd = unit === "kes" ? (Number(amount) / KES_PER_USD).toFixed(2) : amount;
  const valid = unit === "shares" ? /^\d+(\.\d{1,8})?$/.test(amount) && Number(amount) > 0 : isAmount(usd) && Number(usd) >= 1;
  const tooBig = side === "buy" && Number(usd) > cap;
  const short = side === "buy" && port.data && Number(usd) > Number(port.data.cash);

  async function runPreview(note?: string) {
    setError(null); setNotice(note ?? null); setAck(false);
    try {
      const body = unit === "shares" ? { ticker, side, qty: amount } : { ticker, side, amountUsd: Number(usd).toFixed(2) };
      setP(await api<Preview>("/trade/preview", { ...body, planId }));
      setStep("preview");
    } catch (e) { fail(e); }
  }

  function fail(e: unknown) {
    const err = e instanceof ApiError ? e : null;
    if (err?.code === "quote_stale") { runPreview(t("The price moved while you approved. Here's the new one.", "Bei imebadilika ulipokuwa ukiidhinisha. Hii ndiyo mpya.")); return; }
    if (err && ["insufficient_balance", "country_restricted", "no_price", "tm_error", "tm_unreachable", "already_submitted", "order_refused"].includes(err.code)) { setError(err); setStep("problem"); return; }
    if (err) { setError(err); setStep(step === "working" ? "preview" : step); return; }
    // Passkey prompt closed or failed: nothing was sent.
    const pk = passkeyMessage(e);
    const msg = pk.code === "cancelled" ? t("Not sent. Nothing was charged.", "Haijatumwa. Hakuna kilichotozwa.") : pk.message;
    // A live preview is used up once its order exists: get a fresh quote, or a retry only hits "already sent".
    if (p?.mode === "live") { runPreview(msg); return; }
    setNotice(msg);
    setStep("preview");
  }

  async function confirm() {
    if (!p) return;
    setStep("working"); setStage(0); setNotice(null); setError(null);
    try {
      if (p.mode === "demo") {
        const response = await approve(p.approve!);
        setStage(2);
        const r = await api<{ receipt: Receipt }>("/trade/demo", { previewId: p.previewId, response });
        setStage(4); setReceipt(r.receipt);
      } else {
        const o = await api<{ orderId: string; payloads: string[]; credentialIds: string[] }>("/trade/orders", { previewId: p.previewId });
        setStage(1);
        const signatures = await stampPayloads(o.payloads, o.credentialIds);
        setStage(2);
        let r = await api<{ status: string; receipt: Receipt | null; failureReason: string | null }>(`/trade/orders/${o.orderId}/execute`, { signatures });
        for (let i = 0; i < 60 && !["complete", "failed", "canceled"].includes(r.status); i++) {
          setStage(3);
          await new Promise((res) => setTimeout(res, 2000));
          r = await api(`/trade/orders/${o.orderId}`);
        }
        if (r.status !== "complete" || !r.receipt) throw new ApiError(500, "order_failed", r.failureReason ?? t("The order didn't complete. Nothing was charged unless your activity shows it.", "Oda haikukamilika."), o.orderId);
        setStage(4); setReceipt(r.receipt);
      }
      setStep("done");
      port.reload(); revalidate.revalidate();
    } catch (e) { fail(e); }
  }

  // Quote timer: "Price held for 1:45", refresh on expiry.
  const [left, setLeft] = useState(0);
  const busy = useRef(false); busy.current = step === "working";
  useEffect(() => {
    if (step !== "preview" || !p) return;
    const tick = () => {
      const s = Math.max(0, Math.round((Date.parse(p.expiresAt) - Date.now()) / 1000));
      setLeft(s);
      if (s === 0 && !busy.current) runPreview(t("Price refreshed.", "Bei imesasishwa."));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [step, p]); // eslint-disable-line react-hooks/exhaustive-deps

  const needsAck = p && (p.badge === "differ" || p.badge === "closed");
  const needsSlide = p && p.side === "sell" && Number(p.amountUsd) > 25;
  const [slid, setSlid] = useState(0);
  const title = `${side === "buy" ? t("Buy", "Nunua") : t("Sell", "Uza")} ${p?.name ?? ticker}`;

  if (step === "done" && receipt) return (
    <div className="flow">
      <ReceiptCard r={receipt} />
      <div className="flow-actions">
        <Link className="btn btn-primary" to={`/receipts/${receipt.publicId}`}>{t("Share receipt", "Shiriki risiti")}</Link>
        <Link className="btn btn-ghost" to="/">{t("Done", "Imekamilika")}</Link>
        <button type="button" className="btn btn-ghost" onClick={() => { setStep("amount"); setP(null); setReceipt(null); }}>{side === "buy" ? t("Buy more", "Nunua zaidi") : t("Trade again", "Fanya tena")}</button>
      </div>
    </div>
  );

  return (
    <div className="flow">
      <div className="flow-head">
        <h2>{title}</h2>
        <ModeChip mode={me.mode} />
      </div>

      {step === "problem" && error && <Problem error={error} onRetry={() => runPreview()} />}

      {step === "amount" && (
        <form className="amount" onSubmit={(e) => { e.preventDefault(); if (valid && !tooBig) runPreview(); }}>
          <div className="segmented" role="group" aria-label={t("Buy or sell", "Nunua au uza")}>
            <button type="button" aria-pressed={side === "buy"} onClick={() => { setSide("buy"); if (unit === "shares") setUnit("usd"); }}>{t("Buy", "Nunua")}</button>
            <button type="button" aria-pressed={side === "sell"} disabled={!holding} onClick={() => setSide("sell")}>{t("Sell", "Uza")}</button>
          </div>
          <p className="muted small">
            {side === "buy"
              ? <>{t("Available", "Inapatikana")}: <b className="num">{port.data ? money(port.data.cash) : "…"}</b> {me.mode === "demo" && t("demo USDC", "USDC ya majaribio")}</>
              : <>{t("You hold", "Unamiliki")}: <b className="num">{holding ? shares(holding.qty) : "0"}</b> {ticker}</>}
          </p>
          <label className="amount-field">
            <span className="visually-hidden">{t("Amount", "Kiasi")}</span>
            <span aria-hidden="true" className="amount-unit">{unit === "usd" ? "$" : unit === "kes" ? "KSh" : ""}</span>
            <input inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} placeholder="0" aria-describedby="amount-help" autoFocus={!compact} />
            {unit === "shares" && <span className="amount-unit">{ticker}</span>}
          </label>
          <div className="segmented small" role="group" aria-label={t("Unit", "Kipimo")}>
            <button type="button" aria-pressed={unit === "usd"} onClick={() => setUnit("usd")}>$</button>
            {side === "buy" ? <button type="button" aria-pressed={unit === "kes"} onClick={() => setUnit("kes")}>KSh</button>
              : <button type="button" aria-pressed={unit === "shares"} onClick={() => setUnit("shares")}>{t("Shares", "Hisa")}</button>}
          </div>
          <div className="chips">
            {side === "buy"
              ? CHIPS.map((c) => <button key={c} type="button" className="chip" onClick={() => { setUnit("usd"); setAmount(c); }}>${c}</button>)
              : holding && <button type="button" className="chip" onClick={() => { setUnit("shares"); setAmount(holding.qty); }}>{t("Sell all", "Uza zote")}</button>}
          </div>
          <p id="amount-help" className={`small ${tooBig || short ? "loss" : "muted"}`} aria-live="polite">
            {tooBig ? t(`Up to $${cap} per trade for now.`, `Hadi $${cap} kwa kila biashara kwa sasa.`)
              : short ? <>{t("That's more than you have.", "Hiyo ni zaidi ya ulicho nacho.")} <Link to="/fund">{t("Add money", "Ongeza pesa")}</Link></>
              : unit === "kes" && valid ? `≈ ${money(usd)}`
              : unit === "usd" && valid ? `≈ ${kes(usd)}`
              : t(`From $1 · up to $${cap} per trade`, `Kuanzia $1 · hadi $${cap} kwa biashara`)}
          </p>
          {error && <ErrorState error={error} />}
          <button className="btn btn-primary btn-block" type="submit" disabled={!valid || tooBig || !!short}>{t("Continue", "Endelea")}</button>
        </form>
      )}

      {(step === "preview" || step === "working") && p && (
        <section className="preview-card" aria-labelledby="pv-title">
          <h3 id="pv-title" className="visually-hidden">{t("Preview", "Muhtasari")}</h3>
          <p className="pv-big">{p.side === "buy" ? t("You'll get", "Utapata") : t("You'll sell", "Utauza")} ≈ <b className="num">{shares(p.qty)}</b> {p.name}</p>
          <dl className="pv-rows">
            <div><dt>{p.side === "buy" ? t("You pay", "Unalipa") : t("You receive", "Unapokea")}</dt><dd className="num">{money(p.amountUsd)} <span className="muted">≈ {kes(p.amountUsd)}</span></dd></div>
            <div><dt>{t("Price vs real price", "Bei dhidi ya bei halisi")}</dt><dd className="num">{money(p.price)} · {p.bpsVsReference > 0 ? "+" : ""}{p.bpsVsReference} bps</dd></div>
            <div><dt>{t("Fee", "Ada")}</dt><dd className="num">{money(p.fee)}</dd></div>
            <div><dt>{t("Listing", "Orodha")}</dt><dd>{p.listing.symbol} · {p.listing.chainName}<span className="muted small block">{p.listing.reason}</span></dd></div>
            <div><dt>{t("Real-Price Check", "Ukaguzi wa bei")}</dt><dd><Badge badge={p.badge} /></dd></div>
            <div><dt>{t("Mode", "Hali")}</dt><dd>{p.mode === "demo" ? t("Demo: no real money moves", "Majaribio: hakuna pesa halisi inayohamishwa") : t("Live: real USDC", "Halisi: USDC halisi")}</dd></div>
          </dl>
          {p.estimated && <p className="notice small">{t("Estimate: True Markets didn't return a quote, so this demo price comes from market data.", "Makadirio: bei hii ya majaribio imetoka kwenye data ya soko.")}</p>}
          {p.issues.length > 0 && <ul className="notice small">{p.issues.map((i) => <li key={i}>{i}</li>)}</ul>}
          {notice && <p className="notice" role="status">{notice}</p>}
          {error && <ErrorState error={error} />}
          {needsAck && (
            <label className="check"><input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} /> {t("I understand the price may differ", "Ninaelewa bei inaweza kutofautiana")}</label>
          )}
          <p className="muted small" aria-live="off">{t("Price held for", "Bei imeshikiliwa kwa")} <span className="num">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span></p>
          {step === "working" ? <Progress stage={stage} demo={p.mode === "demo"} /> : needsSlide ? (
            <label className="slide">
              <span>{t("Slide to confirm, then approve", "Telezesha kuthibitisha, kisha idhinisha")}</span>
              <input type="range" min="0" max="100" value={slid} onChange={(e) => setSlid(Number(e.target.value))} onPointerUp={() => slid < 100 && setSlid(0)} aria-valuetext={slid === 100 ? t("Confirmed", "Imethibitishwa") : `${slid}%`} />
            </label>
          ) : null}
          {step === "preview" && (
            <div className="flow-actions">
              <button className="btn btn-primary btn-block" type="button" disabled={!!needsAck && !ack || !!needsSlide && slid < 100} onClick={confirm}>
                <FingerprintIcon /> {p.side === "buy" ? t("Buy with passkey", "Nunua kwa passkey") : t("Sell with passkey", "Uza kwa passkey")}
              </button>
              <button className="btn btn-ghost btn-block" type="button" onClick={() => setStep("amount")}>{t("Change amount", "Badilisha kiasi")}</button>
            </div>
          )}
          {p.mode === "demo" && <p className="muted small">{t("Demo trade: no real money moves. You still approve with your passkey.", "Biashara ya majaribio: hakuna pesa halisi. Bado unaidhinisha kwa passkey yako.")}</p>}
        </section>
      )}
    </div>
  );
}

function Progress({ stage, demo }: { stage: number; demo: boolean }) {
  const { t } = useLang();
  const names = demo ? ["Priced", "Approved by you", "Booked", "Receipt"] : STAGES;
  return (
    <ol className="steps" aria-live="polite">
      {names.map((n, i) => <li key={n} data-state={i < stage ? "done" : i === stage ? "now" : "todo"}>{i < stage ? "✓ " : ""}{t(n, n)}{i === stage && <span className="spinner small-spin" aria-hidden="true" />}</li>)}
    </ol>
  );
}

function Problem({ error, onRetry }: { error: ApiError; onRetry: () => void }) {
  const { t } = useLang();
  const navigate = useNavigate();
  const revalidate = useRevalidator();
  const toDemo = async () => { await api("/account/mode", { mode: "demo" }).catch(() => {}); revalidate.revalidate(); onRetry(); };
  return (
    <div className="problem" role="alert">
      <p className="notice error">{error.message}{error.requestId && <span className="ref">{t("Error code", "Nambari ya hitilafu")}: <span className="mono">{error.requestId}</span></span>}</p>
      <div className="flow-actions">
        {error.code === "insufficient_balance" ? <>
          <button className="btn btn-primary" type="button" onClick={() => navigate("/fund")}>{t("Add money", "Ongeza pesa")}</button>
          <button className="btn btn-ghost" type="button" onClick={toDemo}>{t("Switch to demo", "Badili kwenda majaribio")}</button>
        </> : error.code === "country_restricted" ? (
          <Link className="btn btn-primary" to="/account/disclosures">{t("Learn more", "Jifunze zaidi")}</Link>
        ) : <>
          <button className="btn btn-primary" type="button" onClick={onRetry}>{t("Check again", "Kagua tena")}</button>
          <Link className="btn btn-ghost" to="/account/help">{t("Contact us", "Wasiliana nasi")}</Link>
        </>}
      </div>
    </div>
  );
}

/** Full-screen trade on phones; deep link /trade/:ticker?side=sell&amount=10&plan=… */
export function TradePage() {
  const { ticker = "" } = useParams();
  const [q] = useSearchParams();
  const navigate = useNavigate();
  const { t } = useLang();
  useEffect(() => { document.title = `${ticker.toUpperCase()} · Trade · Halisi`; }, [ticker]);
  return (
    <div className="page narrow">
      <button type="button" className="back" onClick={() => (history.length > 1 ? navigate(-1) : navigate(`/markets/${ticker}`))}><span aria-hidden="true">←</span> {t("Back", "Rudi")}</button>
      <TradeFlow ticker={ticker.toUpperCase()} side={q.get("side") === "sell" ? "sell" : "buy"} amount={q.get("amount") ?? ""} planId={q.get("plan") ?? undefined} />
    </div>
  );
}
