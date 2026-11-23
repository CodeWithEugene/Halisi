# Solution architecture: Halisi

How [my-solution.md](my-solution.md) is built. It is optimised for **six days, a small team plus coding agents, zero trading funds (practice/paper/live modes), and judges with phones**. Every choice below is the smallest that fully works. The alternatives we rejected are noted in one line each.

---

## 1. System overview

```mermaid
flowchart LR
  subgraph Phone["User device (Android app or browser)"]
    UI["android/ Kotlin app · client/ React web app"]
    PK["Passkey (Secure Enclave / iCloud / Google PM)"]
  end
  subgraph Vercel["Vercel project, functions pinned to fra1 (Frankfurt)"]
    STATIC["marketing/ (/) + client web export (/app)"]
    API["api/[[...route]].ts → server/ Hono app"]
  end
  DB[("Postgres (Neon, eu-central-1)")]
  TM["True Markets API\napi.truemarkets.co"]
  MD["True Markets Market Data\n(no auth)"]
  CL["Claude API\n(claude-haiku-5-5)"]
  CHAIN["Solana / Base / Robinhood chain\n(explorers)"]

  UI -- same-origin /api --> API
  UI -- WebAuthn sign payload --> PK
  API --> DB
  API -- org token + TM-On-Behalf-Of --> TM
  API --> MD
  API --> CL
  TM --> CHAIN
  UI -. receipt links .-> CHAIN
```

**Trust boundaries**
- **Browser:** holds the only key that can sign user wallet transactions (passkey, or the fallback non-extractable device key).
- **Server:** holds only the **organization API key** (mints tokens, creates users, places and executes orders). It holds **no signing key of any kind**, so it cannot move funds from any wallet.

### Trade modes (one code path, three backends)
| Mode | When | Pricing | Signing / execution | Where the result lives |
|---|---|---|---|---|
| `live` | `TM_API_BASE` is production and the user's wallet holds USDC | Real quote | Browser signer stamps the payloads → `POST /orders/{id}/execute` | True Markets (real on-chain fill) |
| `paper` | `TM_API_BASE` = UAT (`api.uat.truemarkets.co`), wallets topped up via `POST /v1/gateway/paper/deposits` | UAT quote | Same as live | True Markets UAT |
| `practice` | Production and the wallet is unfunded | Real **quote-only** create-order response (`order_id: ""`, `quote.qty_out`, `fee`, `issues`) | WebAuthn assertion over the order hash (user intent); no True Markets execute | `practice_ledger` in our DB, always labelled |

`services/trading.ts` picks the mode per request (`modeFor(user)` reads env and the live balance), and the UI shows it on every screen. Practice receipts carry `mode: "practice"` and a watermark.
- **True Markets / Turnkey:** co-signs only transactions that True Markets built for orders and transfers we placed. A leaked org key alone cannot move user funds, and neither can a leaked passkey alone.

## 2. Technology choices

