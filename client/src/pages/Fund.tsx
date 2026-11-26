// S21 Add money hub, S22 Receive USDC (+ S25 deposit arrived), S23 Ask family abroad, S24 From M-Pesa, and the public family link /pay/:address.
import { useEffect, useRef, useState } from "react";
import { Link, useParams, useRevalidator, useSearchParams } from "react-router";
import { api, ApiError } from "../api";
import { useMe } from "../Layout";
import { money, useApi, useLang } from "../lib";
import { CopyButton, ErrorState, Loading, QR } from "../ui";

type Fund = { wallets: { address: string; chain_family: string }[]; usdc: { solana: string; base: string; total: string } | null; mode: "demo" | "live" };
const solanaOf = (w: Fund["wallets"]) => w.find((x) => x.chain_family === "solana")?.address ?? "";
const evmOf = (w: Fund["wallets"]) => w.find((x) => x.chain_family === "evm")?.address ?? "";

export function FundHub() {
  const { t } = useLang();
  useEffect(() => { document.title = "Add money · Halisi"; }, []);
  const cards = [
    { to: "/fund/receive", title: t("Receive USDC", "Pokea USDC"), body: t("Send USDC on Solana straight to your own wallet.", "Tuma USDC kwenye Solana moja kwa moja kwenda pochi yako."), tag: t("Recommended", "Inapendekezwa") },
    { to: "/fund/family", title: t("Ask family abroad", "Omba familia nje ya nchi"), body: t("Share a link so relatives can send USDC from Coinbase, Cash App or Kraken.", "Shiriki kiungo ili jamaa watume USDC.") },
    { to: "/fund/mpesa", title: t("From M-Pesa", "Kutoka M-Pesa"), body: t("M-Pesa to PayPal to your wallet in a few minutes, plus other routes and their risks.", "M-Pesa kwenda PayPal hadi pochi yako kwa dakika chache, na njia nyingine.") },
  ];
  return (
    <div className="page">
      <header className="band band-short on-indigo"><h1>{t("Add money", "Ongeza pesa")}</h1></header>
      <div className="sheet-body">
        <ul className="hub">{cards.map((c) => (
          <li key={c.to}><Link className="card hub-card" to={c.to}>{c.tag && <span className="chip-static">{c.tag}</span>}<h2>{c.title}</h2><p className="muted">{c.body}</p></Link></li>
        ))}</ul>
        <p className="notice">{t("Halisi never holds your money. It goes straight to your own wallet, which only your passkey can sign for.", "Halisi haishiki pesa zako. Zinaenda moja kwa moja kwenye pochi yako.")}</p>
      </div>
    </div>
  );
}

