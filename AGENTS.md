# AGENTS.md

**Halisi** is a **native Android app (Kotlin + Jetpack Compose, no Expo/React Native/Capacitor)** plus a React web app, where people outside the U.S. buy tokenized U.S. stocks through the **True Markets Gateway API**. Each user signs their own wallet with a passkey, and every fill gets a receipt proving the price. It is our entry to the True Markets "Call for Builders" hackathon (deadline **29 Nov 2026, 23:59 UTC**).

## Read before working
- **Any task:** [docs/solution-implementation-phases.md](docs/solution-implementation-phases.md). It names the current phase, its tasks, exit criteria and cut lines. Work inside the current phase.
- **Server or client code:** [docs/server-guide.md](docs/server-guide.md) / [docs/client-guide.md](docs/client-guide.md). **Any UI:** [UI/README.md](UI/README.md), [UI/screens.md](UI/screens.md), [branding/brand-guide.md](branding/brand-guide.md).
- **Designing or changing a module, flow, table or endpoint:** [docs/solution-architecture.md](docs/solution-architecture.md). It is the source of truth; update it in the same change when the design moves.
- **Product or UX decisions:** [docs/my-solution.md](docs/my-solution.md) and [docs/the-problem.md](docs/the-problem.md).
- **True Markets API questions:** [docs/all-challenge-info.md](docs/all-challenge-info.md) §9, then the live docs (append `.md` to any page; index at `https://docs.truemarkets.co/llms.txt`; specs at `https://docs.truemarkets.co/openapi/{gateway,account,auth,marketdata}.yaml`). Download specs with curl, because they exceed 100 KB.
- **Hackathon rules, judging, competitors:** [docs/research.md](docs/research.md).

## Repo layout
```
api/[[...route]].ts   Vercel entry; re-exports the Hono app (keep it 2 lines)
android/              native Android app: Kotlin + Jetpack Compose, Gradle KTS (never Expo, React Native, Capacitor or WebViews)
client/               React + TypeScript (Vite) web app served at /app
marketing/            Astro static marketing site (marketing/README.md)
branding/ UI/         brand guide + logo assets; UI guide + screen map (read before UI work)
server/src/           Hono app: gateway/ (True Markets client), market/ (catalog, prices, real-price),
                      services/, routes/, ai/ (Mshauri planner + guard), db/ (Drizzle), lib/
server/test/          Vitest + mock Gateway + fixtures captured from the real API
scripts/              spikes and real-money scripts (tsx), measurement scripts, seeds
docs/                 problem, solution, architecture, phases, research, evidence/
secrets/              local key files, git-ignored
```
Folders not yet created are planned; create them exactly where shown. The scripts in the root `package.json` (`dev`, `test`, `typecheck`, `build`, `lint`, `spike:*`) are the commands to run.

## How to make a change
1. Find the phase task it belongs to. If none fits, ask before building it.
2. Read the code it touches and list every place the change must reach: callers, tests, fixtures, schemas, docs.
3. Write the smallest complete change (rules below). New logic gets a test in the same change.
4. Run `npm run typecheck`, `npm test` and `npm run build`. The change is done when all three are green and the phase checkbox can be ticked honestly.
5. Commit only when asked. Use small commits with imperative messages, and **no `Co-Authored-By` trailer** unless `.claude/settings.json` sets `attribution.commit`.

## Engineering rules
- **Minimal.** Build only what the current phase needs. Reuse what exists in this repo, then the platform, then an installed dependency. Add a dependency only when it replaces substantial code, and pin it through the lockfile. Leave out speculative options, wrappers and "for later" code.
- **Reproducible.**
  - Commit `package-lock.json` and Drizzle migrations.
  - Seeds and scripts are idempotent.
  - Tests are deterministic: fixtures, the mock Gateway, PGlite, injected clocks.
  - Local dev needs only Node and `npm install` (`DATABASE_URL` unset → PGlite).
  - Every env var appears in `.env.example` with a comment.
- **Typed and validated.** TypeScript `strict`. zod at every trust boundary: env, HTTP input, True Markets responses we read (`.passthrough()`), AI output.
- **Money.** Amounts are decimal strings end to end; arithmetic goes through `server/src/lib/money.ts` (big.js). `Number` is for display only.
- **Small files.** Keep files under 500 lines and functions focused. Comment only the *why* the code can't show, in one line. A known limit gets `// shortcut: <limit>, <when to upgrade>`.
- **Errors.** Fail loudly with context (`GatewayError` carries `status`, `code`, `requestId`). Surface the True Markets `request_id` to the UI. Errors are handled where they can be acted on.
- **Frontend.** Consult the `modern-web-guidance` skill before writing HTML/CSS/client JS. Phone-first, accessible (labels, focus order, contrast, 44 px targets, reduced motion), with loading, empty, error and offline states on every screen.
- **Docs.** Update the architecture or phases doc in the same change when reality diverges. README stays the judge-facing entry point.

## True Markets Gateway: rules that keep money safe
- **The team has no trading funds; production has no test mode.** Work in **practice mode** (unfunded wallets: create-order returns a quote-only response, booked to `practice_ledger`) and **paper mode** (UAT, when reachable). Automated tests use only the mock Gateway (`server/test/mock-gateway.ts`). Free live calls are logged to `docs/evidence/api-checks.md`. A real-money step needs `CONFIRM_REAL_MONEY=yes` **and a human's go-ahead in chat**, keeps amounts ≤ $2, and is logged to `docs/evidence/real-trades.md`.
- **Claude:** Mshauri uses `claude-haiku-5-5` at effort `low` (the user's cost choice). Stay on this model unless the user changes it. Tests stub the SDK.
- **Token:** mint the org token through `gateway/token.ts` only (cached, single-flight, re-minted under 5 min). Token minting is limited to 30/min per IP.
- **User routes:** send `TM-On-Behalf-Of: <tm_user_id>`. Org-wide routes (create user, org transactions) send no header.
- **Payloads are signed by the user's browser signer** (passkey `auth_type: "web_authn"`, or device key `auth_type: "api_key"`), passed through byte-exact, in order. The server holds no signing key.
- **Persist the create-order response** (`venue`, `route_reason`, `quote`) immediately: these fields exist nowhere else.
- **Execute is never auto-retried.** On an unknown outcome, read the order. `quote_stale` → new preview and new signature. Empty `order_id` → show `quote.issues`. `already_submitted` → read the order.
- **Hosting:** server functions run in `fra1`. U.S./U.K. egress IPs are refused for stocks. Gate users by request country against `GET /v1/gateway/assets/restrictions`.

## Secrets and security
- Key material lives in `secrets/` locally and in Vercel env vars in production. It is read only through `server/src/env.ts`. Logs pass through the redacting logger.
- Before any commit, `git diff --cached` shows no keys, tokens, `.env`, `secrets/`, or private JWK fields (`"d":`).
- Sessions use httpOnly + Secure + SameSite=Lax cookies; we store only the session hash. State-changing routes check `Origin`.

## Product guardrails (also enforced in code)
- The AI (Mshauri) proposes plans through the guard in `server/src/ai/guard.ts`. It has no tool that places orders; every order is approved and signed by the user.
- No leverage or perps. Per-trade and daily caps come from env. Disclosures show before the first trade: prototype, not a share, no Kenyan investor protection.
- Every trade shows its mode (`practice` / `paper` / `live`) on screen, in receipts and in share images. Practice fills are priced only from real True Markets quotes or market data, and are labelled "estimate" where we estimate.
