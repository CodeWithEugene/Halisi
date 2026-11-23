// S28 Account, S29 Security, S30 Disclosures, S31 Help. Desktop: section list on the left, detail on the right.
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate, useRevalidator } from "react-router";
import { api, ApiError } from "../api";
import { LangToggle, useMe } from "../Layout";
import { money, timeEAT, useApi, useLang } from "../lib";
import { ThemeToggle } from "../ThemeToggle";
import { CopyButton, ErrorState, Loading, ModeChip } from "../ui";

type Account = { displayName: string | null; wallets: { address: string; chain_family: string }[]; mode: "practice" | "live"; createdAt: string;
  limits: { tradeCapUsd: string; dailyCapUsd: string; practiceCapUsd: string; practiceStartUsd: string }; passkeys: { id: string; transports: string[]; createdAt: string }[] };

export function AccountLayout() {
  const { t } = useLang();
  return (
    <div className="page">
      <header className="band band-short on-indigo"><h1>{t("Account", "Akaunti")}</h1></header>
      <div className="sheet-body settings">
        <nav className="settings-nav" aria-label={t("Account sections", "Sehemu za akaunti")}>
          <ul>
            <li><NavLink to="/account" end>{t("Profile & settings", "Wasifu na mipangilio")}</NavLink></li>
            <li><NavLink to="/account/security">{t("Security", "Usalama")}</NavLink></li>
            <li><NavLink to="/account/disclosures">{t("Disclosures & legal", "Taarifa na sheria")}</NavLink></li>
            <li><NavLink to="/account/help">{t("Help", "Msaada")}</NavLink></li>
          </ul>
        </nav>
        <div className="settings-body"><Outlet /></div>
      </div>
    </div>
  );
}

