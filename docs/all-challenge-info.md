# True Markets: Call for Builders — everything about the challenge

Compiled 2026-11-23 from the DevSpot hackathon page and its API, the official rules PDF, the True Markets dashboard, and docs.truemarkets.co. Where sources disagree, both versions are listed.

---

## 1. At a glance

| | |
|---|---|
| Hackathon | **True Markets: Call for Builders** (tagline: "Build the Next Trading App") |
| Host / organizer | True Markets, on DevSpot (hackathon id 91) |
| Only challenge / track | **Build the Next Fintech App** (challenge id 562) |
| Format | Virtual, global, free, no stake |
| Prize pool | **$1,750 USD**: 1st $1,000 · 2nd $500 · 3rd $250 |
| Extra for top builders | Warm intros to investors, plus a 1:1 hour with Vishal, CEO of True Markets |
| Submission deadline | **Sun 29 Nov 2026, 23:59 UTC** (= Mon 30 Nov, 02:59 EAT) |
| Winners announced | **Mon 14 Dec 2026** (18:00 UTC on DevSpot) |
| Team size | 1–5 people. One team per person. One project per team |
| What to build | Any fintech app that **integrates the True Markets Gateway API on at least one surface** and is **live** |
| Judged on | UI/UX, production readiness, uniqueness (see §5 for the full lists) |
| Your status | Registered on DevSpot (application `accepted`). No project submitted yet |
| Stats (23 Nov) | 30 builders registered, 3 projects created, 2 submitted |

## 2. Timeline

| Date (2026) | Event | Source |
|---|---|---|
| 21 Oct | Hackathon created on DevSpot | DevSpot API |
| **26 Oct, 00:00 UTC** | Challenge begins; registration opens | Rules §4, DevSpot |
| Every Friday, 10:00 ET (15:00 UTC / 18:00 EAT) | Office hours in the True Markets Discord | Rules §4 |
| **27 Nov (Fri)** | Last office hours before the deadline (it is the day after US Thanksgiving, so confirm on Discord) | derived |
| **29 Nov, 23:59 UTC** | Final submission deadline, **and** registration/team-join deadline | Rules §3–4, DevSpot `deadline_to_submit` / `deadline_to_join` |
| 30 Nov, 09:00 UTC | Judging starts | DevSpot `judging_start_date` |
| 13 Dec, 23:59 UTC | Judging ends | DevSpot `judging_end_date` |
| **14 Dec, 18:00 UTC** | Winners announced | DevSpot, Rules §4 |

DevSpot's own recorded timestamp decides whether a submission is on time. The DevSpot schedule tab, FAQs, announcements and discussions are all empty.

## 3. The challenge brief (verbatim from DevSpot)

> Are you building the next-generation fintech app? A neobrokerage? An AI financial advisor? If you're building anything that invests or trades, come build with us.
>
> Everything is moving to the app layer. Just as stablecoins brought the dollar everywhere, we want you to bring U.S. stocks — and more — everywhere. Over the next 4 weeks, we're challenging builders to integrate the True Markets Gateway API into their app and take it live.
>
> **How to enter:** Integrate the True Markets API on one surface of your application. Docs: https://docs.truemarkets.co/gateway
>
> **Judged on:** UI/UX, production readiness, and uniqueness

DevSpot technology tags: `defi`, `payments`, `ai-agents`.

## 4. Submission requirements

**DevSpot form fields required for this challenge:** Project Summary · Video · Demo · GitHub Repository.

**Official rules (§5) say the submission must include:**
- project name
- team / member details
- a summary of the app and the user problem it solves
- **which surface of the app uses the True Markets Gateway API**
- **a working demo link reviewers can open**

**Strongly recommended (rules §5):** source repo link, a README or setup docs, and **an explanation of how to exercise or verify the Gateway integration**.

Other rules that affect the submission:
- Submit only on DevSpot. Email, Luma or Discord do not count (§5, §14, §15).
- Don't post private keys, credentials or sensitive financial info in the submission or repo (§5).
- Pre-existing code is allowed, but you must **disclose pre-existing parts and identify the new work**. The organizer may ask for commit history, repo access or a walkthrough of the integration (§6).
- Reviewers need enough access to evaluate the integration. Open source is encouraged, not required (§9).
- Keep your own copy of everything you submit, and check that the submission actually went through (§14).

## 5. Judging

Three sources list the criteria differently. Cover all of them:

