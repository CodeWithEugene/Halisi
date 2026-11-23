import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Outlet, redirect } from "react-router";
import { RouterProvider } from "react-router/dom";
import { api, ApiError, type Me } from "./api";
import { ErrorScreen, RouteError } from "./pages/ErrorScreen";
import { Home } from "./pages/Home";
import { Login } from "./pages/Login";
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
      { index: true, loader: async () => (await session()) ?? redirect("/login"), element: <Home />, errorElement: <RouteError /> },
      { path: "login", loader: async () => ((await session()) ? redirect("/") : null), element: <Login />, errorElement: <RouteError /> },
      { path: "restricted", element: <ErrorScreen kind="restricted" /> },
      { path: "*", element: <ErrorScreen kind="not-found" /> },
    ],
  },
], { basename: "/app" });

createRoot(document.getElementById("root")!).render(<StrictMode><RouterProvider router={router} /></StrictMode>);