/** S22 with a live balance watcher → S25 when USDC lands. */
export function Receive() {
  const { t } = useLang();
  const me = useMe();
  const revalidate = useRevalidator();
  const [q] = useSearchParams();
  const [net, setNet] = useState<"solana" | "base">(q.get("net") === "base" ? "base" : "solana");
  const f = useApi<Fund>("/fund", 10_000);
  const start = useRef<string | null>(null);
  const [arrived, setArrived] = useState<string | null>(null);
  const [goLive, setGoLive] = useState<ApiError | "done" | null>(null);
  useEffect(() => { document.title = "Receive USDC · Halisi"; }, []);
  useEffect(() => {
    const total = f.data?.usdc?.total;
    if (total === undefined) return;
    if (start.current === null) start.current = total;
    else if (Number(total) > Number(start.current)) setArrived((Number(total) - Number(start.current)).toFixed(2));
  }, [f.data]);
  const address = net === "solana" ? solanaOf(me.wallets) : evmOf(me.wallets);

  if (arrived) return (
    <div className="page narrow">
      <section className="card welcome" aria-live="polite">
        <p className="stamp" aria-hidden="true">✓</p>
        <h1>{t(`Deposit received: ${arrived} USDC`, `Amana imepokelewa: USDC ${arrived}`)}</h1>
        {me.mode === "live" || goLive === "done" ? <p>{t("You're now Live.", "Sasa uko Halisi.")}</p> : (
          <button type="button" className="btn btn-lime" onClick={async () => {
            try { await api("/account/mode", { mode: "live" }); setGoLive("done"); revalidate.revalidate(); } catch (e) { setGoLive(e as ApiError); }
          }}>{t("Switch to Live", "Badili kwenda Halisi")}</button>
        )}
        {goLive instanceof ApiError && <ErrorState error={goLive} />}
        <div className="flow-actions"><Link className="btn btn-primary" to="/markets">{t("Buy", "Nunua")}</Link><Link className="btn btn-ghost" to="/">{t("Home", "Nyumbani")}</Link></div>
      </section>
    </div>
  );

  return (
    <div className="page narrow">
      <Link className="back" to="/fund"><span aria-hidden="true">←</span> {t("Add money", "Ongeza pesa")}</Link>
      <h1>{t("Receive USDC", "Pokea USDC")}</h1>
      <div className="segmented" role="group" aria-label={t("Network", "Mtandao")}>
        <button type="button" aria-pressed={net === "solana"} onClick={() => setNet("solana")}>Solana</button>
        <button type="button" aria-pressed={net === "base"} onClick={() => setNet("base")}>Base</button>
      </div>
      <section className="card address-card" aria-labelledby="addr-title">
        <h2 id="addr-title" className="visually-hidden">{t("Your address", "Anwani yako")}</h2>
        <QR text={address} label={t(`QR code of your ${net} address`, `Msimbo QR wa anwani yako ya ${net}`)} />
        <div>
          <p className="muted small">{t("Scan with your phone wallet, or copy:", "Changanua kwa pochi yako, au nakili:")}</p>
          <p className="mono addr">{address}</p>
          <div className="flow-actions">
            <CopyButton text={address} label={t("Copy address", "Nakili anwani")}>{t("Copy address", "Nakili anwani")}</CopyButton>
            {typeof navigator.share === "function" && <button type="button" className="btn btn-ghost btn-small" onClick={() => navigator.share({ text: address }).catch(() => {})}>{t("Share", "Shiriki")}</button>}
          </div>
        </div>
      </section>
      <p className="notice warn-note" role="note">⚠ {net === "solana" ? t("Send USDC on Solana only. Other coins or networks can be lost.", "Tuma USDC kwenye Solana pekee. Sarafu au mitandao mingine inaweza kupotea.")
        : t("Send USDC on Base only. Halisi trades best with USDC on Solana.", "Tuma USDC kwenye Base pekee.")}</p>
      {f.error ? <ErrorState error={f.error} onRetry={f.reload} /> : !f.data ? <Loading rows={1} /> : (
        <p className="watching" aria-live="polite"><span className="spinner small-spin" aria-hidden="true" /> {t("Waiting for your deposit…", "Inasubiri amana yako…")} {f.data.usdc ? <>{t("Balance", "Salio")}: <b className="num">{money(f.data.usdc.total)}</b> USDC</> : t("(balance unavailable right now)", "(salio halipatikani sasa)")}</p>
      )}
    </div>
  );
}

export function familyMessage(address: string, link: string, sw: boolean) {
  return sw
    ? `Habari! Ninawekeza kwenye hisa za Marekani kwa Halisi. Unaweza kunitumia USDC kwenye mtandao wa Solana:\n${address}\n\n1. Fungua Coinbase, Cash App au Kraken\n2. Chagua Tuma → USDC → mtandao wa Solana\n3. Bandika anwani hii\n\nMaelezo: ${link}`
    : `Hi! I'm investing in U.S. stocks with Halisi. You can send me USDC on the Solana network:\n${address}\n\n1. Open Coinbase, Cash App or Kraken\n2. Choose Send → USDC → Solana network\n3. Paste this address\n\nDetails: ${link}`;
}

export function Family() {
  const { t, lang } = useLang();
  const me = useMe();
  const address = solanaOf(me.wallets);
  const link = `${location.origin}/app/pay/${address}${me.displayName ? `?n=${encodeURIComponent(me.displayName)}` : ""}`;
  const msg = familyMessage(address, link, lang === "sw");
  useEffect(() => { document.title = "Ask family · Halisi"; }, []);
  return (
    <div className="page narrow">
      <Link className="back" to="/fund"><span aria-hidden="true">←</span> {t("Add money", "Ongeza pesa")}</Link>
      <h1>{t("Ask family abroad", "Omba familia nje ya nchi")}</h1>
      <p className="muted">{t("USDC is often cheaper than a 5–8% remittance. Share this message; it has your address and simple steps.", "USDC mara nyingi ni nafuu kuliko kutuma pesa kwa 5–8%.")}</p>
      <figure className="card message"><figcaption className="muted small">{t("Message preview", "Muhtasari wa ujumbe")}</figcaption><pre>{msg}</pre></figure>
      <div className="flow-actions">
        <a className="btn btn-primary" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
        <a className="btn btn-ghost" href={`sms:?&body=${encodeURIComponent(msg)}`}>SMS</a>
        <CopyButton text={msg} label={t("Copy message", "Nakili ujumbe")}>{t("Copy message", "Nakili ujumbe")}</CopyButton>
        <CopyButton text={link} label={t("Copy link", "Nakili kiungo")}>{t("Copy link", "Nakili kiungo")}</CopyButton>
      </div>
    </div>
  );
}

