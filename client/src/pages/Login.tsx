// S06 Sign in + S04 Create wallet: Indigo brand panel on the left, the sign-in card on the right.
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { createWallet, passkeysAvailable, signIn, UNSUPPORTED, type PasskeyError } from "../passkey";
import { ThemeToggle } from "../ThemeToggle";
import "./Login.css";

type Tab = "signin" | "create";

export function Login() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>(params.get("tab") === "create" ? "create" : "signin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PasskeyError | null>(null);
  const [supported, setSupported] = useState(true);
  const [name, setName] = useState("");
  const [agreed, setAgreed] = useState(false);

  useEffect(() => { document.title = tab === "signin" ? "Sign in · Halisi" : "Create your wallet · Halisi"; }, [tab]);
  useEffect(() => { passkeysAvailable().then((ok) => { setSupported(ok); if (!ok) setError(UNSUPPORTED); }); }, []);

  const notice = params.get("expired") ? "Your session ended. Sign in again."
    : params.get("signedout") ? "You're signed out. See you soon." : null;

  async function run(action: () => Promise<PasskeyError | null>) {
    setBusy(true); setError(null);
    const err = await action();
    setBusy(false);
    const next = params.get("next"); // same-app paths only, never another origin
    if (!err) return navigate(next?.startsWith("/") && !next.startsWith("//") ? next : tab === "create" ? "/?welcome=1" : "/", { replace: true });
    if (err.code === "exists") setTab("signin");
    if (err.code === "country_restricted") return navigate("/restricted", { replace: true });
    setError(err);
  }

  const switchTab = (t: Tab) => { setTab(t); if (supported) setError(null); };

  return (
    <div className="login">
      <aside className="login-brand on-indigo" aria-label="About Halisi">
        <a href="/" className="brand-logo"><img src="/brand/halisi-lockup-on-indigo.svg" alt="Halisi home" height="44" /></a>
        <div className="brand-copy">
          <h2>{tab === "signin" ? "Karibu tena." : "Karibu."}</h2>
          <p>Own U.S. stocks from anywhere, at the real price, with proof. Your fingerprint is the only key.</p>
        </div>
        <figure className="proof-card" aria-label="Example Halisi Receipt">
          <figcaption>✓ Halisi Receipt</figcaption>
          <dl className="mono">
            <div><dt>Bought</dt><dd>Apple · $10.00</dd></div>
            <div><dt>Real price</dt><dd>✓ checked across listings</dd></div>
            <div><dt>Signed by</dt><dd>your passkey</dd></div>
          </dl>
        </figure>
        <ul className="brand-points">
          <li>No passwords, no seed phrase</li>
          <li>Nobody can move your money alone, not even us</li>
          <li>Try it free in demo mode with $1,000 of pretend money</li>
        </ul>
      </aside>

      <main className="login-main">
        <div className="login-top">
          <a className="btn btn-ghost home-btn" href="/"><span aria-hidden="true">←</span> Home</a>
          <ThemeToggle />
        </div>
        <section className="login-card" aria-labelledby="login-title">
          <div className="tabs" role="tablist" aria-label="Sign in or create a wallet">
            <button role="tab" type="button" id="tab-signin" aria-controls="panel" aria-selected={tab === "signin"} onClick={() => switchTab("signin")}>Sign in</button>
            <button role="tab" type="button" id="tab-create" aria-controls="panel" aria-selected={tab === "create"} onClick={() => switchTab("create")}>Create wallet</button>
          </div>

          <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="panel">
            {tab === "signin" ? (
              <>
                <h1 id="login-title">Sign in to Halisi</h1>
                <p className="muted">Use the passkey on this phone or laptop: your fingerprint, face or screen lock.</p>
                {notice && <p className="notice" role="status">{notice}</p>}
                <ErrorNote error={error} />
                <button className="btn btn-primary btn-block" type="button" disabled={!supported || busy} aria-busy={busy}
                  onClick={() => run(signIn)}>
                  {busy ? <><span className="spinner" aria-hidden="true" /> Waiting for your passkey…</> : <><Fingerprint /> Sign in with passkey</>}
                </button>
                <p className="switch">New to Halisi? <button type="button" className="link" onClick={() => switchTab("create")}>Create a wallet</button></p>
              </>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); run(() => createWallet(name.trim())); }}>
                <h1 id="login-title">Create your wallet</h1>
                <p className="muted">Your passkey stays on this device and syncs with your Google or Apple account. No passwords, no seed phrase.</p>
                <label className="field">
                  <span>What should we call you? <span className="muted">(optional)</span></span>
                  <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="nickname" />
                </label>
                <fieldset className="disclosures">
                  <legend>Before you start</legend>
                  <ul>
                    <li><b>Prototype.</b> Halisi is not a licensed investment service yet.</li>
                    <li><b>Not shares.</b> Tokenized stocks track a share's price; you get no votes.</li>
                    <li><b>Risk.</b> Prices go down as well as up. You can lose money.</li>
                  </ul>
                  <label className="check"><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} required /> I understand</label>
                </fieldset>
                <ErrorNote error={error} />
                <button className="btn btn-primary btn-block" type="submit" disabled={!supported || busy || !agreed} aria-busy={busy}>
                  {busy ? <><span className="spinner" aria-hidden="true" /> Creating your wallet…</> : <><Fingerprint /> Create with fingerprint</>}
                </button>
                <p className="switch">Already have a wallet? <button type="button" className="link" onClick={() => switchTab("signin")}>Sign in</button></p>
              </form>
            )}
          </div>
          <p className="fine">Need help? <a href="/faq">Read the FAQ</a> or <a href="https://wa.me/254746152008">WhatsApp us</a>. <a href="/">Back to the website</a></p>
        </section>
      </main>
    </div>
  );
}

function ErrorNote({ error }: { error: PasskeyError | null }) {
  return (
    <div role="alert" aria-live="assertive">
      {error && <p className="notice error">{error.message}{error.requestId && <span className="ref">Error code: <span className="mono">{error.requestId}</span></span>}</p>}
    </div>
  );
}

const Fingerprint = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M12 11v3a8 8 0 0 1-1.5 4.5M8.5 7.5A5 5 0 0 1 17 11v2a12 12 0 0 1-.6 3.8M7 11a5 5 0 0 1 .4-2M7 14.5a9 9 0 0 1-.3 2.5M5 6.5A8 8 0 0 1 19.5 9M4 10.5V12a11 11 0 0 1-.4 3M14.5 20a15 15 0 0 0 1-3" />
  </svg>
);
