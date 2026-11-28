<div align="center">

<img src="marketing/public/brand/halisi-mark-3d.webp" alt="" width="120" height="120" align="middle" />
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="marketing/public/brand/halisi-wordmark-on-dark.svg" />
  <img src="marketing/public/brand/halisi-wordmark.svg" alt="Halisi" height="56" align="middle" />
</picture>

**Own U.S. stocks from anywhere, at the real price, with proof.**

Halisi (Swahili: *genuine, real*) is a mobile-first web app built on the [True Markets Gateway API](https://docs.truemarkets.co/gateway) for the **True Markets "Call for Builders" hackathon** (Oct 26 – Nov 29, 2026).

**[Watch the 1:44 demo](https://youtu.be/TyXt7_h9Uac)** · **[Open the web app](https://halisi.codewitheugene.top/app)** · **[Get the Android app](https://halisi.codewitheugene.top/download)** · [Marketing site](https://halisi.codewitheugene.top)

</div>

## Try it in 30 seconds (for judges)
1. Open **https://halisi.codewitheugene.top/app** on a phone or a laptop with a password manager.
2. Open the **Create wallet** tab, tick **I understand**, tap **Create with fingerprint** and confirm with Face ID, fingerprint or your device PIN. That one tap creates a real True Markets Gateway user with its own Solana and EVM wallets, signed by your passkey. No email, no password, no deposit.
3. You land in **demo mode with $1,000 of pretend money**. Every demo trade is priced from a live True Markets quote and labelled DEMO on screen and on its receipt.
4. Open a stock, buy $10, approve with your passkey, and open the receipt. Share it and the public link works without an account.
5. Open **Mshauri**, type a goal in English or Kiswahili ("Nataka kuanza na $10"), and approve the plan card by card.

Real signed orders (live mode) are in [Real orders](#real-orders) below.


## Why

A saver in Nairobi with an M-Pesa account can now *technically* own Apple as a token. In practice they:
- pay hidden gaps of **up to 6.7% between listings of the same stock** ([we measured it](docs/evidence/divergence-2026-11-23.txt));
- hand custody to apps that can be frozen;
- fight seed phrases and gas fees;
- get advice from no one.

Full write-up: [docs/the-problem.md](docs/the-problem.md).

## What Halisi does
- **Passkey wallet:** create a self-custody wallet with one Face ID / fingerprint tap. Only your passkey can sign; Halisi's servers can't move your funds.
- **Real-Price Check:** one card per company. Halisi compares every tokenized listing (Robinhood Chain, Base, Solana), picks the one closest to the real price, and warns when the market is closed or the listings disagree.
- **Buy from $1:** in dollars (with a KSh hint). Preview, Face ID, filled in seconds, and no gas.
- **Halisi Receipt:** every fill is checked against True Markets' reference price. The receipt shows slippage, fee, venue and why the order was routed there, every listing's price at that moment, and an on-chain link. It can be shared.
- **Mshauri (AI guide):** describe a goal in English or Swahili and get a plan, with order cards you approve one by one. The AI never signs, and caps are enforced in code.
- **Fund honestly:** receive USDC on Solana, use a link to ask family abroad to fund you, and read guidance for M-Pesa routes.

Full solution: [docs/my-solution.md](docs/my-solution.md).

## Architecture at a glance
- `android/` is the **native Android app** (Kotlin + Jetpack Compose). `client/` is the **web app** (React + TypeScript). `server/` is a Hono API, and `marketing/` is the static marketing site.
- Everything is served from **halisi.codewitheugene.top**: marketing at `/`, the web app at `/app`, the API at `/api`. API functions are pinned to **Frankfurt (`fra1`)**, because True Markets refuses stock trades from U.S. and U.K. IPs.
- The data layer is Postgres with plain SQL (Neon in production, PGlite locally).
- The True Markets integration uses:
  - an org-key token;
  - passkey or device-key users with Solana + EVM wallets;
  - the asset catalog, restrictions and market data;
  - quotes, orders and execute;
  - portfolio and transactions;
  - transfers.

Details: [docs/solution-architecture.md](docs/solution-architecture.md).

## Verify the Gateway integration
Every call goes to production `api.truemarkets.co` from the server. The server holds only the organization key, never a wallet signing key.

| What | Endpoint | Code |
|---|---|---|
| Organization token (ES256, cached, single flight) | `POST /v1/auth/api-key/token` | [server/src/gateway/tm.ts](server/src/gateway/tm.ts) |
| Create a passkey user with Solana and EVM wallets | `POST /v1/account/organizations/{org}/users` | [server/src/gateway/tm.ts](server/src/gateway/tm.ts) |
| Stock catalog, grouped by company across chains | `GET /v1/gateway/assets?asset_class=stock` | [server/src/gateway/client.ts](server/src/gateway/client.ts), [server/src/market/catalog.ts](server/src/market/catalog.ts) |
| Per listing prices for the Real-Price Check | `GET /v1/defi/market/assets/candles` | [server/src/market/prices.ts](server/src/market/prices.ts), [server/src/market/realprice.ts](server/src/market/realprice.ts) |
| Quote and order preview | `POST /v1/gateway/quotes`, `POST /v1/gateway/orders` | [server/src/services/trading.ts](server/src/services/trading.ts) |
| Execute with the user's passkey stamps | `POST /v1/gateway/orders/{id}/execute` | [server/src/services/trading.ts](server/src/services/trading.ts), [client/src/passkey.ts](client/src/passkey.ts) |
| Order status, fill price, tx hash, receipt | `GET /v1/gateway/orders/{id}` | [server/src/services/trading.ts](server/src/services/trading.ts), [server/src/services/receipts.ts](server/src/services/receipts.ts) |
| Balances, portfolio, deposits | `GET /v1/gateway/balances`, `/portfolio`, `/transactions` | [server/src/routes/account.ts](server/src/routes/account.ts) |

## Real orders
Live orders signed with a passkey and executed on chain. Each links to its public Halisi Receipt and the block explorer.

| Date (UTC) | Order | Amount | Receipt | Explorer |
|---|---|---|---|---|
| 28 Nov 2026, 11:30 | Buy 0.00276088 AAPLX (Apple, Solana) at $362.20 | $1.00 | [T6BSSAZyE1](https://halisi.codewitheugene.top/app/r/T6BSSAZyE1) | [Solscan](https://solscan.io/tx/2Ss5Dgo2jF3pXD7xzbtpEnqvUoLQd5PxsoUvFNehou5S8HSNmmg5ZvPqbxXs7XcQoJQanU1yyMWM3Vx3PBVbFTTk) |
| 28 Nov 2026, 11:41 | Buy 0.00276425 AAPLX at $361.76 | $1.00 | [E4agRQLHN0](https://halisi.codewitheugene.top/app/r/E4agRQLHN0) | [Solscan](https://solscan.io/tx/2xbrd6NfdBwofbortKqQ1Ey6SAk5whvP5QCtNT6E5j2qvBHo7cY9XgWGoMGN4erRxaCtmvK9sus32UA9YxAiBbUa) |
| 28 Nov 2026, 11:42 | Sell all 0.00552513 AAPLX at $358.01 | $1.98 | [Bo6BPbQKre](https://halisi.codewitheugene.top/app/r/Bo6BPbQKre) | [Solscan](https://solscan.io/tx/2Uawi7vJZZ7QqmXipq8wAVu5RFSnatv9uXBo9EoGYq9wynJ7icnuej2nPN6nMGm2mMpCFCY1LNb3b7JjbeVLty6R) |

Each receipt's numbers can be checked by machine: `curl https://halisi.codewitheugene.top/api/v1/receipts/T6BSSAZyE1` returns the fill recomputed from amount and quantity, and the on-chain link. All three ran on a Saturday with the U.S. market closed, so fills sat 0.5% to 0.6% from the real price, and each receipt shows that. Details: [docs/evidence/real-trades.md](docs/evidence/real-trades.md).

## Who holds which key
- **Your passkey** signs every order payload in your browser through `@turnkey/webauthn-stamper`. It never leaves your device.
- **The Halisi server** holds only the True Markets organization key. It can create users and place orders, but it cannot sign for any wallet, so it cannot move your money.
- **True Markets and Turnkey** co-sign only transactions for orders your passkey approved.
- Sessions are httpOnly, Secure, SameSite=Lax cookies, and only a hash is stored. State changing routes check `Origin`.

## How a receipt proves the price
- **Your fill** is the executed VWAP from True Markets.
- **Compared with** True Markets' reference price when it returns one. When it is null (common on real fills), the receipt compares with the price you were quoted and shows the quote time.
- **Slippage** is in basis points, and positive always means worse for you.
- **Every listing of the same stock** at that moment is shown. A listing price more than 2 hours old is struck through and never used for the "you saved" line.

## Run locally
Requirements are Node 22 or newer and npm.
```bash
npm install
```
Copy `.env.example` to `.env`, add an `ANTHROPIC_API_KEY`, and put a True Markets organization key file at `secrets/tm-org-key.json` (git ignored). Without `DATABASE_URL` the server uses PGlite in a local folder.
```bash
npm run dev:server
```
```bash
npm run dev:web
```
Tests (49, against a mock Gateway) and type checks.
```bash
npm test
```
```bash
npm run typecheck -w server && npm run typecheck -w client
```
Automated tests never touch real money; they run against a mock Gateway. Trades run in one of two modes:
- **Demo:** unfunded wallet. Real True Markets quotes, booked to a labelled demo balance.
- **Live:** the wallet holds USDC. Real signed orders.

Any real-money script requires `CONFIRM_REAL_MONEY=yes`. Mshauri uses `claude-haiku-5-5` to keep AI costs near zero.

## Repository layout
```
android/    native Android app (Kotlin + Jetpack Compose)
client/     web app (React + TypeScript)
marketing/  marketing site (Astro); also hosts /app and the /api function on Vercel
branding/   brand guide, logos, 3D logo, fonts
UI/         UI guide, screen map, web layouts
server/     API (Hono), True Markets client, real-price engine, receipts, AI planner, DB
scripts/    spikes, measurements, seeds
docs/       problem, solution, architecture, implementation phases, research, evidence
```
Coding agents: read [AGENTS.md](AGENTS.md) first.

## Documentation
| Doc | What's in it |
|---|---|
| [handover.md](docs/handover.md) | What works today, what is left before submission, how to deploy and release |
| [the-problem.md](docs/the-problem.md) | Who we serve, the five problems, our own price-gap measurements, sources |
| [my-solution.md](docs/my-solution.md) | Product, user journey step by step, judge path, why it wins, business model |
| [solution-architecture.md](docs/solution-architecture.md) | Components, data model, flows, Gateway integration rules, security, deployment, testing |
| [solution-implementation-phases.md](docs/solution-implementation-phases.md) | Day-by-day build plan with exit criteria, cut lines, risk register |
| [research.md](docs/research.md) | What True Markets wants, judging, competitors, API capabilities |
| [all-challenge-info.md](docs/all-challenge-info.md) | Hackathon facts, rules, timeline, full Gateway API reference notes |
| [server-guide.md](docs/server-guide.md) / [client-guide.md](docs/client-guide.md) | How the API and the Android/web app are built, run and extended |
| [branding/brand-guide.md](branding/brand-guide.md) · [UI/](UI/README.md) · [marketing/](marketing/README.md) | Brand, screens, marketing content and SEO/AEO |

## Disclaimer
Halisi is a hackathon prototype, not a licensed investment service. Tokenized stocks are not shares, and they are not covered by Kenyan investor-protection rules. Nothing here is financial advice.
