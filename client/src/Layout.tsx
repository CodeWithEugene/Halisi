// App shell (UI/web.md): bottom tabs < 600 px, rail 600–1023, sidebar + top bar ≥ 1024. Same five destinations everywhere.
import { useEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useRouteLoaderData } from "react-router";
import type { Me } from "./api";
import { marketLine, setLang, useApi, useLang, type MarketStatus } from "./lib";
import { ThemeToggle } from "./ThemeToggle";
import { ModeChip } from "./ui";
import "./app.css";

export const useMe = () => useRouteLoaderData("app") as Me;

const I = {
  home: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  markets: "M3 3v18h18M7 15l4-4 3 3 5-6",
  mshauri: "M12 3l2.2 5.3L20 9l-4.4 3.8L17 19l-5-3-5 3 1.4-6.2L4 9l5.8-.7z",
  portfolio: "M4 7h16v13H4zM9 7V4h6v3M4 12h16",
  account: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
};
const Icon = ({ d }: { d: string }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);

function Nav({ className }: { className: string }) {
  const { t } = useLang();
  const items = [
    { to: "/", end: true, label: t("Home", "Nyumbani"), d: I.home },
    { to: "/markets", label: t("Markets", "Masoko"), d: I.markets },
    { to: "/mshauri", label: "Mshauri", d: I.mshauri, raised: true },
    { to: "/portfolio", label: t("Portfolio", "Mali yangu"), d: I.portfolio },
    { to: "/account", label: t("Account", "Akaunti"), d: I.account },
  ];
  return (
    <nav className={className} aria-label={t("Main", "Kuu")}>
      <ul>
        {items.map((i) => (
          <li key={i.to}>
            {/* NavLink sets aria-current="page" on the active item */}
            <NavLink to={i.to} end={i.end} className={i.raised ? "raised" : undefined}><span className="nav-icon"><Icon d={i.d} /></span><span className="nav-label">{i.label}</span></NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Search() {
  const { t } = useLang();
  const ref = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); ref.current?.focus(); } };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  return (
    <form role="search" className="top-search" onSubmit={(e) => { e.preventDefault(); navigate(`/markets?q=${encodeURIComponent(ref.current!.value.trim())}`); }}>
      <label className="visually-hidden" htmlFor="top-q">{t("Search stocks", "Tafuta hisa")}</label>
      <input ref={ref} id="top-q" type="search" placeholder={t("Search stocks  ⌘K", "Tafuta hisa  ⌘K")} autoComplete="off" />
    </form>
  );
}

export function LangToggle() {
  const { lang } = useLang();
  return (
    <button type="button" className="theme-toggle lang-toggle" onClick={() => setLang(lang === "en" ? "sw" : "en")}
      aria-label={lang === "en" ? "Badilisha kwa Kiswahili" : "Switch to English"} lang={lang === "en" ? "sw" : "en"}>
      {lang === "en" ? "SW" : "EN"}
    </button>
  );
}

export function AppShell() {
  const me = useMe();
  const { t } = useLang();
  const { pathname } = useLocation();
  const status = useApi<MarketStatus>("/market-hours", 60_000);
  const inFlow = pathname.startsWith("/trade/");
  useEffect(() => { document.querySelector<HTMLElement>("main")?.focus({ preventScroll: true }); scrollTo(0, 0); }, [pathname]);
  return (
    <div className={`shell${inFlow ? " in-flow" : ""}`}>
      <aside className="sidebar">
        <Link to="/" className="side-logo" aria-label="Halisi home">
          <img className="for-light" src="/brand/halisi-lockup.svg" alt="" height="32" />
          <img className="for-dark" src="/brand/halisi-lockup-on-dark.svg" alt="" height="32" />
        </Link>
        <Nav className="side-nav" />
        <div className="side-foot">
          <ModeChip mode={me.mode} />
          <Link className="btn btn-primary btn-block" to="/fund">{t("Add money", "Ongeza pesa")}</Link>
        </div>
      </aside>
      <header className="topbar">
        <Link to="/" className="top-logo" aria-label="Halisi home">
          <img src="/brand/halisi-mark.svg" alt="" height="32" width="32" />
        </Link>
        <Search />
        {status.data && <p className="top-status muted">{marketLine(status.data, t)}</p>}
        <span className="top-mode"><ModeChip mode={me.mode} /></span>
        <LangToggle />
        <ThemeToggle />
      </header>
      <main className="content" tabIndex={-1}><Outlet /></main>
      {!inFlow && <Nav className="tabbar" />}
    </div>
  );
}