| Concern | Choice | Why (and the rejected alternative) |
|---|---|---|
| Language | TypeScript everywhere, `strict: true` | One language; True Markets' examples and Turnkey's stampers are TS |
| Repo | npm workspaces: `client`, `server` (folders already exist) | No extra tooling. Rejected: turborepo/pnpm (not needed) |
| Server | **Hono** (`hono`, `@hono/node-server` for local, `hono/vercel` handle for deploy) | Tiny, runs the same locally and on Vercel; Hono RPC gives the client end-to-end types without a shared package. Rejected: Next.js (merges client and server; the user's layout separates them) |
| Clients | **Android: native Kotlin + Jetpack Compose** (Material 3, Credential Manager passkeys, Retrofit/OkHttp). **Web: React + TypeScript (Vite)**. No Expo, React Native, Capacitor or WebViews. Details: [client-guide.md](client-guide.md) | Fast static SPA, installable PWA, cached data fetching. **Frontend work must consult `modern-web-guidance` first** (AGENTS.md) |
| DB | **Postgres + Drizzle ORM**. Production: Neon (Vercel Marketplace, eu-central-1). Local and tests: **PGlite** (embedded Postgres, no Docker) | Same SQL dialect everywhere, reproducible with zero setup. Rejected: SQLite (dialect drift), Supabase (more surface than needed) |
| Validation | `zod` at every boundary (env, HTTP input, True Markets responses we depend on, AI output) | Validate at trust boundaries |
| Money | Decimal **strings** end to end; arithmetic with `big.js` | Never `Number` for money. Matches True Markets' decimal-string API |
| WebAuthn (login) | `@simplewebauthn/server` + `@simplewebauthn/browser` | Standard, audited verification |
| WebAuthn (wallet signing) | `@turnkey/webauthn-stamper` (passkey mode) / `@turnkey/indexed-db-stamper` (device-key fallback) | Emit the exact stamp formats Turnkey / True Markets verify |
| Org-key auth to True Markets | `node:crypto` ES256 (`dsaEncoding: "ieee-p1363"`) | 15 lines; no dependency (from the official quickstart) |
| AI | `@anthropic-ai/sdk`, `client.messages.parse` + `zodOutputFormat`, model **`claude-haiku-5-5`** (cheapest current model, $0.10/$0.50 per MTok; chosen by the user for cost) | Structured plan output in one call; no agent loop needed (simplest tier) |
| Tests | Vitest (both workspaces), an in-process **mock Gateway** (Hono) for integration tests | Deterministic; no real money in CI |
| Hosting | One Vercel project on **halisi.codewitheugene.top** (DNS on Cloudflare, DNS-only CNAME to Vercel): marketing `/`, web app `/app`, API `/api` (functions `"regions": ["fra1"]`) | Same origin (simple cookies and rpId); EU egress IP (U.S. IPs are blocked for stocks; Stow learned this). Rejected: Fly/Render (cold starts, card required) |

Exact versions are pinned in `package-lock.json` at scaffold time. Use only stable releases, and commit the lockfile.

## 3. Repository layout (target)

```
/
├── AGENTS.md                 rules for coding agents (read first)
├── README.md                 pitch, judge path, setup, verification table
├── package.json              npm workspaces + root scripts (dev, test, build, lint, typecheck)
├── tsconfig.base.json        shared strict TS config
├── vercel.json               regions fra1, build/output, SPA + /api rewrites
├── .env.example              every env var, no values
├── api/
│   └── [[...route]].ts       Vercel entry: `export default handle(app)` (2 lines)
├── android/                  native Android app (Kotlin + Jetpack Compose)
├── client/                   React web app (served at /app)
├── marketing/                Astro static marketing site (content + SEO/AEO plan in marketing/README.md)
├── branding/                 brand guide, logo SVGs, 3D logo, fonts
├── UI/                       UI guide, screen map, web layouts
├── server/                   (details: server-guide.md)
│   ├── package.json, drizzle.config.ts
│   ├── src/
│   │   ├── app.ts            Hono app, middleware, route mounting, `export type AppType`
│   │   ├── env.ts            zod-parsed env (fails fast)
│   │   ├── gateway/          client.ts (fetch wrapper, retries), token.ts (cache), errors.ts, schemas.ts
│   │   ├── market/           catalog.ts (assets + grouping), prices.ts, realprice.ts
│   │   ├── services/         users.ts, trading.ts (mode selection), practice.ts, receipts.ts, geo.ts, limits.ts
│   │   ├── ai/               planner.ts, prompt.ts, plan-schema.ts, guard.ts
│   │   ├── routes/           auth.ts, markets.ts, trade.ts, portfolio.ts, fund.ts, receipts.ts, mshauri.ts, admin.ts, health.ts
│   │   ├── db/               schema.ts, client.ts (Neon | PGlite), migrations/
│   │   └── lib/              money.ts, ids.ts, log.ts
│   └── test/                 mock-gateway.ts, fixtures/, *.test.ts
├── scripts/                  spike-token.ts, spike-trade.ts, spike-passkey/ (page), measure-divergence.ts, seed-demo.ts
├── docs/                     problem, solution, architecture, phases, research, evidence/
└── secrets/ (gitignored)     tm-org-key.json (local only)
```

## 4. Data model (Drizzle / Postgres)

| Table | Key columns | Notes |
|---|---|---|
| `users` | `id` (uuid, also the `external_ref_id`), `tm_user_id`, `signer_mode` (`passkey`\|`device`), `country`, `display_name`, `created_at` | `external_ref_id` is our random id, never PII |
| `wallets` | `user_id`, `chain_family` (`solana`\|`evm`), `address` | From the create-user response |
| `credentials` | `user_id`, `credential_id`, `public_key`, `counter`, `transports`, `device_key_public` (fallback) | Login passkeys (+ the device-key public key in fallback mode) |
| `sessions` | `id` (hashed), `user_id`, `expires_at` | httpOnly cookie holds the raw token; we store only the hash |
| `orders` | `id`, `tm_order_id`, `user_id`, `asset_id`, `group_ticker`, `side`, `qty`, `qty_unit`, `status`, `venue`, `route_reason`, `quote` (jsonb), `price_snapshot` (jsonb: consensus + every listing at create), `reference_price`, `executed_qty`, `executed_vwap`, `fee`, `tx_hash`, `explorer_url`, `failure_reason`, `plan_item_id?`, `created_at`, `final_at` | `route_reason` and `quote` exist **only** on the create response, so persist them immediately |
| `receipts` | `public_id` (10-char nanoid), `order_id`, `computed` (jsonb: slippage_bps, vs_best, vs_worst, …), `created_at` | Public, no PII |
| `plans` / `plan_items` | goal, `plan` (jsonb, validated), `expires_at`, `status`; item → asset, amount, rationale, `order_id?` | Mshauri audit trail |
| `practice_ledger` | `user_id`, `group_ticker`, `asset_id`, `side`, `qty`, `usdc_delta`, `fee`, `quote` (jsonb, the real True Markets quote), `assertion_id`, `created_at` | Practice fills; balances are sums over this table (starting credit 1000 USDC). `orders.mode` = `live`\|`paper`\|`practice` |
| `audit_log` | `ts`, `user_id?`, `action`, `detail` (jsonb), `tm_request_id?` | Every money action and AI proposal |
| `api_keys` | `id`, `user_id`, `name`, `prefix`, `hash` (SHA-256), `scopes[]`, `mode` (`live`\|`test`), `expires_at`, `last_used_at`, `revoked_at` | Developer API keys, created only after a passkey assertion; shown once |
| `proposals` | `id`, `api_key_id`, `user_id`, `ticker`, `side`, `amount_usd`, `note`, `status`, `order_id?`, `idempotency_key`, `expires_at` | Developer/agent order proposals awaiting the user's passkey approval |
| `webhooks` / `webhook_deliveries` | endpoint url, secret (encrypted), events; delivery attempts, status, next retry | Signed outbound events |

Migrations are generated by `drizzle-kit` and committed. `scripts/seed-demo.ts` is idempotent.

## 5. Key flows

### 5.1 Signup with a passkey (passkey mode)
```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Halisi server
  participant TM as True Markets
  B->>S: POST /api/auth/register/options
  S-->>B: WebAuthn creation options (challenge, rpId=host, ES256, residentKey required)
  B->>B: navigator.credentials.create() (Face ID)
  B->>S: POST /api/auth/register/verify (attestation)
  S->>S: verify with @simplewebauthn/server; country gate (x-vercel-ip-country vs restrictions)
  S->>TM: POST /v1/account/organizations/{org}/users {external_ref_id, passkey{challenge,credential_id,client_data,attestation}}
  TM-->>S: 201 {user_id, wallets[]}  (503 → retry same body ≤5×, 2 s apart)
  S->>S: store user, wallets, credential; create session
  S-->>B: Set-Cookie session; {wallets}
```
Encoding: all four passkey fields are **unpadded base64url**. `challenge` is the base64url of the challenge bytes we issued, `credential_id` is `rawId`, `client_data` is `clientDataJSON`, and `attestation` is `attestationObject`. We confirm this on Day 1.

**Device-key fallback:** the same flow, but the browser also runs `IndexedDbStamper.init()` and sends `getPublicKey()` (66-hex compressed). The server sends `signer_public_key` instead of `passkey`.

### 5.2 Buy (both signer modes)
```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Halisi server
  participant TM as True Markets
  B->>S: POST /api/trade/preview {group, amountUsd}
  S->>S: realprice.pickListing(group, userCountry) + price snapshot
  S->>TM: POST /v1/gateway/quotes (or create without execute) + TM-On-Behalf-Of
  S-->>B: preview {listing, est qty, fee, bps vs consensus, badge, issues}
  B->>S: POST /api/trade/orders {previewId}
  S->>S: limits.check(user, amount)
  S->>TM: POST /v1/gateway/orders {asset_id, qty, qty_unit:"quote", side:"buy", type:"market"}
  TM-->>S: {order_id, venue, route_reason, quote, payloads[]}
  S->>S: persist order (venue, route_reason, quote, snapshot)
  S-->>B: {orderId, payloads[]}
  loop each payload
    B->>B: signer.stamp(payload)  (passkey: Face ID per payload)
  end
  B->>S: POST /api/trade/orders/{id}/execute {signatures[]}
  S->>TM: POST /v1/gateway/orders/{id}/execute {signatures, auth_type}
  TM-->>S: {status}
  S-->>B: {status}
  loop until final
    B->>S: GET /api/trade/orders/{id}
    S->>TM: GET /v1/gateway/orders/{id}
  end
  S->>S: build receipt on final
```
`auth_type` is `web_authn` in passkey mode and `api_key` in device mode. Payloads are passed to the browser **byte-exact** and never parsed or re-serialised.

### 5.3 Receipt computation (pure function, unit-tested)
- `reference = order.price` (the reference price at creation for market orders). Fallback: snapshot consensus.
- `fill = executed_vwap`. `slippage_bps = side==buy ? (fill−ref)/ref·1e4 : (ref−fill)/ref·1e4` (positive = worse for the user).
- `vs_listings`: for each listing in `price_snapshot`, `(listing − fill)·executed_qty` in USD → "saved vs most expensive" and "vs cheapest".
- `route_reason` → a plain-English map (`best_price` → "Best price after fees across True Markets' order book and on-chain markets", `only_venue` → "Only venue open to you for this stock", …).
- `explorer`: `explorer_url ?? chainExplorer(chain, tx_hash)` (Solscan / Basescan / Robinhood chain explorer).

### 5.4 Real-Price engine (`server/market/realprice.ts`)
1. **Catalog**: `GET /v1/gateway/assets?asset_class=stock`, cached 10 min. Keep `venue=defi`, `tradeable`, `status=active`, and `order_types` includes `market`. **Group by underlying ticker** (strip the issuer suffix `X`/`C`/`on`, confirmed against `name`). `economic_asset_id` does **not** group across issuers (measured).
2. **Prices** for every listing in a group: `GET /v1/defi/market/prices/history/batch?asset_ids=…` (latest point). If that fails, use `/v1/defi/market/assets/candles?chain&address&window=1h&resolution=1m` (last close). Cache 15 s.
3. **Consensus** = the median of the listing prices, after dropping any listing more than 10% from the median (a broken print, e.g. NVDAon $244 vs $152).
4. **Badge**: max deviation ≤0.5% 🟢, ≤2% 🟡, otherwise 🔴. U.S. market closed caps the badge at 🟡 and shows a "closed" notice (NYSE calendar for 2026–27 kept in code).
5. **Pick a listing**: allowed for the user's country (restrictions), then the smallest |deviation| from consensus, tie-broken by the chain where the user already holds USDC (avoids a bridge, which shows up as `pending`). The reason string is returned for the UI.

### 5.5 Mshauri plan (`server/ai/`)
- Input: goal text, user balances, allowed universe (≤25 groups: broad ETFs + mega caps the user's country can trade), live consensus prices and badges.
- Call:
  - `client.messages.parse({ model: "claude-haiku-5-5", max_tokens: 4000, output_config: { effort: "low", format: zodOutputFormat(PlanSchema) }, system: [rules + universe, cache_control], messages: [goal + live numbers] })`.
  - Cost: about 3k input + 1k output tokens is roughly $0.001 per plan. Rate-limit 3 plans/min per user and a daily org cap (`AI_DAILY_PLAN_CAP`).
  - Haiku 5.5 has no server-side refusal fallback. On `stop_reason: "refusal"`, show a friendly "I can't help with that one, try rephrasing your goal".
- `PlanSchema`: `{ summary, horizon, risk_level, allocations[{group, percent, rationale}], monthly_amount_usd?, risks[], disclaimer }`.
- **`guard.ts` runs in code after the model**:
  - drop non-allowlisted groups and 🔴 listings;
  - normalise percentages;
  - clip amounts to the per-trade and daily caps and to the balance;
  - attach expiry (10 min).
  The client receives only guarded plans. The AI has **no tools that place orders**. Order cards go through the normal §5.2 flow and the user's own signature.
- Prompt caching: a stable system prompt first (rules, schema guidance, universe list sorted deterministically); volatile prices and the goal go in the user message after the breakpoint.

### 5.6 Practice trade (no funds)
1. Preview: `POST /v1/gateway/orders` for the unfunded user → `order_id: ""`, `quote{qty, qty_out, fee, fee_asset, issues}` (spec: "the response is quote-only"). Store the quote with the preview.
2. Confirm: the browser runs a WebAuthn **assertion** whose challenge is `sha256(previewId + amount + asset_id)`. The server verifies it (`@simplewebauthn/server`) and books a `practice_ledger` row at the real quote. Practice balance is checked; no True Markets call moves anything.
3. Receipt: the same `computeReceipt`, with `reference` = consensus at preview, `fill` = notional / qty_out, `mode: "practice"`, no tx link, watermark.
4. Practice sell: listing price from market data × qty, minus the fee rate from the most recent real quote for that listing, labelled "estimate".

**As built (23 Nov):** preview first tries `POST /v1/gateway/quotes` (never creates an order). With our org token it returns **403 `permission_denied`** for DeFi stock listings (it quotes the CeFi listings), so demo falls back to the quote-only create-order above, then to the next-closest listing (the preview's reason says so), then to a market-data estimate labelled "estimate". Sells use the same quote path (`qty_unit: "base"`). Market data per listing comes from `/v1/defi/market/assets/candles` (the batch endpoint rejects Gateway asset ids), at most 6 requests in flight, served stale-while-revalidate; charts have their own endpoint (`GET /api/markets/:ticker/chart`) so a slow chart never delays the Real-Price Check. "Practice" was renamed **demo** on 23 Nov (user decision): mode value `demo`, table `demo_ledger`, env `DEMO_START_USD`, route `POST /api/trade/demo`.

## 6. True Markets integration layer (`server/gateway/`)

| Concern | Rule |
|---|---|
| Token | Mint `{key_id}.{ts}` ES256 → `POST /v1/auth/api-key/token`. Cache in module memory; re-mint when <5 min remain; single-flight; on 401 mint once and retry once. The mint limit is 30/min per IP, so never mint per request |
| Headers | `Authorization: Bearer`, `TM-On-Behalf-Of` for user routes, our own `X-Request-Id` (echoed in logs) |
| Retries | GET: 429 (wait `X-RateLimit-Reset`), 500, 503 with jittered backoff, ≤3. POST create-user: 503 ≤5. Other POSTs: 429 only. **Never auto-retry execute**: an unknown outcome means read the order |
| Errors | Parse `{type, code, message, request_id, field_violations, metadata}`; branch on `code` then `type`; surface `request_id` in the UI for support |
| Known codes | `quote_stale` → re-preview and re-sign · empty `order_id` → `quote.issues` · `insufficient_balance` → fund CTA · `country_restricted` → explain · `already_submitted` → read the order · `amount_below_minimum` → min hint · `order_not_open` → refresh |
| Response validation | zod schemas only for the fields we use (`.passthrough()` for the rest), so a new field can't break us |
| Rate limits | Our own per-user limit: ≤10 order creates/min and 3 AI plans/min (DB-backed counters, since serverless memory isn't shared) |

## 7. Security

- **Secrets:**
  - the org key lives in a Vercel env var (`TM_ORG_KEY_JSON`, base64), or locally in `secrets/tm-org-key.json` (`TM_KEY_FILE`). The Anthropic key is `ANTHROPIC_API_KEY`;
  - never sent to the client and never logged (redacting logger);
  - the current repo `.env` holds raw key JSON. Phase 0 moves it to `secrets/tm-org-key.json` and sets `TM_KEY_FILE`.
- **Sessions:** a random 32-byte token in an httpOnly, Secure, SameSite=Lax cookie; we store only its SHA-256; 7-day expiry; re-auth (WebAuthn assertion) for sensitive actions such as sending funds.
- **CSRF:** same-origin API + SameSite cookies + `Origin` check middleware on state-changing routes.
- **WebAuthn:** rpId = `halisi.codewitheugene.top` (web + Android via `assetlinks.json`); expected origins include `android:apk-key-hash:<sha256>`; `userVerification: "required"`; counters checked; preview deployments use separate rpIds (documented).
- **Input:** zod on every route; amounts as decimal strings within [min, cap]; asset ids must exist in the catalog.
- **Country gate:** `x-vercel-ip-country` at signup and at each trade, checked against `/assets/restrictions` (cached). An unknown country is treated as restricted, matching True Markets' rule.
- **Headers:** CSP (self + True Markets image CDN), HSTS, `Referrer-Policy: no-referrer` on receipts, no third-party scripts.
- **Limits:** per-trade $25 and daily $50 during the hackathon (env-configurable); the AI path additionally guarded (§5.5).
- **Key loss:** passkeys sync through the OS keychain. Device-key users see "this device only" and a one-tap "send everything to an address" (transfer) path. Signer rotation isn't in the API, and we document that.
- **Privacy:** no PII is needed. Email is optional (receipts). Receipts are public by id and contain no user identity.

## 8. Deployment

- `vercel.json`:
  - `regions: ["fra1"]`;
  - `buildCommand: "npm run build"`;
  - `outputDirectory: "dist"` (marketing build at `/`, `client` web export copied to `/app`);
  - rewrites: `/api/(.*)` → the `api/[[...route]]` function, and everything else → `/index.html` (SPA).
- **Region check (Phase 0):** a deploy-time smoke test calls `GET /v1/gateway/assets/availability` from the function and asserts that stocks are allowed. Do the same locally before the demo.
- Env vars (all in `.env.example`):
  - `TM_API_BASE`, `TM_KEY_FILE` | `TM_ORG_KEY_JSON`;
  - `PRACTICE_START_USD` (default 1000), `AI_DAILY_PLAN_CAP`;
  - `DATABASE_URL` (unset → PGlite at `.data/`);
  - `SESSION_SECRET`, `RP_ID`, `RP_ORIGIN`;
  - `SIGNER_MODE` (`passkey`|`device`);
  - `ANTHROPIC_API_KEY`;
  - `TRADE_CAP_USD`, `DAILY_CAP_USD`.
- Preview deploys: `SIGNER_MODE=device` (passkeys are rpId-bound to production).

## 9. Testing strategy

| Layer | What | How |
|---|---|---|
| Unit | money math, receipt computation, real-price grouping/consensus/outliers, listing picker, AI guard, error parsing, token cache | Vitest, pure functions, fixtures from real API responses saved in `server/test/fixtures/` |
| Integration | every route end to end against the **mock Gateway** (assets, users w/ 503-then-201, orders with payloads, execute, `quote_stale`, 429 with reset, order polling) and PGlite in memory | Vitest + `app.request()` |
| Client | signer adapter contract, critical components (PriceProof, RealPriceBadge) | jest-expo + React Native Testing Library |
| Live API, free calls (manual) | spikes: token, create passkey/device user, quote-only order, restrictions, market data | Logged to `docs/evidence/api-checks.md` |
| Real money (manual, gated; only if someone funds a wallet) | live buy/sell | `CONFIRM_REAL_MONEY=yes` and a human's go-ahead; amounts ≤ $2; logged to `docs/evidence/real-trades.md` |
| Pre-demo | judge-path checklist on iPhone Safari + Android Chrome | Manual, recorded in the phases doc |

CI is not required for the hackathon. `npm test`, `npm run typecheck` and `npm run build` must pass before every commit (AGENTS.md).

## 10. Observability
Structured JSON logs (`log.ts`): `request_id`, `tm_request_id`, route, user id, latency, and outcome. No secrets, no full payloads. `audit_log` for money and AI actions. A tiny `/api/admin/stats` (token-protected) reads `GET /v1/gateway/organizations/{org}/transactions/stats?window=7d` for the demo's "traction" slide.

## 10b. Developer API and MCP (public surface for builders and agents)
Mounted at `/api/v1` (OpenAPI 3.1 generated from the zod route schemas with `@hono/zod-openapi`, served at `/api/v1/openapi.json`) and `/api/mcp` (MCP Streamable HTTP; each tool calls the same service functions). Content and contracts: `marketing/content/en/developers.md`, `agents.md`.
- **Public, no key** (60/min/IP, cached 15 s): markets, real-price, price-gaps, market-hours, receipts (with verification). These reuse the app's market and receipt services, so they cost almost nothing extra.
- **Keyed** (`Authorization: Bearer hk_live_…`, 120/min/key): `read:portfolio`, `propose:orders`, `webhooks`. Proposals create a pending item that the user approves in the app (the normal preview → passkey → execute path). **There is no execute endpoint**; keys can never move funds.
- Webhooks: HMAC-SHA256 `Halisi-Signature: t=…,v1=…`, 24 h retries.
- Build order: the public endpoints ship with Phase 3; keys, proposals, webhooks, MCP and the widget are Phase 6 stretch (beta).

## 11. Gateway surface used (for the README verification table)

| Feature | Endpoint(s) | Server file |
|---|---|---|
| Org auth | `POST /v1/auth/api-key/token` | `gateway/token.ts` |
| Passkey or device-key users + wallets | `POST/GET /v1/account/organizations/{org}/users` | `services/users.ts` |
| Catalog, restrictions, availability | `GET /v1/gateway/assets`, `/assets/restrictions`, `/assets/availability` | `market/catalog.ts`, `services/geo.ts` |
| Prices | `/v1/defi/market/prices/history/batch`, `/v1/defi/market/assets/candles` | `market/prices.ts` |
| Preview | `POST /v1/gateway/quotes` | `services/trading.ts` |
| Orders | `POST /v1/gateway/orders`, `POST /orders/{id}/execute`, `GET /orders/{id}` | `services/trading.ts` |
| Holdings | `GET /v1/gateway/balances`, `GET /v1/gateway/portfolio` | `routes/portfolio.ts` |
| History | `GET /v1/gateway/transactions`, org `…/transactions/stats` | `routes/portfolio.ts`, `routes/admin` |
| Transfers (send-out, stretch) | `POST /v1/gateway/transfers`, `/transfers/{id}/execute` | `services/trading.ts` |
| Paper funding (UAT only) | `POST /v1/gateway/paper/deposits` | `services/practice.ts` (paper top-up) |
| Ramps (if verified) | `POST /v1/gateway/ramps`, `GET /ramps/{id}` | `routes/fund.ts` |
