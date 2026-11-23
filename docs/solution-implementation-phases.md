# Implementation phases: Halisi

The build plan for [my-solution.md](my-solution.md), following [solution-architecture.md](solution-architecture.md). The deadline is **Sun 29 Nov 2026, 23:59 UTC**, and the target is to **submit on Sat 28 Nov**.

Rules for every phase:
- Each phase ends with **exit criteria** that must be true before moving on.
- `npm test`, `npm run typecheck` and `npm run build` pass at every commit.
- **The team has no trading funds.** All work uses free API calls, the mock Gateway, and (when it is up) the UAT paper sandbox. Any real-money step needs `CONFIRM_REAL_MONEY=yes` **and** a human's go-ahead, and is logged to `docs/evidence/real-trades.md`.
- Free live-API checks are logged to `docs/evidence/api-checks.md` (date, call, status, `request_id`, what we learned).
- Scope cuts are pre-decided (see "Cut line" in each phase), so there is no debating at 2 a.m.

---

## Phase 0: Setup and free de-risking spikes (Mon 23 → Tue 24 noon)

**Goal:** prove the unknowns with **free** real calls before writing product code.

### 0.1 Human setup (owner: you)
- [x] Anthropic API key in `.env` (`ANTHROPIC_API_KEY`). Mshauri uses `claude-haiku-5-5`. **Rotate this key**: part of it appeared in a session log on 23 Nov.
- [ ] Create a Vercel project (Hobby) and add **Neon Postgres** from the Marketplace in **eu-central-1**. Set the function region to **fra1**.
- [ ] Point `halisi.codewitheugene.top` (Cloudflare DNS, DNS-only CNAME) at the Vercel project. It is the passkey **rpId** for web and Android.
- [x] Brand approved (23 Nov 2026). Marketing pages wait for the design pattern from Eugene.
- [ ] Join both Discords (hackathon `discord.gg/ywqCWyGfY`, dev `discord.gg/SC92xRUZqw`) and **send the funding / UAT request** below (also by email to the host).

> **Message to True Markets (you send it; edit freely):**
> Hi Marisa and team, I'm building *Halisi* for the Call for Builders: a passkey-signed tokenized-stock app for M-Pesa-native savers in Kenya, with a best-execution receipt on every fill. I don't have trading funds, and `api.uat.truemarkets.co` returns 521.
> 1. Could you enable UAT/paper trading (`/paper/deposits`) for hackathon builders, or grant a few test USDC to my org (id `446727b2-0eb0-4618-98e8-d6f77a6a0196`) so I can demo real signed orders?
> 2. For passkey users (`passkey` on create-user), is the execute signature for `auth_type: "web_authn"` the Turnkey WebAuthn stamp JSON (authenticatorData, clientDataJson, credentialId, signature)?
>
> Thanks!

