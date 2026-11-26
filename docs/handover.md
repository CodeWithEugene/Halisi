# Handover (26 Nov 2026)

Read this first when you pick Halisi up again. It says what changed today, what works on production right now, what is still open, and the exact next steps. Deadline is **Sun 29 Nov 2026, 23:59 UTC**, and the plan is to submit on **Sat 28 Nov**.

## Where things stand

| Area | State | Proof |
|---|---|---|
| Web app at `/app` | Works on production for sign up, sign in, markets, demo trades, receipts, Mshauri, funding | Checked on production with a real account on 26 Nov |
| Server tests | 54 passing against the mock Gateway | `npm test` |
| Android app | Wired to the real API (see [Android](#android)) | `./gradlew assembleDebug testDebugUnitTest` |
| Live trades | Built and tested against the mock Gateway. Not yet run with real money | Waiting for test USDC from True Markets |
| M-Pesa top up | M-Pesa → PayPal → True Markets onramp → USDC in the user's wallet | A real PayPal payment link was created on production |
| Public Developer API | Live at `/api/v1` | `curl https://halisi.codewitheugene.top/api/v1/real-price/AAPL` |
| Country gate | Reads the True Markets restrictions list | `/api/geo` returns `allowed` |

Your Halisi account's Solana address is `AMXnv435RAQtTr2NHFAyXoE6nbmD5Wb7kWWvBzLna6Rp` (EVM `0xA3B72F8219CABbDe67eb6006845D2448484d3fbd`). This is the address sent to Marisa for test USDC.

## What was done today

### Production was broken, now fixed
- **Sign in landed on a 503 page.** The Vercel entry ([marketing/src/pages/api/[...path].ts](../marketing/src/pages/api/[...path].ts)) only waited for the sign-in tables, so the `mode` column and the previews, orders, demo ledger and plans tables never existed in production. It now waits for every table.
- **The markets list returned 500.** Netflix's two listings were more than 10% apart, the outlier filter dropped both, and the median of an empty list crashed. [realprice.ts](../server/src/market/realprice.ts) now returns "no reliable price" for that stock instead.
- **500 errors now log their message**, so the next one is quick to find in `vercel logs`.
- **Rate limits shared one counter per IP.** Public API reads ate into the trade budget. Each limit now has its own counter ([app.ts](../server/src/app.ts)).

### Features added
- **Receipts** say what the fill is compared with. When True Markets returns a reference price it is used, otherwise the receipt says "Price you were quoted" and shows the quote time. A listing price more than 2 hours old is struck through and not used for the "you saved" line. See [receipts.ts](../server/src/services/receipts.ts) and [Receipt.tsx](../client/src/pages/Receipt.tsx).
- **Country gate** uses `GET /v1/gateway/assets/restrictions` (stock and CeFi rules), cached 1 hour, falling back to US and UK only until the first fetch works. Kenya is allowed. Tanzania, Rwanda, Malawi, Zambia, Botswana and Namibia are blocked by True Markets for stocks. See [restrictions.ts](../server/src/market/restrictions.ts).
- **Public Developer API v1** with no key, 60 a minute per IP. `/v1/health`, `/v1/openapi.json`, `/v1/markets`, `/v1/markets/{ticker}`, `/v1/real-price/{ticker}`, `/v1/price-gaps` (json or csv), `/v1/market-hours`, `/v1/receipts/{id}` with a verification block. See [v1.ts](../server/src/routes/v1.ts). The keyed parts (API keys, proposals, webhooks, widget, MCP) are marked **planned** on the developers and agents pages.
- **Guided judge page** at `/app/try`. Four steps that tick themselves from real data (wallet, demo buy, receipt, Mshauri). Login accepts `?next=` for same-app paths only.
- **M-Pesa top up.** True Markets has no M-Pesa rail (its ramps take COINBASE, PAYPAL, APPLE_PAY, GOOGLE_PAY). The flow is M-Pesa → PayPal (the PayPal service in the M-PESA app) → `POST /v1/gateway/ramps` PayPal onramp → USDC in the user's own wallet. Server routes `POST /api/fund/ramps` and `GET /api/fund/ramps/{id}`, web screen `/app/fund/mpesa`. A card through Google Pay is the second option.
- **README** rewritten for judges and AI pre-screeners. It has a 30 second judge path, a Gateway endpoint to file table, a key model section and a "Real orders" table waiting for the first live fill.
- **Phases doc** ticked honestly, with a reason next to every open item.
- **`.env.example`** added.

### Android
- All screens now read the real API instead of `FakeHalisiData`. "Simulate deposit" is gone, PAPER mode is gone, and live orders are stamped with the passkey in the Turnkey format True Markets confirmed (challenge is the SHA-256 hex digest string of the payload, each signature is the stamp JSON string).
- **New release key.** The old signing key was not on this Mac (`secrets/` was missing), so a new key was made in `secrets/android-release.jks` with its passwords in `secrets/android-release.properties`. Both are git ignored. **Copy the whole `secrets/` folder to your home machine** or you cannot ship updates that install over this release. Production trusts both the old and the new key for passkeys (in `marketing/public/.well-known/assetlinks.json` and the `RP_ORIGINS` env var on Vercel). Anyone with v0.2.0 installed must uninstall it before installing v0.3.0, because the signature changed.

## What is left

### Must do before submitting
1. **Live trade.** When Marisa's test USDC lands, switch your account to live, buy $1 of a stock, then sell it in full. Log both in `docs/evidence/real-trades.md` and fill the README "Real orders" table with the receipt links and explorer links. AGENTS.md requires `CONFIRM_REAL_MONEY=yes` and a human go-ahead for any real-money step, and amounts stay at $2 or less.
2. **Video** (2 to 3 minutes, script in [my-solution.md](my-solution.md) §4). Show the live receipt.
3. **Pitch deck** (6 to 7 slides).
4. **DevSpot submission** at 100% completion, then reload and confirm it says submitted.
5. **Post on X** tagging @truemarketsco with a receipt image.
6. **Office hours** Fri 27 Nov 15:00 UTC. Demo `/app/try` and ask Marisa to confirm the funds.

### Known gaps (decided, not blocking)
- **M-Pesa top up is verified only up to the PayPal link.** A real payment has not been made. PayPal may refuse crypto purchases for some Kenyan accounts. If it does, the page still offers the card option and the P2P route.
- **Android passkey flows** were not exercised on a device with a Google account in this session. Test sign in, a demo buy and the M-Pesa screen on your phone after installing v0.3.0.
- **Rate limits** are per server instance and reset on restart.
- **No zod schemas** for True Markets responses beyond the fields we read.
- **No custom CSP** beyond Hono's secure headers.
- **Planned only**, documented as such on the site: API keys, proposals, webhooks, widget, MCP server.

## How to work on it

- Install with `npm ci --include=dev` in the repo root. Java for Android is Homebrew `openjdk@21` (`export JAVA_HOME=/opt/homebrew/opt/openjdk@21`) and the SDK is at `~/Library/Android/sdk`.
- Local secrets you need and that are not in git are `secrets/tm-org-key.json` (True Markets org key), `secrets/android-release.*` (Android release key) and `.env` with `ANTHROPIC_API_KEY`.
- Server and web checks are `npm test`, `npm run typecheck -w server`, `npm run build -w client`.
- **Deploy.** Vercel builds from the repo root with root directory `marketing`. A push to `main` deploys, and `vercel deploy --prod` from the repo root deploys your working copy.
- **Logs.** `vercel logs --since 1h --json` from the repo root. Every error screen shows a request id you can search for.
- **Android release.** Bump `versionCode` and `versionName` in `android/app/build.gradle.kts`, run `./gradlew assembleRelease`, copy `app/build/outputs/apk/release/app-release.apk` to `marketing/public/downloads/halisi-<version>.apk`, delete the old APK, update the link in `marketing/content/en/download.md`, then commit and push.