export function Mpesa() {
  const { t } = useLang();
  useEffect(() => { document.title = "From M-Pesa · Halisi"; }, []);
  return (
    <div className="page narrow prose">
      <Link className="back" to="/fund"><span aria-hidden="true">←</span> {t("Add money", "Ongeza pesa")}</Link>
      <h1>{t("From M-Pesa", "Kutoka M-Pesa")}</h1>
      <MpesaDirect />
      <h2>{t("Other routes", "Njia nyingine")}</h2>
      <h3>{t("Route A: P2P on a large exchange", "Njia A: P2P kwenye soko kubwa")}</h3>
      <ol>
        <li>{t("Pick a seller with a long, high-completion record.", "Chagua muuzaji mwenye rekodi nzuri ndefu.")}</li>
        <li>{t("Pay by M-Pesa only after the exchange locks the seller's USDC in escrow.", "Lipa kwa M-Pesa baada tu ya soko kufunga USDC ya muuzaji.")}</li>
        <li>{t("Confirm payment in the app and wait for the release.", "Thibitisha malipo kwenye programu na usubiri.")}</li>
        <li>{t("Withdraw USDC on Solana to your Halisi address. Test with a small amount first.", "Toa USDC kwenye Solana kwenda anwani yako ya Halisi. Jaribu kiasi kidogo kwanza.")}</li>
      </ol>
      <h3>{t("Route B: stablecoin ramp providers", "Njia B: watoa huduma wa stablecoin")}</h3>
      <p>{t("Some companies link M-Pesa to stablecoins. Check that they applied for a VASP licence under Kenya's 2025 Act. Fees are often 1.5–3%.", "Baadhi ya kampuni huunganisha M-Pesa na stablecoins. Hakikisha wameomba leseni ya VASP. Ada mara nyingi ni 1.5–3%.")}</p>
      <section className="notice warn-note" aria-labelledby="risk-title">
        <h2 id="risk-title">⚠ {t("Risks", "Hatari")}</h2>
        <ul>
          <li>{t("Payment-reversal scams and fake \"payment received\" SMS.", "Ulaghai wa kurudisha malipo na SMS bandia.")}</li>
          <li>{t("Sellers who ask you to chat outside the app.", "Wauzaji wanaokuomba kuzungumza nje ya programu.")}</li>
          <li>{t("Exchanges unlicensed in Kenya; no investor protection.", "Masoko yasiyo na leseni Kenya; hakuna ulinzi.")}</li>
          <li>{t("USDC on the wrong network can be lost. Halisi uses Solana.", "USDC kwenye mtandao usio sahihi inaweza kupotea. Halisi inatumia Solana.")}</li>
        </ul>
      </section>
      <div className="flow-actions"><Link className="btn btn-primary" to="/fund/receive">{t("Show my Solana address", "Onyesha anwani yangu ya Solana")}</Link><a className="btn btn-ghost" href="/learn/m-pesa-to-usdc">{t("Full guide", "Mwongozo kamili")}</a></div>
    </div>
  );
}

type Ramp = { id: string; status: "created" | "pending" | "completed" | "failed" | "expired"; amountUsd: string; usdc: string | null; fee: string | null; txHash: string | null; failureReason: string | null };
const RAMP_KEY = "halisi.ramp"; // the last top-up, so its status shows when the user comes back from PayPal

