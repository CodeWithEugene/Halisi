<div align="center">

<img src="marketing/public/brand/halisi-mark-3d.webp" alt="" width="120" height="120" align="middle" />
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="marketing/public/brand/halisi-wordmark-on-dark.svg" />
  <img src="marketing/public/brand/halisi-wordmark.svg" alt="Halisi" height="56" align="middle" />
</picture>

**Own U.S. stocks from anywhere, at the real price, with proof.**

Halisi (Swahili: *genuine, real*) is a mobile-first web app built on the [True Markets Gateway API](https://docs.truemarkets.co/gateway) for the **True Markets "Call for Builders" hackathon** (Oct 26 – Nov 29, 2026).

**Status: in development.** The design and build plan are complete (see [docs](#documentation)). The code is being built according to [docs/solution-implementation-phases.md](docs/solution-implementation-phases.md). This README will gain the live demo link, the judge path and the Gateway verification table as each phase lands.

</div>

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
- The data layer is Postgres + Drizzle (Neon in production, PGlite locally).
- The True Markets integration uses:
  - an org-key token;
  - passkey or device-key users with Solana + EVM wallets;
  - the asset catalog, restrictions and market data;
  - quotes, orders and execute;
  - portfolio and transactions;
  - transfers.

Details: [docs/solution-architecture.md](docs/solution-architecture.md).

## Run locally *(available from Phase 1)*

Requirements: Node 22+ and npm.
```bash
npm install
```
```bash
cp .env.example .env
```
Then put your True Markets org key file in `secrets/tm-org-key.json` (it is git-ignored) and start the dev servers:
```bash
npm run dev
```
Tests, type checks and the production build:
```bash
npm test
```
```bash
npm run typecheck && npm run build
```
Automated tests never touch real money; they run against a mock Gateway. Trades run in one of three modes:
- **Practice:** unfunded wallet. Real True Markets quotes, booked to a labelled practice balance.
- **Paper:** the True Markets UAT sandbox, when it is reachable.
- **Live:** the wallet holds USDC. Real signed orders.

Any real-money script requires `CONFIRM_REAL_MONEY=yes`. Mshauri uses `claude-haiku-5-5` to keep AI costs near zero.

## Repository layout
```
api/        Vercel entry for the server
android/    native Android app (Kotlin + Jetpack Compose)
client/     web app (React + TypeScript)
marketing/  marketing site (Astro), SEO/AEO plan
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
