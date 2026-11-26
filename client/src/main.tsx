import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Outlet, redirect } from "react-router";
import { RouterProvider } from "react-router/dom";
import { api, ApiError, type Me } from "./api";
import { ErrorScreen, RouteError } from "./pages/ErrorScreen";
import { AppShell } from "./Layout";
import { AccountHome, AccountLayout, Disclosures, Help, Security } from "./pages/Account";
import { Family, FundHub, Mpesa, PayLink, Receive } from "./pages/Fund";
import { Home } from "./pages/Home";
import { Login } from "./pages/Login";
import { Markets } from "./pages/Markets";
import { Mshauri } from "./pages/Mshauri";
import { ActivityPage, Holding, Portfolio } from "./pages/Portfolio";
import { PublicReceipt, ReceiptPage } from "./pages/Receipt";
import { Stock } from "./pages/Stock";
import { TradePage } from "./pages/Trade";
import { Try } from "./pages/Try";
import "./styles.css";

/** null when signed out; other failures (server down, offline) go to the error boundary. */
async function session(): Promise<Me | null> {
  try { return await api<Me>("/me"); }
  catch (e) { if (e instanceof ApiError && e.status === 401) return null; throw e; }
}

function Shell() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    addEventListener("online", on); addEventListener("offline", off);
    return () => { removeEventListener("online", on); removeEventListener("offline", off); };
  }, []);
  return (
    <>
      {!online && <p className="offline-banner" role="status">You're offline. Halisi will reconnect when your internet is back.</p>}
      <Outlet />
    </>
  );
}

const router = createBrowserRouter([
  {
    element: <Shell />,
    errorElement: <RouteError />,
    hydrateFallbackElement: <div className="page-loading" aria-busy="true" aria-label="Loading"><span className="spinner" /></div>,
    children: [
      {
        id: "app", element: <AppShell />, errorElement: <RouteError />,
        loader: async () => (await session()) ?? redirect("/login"),
        // Re-read the session only after actions that change it (mode switch, rename), not on every navigation.
        shouldRevalidate: ({ defaultShouldRevalidate, currentUrl, nextUrl }) => currentUrl.pathname === nextUrl.pathname && defaultShouldRevalidate,
        children: [
          { index: true, element: <Home /> },
          { path: "markets", element: <Markets /> },
          { path: "markets/:ticker", element: <Stock /> },
          { path: "trade/:ticker", element: <TradePage /> },
          { path: "receipts/:id", element: <ReceiptPage /> },
          { path: "portfolio", element: <Portfolio /> },
          { path: "portfolio/:ticker", element: <Holding /> },
          { path: "activity", element: <ActivityPage /> },
          { path: "fund", element: <FundHub /> },
          { path: "fund/receive", element: <Receive /> },
          { path: "fund/family", element: <Family /> },
          { path: "fund/mpesa", element: <Mpesa /> },
          { path: "mshauri", element: <Mshauri /> },
          { path: "mshauri/:id", element: <Mshauri /> },
          { path: "plan/:id", loader: ({ params }) => redirect(`/mshauri/${params.id}`) },
          {
            path: "account", element: <AccountLayout />,
            children: [
              { index: true, element: <AccountHome /> },
              { path: "security", element: <Security /> },
              { path: "disclosures", element: <Disclosures /> },
              { path: "help", element: <Help /> },
            ],
          },
        ],
      },
      // Public, no login.
      { path: "r/:id", element: <PublicReceipt /> },
      { path: "try", loader: session, element: <Try />, errorElement: <RouteError /> },
      { path: "pay/:address", element: <PayLink /> },
      { path: "login", loader: async () => ((await session()) ? redirect("/") : null), element: <Login />, errorElement: <RouteError /> },
      { path: "restricted", element: <ErrorScreen kind="restricted" /> },
      { path: "*", element: <ErrorScreen kind="not-found" /> },
    ],
  },
], { basename: "/app" });

createRoot(document.getElementById("root")!).render(<StrictMode><RouterProvider router={router} /></StrictMode>);