| Challenge brief | DevSpot judging criteria | Official rules §10 |
|---|---|---|
| UI/UX | User Experience | Design and user experience |
| Production readiness | Technical Execution | Technical implementation |
| Uniqueness | Innovation / Creativity | Creativity and originality |
| | | Quality of integration with sponsor technologies |
| | | Completeness of submission |
| | | Demo quality |

- Evaluation mode: `split_judges`. The DevSpot judge-bot flag is on for the hackathon, and the rules let the organizer use automated or AI-assisted judging. Write the summary and README so a machine can verify the integration claims too.
- Known judge: **Marisa McKnight** (True Markets, New York; also the event host and organizer contact).
- The organizer can add review rounds, reassign judges, or **award no prizes** if quality is too low. Decisions are final.

## 6. Rules summary (official rules PDF)

PDF: https://auth.devspot.app/storage/v1/object/public/hackathon-images/resource-images/hackathon_91_rules/49022d6d-4e8b-4dd6-b92d-21b38e1ad058.pdf

1. **Overview**: integrate the Gateway API into a fintech app and take it live. True Markets describes itself as an execution layer for tokenized assets: price protection, best-execution reporting, assets stay under the user's control, and orders route externally when the price is better.
2. **Eligibility**: register on DevSpot, follow local law and any Gateway account requirements, and don't take part from places where the challenge or the financial services are banned. Identities may be checked before prizes are paid. Taking part doesn't guarantee access to trading.
3. **Registration**: DevSpot account → join the challenge → complete the project/team profile → submit by 29 Nov 2026.
4. **Timeline**: see §2.
5. **Submission**: see §4.
6. **Existing code**: allowed, with disclosure (see §4).
7. **AI and agents**: AI coding assistants and agent-based apps are allowed. You are responsible for accuracy, security and lawful operation, **including autonomous trading**. Use permissions, safeguards, controls and risk limits. **Don't fake demo activity or performance evidence.**
8. **IP**: you keep ownership. True Markets and DevSpot get a non-exclusive licence to review, show and promote the entry.
9. **Licences**: you must comply with the licences of every SDK and library you use.
10. **Judging**: see §5.
11. **Prizes**: $1,000 / $500 / $250. Payment may need verification, tax forms and lawful payment processing. Prizes are paid directly by the organizer (`prizeMethod: self`), not through DevSpot.
12. **Taxes & compliance**: winners handle their own taxes. Identity, tax and sanctions checks are possible. No market manipulation, unauthorised access or illegal trading. The challenge is not investment advice.
13. **Code of conduct**: no harassment, plagiarism, impersonation, malware, false demo claims, attacks, spam, cheating or judge manipulation.
14. **Platform**: DevSpot is the only place to submit.
15. **Disqualification**: ineligibility, plagiarism, misrepresentation, **a Gateway integration that is missing or doesn't work**, a late or missing DevSpot submission, cheating, security abuse.
16. **Publicity**: True Markets and DevSpot may share project names, demos, screenshots and descriptions.
17. **Liability**: you take part at your own risk. **Independently verify all live trading functions.**
18. **Changes**: rule changes are announced on DevSpot, and on Luma and Discord where practical.
19. **Law**: New York.
20. **Contacts**: see §12.

## 7. Competition so far (submitted projects on DevSpot)

