# Handover (26 Nov 2026)

Read this first when you pick Halisi up again. It says what changed today, what works on production right now, what is still open, and the exact next steps. Deadline is **Sun 29 Nov 2026, 23:59 UTC**, and the plan is to submit on **Sat 28 Nov**.

## Where things stand

| Area | State | Proof |
|---|---|---|
| Web app at `/app` | Works on production for sign up, sign in, markets, demo trades, receipts, Mshauri, funding | Checked on production with a real account on 26 Nov |
| Server tests | 54 passing against the mock Gateway | `npm test` |
| Android app v0.3.0 | Wired to the real API, signed release published at `/downloads/halisi-0.3.0.apk` (see [Android](#android)) | 15 unit tests pass, release build launches on the emulator |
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
- All screens now read the real API instead of `FakeHalisiData` (deleted). New files are [RealHalisiData.kt](../android/app/src/main/java/top/codewitheugene/halisi/data/RealHalisiData.kt), [Dto.kt](../android/app/src/main/java/top/codewitheugene/halisi/data/Dto.kt) and [Signer.kt](../android/app/src/main/java/top/codewitheugene/halisi/data/Signer.kt).
- "Simulate deposit" is gone. Fund and Receive show the real Solana and Base addresses and USDC balances, check every 15 seconds, and show "Deposit arrived" when the balance rises.
- PAPER mode is gone. Mode switching calls the server, which refuses live with no USDC.
- Demo trades are approved with one passkey assertion. Live orders are stamped once per payload in the format of `@turnkey/webauthn-stamper` 0.6.0, checked line by line against that library. Execute is never retried. An unknown outcome reads the order and polls it.
- Receipts show the reference label, quote time, stale listings and the share link. Mshauri plans and the M-Pesa PayPal top up use the same server routes as the web.
- Sign up is blocked before it starts when `/api/geo` says the country is not allowed.
- The API timeout is 60 seconds, because a cold `/markets` call took 16 to 30 seconds. The server now lets Vercel's CDN cache `/markets` and `/api/v1` reads, so this should be rare.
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
- **Android passkey flows** were not exercised on a real phone. The emulator has no Google account. Install v0.3.0 on your phone and test sign in, a demo buy, a receipt, Mshauri and the M-Pesa screen.
- **Open question for True Markets.** An Android passkey puts `android:apk-key-hash:...` as the origin in clientDataJSON, not a web origin. Ask Marisa whether Turnkey accepts Android stamps. Until that is confirmed, do the first live trade from the web app.
- **Android Activity** shows only the newest 20 items. Live holdings show shares without cost or P&L, because the server does not return those for live mode.
- **Rate limits** are per server instance and reset on restart.
- **No zod schemas** for True Markets responses beyond the fields we read.
- **No custom CSP** beyond Hono's secure headers.
- **Planned only**, documented as such on the site: API keys, proposals, webhooks, widget, MCP server.

## How to work on it

- Install with `npm ci --include=dev` in the repo root. Java for Android is Homebrew `openjdk@21` (`export JAVA_HOME=/opt/homebrew/opt/openjdk@21`) and the SDK is at `~/Library/Android/sdk`.
- Local secrets you need and that are not in git are `secrets/tm-org-key.json` (True Markets org key), `secrets/android-release.*` (Android release key) and `.env` with `ANTHROPIC_API_KEY`.
- Server and web checks are `npm test`, `npm run typecheck -w server`, `npm run build -w client`.
- **Deploy.** Vercel builds from the repo root with root directory `marketing`. A push to `main` deploys, and `vercel deploy --prod` from the repo root deploys your working copy.
- **After every deploy, warm the cache.** A deploy empties Vercel's CDN, and the first `/api/markets` call then takes about 35 seconds. Run `curl -s -o /dev/null https://halisi.codewitheugene.top/api/markets` and the same for `/api/v1/markets` once. After that the CDN serves it in under a second and refreshes it in the background.
- **Logs.** `vercel logs --since 1h --json` from the repo root. Every error screen shows a request id you can search for.
- **Android release.** Bump `versionCode` and `versionName` in `android/app/build.gradle.kts`, run `./gradlew assembleRelease`, copy `app/build/outputs/apk/release/app-release.apk` to `marketing/public/downloads/halisi-<version>.apk`, delete the old APK, update the link in `marketing/content/en/download.md`, then commit and push.
