# The solution: Halisi

> **Halisi** (Swahili: *genuine, real*). **Own U.S. stocks from anywhere, at the real price, with proof.**
> A native Android app and a full web app (one codebase) on the True Markets Gateway API. Every customer gets their own self-custody wallet that only their **passkey** (Face ID / fingerprint) can sign for. They buy fractional U.S. stocks and ETFs from $1. Every order gets a **Halisi Receipt** proving the price against the real stock, and an AI guide (**Mshauri**, "adviser") turns goals into plans the user approves trade by trade.

It solves the five problems in [the-problem.md](the-problem.md). It is built for the hackathon judges' criteria and True Markets' own story ([research.md](research.md)).

> **Constraint (23 Nov): the team has no trading funds.** Everything that needs no money is fully real: passkey-controlled Gateway wallets, the catalog, the Real-Price Check, restrictions, deposit addresses and balances. Every trade runs in one of three **modes**, chosen automatically per user:
> - **Live:** the wallet holds USDC → a real order, signed with the user's passkey and executed on-chain. It works for any judge who sends $1 to their own Halisi wallet.
> - **Paper:** True Markets' UAT sandbox → test USDC via `POST /paper/deposits` → the same signed flow with no real money. Switched on by env as soon as UAT is reachable; it was down on 23 Nov.
> - **Practice:** unfunded wallet on production → True Markets returns a **real quote-only response** for the exact listing and size (`order_id` empty, `quote.qty_out` and `fee` real, no payloads). Halisi books the fill to a clearly labelled practice balance ($1,000 virtual USDC) and issues a **Practice Receipt** built from that real quote and real market data.
>
> We also ask True Markets for hackathon test funds or UAT access (message draft in the phases doc, Phase 0).

---

## 1. The one-sentence pitch, mapped to what True Markets sells

| True Markets says | Halisi makes it visible to a real user |
|---|---|
| "Bring U.S. stocks everywhere" / "gateway, not gatekeeper" | Built for M-Pesa-native savers in Kenya (the restriction API confirms KE can trade stocks); diaspora funding; $1 minimum |
| "Price protection" / "best execution report you can share with your clients" | **Real-Price Check** before every trade, and a shareable **Halisi Receipt** after |
| "Self-custody. Nothing moves without your signature" / "Sign in with a passkey and confirm every trade" | **Passkey-signed wallets**: Halisi's servers *cannot* move user funds |
| "Agent ready, with scoped keys and guardrails" | **Mshauri** proposes; the user signs. Hard caps, an audit log, and no autonomous trading |
| "Gasless", "24/7", "stablecoin-native" | No gas, no chain names, no market-hours wall, USDC in and out |

## 2. Product principles (non-negotiable)
1. **The user holds the only signing key.** Halisi's servers place orders and execute, but can never sign. (Fallback mode, used only if passkey signing fails our Day-1 test: a non-extractable key generated in the user's browser. Still user-held.)
2. **Show the price truth.** Never hide which listing, which venue, what the reference price was, or what was paid.
3. **One tap to own, one screen to understand.** No seed phrases, gas, chain names or jargon.
4. **AI explains and proposes; humans approve.** The AI never holds keys and never executes.
5. **Honest by design.** Prototype label, risk disclosures, no leverage, and no fake data. Every demo trade is real and links to a block explorer.
6. **Judges can try it in 60 seconds.**

## 3. The user journey, step by step (what we build)

### Step 0: Explore without an account (landing page and markets)
- Hero: "Own Apple from Nairobi. At the real price." A live ticker shows the **same stock's price on each chain** right now (e.g. Apple: Base $351.11 · Solana $329.70). This is the problem, shown live, before signup.
- Markets list: about 40 popular U.S. stocks and ETFs, **one card per company** (Apple, not AAPLX/AAPLC). Each card shows:
  - the consensus price;
  - a **Real-Price badge**: 🟢 listings agree within 0.5% · 🟡 within 2% · 🔴 more than 2% apart or market closed;
  - a market-hours chip.
- Sources:
  - catalog: `GET /v1/gateway/assets?asset_class=stock`;
  - prices: per-listing market data (`/v1/defi/market/prices/history/batch` with `asset_ids`, or `/assets/candles` per listing);
  - what the visitor's country may trade: `GET /assets/restrictions`. We also block visitors from the U.S., the U.K. and other restricted countries at signup, using the request's country header, because our server's IP is not the user's.

