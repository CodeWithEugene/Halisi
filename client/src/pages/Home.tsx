// Signed-in landing (placeholder for S07 Home until the trading screens land): who you are, your wallets, sign out.
import { useState } from "react";
import { useLoaderData, useNavigate } from "react-router";
import { api, type Me } from "../api";
import "./Home.css";

export function Home() {
  const me = useLoaderData() as Me;
  const navigate = useNavigate();
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function signOut() {
    try { await api("/auth/logout", {}); navigate("/login?signedout=1", { replace: true }); }
    catch (e) { setError((e as Error).message); }
  }
  async function copy(address: string) {
    try { await navigator.clipboard.writeText(address); setCopied(address); setTimeout(() => setCopied(null), 2000); } catch {}
  }

  return (
    <main className="home">
      <header className="home-head on-indigo">
        <a href="/" aria-label="Halisi home"><img src="/brand/halisi-lockup-on-indigo.svg" alt="Halisi" height="32" /></a>
        <button className="btn btn-lime" type="button" onClick={signOut}>Sign out</button>
      </header>
      <section className="home-body">
        <p className="chip">Practice mode</p>
        <h1>Karibu{me.displayName ? `, ${me.displayName}` : ""}.</h1>
        <p className="muted">Your wallet is ready and only your passkey can sign for it. Trading screens arrive next; for now you can see your wallet addresses.</p>
        {error && <p className="notice error" role="alert">{error}</p>}
        <ul className="wallets">
          {me.wallets.map((w) => (
            <li key={w.address}>
              <span className="chain">{w.chain_family === "solana" ? "Solana" : "EVM"}</span>
              <span className="mono addr">{w.address}</span>
              <button className="btn btn-ghost" type="button" onClick={() => copy(w.address)}>{copied === w.address ? "Copied" : "Copy"}</button>
            </li>
          ))}
        </ul>
        <p className="muted small">Wallet created {new Date(me.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}.</p>
      </section>
    </main>
  );
}
