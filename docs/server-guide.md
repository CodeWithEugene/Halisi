# Server guide: Halisi API

How `server/` is structured, run and extended. The design and its reasons: [solution-architecture.md](solution-architecture.md). Rules for agents: [../AGENTS.md](../AGENTS.md).

## 1. What the server does
It is the only thing that talks to True Markets with the **organization key**:
- it creates users and wallets;
- it prices, places and executes orders that **the user's device signs**;
- it reads portfolios and history;
- it computes Real-Price checks and receipts;
- it runs the Mshauri planner (Claude Haiku 5.5);
- it serves the API to both the Android app and the web app.

It holds **no signing key**.

## 2. Stack
Node 22 · TypeScript strict · Hono · zod (+ `@hono/zod-validator`) · Drizzle ORM (Postgres on Neon in production, PGlite locally and in tests) · `@simplewebauthn/server` · `@anthropic-ai/sdk` · Vitest. Deployed as Vercel functions pinned to **fra1** behind `/api`.

## 3. Layout
```
server/src/
├── app.ts          builds the Hono app: middleware → routes; exports `AppType` for the clients
├── env.ts          zod-parsed environment (the only place that reads process.env)
├── gateway/        True Markets client: token.ts, client.ts, errors.ts, schemas.ts
├── market/         catalog.ts (assets, grouping), prices.ts, realprice.ts
├── services/       users, trading (mode selection), practice, receipts, geo, limits
├── ai/             planner.ts, prompt.ts, plan-schema.ts, guard.ts
├── routes/         auth, markets, trade, portfolio, fund, receipts, mshauri, admin, health
├── db/             schema.ts, client.ts, migrations/
└── lib/            money.ts, ids.ts, log.ts, http.ts (error → JSON)
server/test/        mock-gateway.ts, fixtures/ (real API responses), *.test.ts
```
Layering: **routes → services → gateway/market/ai/db**. Routes validate and shape HTTP. Services hold the business rules. Lower layers never import routes.

## 4. Request lifecycle
1. `requestId` middleware: generates an id, also sent to True Markets as `X-Request-Id`.
2. Security headers, then an `Origin` check on state-changing methods (web). The bearer token path (Android) skips the Origin check but requires `Authorization`.
3. `session` middleware: a cookie (web) or `Authorization: Bearer` (Android) → `c.var.user` (or 401 on protected routes).
4. Country gate on signup and trading routes (`x-vercel-ip-country` vs cached `/assets/restrictions`).
5. zod validation of params, query and body (`zValidator`).
6. The service call. Errors are thrown as `AppError` or `GatewayError`.
7. Error middleware: a JSON `{ error: { code, message, requestId, tmRequestId? } }` with the right status. Logs are redacted.

## 5. Adding an endpoint (the recipe)
1. Write the zod schema for the input in the route file.
2. Add or extend a service function (pure where possible) with a unit test.
3. Mount the route in `app.ts` so `AppType` includes it, and the client gets types automatically.
4. Add an integration test using `app.request()` against the mock Gateway + PGlite.
5. Update the endpoint table in `solution-architecture.md` §11 if it touches True Markets.

```ts
// routes/markets.ts
export const markets = new Hono<Env>()
  .get("/", async (c) => c.json(await listGroups(c.var.country)))
  .get("/:ticker", zValidator("param", z.object({ ticker: Ticker })), async (c) =>
    c.json(await groupDetail(c.req.valid("param").ticker, c.var.country)));
```

## 6. Talking to True Markets (`gateway/`)
- `gateway.get(path, { onBehalfOf? })` / `gateway.post(path, body, { onBehalfOf? })`. The token is cached and minted with single-flight. A 401 triggers one re-mint and one retry.
- Retries: GET on 429/500/503 (backoff, honours `X-RateLimit-Reset`). Create-user on 503 ×5. **Execute is never retried**; on an unknown outcome, read the order.
- Errors become `GatewayError { status, type, code, requestId, metadata }`. Services branch on `code` (`quote_stale`, `insufficient_balance`, `country_restricted`, `already_submitted`, `amount_below_minimum`, `order_not_open`).
- Response parsing: zod schemas with `.passthrough()` for only the fields we read.
- Base URL from `TM_API_BASE` (production, or UAT for paper mode).

## 7. Trade modes (`services/trading.ts`, `services/practice.ts`)
`modeFor(user)` → `paper` (UAT base URL) · `live` (wallet holds USDC) · `practice` (unfunded wallet on production).
- **Live/paper:** create order → persist `venue`, `route_reason`, `quote`, snapshot → return payloads → the device signs → execute → poll → receipt.
- **Practice:** a quote-only create-order (`order_id: ""`) → the device returns a WebAuthn assertion over `sha256(previewId|amount|assetId)` → verify → `practice_ledger` row → receipt with `mode: "practice"`.

## 8. Auth
- Registration options/verify via `@simplewebauthn/server` with `rpID = RP_ID` and expected origins `[RP_ORIGIN, android:apk-key-hash:<sha256>]`. The Android origin uses the app's signing-key hash.
- After verify: create the True Markets user (passkey or device-key payload by `SIGNER_MODE`), store the user, wallets and credential, then issue a session:
  - web → `Set-Cookie: halisi_session` (httpOnly, Secure, SameSite=Lax);
  - Android → a token in the JSON body (the app stores it in SecureStore).
  - Only the SHA-256 of the session token is stored.

## 9. Mshauri (`ai/`)
`claude-haiku-5-5`, `messages.parse` + `zodOutputFormat(PlanSchema)`, effort `low`, `max_tokens` 4000, the system prompt cached. `guard.ts` enforces the allowlist, caps, the 🔴 exclusion and expiry **after** the model. Refusal → a friendly error. Per-user 3/min and an org daily cap. Tests stub the SDK; no live Claude calls in CI.

## 10. Database
- `npm run db:generate -w server` (drizzle-kit) after schema edits; commit the migration.
- `npm run db:migrate -w server` runs migrations (PGlite locally, Neon in production).
- Money columns are `numeric` stored and returned as strings. Timestamps are `timestamptz` in UTC.

## 11. Running
```bash
npm run dev -w server
```
Starts on http://localhost:8787 (PGlite in `.data/`, reads `.env`).
```bash
npm test -w server
```
Unit + integration tests against the mock Gateway; no network.
```bash
npm run spike:token
```
A free live check against True Markets (logs to `docs/evidence/api-checks.md`).

## 12. Deploying
One Vercel project serves marketing (`/`), the web app (`/app`) and this API (`/api`). `vercel.json` pins `regions: ["fra1"]`.

After each deploy, run the smoke test: `GET /api/health` must report `availability.allowed_asset_classes` containing `stock`. If not, the region is wrong. Secrets live in Vercel env vars (`TM_ORG_KEY_JSON`, `ANTHROPIC_API_KEY`, `SESSION_SECRET`, …). Never commit them.

## 13. Logging and debugging
- JSON logs: `requestId`, `tmRequestId`, route, user id, status, ms.
- Never log tokens, keys, payloads, signatures or full True Markets responses.
- Show users the `requestId` on errors. Email True Markets support with their `request_id` when needed.