### Step 1: Create an account with a passkey (about 10 s)
- "Create your Halisi wallet": one Face ID / fingerprint prompt (WebAuthn `navigator.credentials.create`, rpId = our domain).
- The server checks the attestation (`@simplewebauthn/server`), then calls `POST /v1/account/organizations/{org}/users` with `external_ref_id` = our random user id and **`passkey: {challenge, credential_id, client_data, attestation}`**. True Markets creates the user's Solana + EVM wallets, controlled by that passkey. 503 → retry the same request.
- The same passkey logs the user back in (WebAuthn assertion → session cookie). No password, no email required (email optional for receipts).
- **Fallback (if the Day-1 passkey test fails):** `@turnkey/indexed-db-stamper` creates a non-extractable P-256 key in the browser. We register its public key as `signer_public_key` and sign with `auth_type: "api_key"`. We still log in with a passkey, and the UI still says "only this device can sign". A banner explains device-bound recovery.

### Step 2: Fund (three honest routes)
1. **"Receive USDC"**: a QR code plus the address for USDC on Solana (the cheapest route). A big "only send on Solana" warning, and a live balance watcher (`GET /v1/gateway/balances`, polled) that celebrates arrival.
2. **"Ask family abroad to fund me"**: a shareable link and WhatsApp message with the address, network and a 3-step "how to send USDC from Coinbase/Cash App/Kraken" guide. Diaspora remittances are more than $5B a year and over 50% come from the U.S.
3. **"From M-Pesa"**: honest guidance on M-Pesa → USDC routes, with risk notes. A **ramps button** (`POST /v1/gateway/ramps`, PAYPAL/COINBASE/APPLE_PAY/GOOGLE_PAY) appears only if our Day-1 test shows it works for our users. Licensed M-Pesa partners (e.g. Kotani Pay) are on the roadmap.
- **Practice balance:** every new account starts with $1,000 of *practice* USDC (a ledger in Halisi's DB, always labelled "Practice"). The first real USDC deposit switches the account to **Live**. Practice holdings stay in a separate, visibly marked section and never mix with real balances. With no funds there is no treasury and no Judge Gift, so the **server never signs anything**.

### Step 3: Discover and decide (stock page)
- Price chart: candles from market data.
- **Real-Price Check** panel:
  - each listing's current price;
  - its deviation from consensus;
  - which listing Halisi will use and why ("Base listing is closest to the real price and has the deepest book");
  - market status ("U.S. market closed: token prices may drift; consider a smaller amount or a limit order").
- Plain-language facts: what a tokenized stock is, who issued it (`issuer`: Robinhood/Coinbase), and "not a share; no Kenyan investor protection".

### Step 4: Buy (amount → preview → Face ID → done)
1. The user enters **KSh or $** (KSh shown as a hint at a fixed reference rate; orders are in USDC). Minimum $1.
2. **Preview**: the server prices the order. In practice mode, and for any unfunded wallet, `POST /v1/gateway/orders` returns a quote-only response that moves nothing. In live and paper modes it uses `POST /v1/gateway/quotes` with the user header, or create-order without execute. It shows estimated shares (`qty_out`), fee, the **expected price vs consensus** in basis points, and any `quote.issues`. A 🔴 badge adds an explicit "I understand" step.
   - **Practice confirm:** Face ID still approves (a WebAuthn assertion over the order hash, verified server-side), so the UX is identical. The fill is booked at the real quote's `qty_out` and fee. Practice **sells** are priced from the listing's live market price minus the fee rate seen on the last real quote, labelled "estimate".
3. **Confirm with Face ID**:
   - the server `POST /v1/gateway/orders` (`asset_id`, `qty`, `qty_unit: "quote"`, `side: "buy"`, `type: "market"`) and **stores `venue`, `route_reason`, `quote` from the create response** (only available there);
   - the browser signs each `payload` with the passkey (`@turnkey/webauthn-stamper`, challenge = payload digest);
   - the server `POST /orders/{id}/execute` with `auth_type: "web_authn"`.
4. Poll `GET /orders/{id}` every ~2 s until the status is final (complete/failed/canceled; `active` for limits).
   - `quote_stale` → automatic re-quote with a "price moved, confirm again" prompt.
   - Empty `order_id` → show `quote.issues` (usually "fund your wallet").

### Step 5: The Halisi Receipt (the signature feature)
Generated for every filled order and kept forever at `/r/{publicId}` (shareable, no personal data):
- **What:** "You bought 0.0284 Apple (AAPLC on Base) for $10.00."
- **Price proof:**
  - **reference price** at order creation (order `price` for market orders);
  - **fill price** (`executed_vwap`);
  - **slippage** in bps;
  - **fee**;
  - the **snapshot of every other listing's price at that moment**, with "You paid $X less than the most expensive listing" (or an honest "$Y more than the cheapest").
- **Where:** venue (`defi`/`cefi`) and **why**: `route_reason` in plain words ("best price after fees", "only venue open to you", …).
- **Proof on-chain:** `tx_hash` → Solscan/Basescan link (or `explorer_url`), plus a timestamp.
- **Signed by you:** "Approved with your passkey on iPhone at 14:32 EAT. Halisi cannot move your funds."
- Share as an image (OG image) or link. This is the "best execution report you can share" from True Markets' brief, as a consumer feature.

### Step 6: Portfolio, sell, send
- `GET /v1/gateway/portfolio`: total value, cash, unrealized/realized P&L, and cost basis per holding. Grouped by company, not listing.
- **Sell**: `qty_unit: "base"` (or "sell all"), with the same preview, passkey and receipt flow.
- **Activity**: `GET /v1/gateway/transactions`, with every row linking to its receipt.
- **Send out** (stretch): `POST /transfers` → passkey sign → execute. USDC to any address on the same chain. It proves the user can always leave.

### Step 7: Mshauri, the AI guide (explain, then confirm)
- The user writes a goal in English or Swahili ("Nataka kuweka $20 kila mwezi kwa miaka 3, sitaki hatari kubwa", i.e. "I want to put in $20 a month for 3 years, I don't want big risk").
- **One structured-output call** (**Claude Haiku 5.5**, `claude-haiku-5-5`, the cheapest current model at $0.10/$0.50 per million tokens; effort `low`; `messages.parse` + Zod schema; roughly $0.001 per plan) with a cached system prompt containing:
  - the allowed universe (broad ETFs + large caps available to the user's country);
  - live prices and Real-Price badges;
  - the user's balances;
  - hard rules.
- It returns a plan: allocation %, per-asset rationale in plain words, risks, and **order cards**.
- **Guardrails, enforced in code, not prompts:**
  - asset allowlist (spot ETFs and large caps only, no perps/leverage);
  - per-trade cap (default $25) and daily cap (default $50);
  - no 🔴 listings;
  - plans expire after 10 minutes;
  - every proposal logged;
  - the AI has **no tool that places orders**.
- Each order card → the user taps → the normal Step 4 flow → **their passkey signs**. Mshauri can never act alone.
- Disclosure on every plan: "Education, not financial advice. You decide every trade."

### Step 8: Safety and trust layer (everywhere)
- A "Prototype, not a licensed service" banner. A risk sheet before the first trade.
- Country gate: signup and trading blocked for restricted countries, mirroring `/assets/restrictions`.
- Limits: per-trade and daily caps for everyone during the hackathon.
- "Halisi can't move your money": a short, true explanation of the two-signature model (your passkey + True Markets' co-sign).

## 4. The judge path (the first lines of the README and the video)
1. Open the demo link on a phone and tap **"Try it"**: Face ID → a **real** True Markets user with real Solana + EVM wallets is created (visible in our org's dashboard).
2. Buy $10 of Apple in **practice mode**: the price is a real True Markets quote. Read the Practice Receipt (reference price, listings snapshot, fee, route) and share it.
3. Ask Mshauri for a plan and approve one card with Face ID.
4. **Go live (optional, $1):** send ≥$1 USDC on Solana to the wallet address on the Fund screen. The account flips to Live, and the same buy now signs a real payload with your passkey and executes on-chain, giving a receipt with a Solscan link.
5. Verify the integration in the README's "Verify the Gateway integration" table (feature → endpoint → file → test).

## 5. What we deliberately do **not** build (and say so)
- **Perps and leverage.** Wrong for this user, and banned by our own principles. (Stow also blocks perps; moduwallet simulates them.)
- **Direct M-Pesa integration.** It needs a licensed partner. Roadmap.
- **Chama Circles** (group investing with M-of-N passkey approvals). This is our *next* feature, described in the pitch deck, not built in 6 days.
- **Custody of anything.** No pooled funds, no server keys for user wallets.
- **Hidden simulation.** Practice trades are always labelled. They are priced by real True Markets quotes and never shown as real fills. Live and paper modes use the real signed flow.

## 6. Why this wins, against each criterion and each rival

| Criterion | Halisi | Stow (strongest rival) | moduwallet |
|---|---|---|---|
| UI/UX | Native Android app + full web app, Face ID, one card per company, plain language, Swahili touches | Polished, but needs Google + a real deposit before anything | Good ideas; **demo URL 404** |
| Production readiness | Real passkey wallets; live signing path (mock-tested; paper/live when funded); token cache; `quote_stale`/503/429 handling; tests; EU region | Strong (248 tests) | No execute, no tests |
| Uniqueness | Receipts proving price, user-held passkey wallets, emerging-market focus, AI-with-guardrails | Savings locks; **one server key controls all wallets** | Plain-language leverage |
| Sponsor integration depth | Passkey users (Account API new), orders + `route_reason`, portfolio, transactions, restrictions, market data, transfers, (ramps) | Wide, server-signed | Quotes only |
| Demo / completeness | Judge path in 60 s with no money (real wallet + real-quote practice receipts), optional $1 live path, video, deck, 100% DevSpot fields | Needs a real deposit | Broken demo |

Our honest edge over Stow: **(1)** judges can actually try it; **(2)** we use the newest Gateway capability (passkey users, shipped 10 Nov), which also fixes Stow's central-key weakness; **(3)** we turn True Markets' headline marketing ("best execution report") into a product feature with real data; **(4)** a real market with a real story, not a niche.

## 7. Business model (for the CEO conversation)
- Revenue: True Markets' Gateway revenue share ("a new revenue-sharing mechanism powered by your user base activity") plus an optional transparent Halisi fee (e.g. 0.25% per trade, shown on every receipt). True Markets fees are 0–20 bp, with $0 on the first $250K.
- Distribution: diaspora-funded accounts ("send your mum Apple shares, not cash"), chamas (group accounts), and employer "salary-day investing".
- Regulatory path: CMA regulatory sandbox, then a VASP / CMA digital-platform licence. Non-custodial architecture lowers the custody burden.
- Expansion: other Gateway-allowed countries (much of Africa, LatAm, SE Asia), with UUSD yield on idle cash and Outcomes when True Markets launches them.

## 8. Confidence and the three risks we de-risk on Day 1

| Risk | Day-1 test (all free) | If it fails |
|---|---|---|
| Passkey users are new (10 Nov) and undocumented | Create a Gateway user with a `passkey` attestation from a localhost test page; confirm wallets come back | Device-key mode (`signer_public_key` from `@turnkey/indexed-db-stamper`). The story barely changes ("only your device can sign") |
| Signing and executing can't be proven without funds | Unit and integration tests against the mock Gateway using the exact stamp formats; UAT re-checked daily; ask True Markets for test funds | Live mode ships tested-but-unproven, stated honestly in the README; judges with $1 can prove it themselves |
| Quote-only response for unfunded wallets (spec, not yet observed) | One create-order for an unfunded user → expect `order_id: ""` + `quote.qty_out` + `issues` | Price practice fills from market data (consensus × size, fee estimate), labelled "estimate" |
| Ramps | One ramp create for a test user; inspect `redirect_url`; do not pay | Hide ramps |

**Why I am confident:**
- Every Gateway call in the core flow (token, create user, balances, orders, execute, order detail, portfolio, transactions, restrictions, market data) is documented and already used by the rivals' working code.
- The only new piece is passkey signing, and it has a same-day fallback with zero format unknowns.
- The differentiators (receipts, Real-Price Check, judge path, AI with code-enforced guardrails) are application logic we fully control.
- The problem is backed by our own measurements, not just quotes.

**Resolved (23 Nov):**
- no real-money budget: Practice mode, with Paper (UAT) when it is up and Live for anyone who funds their own wallet;
- the Anthropic key is in `.env`;
- Mshauri uses `claude-haiku-5-5`.

Architecture: [solution-architecture.md](solution-architecture.md). Build plan: [solution-implementation-phases.md](solution-implementation-phases.md).
