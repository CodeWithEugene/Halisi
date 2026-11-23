// One screen for every full-page failure (UI/states.md §2.1).
import { useEffect, useState } from "react";
import { isRouteErrorResponse, Link, useRouteError } from "react-router";
import { ApiError } from "../api";
import "./ErrorScreen.css";

export type Kind = "not-found" | "crash" | "server" | "offline" | "restricted";

const COPY: Record<Kind, { tag: string; title: string; body: string }> = {
  "not-found": { tag: "404", title: "This page isn't here", body: "The link may be old, or the address has a typo. Your wallet and money are safe." },
  crash: { tag: "Oops", title: "Something broke on our side", body: "The app hit an error it didn't expect. Nothing was sent or charged. Reload to try again." },
  server: { tag: "503", title: "Halisi can't reach its server", body: "Our server or our wallet partner isn't answering right now. Your money stays in your wallet. Try again in a minute." },
  offline: { tag: "Offline", title: "You're offline", body: "Halisi needs the internet to show prices and sign trades. Check your data or Wi-Fi, then try again." },
  restricted: { tag: "Not yet", title: "Halisi isn't available in your country yet", body: "Tokenized U.S. stocks can't be offered to people in the United States or the United Kingdom. We'll tell you if that changes." },
};

export function ErrorScreen({ kind, requestId }: { kind: Kind; requestId?: string }) {
  const c = COPY[kind];
  useEffect(() => { document.title = `${c.title} · Halisi`; }, [c.title]);
  return (
    <main className="err pattern">
      <div className="err-card">
        <a href="/" className="err-logo" aria-label="Halisi home">
          <img src="/brand/halisi-mark.svg" alt="" width="44" height="44" />
          <picture><source media="(prefers-color-scheme: dark)" srcSet="/brand/halisi-wordmark-on-dark.svg" /><img src="/brand/halisi-wordmark.svg" alt="Halisi" height="22" className="wm" /></picture>
        </a>
        <p className="err-tag">{c.tag}</p>
        <h1>{c.title}</h1>
        <p className="muted">{c.body}</p>
        {kind === "restricted" && <Waitlist />}
        <div className="err-actions">
          {kind === "not-found" || kind === "restricted"
            ? <Link className="btn btn-primary" to="/">Go to Halisi</Link>
            : <button className="btn btn-primary" type="button" onClick={() => location.reload()}>Try again</button>}
          <a className="btn btn-ghost" href="/faq">Get help</a>
        </div>
        {requestId && <p className="err-ref">Error code: <span className="mono">{requestId}</span></p>}
      </div>
    </main>
  );
}

function Waitlist() {
  const [done, setDone] = useState(false);
  // shortcut: opens the user's mail app; a real waitlist endpoint comes with the growth work.
  return done ? <p className="notice" role="status">Thanks. We'll email you if Halisi opens in your country.</p> : (
    <form className="waitlist" onSubmit={(e) => {
      e.preventDefault();
      const email = new FormData(e.currentTarget).get("email");
      location.href = `mailto:eugenegabriel.ke@gmail.com?subject=${encodeURIComponent("Halisi waitlist")}&body=${encodeURIComponent(`Please add ${email}`)}`;
      setDone(true);
    }}>
      <label htmlFor="wl-email">Email me when it opens</label>
      <div><input id="wl-email" name="email" type="email" autoComplete="email" required /><button className="btn btn-lime" type="submit">Join</button></div>
    </form>
  );
}

/** Router error boundary: picks the right screen for whatever was thrown. */
export function RouteError() {
  const err = useRouteError();
  if (isRouteErrorResponse(err) && err.status === 404) return <ErrorScreen kind="not-found" />;
  if (err instanceof ApiError) {
    if (err.code === "country_restricted") return <ErrorScreen kind="restricted" requestId={err.requestId} />;
    if (err.code === "offline") return <ErrorScreen kind="offline" />;
    if (err.code === "server" || err.status >= 500) return <ErrorScreen kind="server" requestId={err.requestId} />;
  }
  console.error(err);
  return <ErrorScreen kind="crash" requestId={err instanceof ApiError ? err.requestId : undefined} />;
}