### 0.2 Repo hygiene
- [x] Key JSON moved from `.env` to `secrets/tm-org-key.json` (mode 600). `.env` is now `KEY=value` (`TM_API_BASE`, `TM_KEY_FILE`, `ANTHROPIC_API_KEY`). `.gitignore` covers `.env*`, `secrets/`, `.data/`, `node_modules/`, `dist/` and `.vercel/` (keeping `.env.example`).
- [ ] Commit `.env.example` (every variable in architecture §8, no values).
- [ ] Root `package.json` with npm workspaces (`client`, `server`) and scripts `dev`, `test`, `typecheck`, `build`, `lint`, `spike:*`. Add `tsconfig.base.json` (strict) and `.nvmrc` (Node 22 LTS, matching Vercel's runtime).
- [ ] First commit (docs + scaffold). No secrets: check with `git status` and `git diff --cached`.

### 0.3 Spikes (`scripts/`, run locally with `tsx`; all free)
| Spike | Steps | Pass criterion |
|---|---|---|
| `spike-token.ts` | Mint an org token; list users; `GET /assets/availability`; probe UAT | 200s; KE allows stocks; UAT status logged |
| `spike-practice-quote.ts` | Create one test user (`external_ref_id: "spike_quote_1"`, device-style signer key) → `POST /orders` $10 market buy of an Apple listing → expect `order_id: ""` with `quote.qty_out`, `fee`, `issues`. Also try `POST /quotes` with org token + `TM-On-Behalf-Of` | Quote-only response observed → practice pricing confirmed. Otherwise fall back to the market-data estimate |
| `spike-passkey/` (tiny static page on `localhost`) | `navigator.credentials.create` (rpId `localhost`) → local script verifies and calls create-user with `passkey` → wallets returned | Wallets returned → **SIGNER_MODE=passkey** for account creation. Execute stays mock-tested until funds or UAT exist. Rejected after 3 h of effort → **SIGNER_MODE=device** |
| `spike-ramp.ts` | `POST /ramps` (PAYPAL, onramp, $10, web) for the spike user; inspect `redirect_url`; **do not complete payment** | Records whether ramps are usable from KE. If not, hide ramps |
| `measure-divergence.ts` | Promote the research script (cross-listing spreads) to `scripts/` | Reproduces `docs/evidence/divergence-*.txt` |

**Exit criteria:**
- `SIGNER_MODE` is decided.
- Practice pricing source is decided (quote-only or estimate).
- Ramps go/no-go.
- The funding/UAT request is sent.
- Results are logged in `docs/evidence/api-checks.md`.

**Cut line:** if the passkey spike isn't green by Tue 12:00 UTC, go device mode and move on.

**Daily from Tue:** re-check UAT (`spike-token.ts`) and Discord replies. If UAT or funds arrive, run the paper/live buy+sell and record it (it becomes the video's "real signed order" moment).

---

## Phase 1: Server foundation (Tue 24)

**Goal:** a typed Hono server with a robust Gateway client, DB and auth, tested against a mock Gateway.

- [ ] `server/src/env.ts`: zod env (fail fast, with clear messages).
- [ ] `server/src/lib/money.ts` (big.js helpers: add/mul/cmp/format, decimal-string in and out), `ids.ts` (uuid, nanoid), `log.ts` (JSON, redaction).
- [ ] `server/src/gateway/`:
  - `token.ts`: cache, single-flight, re-mint under 5 min, 401 retry once;
  - `client.ts`: `get/post`, headers, `X-Request-Id`, retry policy per architecture §6;
  - `errors.ts`: `GatewayError {status, type, code, requestId, metadata}`;
  - `schemas.ts`: zod for the users, assets, order create/detail, portfolio and transactions fields we use.
- [ ] `server/src/db/`: Drizzle schema (all tables in architecture §4), `client.ts` (Neon via `DATABASE_URL`, else PGlite), first migration.
- [ ] `server/test/mock-gateway.ts`: a Hono app emulating token, users (503 then 201), assets (fixtures), quotes, orders (payloads), execute (`quote_stale` switch), order detail, portfolio and transactions.
- [ ] Auth routes (`routes/auth.ts`): WebAuthn register/login options and verify (`@simplewebauthn/server`), sessions, logout, `GET /me`. Create-user against True Markets in `services/users.ts` (passkey or device payload by `SIGNER_MODE`). Country gate (`services/geo.ts`).
- [ ] `app.ts` middleware: request id, JSON errors, Origin check, security headers. `export type AppType`.
- [ ] `api/[[...route]].ts` + `vercel.json` (regions fra1, rewrites). Deploy a "hello + availability" route and **verify stocks are allowed from fra1**.

**Tests:** token cache (expiry, single-flight, 401), retry policy (429 reset, never retry execute), error parsing, register → TM user (503 retry), country gate.

**Exit criteria:** deployed to Vercel fra1; `/api/health` shows `availability.allowed_asset_classes` includes `stock`; register and login work locally against the mock and against real True Markets (passkey/device user created on production with wallets).

**Cut line:** no email, no profile editing.

---

## Phase 2: Markets and the Real-Price engine (Wed 25 AM)

- [ ] `market/catalog.ts`: fetch and cache stocks; keep defi + tradeable + market; group by ticker (suffix strip + name check); curated list of ~40 popular groups (SPY, QQQ, AAPL, NVDA, MSFT, GOOGL, AMZN, META, TSLA, …) with display names and logos (`icon` from the catalog).
- [ ] `market/prices.ts`: batch latest prices per listing (history/batch, fallback candles), 15 s cache; candles for charts.
- [ ] `market/realprice.ts`: consensus (median minus outliers above 10%), per-listing deviation, badge, NYSE calendar (2026–27 holidays + hours), `pickListing(group, country, userChains)` with a reason string.
- [ ] Routes: `GET /api/markets` (groups + consensus + badge), `GET /api/markets/:group` (listings, deviations, chosen listing + reason, candles), `GET /api/markets/live-gap` (landing ticker).

**Tests:** grouping against the real catalog fixture; consensus and outlier (NVDAon fixture); badge thresholds; picker (country excluded, tie-break by funded chain); market-hours edge cases (weekend, holiday, DST).

**Exit criteria:** the API returns ~40 groups with badges that match a manual check of 3 stocks.

---

## Phase 3: Trading, receipts, portfolio (Wed 25 PM → Thu 26 AM) — the core

- [ ] `services/trading.ts`:
  - `preview` (quote method from Phase 0, snapshot of every listing price, estimate, bps, issues, limits);
  - `create` (persist `venue`, `route_reason`, `quote`, snapshot);
  - `execute` (forward signatures + `auth_type`; on an unknown outcome read the order);
  - `refresh` (poll True Markets until final; update the row);
  - sell (`qty_unit: "base"`, sell-all from the balance);
  - `modeFor(user)`: `paper` if `TM_API_BASE` is UAT; `live` if the wallet holds USDC; else `practice`.
- [ ] `services/practice.ts`:
  - practice preview (quote-only create-order);
  - WebAuthn-assertion confirm;
  - `practice_ledger` booking;
  - practice balances and portfolio (starting credit `PRACTICE_START_USD`);
  - estimated practice sells;
  - paper top-up via `/paper/deposits` when on UAT.
- [ ] `services/limits.ts`: per-trade/daily caps and per-user order rate (DB counters).
- [ ] `services/receipts.ts`: pure `computeReceipt(order, snapshot)` + persist with `public_id`; route_reason → plain English; explorer links per chain.
- [ ] Public Developer API v1 (no key): `/api/v1/markets`, `/real-price/:ticker`, `/price-gaps`, `/market-hours`, `/receipts/:id` (reusing the market and receipt services; OpenAPI via `@hono/zod-openapi`).
- [ ] Routes: `POST /api/trade/preview`, `POST /api/trade/orders`, `POST /api/trade/orders/:id/execute`, `GET /api/trade/orders/:id`, `GET /api/receipts/:publicId` (public), `GET /api/portfolio` (`/portfolio` + balances grouped by company), `GET /api/activity` (`/transactions` + receipt links), `GET /api/fund` (addresses, live USDC balance).
- [ ] Practice end-to-end on production (free): $10 practice buy of Apple → receipt priced from the real quote; numbers checked by hand against the stored quote and market data.
- [ ] Live/paper end-to-end **only if UAT or funds exist**: $1 buy and full sell; receipt checked against `GET /orders/{id}` and the explorer.

**Tests:**
- receipt math (buy/sell sign, bps, vs-listings, missing `explorer_url`, practice watermark);
- `quote_stale` → re-preview path;
- empty `order_id` → issues;
- `already_submitted` → read order;
- limits;
- mode selection;
- full route flow against the mock in **all three modes** (practice: quote-only → assertion → ledger → receipt; live/paper: create → sign → execute → poll → receipt).

**Exit criteria:** a practice order on production produces a correct practice receipt. The live/paper path passes against the mock Gateway with the real stamp formats.

**Cut line:** limit orders and send-out are stretch (Phase 6).

---

## Phase 4: Client: Android + web app (Thu 26). See docs/client-guide.md and UI/screens.md (demo-path screens first)

**Read `modern-web-guidance` before writing UI code (AGENTS.md).**

- [ ] Vite + React + TS scaffold; Tailwind; React Router; TanStack Query; `hc<AppType>` client; `vite-plugin-pwa` (manifest, icons, offline shell).
- [ ] `lib/signer.ts`: `PasskeySigner` (`WebauthnStamper({ rpId })`) and `DeviceKeySigner` (`IndexedDbStamper`) behind `stamp(payload)`, chosen by `/api/me.signerMode`.
- [ ] Pages:
  - **Landing**: hero, live gap ticker, "Create wallet", "Try as judge".
  - **Markets**: cards + badges + search.
  - **Stock**: chart, Real-Price Check panel, facts, Buy/Sell.
  - **Trade**: amount in $ with a KSh hint → preview → Face ID → progress → receipt.
  - **Receipt** `/r/:id`: price proof, listings table, route reason, explorer, share.
  - **Portfolio** + **Activity**.
  - **Fund**: QR, address, network warning, live balance, "Ask family" share text, M-Pesa guidance, ramps button only if Phase 0 passed.
  - **Account**: signer mode explanation, limits, disclosures, sign out.
- [ ] States everywhere: loading skeletons, empty, error with `request_id`, offline banner, "market closed" banner.
- [ ] Accessibility: labels, focus order, contrast, reduced motion, 44 px tap targets; checked with keyboard and VoiceOver.
- [ ] Disclosures: prototype banner, first-trade risk sheet, "not a share / no Kenyan investor protection".

**Exit criteria:** on a real iPhone (Safari) and Android (Chrome) against production: create wallet → practice buy $10 → receipt → portfolio → practice sell. The mode badge is visible on every screen. Lighthouse PWA installable; no console errors.

**Cut line:** no charts beyond one candle line; no dark-mode polish if short on time.

---

## Phase 5: Mshauri AI + Judge path (Fri 27)

- [ ] `ai/plan-schema.ts` (zod), `ai/prompt.ts` (stable system prompt: role, education-not-advice, allowed universe sorted, output rules, Swahili/English), `ai/planner.ts` (`messages.parse`, **`claude-haiku-5-5`**, effort `low`, `max_tokens` 4000, cache_control on the system prompt, refusal handling (Haiku has no server-side fallback), `AI_DAILY_PLAN_CAP`), `ai/guard.ts` (allowlist, 🔴 exclusion, % normalisation, caps, expiry).
- [ ] Routes: `POST /api/mshauri/plan` (rate-limited 3/min per user + daily org cap), `GET /api/mshauri/plans/:id`. Plan items link to the Trade page pre-filled; `plan_item_id` stored on orders.
- [ ] Client: Mshauri page (goal box with example chips in EN/SW, plan view, order cards, "Approve with Face ID" per card, disclaimer).
- [ ] Judge path: a `/try` page (Face ID → real Gateway wallet → guided checklist: practice buy → receipt → Mshauri plan → optional "go live with $1" instructions).
- [ ] `seed-demo.ts`: a demo account with ≥3 practice receipts priced from real quotes, plus any live/paper receipts we managed to get.
- [ ] 🟢 Office hours **15:00 UTC Fri 27**: show the demo, ask about UAT, test funds and the passkey stamp format.

**Tests:** guard (out-of-universe group, over-cap amounts, percentages ≠ 100, expired plan); planner with a stubbed SDK response (schema-valid / refusal / invalid). **No real Claude calls in tests.** A single manual smoke call is logged in `api-checks.md`.

**Exit criteria:** a judge on a fresh phone completes "Face ID wallet → practice buy → receipt → Mshauri plan → approve one card" in **under 90 s**.

**Cut line:** Swahili goal handling is best-effort. English must work.

---

## Phase 6: Polish, stretch, hardening (Fri 27 night → Sat 28 AM)

Pick in this order and stop when time runs out:
1. Bugs from the phone runs (always first).
2. Shareable receipt OG image (`/api/receipts/:id/og.png`).
3. Passkey mode, if Phase 0 fell back to device mode and True Markets answered the format question.
4. Send-out (transfer USDC to an address, with re-auth).
5. Limit orders for listings whose `order_types` include `limit`.
6. Org stats admin view for the deck's traction slide.
7. Swahili UI strings for key screens.
8. Developer API beta: API keys (passkey-approved creation), proposals + approval screen, webhooks, OpenAPI at `/api/v1/openapi.json` (public data endpoints already ship in Phase 3).
9. MCP server at `/api/mcp` (tools in `marketing/content/en/agents.md`) + the `<halisi-price>` widget.

Hardening checklist:
- [ ] CSP/HSTS headers.
- [ ] Rate limits on.
- [ ] Caps set.
- [ ] Logs have no secrets: grep the production logs for `private`, `d":`, `signature`.
- [ ] Practice items are labelled on every screen, receipt and share image.
- [ ] Error pages.
- [ ] 404.

---

## Phase 7: Submission package (Sat 28)

- [ ] **README.md**:
  - pitch;
  - 60-second judge path;
  - screenshots/GIF;
  - **Verify the Gateway integration** table (feature → endpoint → file:line → real order id → explorer link);
  - architecture diagram;
  - security model;
  - error handling;
  - tests (`npm test`) and how to run locally;
  - region note;
  - AI-usage disclosure (built with coding agents; Mshauri uses Claude);
  - pre-existing vs new code: all new, built 23–28 Nov.
- [ ] **Video** (2–3 min; script in my-solution.md §4):
  - hook with the measured price gaps;
  - Face ID wallet;
  - real buy;
  - receipt + Solscan;
  - Mshauri plan → approve;
  - architecture + Gateway endpoints;
  - business + roadmap (Chama Circles).
  - Upload to YouTube (unlisted is fine).
- [ ] **Pitch deck** (6–7 slides): problem (with our data), user, solution, demo screenshots, Gateway leverage, traction (wallets created, practice trades, any live/paper trades), business model, roadmap. Exported to PDF and linked.
- [ ] **DevSpot submission (100% completion meter):**
  - name, tagline, logo, header image, description (problem → solution → the Gateway surfaces used → what's new → AI disclosure);
  - video, demo URL, GitHub URL, technologies, pitch deck URL;
  - team members;
  - judge invite code in the description.
- [ ] Post the build on X tagging @truemarketsco with a receipt image.
- [ ] **Submit on DevSpot. Reload the project page and confirm `submitted`.** Save a copy of everything (rules §14).

**Exit criteria:** submitted by Sat 28 Nov 23:59 UTC, one day of buffer left.

---

## Phase 8: Buffer (Sun 29)

- Fix anything judges could hit. Re-record the video only if the product changed. Watch DevSpot and Discord announcements.
- **Freeze at 20:00 UTC.** No risky deploys after that. Confirm the submission is still `submitted` before 23:59 UTC.

---

## Risk register

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Passkey `web_authn` stamp format rejected | Medium | Medium | Device-key fallback (documented format), decided by Tue noon |
| `/quotes` needs a user token | Medium | Low | Create-order preview (nothing moves until execute) |
| Vercel region / country restriction surprise | Low | High | fra1 + availability smoke test at deploy |
| True Markets API change mid-week (near-daily releases) | Medium | Medium | zod passthrough schemas; changelog check each morning |
| No funds, so no live signed order to show | High | Medium | Practice mode with real quotes; UAT re-checked daily; funding request to True Markets; the live path tested against the mock; judges can go live with $1 |
| Judges see practice mode as "simulated" (moduwallet's weakness) | Medium | Medium | Real Gateway wallets for every user; real quotes; honest labels; the full live code path documented in the README with tests |
| Claude cost | Low | Low | Haiku 5.5, effort low, 3/min per user, daily org cap, no Claude calls in tests |
| Thin listing or `quote_stale` during the live demo | Medium | Medium | Demo on SPY/AAPL (deep books), and record the video in U.S. market hours (17:30–00:00 EAT until Mar 2027) |
| Running out of time | Medium | High | Cut lines per phase; submit Sat |
| Lost device key (fallback mode) | Low | Medium | Small balances; send-out path; disclosure |