| Project | What it is | Links | Stack |
|---|---|---|---|
| **Stow App** (Joseph Martins) | Savings goals and self-paying budgets in dollars, crypto and tokenized stocks. The app refuses to sign Gateway payloads that would break the user's plan, so there is no override button. | [demo](https://stow-app-ckbv.vercel.app/) · [video](https://youtu.be/r-X2eqBvynQ) · [repo](https://github.com/TechMartins72/stow-app) | Next.js, Tailwind, GSAP, Claude API, Postgres/Drizzle, Zod, Vitest, Vercel |
| **moduwallet** (김윤기) | Mobile-first PWA wallet: buy and sell 94 tokenized US stocks and ETFs plus BTC/ETH/SOL; plain-language quotes, fees and spread; leverage on 18 perp markets without the jargon. | [demo](https://agreeable-grass-01185c300.3.azurestaticapps.net) · [video](https://vimeo.com/1247029252) · [repo](https://github.com/moduvoice/moduwallet) | Next.js, React, TypeScript, Tailwind, PWA |

The bar both set: a deployed demo, a video, a public repo, and a clear "Gateway does X here" story. A third project exists but is not submitted yet.

## 8. True Markets Gateway: what it is

Gateway lets **your app** offer crypto, stablecoin and tokenized-stock trading to **your users**. You create a True Markets user for each of your customers. Your customers never sign in to True Markets. Your servers place orders for them, out of each user's own non-custodial wallets.

- Each user gets **one Solana wallet and one EVM wallet** (the same EVM address on every EVM chain).
- Wallets run on **Turnkey** (keys held in a secure enclave). **Every wallet transaction needs two approvals**: your *signer key* and True Markets. Neither side can move funds alone.
- Use cases True Markets lists: neobanks, fintech and payment apps, wallets, brokerages and investing apps, global apps (tokenized stocks for non-US/UK users), **AI agent platforms trading for each user**.
- **⚠ No test mode on production.** Every order moves real funds on-chain. A first trade costs a few dollars of USDC, and True Markets pays the network fees.
- **Sandbox (UAT)**: the OpenAPI specs list `https://api.uat.truemarkets.co` as "UAT (sandbox)", with **paper-trading** endpoints (`POST /v1/gateway/paper/deposits` mints test funds, `/paper/withdrawals` removes them). In paper mode DeFi orders settle at create time and return `complete` with **no payloads**. **As of 23 Nov, UAT returns HTTP 521 (down).** Ask on Discord whether hackathon teams can use it.

### Two APIs, don't mix them up
| | Gateway (**this is the one the challenge requires**) | Trading API |
|---|---|---|
| Who trades | your customers (users you create) | yourself, your own account |
| Keys | organization API key (dashboard.truemarkets.co) **plus** a signer key you generate | one API key from app.truemarkets.co |
| Refresh token | none: mint a new token every hour | yes (30 days) |
| SDKs | none official: raw HTTP plus a Turnkey stamper | `@truemarkets/sdk` (TS), `truemarkets` (Python) wrap the Trading API |

The tm CLI and the Trading MCP server are also for your own account, not Gateway.

## 9. Gateway integration: end to end

Base URL: `https://api.truemarkets.co`. Quickstart scripts: [quickstart.ts](https://docs.truemarkets.co/examples/gateway/quickstart.ts), [quickstart.py](https://docs.truemarkets.co/examples/gateway/quickstart.py), [stamp.ts](https://docs.truemarkets.co/examples/gateway/stamp.ts), [stamp.py](https://docs.truemarkets.co/examples/gateway/stamp.py). They need Node 18+ (`npm i tsx @turnkey/api-key-stamper @turnkey/crypto`) or Python 3.10+ (`pip install requests cryptography turnkey-api-key-stamper`).

### Step 1. Mint an organization token
- Sign the string `{key_id}.{timestamp}` (Unix seconds, within ±30 s of server time) with the **org API key** using ES256. Send `r‖s` base64url-encoded as `signature`.
- `POST /v1/auth/api-key/token` with `{key_id, timestamp, signature}` returns `{access_token, token_type:"Bearer", expires_in:"<ISO time>"}`. `expires_in` is a timestamp, not a number of seconds.
- The token lasts **1 hour** and has **no refresh token**, so mint again before it expires. The JWT claim `tm.organization_id` gives the org id.
- Send `Authorization: Bearer <token>` on every call. User-scoped calls also send `TM-On-Behalf-Of: <user_id>`.

### Step 2. The signer key
- A P-256 key pair you generate (or a test one from the dashboard's Users page). Its public half is a 33-byte compressed key, 66 hex characters (`signer_public_key`).
- A user can only ever sign with the key it was created with, so **keep the file**.
- Wallet-control setups: (a) your servers sign, one key for all users; (b) your servers sign, one key per user; (c) **the user signs on their own device** (you never move their funds). Since 10 Nov, create-user also accepts a **`passkey`** (WebAuthn) instead of `signer_public_key`.
- Leaks: a signer key alone can't move funds, and an org key alone can't either. **Both together can**, for every user on that signer key.

### Step 3. Create a user
- `POST /v1/account/organizations/{org_id}/users` with `{external_ref_id, signer_public_key}` returns **201** `{user_id, external_ref_id, created_at, wallets:[{address, chain_family:"solana"|"evm"}]}`.
- `external_ref_id`: your own customer id, up to 64 characters `[A-Za-z0-9_-]`. **Idempotent**: the same id returns the existing user with 200.
- **503 means the wallets aren't ready yet.** Retry the same request. A 409 means an admin already uses that ref. A 422 means you hit the org's user limit (support can raise it).
- `GET .../users` (paged by cursor, 50 by default, up to 100, filter by `external_ref_id`). `GET .../users/{user_id}`.

### Step 4. Fund the wallet
- Send stablecoins **on the asset's chain**, e.g. ~3 USDC **on Solana** to the Solana address. Funds sent on the wrong network are lost.
- `GET /v1/gateway/balances` with `TM-On-Behalf-Of`. `available` is what can be traded now.

### Step 5. Place the order, sign, execute
- `POST /v1/gateway/orders` with `{asset_id, qty, qty_unit, side, type}` (+`price` for limit orders) returns `{order_id, quote, payloads[]}`.
  - `qty_unit: "quote"` (spend X USDC) is for **market buys only**. `"base"` is for market sells and limit orders. Quantities are decimal strings.
  - A **201 with an empty `order_id`** means no order was created (usually unfunded). `quote.issues` says why.
- Stamp each `payload` string **exactly as returned**: ECDSA P-256/SHA-256 over the signer key, DER signature as hex, put in `{publicKey, signature, scheme:"SIGNATURE_SCHEME_TK_API_P256"}`, base64url the JSON. Keep the same order as `payloads`.
- `POST /v1/gateway/orders/{id}/execute` with `{signatures, auth_type:"api_key"}` returns `{status}`. **A quote lasts about 2 minutes**, so sign and execute straight away.
- An empty `payloads` array means the order was already submitted (CeFi orders, and paper mode). Don't wait for a signature.

### Step 6. Follow the order to a final state
- Order statuses: `initialized` → (execute) → `complete` ✅ final | `active` (resting limit order) | `pending` (settling, e.g. a cross-chain buy) | `failed` final. Cancel goes `cancel_pending` → `canceled` final.
- `GET /v1/gateway/orders/{id}` (or `/status`). Poll every ~2 s until the status is final.
- Org-wide feed: `GET /v1/gateway/organizations/{org_id}/transactions` (**no** `TM-On-Behalf-Of`; rows carry `user_id`; row status is `pending|active|completed|failed|canceled`).

### Other order features
- **Limit orders** (not every asset; CeFi needs prices that are whole ticks and inside the price bands), `PATCH /orders/{id}` to modify, `POST /orders/{id}/cancel` → sign → `/cancel/execute`, `POST /orders/all/cancel`.
- **Perpetuals** (`type: "perp"`, Hyperliquid): `leverage` up to `perp.max_leverage` (e.g. 20×), isolated margin, `reduce_only: true` to close, a `trigger` object for TP/SL (`/orders/modify/{id}/prepare|execute` to move them).
- CeFi orders must be worth at least 1.00 in the quote asset and fit the tick and lot sizes.
- `POST /v1/gateway/quotes` gives a quote without placing an order.

### Full Gateway endpoint list (`/v1/gateway`)
Quotes `POST /quotes` · Orders `POST/GET /orders`, `GET/PATCH /orders/{id}`, `GET /orders/{id}/status`, `POST /orders/{id}/execute`, `POST /orders/{id}/cancel`, `POST /orders/{id}/cancel/execute`, `POST /orders/all/cancel`, `POST /orders/modify/{id}/prepare|execute` · Transfers `POST/GET /transfers`, `GET /transfers/{id}`, `POST /transfers/{id}/execute` · Ramps `POST/GET /ramps`, `GET /ramps/{id}`, `POST /ramps/{id}/bridge/execute`, `/prepare`, `/execute` · CeFi custody `GET/POST /custody/allocations`, `GET /custody/allocations/{id}`, `GET/POST /custody/releases`, `GET /custody/releases/{id}` · Paper (UAT only) `POST /paper/deposits`, `POST /paper/withdrawals` · Assets `GET /assets`, `GET /assets/{chain}/{address}`, `GET /assets/availability`, `GET /assets/restrictions` · Holdings `GET /balances`, `GET /balances/unified`, `GET /positions`, `GET /portfolio` · History `GET /transactions`, `GET /organizations/{org_id}/transactions`, `GET /organizations/{org_id}/transactions/stats?window=24h|7d|30d`.

Accounts (`/v1/account`): `GET /me/trading`, `POST/GET /organizations/{org_id}/users`, `GET /organizations/{org_id}/users/{user_id}`.

Specs: [auth.yaml](https://docs.truemarkets.co/openapi/auth.yaml) · [gateway.yaml](https://docs.truemarkets.co/openapi/gateway.yaml) · [account.yaml](https://docs.truemarkets.co/openapi/account.yaml) · [marketdata.yaml](https://docs.truemarkets.co/openapi/marketdata.yaml) · [marketdata WS](https://docs.truemarkets.co/asyncapi/marketdata.yaml). The specs are over 100 KB, so download them with curl.

### Transfers (send out of a user's wallet)
`POST /v1/gateway/transfers` with `{asset_id, qty, qty_unit:"base", to}` returns `awaiting_signature` plus payloads → sign → `POST /transfers/{id}/execute` → `completed`. On-chain transfers are **final**. Sending more than the balance gives 403. Executing twice gives 409.

### Errors
Body: `{type, code?, message, request_id, field_violations?, metadata?}`. Branch on `code`, then on `type`.
`invalid_argument` 400 · `unauthenticated` 401 · `permission_denied` 403 · `not_found` 404 · `conflict` 409 · `failed_precondition` 422 · `resource_exhausted` 429 · `internal` 500 · `unavailable` 503.

| You see | Do |
|---|---|
| 401 | Mint a token / add `TM-On-Behalf-Of` (an org token on a user route without the header gives 401) |
| 400 on the header | Header sent with a Trading API token, sent twice, or not a UUID |
| 403 `country_restricted` | Asset blocked from the caller's country (`metadata.country`) |
| 422 `quote_stale` | Place the order again and execute immediately |
| 422 `insufficient_balance` | Fund the wallet (sells and perps) |
| 422 `order_not_open` | Cancel on an order that is already final |
| 422 `funds_allocated` / 409 `release_settling` | Funds are tied up in CeFi |
| 409 `already_submitted` | Already landed. Read the order, don't resubmit |
| 429 | Wait `X-RateLimit-Reset` seconds. The token is still valid |
| 503 on create user | Repeat the same request |
| 500/503 elsewhere | Retry with backoff, then send the `request_id` to support |

You can send your own `X-Request-Id`.

### Rate limits
- Org key: 2,000/min per org, plus 100/min **per user** acted for. No token: 1,000/min per IP.
- Orders (create/execute/modify): org 100/s and 1,200/min. Quotes: org 1,200/min (no token: 120/min per IP).
- Money movement (transfers, ramps, custody, paper): org 200/min, **3,000/day**.
- Token minting (`/auth/api-key/token`): **30/min per IP**, so cache the token.

## 10. What users can trade (live catalog, 23 Nov)

`GET /v1/gateway/assets` (no auth). Users can trade assets with `venue: "defi"`. With no filter you get spot crypto only. Add `?asset_class=stock`, `?product_type=perp`, or `?asset_class=crypto,stock`.

- **356 listings** by default: Solana 135, Robinhood chain 107, Base 88, CeFi 18, Hypercore-spot 6, Arbitrum 1.
- **136 tokenized-stock listings** (field `issuer` = `robinhood` | `coinbase`):
  - Robinhood chain (87): NVDA, TSLA, AMD, AMZN, GOOGL, META, MSFT, NFLX, PLTR, COIN, MSTR, SPY, QQQ, SLV, USO, SGOV and more (no AAPL on this chain; use AAPLX or AAPLC).
  - Solana xStocks (22): AAPLX, NVDAX, TSLAX, SPYX, QQQX, GOOGLX, METAX, MSFTX, HOODX, CRCLX, GLDX…
  - Base, Coinbase-issued (13): AAPLC, NVDAC, TSLAC, AMZNC, GOOGLC, METAC, MSFTC…
- **42 perps** (Hyperliquid, up to 20× on BTC): BTC, ETH, SOL, XRP, HYPE, NVDA, TSLA, AAPL, SP500/SPX, BRENTOIL/CL, SILVER, EUR/GBP/JPY…
- Stablecoins: USDC (Solana, Base, Arbitrum, Hypercore), PYUSD (Solana), USDG (Robinhood chain).
- Asset fields: `id` (= `asset_id`), `symbol`, `name`, `chain`, `venue`, `asset_class`, `type`, `issuer`, `decimals`, `order_types`, `tradeable`, `market_data`, `perp{max_leverage, funding_rate, open_interest, volume_24h}`, `icon`, `image`, `economic_asset_id`…

### Geographic restrictions (`GET /v1/gateway/assets/restrictions`)
- On-chain spot crypto: no restrictions.
- Tokenized stocks: blocked in 69 countries, including **US** and **GB**.
- Perps: blocked in 70 countries, including **US, CA, GB**.
- CeFi venue: blocked in 68 countries.
- A location that can't be determined counts as restricted, and restriction is decided by **the IP the request comes from**. A server hosted in the US (e.g. Vercel or AWS us-east) would be blocked from stocks and perps, so check where your backend runs.
- `GET /assets/availability` from this machine returned `KE`, with spot+perp and crypto+stock all allowed.

## 11. Market data and other tools

- **Market Data API**: no key needed. REST candles and prices (`window` e.g. `1d`, `resolution` e.g. `1h`; prices come back as strings) and a WebSocket for live candles, trending/surging assets and reference prices. [Overview](https://docs.truemarkets.co/market-data/overview).
- **MCP servers**: a Market Data server (no login) and a Trading server (email-code login, own account). Setup for Claude, ChatGPT and Cursor: https://docs.truemarkets.co/mcp.
- **tm CLI** and agent skills (`npx skills install truemarkets`) are for your own account.
- Any docs page plus `.md` gives Markdown. Index: https://docs.truemarkets.co/llms.txt, full text: https://docs.truemarkets.co/llms-full.txt.
- Recent Gateway changelog (most relevant): v1.56 restrictions endpoint (17 Nov) · v1.55 `issuer` on stock listings · v1.54 `placed_by` user/service · v1.53 portfolio `strategies.pnl_24h_usd` · v1.52 orders can spend CeFi-allocated funds · v1.50 richer transaction filters and search · Account v1.28 **passkey users** (10 Nov) · v1.46 `received_transfer` rows · v1.44 TP/SL modify.

## 12. Your account state (23 Nov)

- **DevSpot**: registered, application `accepted`. No project created yet.
- **dashboard.truemarkets.co**: the organization exists, org id `446727b2-0eb0-4618-98e8-d6f77a6a0196`. Pages: Overview, API keys, Users, Activity.
  - API key **`call-for-builders-hackathon`** (`6a3b…d50f`), created 23 Nov.
  - Onboarding checklist **1/5**: ✅ Create an API key → Make your first API call → Create a user → Fund the user's wallet → Place an order.
  - Users: 0. Activity: 0. Volume, orders and fees: $0.
- **Key in `.env`**: verified working. It minted a token (org-scoped, 1 h), and listing users returned an empty list. `.env` is git-ignored. It holds the raw JSON key file, not `KEY=value` pairs, so code should read it as JSON (or move it to its own file and point `TM_KEY_FILE` at it).
- Still missing: a **signer key**, and **a few USDC on Solana** for a real end-to-end trade (unless UAT/paper becomes available).

## 13. Links and contacts

| What | Where |
|---|---|
| Hackathon page | https://truemarkets.devspot.app/ |
| Official rules PDF | link in §6 |
| Gateway docs | https://docs.truemarkets.co/gateway |
| Quickstart | https://docs.truemarkets.co/gateway/quickstart |
| API reference | https://docs.truemarkets.co/api |
| Dashboard | https://dashboard.truemarkets.co |
| Product page | https://truemarkets.co/gateway |
| Hackathon Discord (office hours) | https://discord.gg/ywqCWyGfY |
| True Markets dev Discord (dashboard "Support") | https://discord.gg/SC92xRUZqw |
| Event host / organizer contact (questions only, not for submissions) | Marisa McKnight, marisa.mcknight@truemarkets.co |
| API support (include `request_id`) | support@truemarkets.co |

## 14. Checklist to a winning, valid entry

- [ ] Gateway integration working on at least one real surface (create user → fund → order → sign → execute → show the fill). A missing or broken integration means disqualification.
- [ ] App deployed at a public demo URL that reviewers can use (the backend must run in a non-restricted region if it touches stocks or perps).
- [ ] Demo video showing a real trade. No faked activity (rules §7, §13).
- [ ] GitHub repo with a README: setup, env vars (no secrets), and **how to verify the Gateway integration**.
- [ ] DevSpot summary: the user problem, which surface uses Gateway, what is new vs pre-existing.
- [ ] Safety controls for any automated or agent trading (limits, confirmations).
- [ ] Polish UI/UX. "Production readiness" covers error handling: `quote_stale`, 503 retries, token refresh, rate limits.
- [ ] Submitted on DevSpot well before **29 Nov 23:59 UTC**, and confirmed it went through.
- [ ] Optional: join Friday 27 Nov office hours; ask about UAT/paper-trading access.
