import { randomUUID } from "node:crypto";
import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { origins } from "./env.js";
import { AppError, log, onError } from "./lib/http.js";
import { account } from "./routes/account.js";
import { auth, currentUser, type Env } from "./routes/auth.js";
import { markets } from "./routes/markets.js";
import { mshauri } from "./routes/mshauri.js";
import { isBlocked } from "./market/restrictions.js";
import { v1 } from "./routes/v1.js";
import { receipts, trade } from "./routes/trade.js";

// shortcut: per-instance memory rate limit, resets on restart; use a shared store before real traffic.
const rateLimit = (perMinute: number, writesOnly = false) => {
  const hits = new Map<string, number[]>(); // one counter per limit, so API reads never eat the trade budget
  return async (c: any, next: () => Promise<void>) => {
    if (writesOnly && c.req.method === "GET") return next(); // order status polling must never lock someone out mid-trade
    const ip = c.req.header("x-forwarded-for")?.split(",")[0].trim() || "local";
    const now = Date.now();
    const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
    if (recent.length >= perMinute) throw new AppError(429, "rate_limited", "Too many attempts. Wait a minute and try again.");
    hits.set(ip, [...recent, now]);
    await next();
  };
};

export const app = new Hono<Env>().basePath("/api")
  .use(async (c, next) => {
    const started = Date.now();
    c.set("requestId", randomUUID());
    c.header("x-request-id", c.get("requestId"));
    await next();
    log({ requestId: c.get("requestId"), method: c.req.method, route: c.req.path, status: c.res.status, ms: Date.now() - started });
  })
  .use(secureHeaders())
  .use(async (c, next) => {
    // Origin check on state-changing requests (server-guide §4).
    const origin = c.req.header("origin");
    if (!["GET", "HEAD"].includes(c.req.method) && (!origin || !origins.includes(origin))) throw new AppError(403, "bad_origin", "This request came from the wrong place.");
    await next();
  })
  .use("/auth/*", rateLimit(10))
  .get("/health", (c) => c.json({ ok: true }))
  // Country from the visitor's IP (Vercel sets this header); null locally. The Android app's fallback when there's no SIM.
  .get("/geo", async (c) => {
    const country = c.req.header("x-vercel-ip-country")?.toUpperCase() || null;
    return c.json({ country, allowed: !(await isBlocked(country)) });
  })
  .get("/me", async (c) => {
    const user = await currentUser(c);
    if (!user) throw new AppError(401, "unauthenticated", "Your session ended. Sign in again.");
    return c.json({ id: user.id, displayName: user.display_name, wallets: user.wallets, mode: user.mode, createdAt: user.created_at });
  })
  .use("/trade/*", rateLimit(30, true))
  .use("/v1/*", rateLimit(60))
  .route("/v1", v1)
  .route("/auth", auth)
  .route("/", markets)
  .route("/", receipts)
  .route("/trade", trade)
  .route("/mshauri", mshauri)
  .route("/", account)
  .notFound((c) => c.json({ error: { code: "not_found", message: "Not found.", requestId: c.get("requestId") } }, 404))
  .onError(onError);

export type AppType = typeof app;