/** M-Pesa → PayPal → True Markets onramp: USDC lands in the user's own wallet. */
function MpesaDirect() {
  const { t } = useLang();
  const [amount, setAmount] = useState("10");
  const [method, setMethod] = useState<"PAYPAL" | "GOOGLE_PAY">("PAYPAL");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [rampId] = useState(() => { try { return localStorage.getItem(RAMP_KEY); } catch { return null; } });
  const ramp = useApi<Ramp>(rampId ? `/fund/ramps/${rampId}` : null, 10_000);
  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const r = await api<{ id: string; redirectUrl: string }>("/fund/ramps", { amountUsd: amount, method });
      try { localStorage.setItem(RAMP_KEY, r.id); } catch { /* status just won't show on return */ }
      location.assign(r.redirectUrl);
    } catch (err) {
      if (err instanceof ApiError) setError(err);
      setBusy(false);
    }
  };
  const st = ramp.data;
  return (
    <section className="card" aria-labelledby="direct-title">
      <h2 id="direct-title">{t("Direct: M-Pesa → PayPal → Halisi", "Moja kwa moja: M-Pesa → PayPal → Halisi")}</h2>
      <ol>
        <li>{t("Top up your PayPal balance from M-Pesa with the PayPal service in the M-PESA app.", "Ongeza salio la PayPal kutoka M-Pesa kwa huduma ya PayPal ndani ya programu ya M-PESA.")}</li>
        <li>{t("Enter an amount below and continue to PayPal. True Markets buys USDC and sends it to your own Halisi wallet.", "Weka kiasi hapa chini uendelee PayPal. True Markets inanunua USDC na kuituma kwenye pochi yako ya Halisi.")}</li>
        <li>{t("Come back here. The USDC shows in your balance when it settles.", "Rudi hapa. USDC itaonekana kwenye salio ikifika.")}</li>
      </ol>
      {st && (
        <p className={`notice${st.status === "failed" ? " error" : ""}`} role="status">
          {st.status === "completed" ? t(`Your top-up arrived: ${st.usdc ?? st.amountUsd} USDC.`, `Pesa yako imefika: ${st.usdc ?? st.amountUsd} USDC.`)
            : st.status === "failed" ? t(`Your last top-up failed. ${st.failureReason ?? ""}`, `Malipo yako ya mwisho yameshindwa. ${st.failureReason ?? ""}`)
            : st.status === "expired" ? t("Your last top-up expired before payment. Start a new one.", "Malipo ya mwisho yameisha muda. Anza mapya.")
            : t(`Your $${st.amountUsd} top-up is ${st.status === "pending" ? "settling" : "waiting for payment"}.`, `Malipo yako ya $${st.amountUsd} yanasubiri.`)}
        </p>
      )}
      <form className="stack" onSubmit={start}>
        <label htmlFor="ramp-amount">{t("Amount in USD ($5 to $500)", "Kiasi kwa USD ($5 hadi $500)")}</label>
        <input id="ramp-amount" inputMode="decimal" pattern="[0-9]{1,3}([.][0-9]{1,2})?" required value={amount} onChange={(e) => setAmount(e.target.value)} />
        <fieldset className="seg">
          <legend>{t("Pay with", "Lipa kwa")}</legend>
          <label><input type="radio" name="ramp-method" checked={method === "PAYPAL"} onChange={() => setMethod("PAYPAL")} /> PayPal</label>
          <label><input type="radio" name="ramp-method" checked={method === "GOOGLE_PAY"} onChange={() => setMethod("GOOGLE_PAY")} /> {t("Card (Google Pay)", "Kadi (Google Pay)")}</label>
        </fieldset>
        {error && <p className="notice error" role="alert">{error.message}{error.requestId ? ` (${error.requestId})` : ""}</p>}
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? t("Opening the payment page…", "Inafungua ukurasa wa malipo…") : t("Continue to pay", "Endelea kulipa")}</button>
      </form>
      <p className="muted small">{t("The provider may ask you to verify your phone and accept its terms the first time. Fees are shown on its page before you pay.", "Mtoa huduma anaweza kukuomba uthibitishe simu yako mara ya kwanza. Ada zinaonyeshwa kabla ya kulipa.")}</p>
    </section>
  );
}

/** Public family-funding page: a relative opens the link and sees where and how to send. No login, no account data beyond the address. */
export function PayLink() {
  const { address = "" } = useParams();
  const [q] = useSearchParams();
  const { t } = useLang();
  const valid = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address); // base58 Solana address
  const name = (q.get("n") ?? "").slice(0, 40);
  useEffect(() => { document.title = "Send USDC · Halisi"; }, []);
  return (
    <div className="public">
      <header className="public-head on-indigo">
        <a href="/"><img src="/brand/halisi-lockup-on-indigo.svg" alt="Halisi home" height="36" /></a>
      </header>
      <main className="page narrow">
        {!valid ? <p className="notice error">{t("This link is broken. Ask for a new one.", "Kiungo hiki kimeharibika. Omba kipya.")}</p> : <>
          <h1>{name ? t(`Send USDC to ${name}`, `Tuma USDC kwa ${name}`) : t("Send USDC", "Tuma USDC")}</h1>
          <p className="muted">{t("This is a Halisi wallet. Only its owner's passkey can move the money.", "Hii ni pochi ya Halisi. Ni passkey ya mmiliki pekee inayoweza kuhamisha pesa.")}</p>
          <section className="card address-card">
            <QR text={address} label={t("QR code of the Solana address", "Msimbo QR wa anwani ya Solana")} />
            <div><p className="mono addr">{address}</p><CopyButton text={address} label={t("Copy address", "Nakili anwani")}>{t("Copy address", "Nakili anwani")}</CopyButton></div>
          </section>
          <ol className="steps-list">
            <li>{t("Open Coinbase, Cash App, Kraken or any wallet.", "Fungua Coinbase, Cash App, Kraken au pochi yoyote.")}</li>
            <li>{t("Choose Send → USDC → Solana network.", "Chagua Tuma → USDC → mtandao wa Solana.")}</li>
            <li>{t("Paste the address above and send.", "Bandika anwani hapo juu na utume.")}</li>
          </ol>
          <p className="notice warn-note">⚠ {t("USDC on Solana only. Other coins or networks can be lost.", "USDC kwenye Solana pekee.")}</p>
        </>}
      </main>
    </div>
  );
}