export function AccountHome() {
  const { t, lang } = useLang();
  const me = useMe();
  const navigate = useNavigate();
  const revalidate = useRevalidator();
  const a = useApi<Account>("/account");
  const [name, setName] = useState(me.displayName ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  useEffect(() => { document.title = "Account · Halisi"; }, []);

  async function act(fn: () => Promise<unknown>, ok: string) {
    setError(null); setMsg(null);
    try { await fn(); setMsg(ok); revalidate.revalidate(); a.reload(); } catch (e) { setError(e as ApiError); }
  }
  if (a.error) return <ErrorState error={a.error} onRetry={a.reload} />;
  if (!a.data) return <Loading rows={6} />;
  const d = a.data;
  return (
    <>
      <section className="card" aria-labelledby="prof">
        <h2 id="prof">{t("Profile", "Wasifu")}</h2>
        <form className="inline-form" onSubmit={(e) => { e.preventDefault(); act(() => api("/account/name", { displayName: name }), t("Saved.", "Imehifadhiwa.")); }}>
          <label htmlFor="nm">{t("Name", "Jina")}</label>
          <input id="nm" value={name} maxLength={40} autoComplete="nickname" onChange={(e) => setName(e.target.value)} />
          <button className="btn btn-ghost btn-small" type="submit">{t("Save", "Hifadhi")}</button>
        </form>
        <p className="muted small">{t("Wallet created", "Pochi iliundwa")} {timeEAT(d.createdAt)}</p>
      </section>

      <section className="card" aria-labelledby="wal">
        <h2 id="wal">{t("Wallet addresses", "Anwani za pochi")}</h2>
        <ul className="addr-mini">{d.wallets.map((w) => <li key={w.address}><b>{w.chain_family === "solana" ? "Solana" : "EVM (Base)"}</b><span className="mono addr">{w.address}</span><CopyButton text={w.address} label={`${t("Copy", "Nakili")} ${w.chain_family}`} /></li>)}</ul>
      </section>

      <section className="card" aria-labelledby="mode">
        <div className="card-head"><h2 id="mode">{t("Mode", "Hali")}</h2><ModeChip mode={d.mode} /></div>
        <p>{d.mode === "practice"
          ? t(`Practice: real prices, pretend money (${money(d.limits.practiceStartUsd)} to start). Up to ${money(d.limits.practiceCapUsd)} per trade.`, `Mazoezi: bei halisi, pesa za kujifanya (${money(d.limits.practiceStartUsd)} kuanza).`)
          : t(`Live: real USDC in your wallet. Up to ${money(d.limits.tradeCapUsd)} per trade and ${money(d.limits.dailyCapUsd)} a day while Halisi is a prototype.`, `Halisi: USDC halisi. Hadi ${money(d.limits.tradeCapUsd)} kwa biashara na ${money(d.limits.dailyCapUsd)} kwa siku.`)}</p>
        {d.mode === "practice"
          ? <button type="button" className="btn btn-primary" onClick={() => act(() => api("/account/mode", { mode: "live" }), t("You're Live.", "Uko Halisi."))}>{t("Go live", "Anza halisi")}</button>
          : <button type="button" className="btn btn-ghost" onClick={() => act(() => api("/account/mode", { mode: "practice" }), t("Back to practice.", "Umerudi mazoezini."))}>{t("Switch to practice", "Badili kwenda mazoezi")}</button>}
        {error?.code === "no_funds" && <p><Link to="/fund/receive">{t("Add USDC first →", "Ongeza USDC kwanza →")}</Link></p>}
      </section>

      <section className="card" aria-labelledby="prefs">
        <h2 id="prefs">{t("Language and theme", "Lugha na mandhari")}</h2>
        <p className="pref-row"><span>{lang === "en" ? "English" : "Kiswahili"}</span><LangToggle /></p>
        <p className="pref-row"><span>{t("Light / dark", "Mwanga / giza")}</span><ThemeToggle /></p>
      </section>

      <div aria-live="polite">{msg && <p className="notice">{msg}</p>}{error && <ErrorState error={error} />}</div>

      <section className="card" aria-labelledby="about">
        <h2 id="about">{t("About", "Kuhusu")}</h2>
        <p className="muted">{t("Halisi prototype for the True Markets Call for Builders. Not a licensed investment service.", "Mfano wa Halisi kwa True Markets. Si huduma ya uwekezaji yenye leseni.")}</p>
        <button type="button" className="btn btn-ghost" onClick={async () => { await api("/auth/logout", {}).catch(() => {}); navigate("/login?signedout=1", { replace: true }); }}>{t("Sign out", "Ondoka")}</button>
      </section>
    </>
  );
}

export function Security() {
  const { t } = useLang();
  const a = useApi<Account>("/account");
  useEffect(() => { document.title = "Security · Halisi"; }, []);
  return (
    <>
      <section className="card" aria-labelledby="pk">
        <h2 id="pk">{t("Passkeys on this account", "Passkey kwenye akaunti hii")}</h2>
        {a.error ? <ErrorState error={a.error} onRetry={a.reload} /> : !a.data ? <Loading rows={1} /> : (
          <ul className="rows">{a.data.passkeys.map((p) => <li key={p.id} className="act-row"><span aria-hidden="true">🔑</span><span><b className="mono">{p.id}…</b><span className="muted small block">{p.transports.includes("hybrid") ? t("Phone (synced)", "Simu") : p.transports.includes("internal") ? t("This device (synced)", "Kifaa hiki") : t("Passkey", "Passkey")} · {timeEAT(p.createdAt)}</span></span></li>)}</ul>
        )}
      </section>
      <section className="card prose" aria-labelledby="how">
        <h2 id="how">{t("How your wallet is protected", "Jinsi pochi yako inavyolindwa")}</h2>
        <p>{t("Every money movement needs two approvals: your passkey (fingerprint, face or screen lock) and True Markets. Neither can move funds alone.", "Kila uhamisho wa pesa unahitaji idhini mbili: passkey yako na True Markets.")}</p>
        <h3>{t("What Halisi can't do", "Kile Halisi haiwezi kufanya")}</h3>
        <ul>
          <li>{t("Move your money: we hold no key that signs for your wallet.", "Kuhamisha pesa zako: hatuna ufunguo wa pochi yako.")}</li>
          <li>{t("See your fingerprint or face: they never leave your device.", "Kuona alama ya kidole au uso wako.")}</li>
          <li>{t("Let Mshauri trade: it only suggests; you approve each order.", "Kumruhusu Mshauri kufanya biashara.")}</li>
        </ul>
        <h3>{t("Lost your phone?", "Umepoteza simu?")}</h3>
        <p>{t("Your passkey syncs through your Google or Apple account. Sign in on a new device with that account and your Halisi passkey comes back. If you also lose that account, contact us before anything else.", "Passkey yako inasawazishwa kupitia akaunti yako ya Google au Apple. Ingia kwenye kifaa kipya na passkey itarudi.")}</p>
      </section>
    </>
  );
}

export function Disclosures() {
  const { t } = useLang();
  useEffect(() => { document.title = "Disclosures · Halisi"; }, []);
  return (
    <section className="card prose" aria-labelledby="disc">
      <h2 id="disc">{t("Disclosures and legal", "Taarifa na sheria")}</h2>
      <p><b>{t("Prototype.", "Mfano.")}</b> {t("Halisi is a hackathon prototype, not a licensed investment service in Kenya or anywhere else.", "Halisi ni mfano, si huduma yenye leseni.")}</p>
      <p><b>{t("Tokenized stocks aren't shares.", "Hisa za kidijitali si hisa halisi.")}</b> {t("A token tracks a share's price and is backed by the issuer (Robinhood, Coinbase or xStocks). You get no votes, and you rely on the issuer.", "Tokeni inafuata bei ya hisa na inaungwa mkono na mtoaji. Huna kura.")}</p>
      <p><b>{t("You can lose money.", "Unaweza kupoteza pesa.")}</b> {t("Prices move, the shilling–dollar rate moves, and there is no local investor-protection scheme.", "Bei hubadilika na hakuna mpango wa ulinzi wa wawekezaji.")}</p>
      <p><b>{t("Not available in the U.S. or U.K.", "Haipatikani Marekani au Uingereza.")}</b> {t("Tokenized stocks can't be offered to people there; access depends on where you connect from.", "Hisa hizi haziwezi kutolewa huko.")}</p>
      <ul>
        <li><a href="/legal/risk">{t("Risk disclosure", "Taarifa ya hatari")}</a></li>
        <li><a href="/legal/terms">{t("Terms", "Masharti")}</a></li>
        <li><a href="/legal/privacy">{t("Privacy", "Faragha")}</a></li>
        <li><a href="/learn/what-is-a-tokenized-stock">{t("Tokenized stocks explained", "Hisa za kidijitali zimeelezwa")}</a></li>
      </ul>
    </section>
  );
}

export function Help() {
  const { t } = useLang();
  const s = useApi<{ trueMarkets: "ok" | "down"; mshauri: "ok" | "offline" }>("/status");
  useEffect(() => { document.title = "Help · Halisi"; }, []);
  const faq: [string, string][] = [
    [t("Is the money in practice mode real?", "Je, pesa za mazoezi ni halisi?"), t("No. Prices and quotes are real True Markets data, but practice USDC is pretend and nothing is placed on-chain.", "Hapana. Bei ni halisi, lakini USDC ya mazoezi ni ya kujifanya.")],
    [t("What is the Real-Price Check?", "Ukaguzi wa bei halisi ni nini?"), t("We compare every listing of the same stock across blockchains and pick the one closest to the middle price.", "Tunalinganisha kila orodha ya hisa moja na kuchagua iliyo karibu na bei ya kati.")],
    [t("How do I add real money?", "Ninaongezaje pesa halisi?"), t("Send USDC on Solana to your wallet address (Add money → Receive USDC), then switch to Live.", "Tuma USDC kwenye Solana kwenda anwani yako, kisha badili kwenda Halisi.")],
    [t("Can Halisi take my money?", "Je, Halisi inaweza kuchukua pesa zangu?"), t("No. Only your passkey can sign for your wallet, together with True Markets.", "Hapana. Ni passkey yako pekee inayoweza kuidhinisha.")],
    [t("Why does the price differ between chains?", "Kwa nini bei inatofautiana?"), t("Each chain has its own market. When the U.S. market is closed, gaps can grow.", "Kila mnyororo una soko lake. Soko likifungwa, tofauti zinaweza kukua.")],
  ];
  return (
    <>
      <section className="card" aria-labelledby="faq-h">
        <h2 id="faq-h">{t("Questions", "Maswali")}</h2>
        {faq.map(([q, a]) => <details key={q} className="faq"><summary>{q}</summary><p>{a}</p></details>)}
      </section>
      <section className="card" aria-labelledby="contact">
        <h2 id="contact">{t("Contact", "Wasiliana")}</h2>
        <p><a href="https://wa.me/254746152008">WhatsApp</a> · <a href="/faq">{t("Full FAQ", "Maswali yote")}</a></p>
        <p className="muted small">{t("When something fails, share the error code it shows so we can find it.", "Kitu kikishindwa, tutumie nambari ya hitilafu.")}</p>
      </section>
      <section className="card" aria-labelledby="st">
        <h2 id="st">{t("Service status", "Hali ya huduma")}</h2>
        {s.error ? <ErrorState error={s.error} onRetry={s.reload} /> : !s.data ? <Loading rows={2} /> : (
          <ul className="rows">
            <li className="pref-row"><span>True Markets</span><b className={s.data.trueMarkets === "ok" ? "gain" : "loss"}>{s.data.trueMarkets === "ok" ? t("✓ Working", "✓ Inafanya kazi") : t("✕ Not answering", "✕ Haijibu")}</b></li>
            <li className="pref-row"><span>Mshauri</span><b className={s.data.mshauri === "ok" ? "gain" : "loss"}>{s.data.mshauri === "ok" ? t("✓ Working", "✓ Inafanya kazi") : t("✕ Offline", "✕ Nje ya mtandao")}</b></li>
          </ul>
        )}
      </section>
    </>
  );
}
