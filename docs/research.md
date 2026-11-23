# Deep research: what True Markets wants, and how to win

Researched 2026-11-23, six days before the 29 Nov 23:59 UTC deadline. Basic facts (dates, prizes, rules, API flow) are in [all-challenge-info.md](all-challenge-info.md). This file covers the **why** behind the challenge, what the judges will reward, and a plan to beat the field.

Sources: the DevSpot hackathon data and API, the official rules PDF, the Luma event page (luma.com/93ou3edc), truemarkets.co (home, /gateway, /builders, /neo-brokerages, /tokenized-stocks, /start-up, /outcomes, /strategies, /uusd), docs.truemarkets.co plus the OpenAPI specs and changelog, a teardown of both competitor repos, and web research on the company. Each claim is marked **[confirmed]** (seen in a source) or **[inference]** (my reading of it).

---

## 1. Who True Markets is, and their history

### 1.1 Company
- **True Markets, Inc.**, New York, founded **2024** **[confirmed: press releases]**. Press tagline: "Markets. Everywhere." Self-description: a "stablecoin-native exchange and markets infrastructure company", one API to 300+ assets across CeFi and DeFi.
- **Founders**:
  - **Vishal K. Gupta** (Co-Founder and CEO): formerly Head of Exchange at Coinbase, Head of USDC at Circle, and a VP at Goldman Sachs (US listed options). Also at Cisco, Volant Trading and MoneyLion.
  - **Patrick McCreary** (co-founder): ex-Coinbase engineer who helped build Coinbase International Exchange.
  - Sources: [Fortune, May 2025](https://fortune.com/crypto/2025/05/20/true-markets-truex-vishal-gupta-crypto-solana-exchange/), [Decrypt](https://decrypt.co/250021/former-coinbase-execs-debut-stablecoin-exchange-and-paypal-usd-settlement-network), [LinkedIn](https://www.linkedin.com/in/vishalkg/)
- **Funding: about $20M**:
  - $9M seed (Sep 2024): RRE, Reciprocal, **Paxos**, Accomplice, Hack VC, **Solana Foundation**, Aptos.
  - $11M Series A (May 2025): co-led by Accomplice and RRE, with Variant, **PayPal Ventures** and Reciprocal.
  - About 10 staff in May 2025.
  - Source: [Yahoo/PR](https://finance.yahoo.com/news/true-markets-raises-11m-series-140000346.html)
- **Timeline**:
  - Sep 2024: **TrueX**, an institutional stablecoin exchange with PYUSD settlement on Paxos rails.
  - May 2025: non-custodial retail app on Solana with Turnkey wallets.
  - Aug 2025: "DeFi Gateway" for brokerages.
  - Sep 29 2026: Robinhood Chain support.
  - Sep 30 / Oct 2 2026: tokenized-equities order book (NVDAc/USDC, non-US).
  - Oct 2026: Hyperliquid perps; Strategies wallet.
  - Nov 2026: passkey users, ramps, country-restriction endpoint.
  - Coming next: **Outcomes** (up/down contracts, Dec 2026), **Strategies** (waitlist), **UUSD** stablecoin.
- **Philosophy, in the CEO's words**:
  - "An exchange should be more of a **gateway, not a gatekeeper**" (Fortune, 2025).
  - "If you buy tokenized Nvidia, you should get Nvidia prices." He calls the problem "**unanchored pricing**" (Oct 2026 launch press).
  - **[inference]** The CEO's background is market structure and stablecoin distribution (USDC), so he will value apps that treat **execution quality and global distribution** as product features.

### 1.2 People you're pitching to
- **Marisa McKnight**:
  - Role: Business Development at True Markets, NYC. Host of this hackathon (Luma, rules PDF, DevSpot contact) and its only visible DevSpot judge.
  - Background: UT Austin economics (student investment team); has worked in Singapore and Tokyo; bilingual EN/JP. She posts about True Markets' "own order book and matching engine for tokenized stocks" ([LinkedIn](https://www.linkedin.com/in/marisamcknight/)).
  - **[inference]** A BD judge rewards a clear customer, a clear business, and a demo she could show prospects.
- **Vishal Gupta** (CEO): runs the 1:1 hour for top builders, and was in the room judging the NYU buildathon (below).
- **Ben Skaar** attended the NYU buildathon with them **[confirmed via LinkedIn posts]**. His role is unverified.

### 1.3 Previous hackathons and builder events (this is their 3rd+ builder push this autumn)
| Event | When | What happened | Lesson for you |
|---|---|---|---|
| **Trader Buildathon & Happy Hour**, SF Tech Week | 5 Oct 2026 | Attendees got $50 to trade and built rules-based strategies with the new Strategies feature ([event](https://www.tech-week.com/calendar/sf/events/trader-buildathon-and-happy-hour-8611f9ba-6c91-422c-98b2-a1917ec0051b)) | They fund real trading to show real execution. Real trades are the norm, not a bonus |
| **Tech@NYU "Shipyard" Buildathon** (one day, at Soma Capital NYC) | 24 Oct 2026 | 250+ applicants, 22 projects. Gupta: "over 50% of teams built on the True Markets API". **"Best Use of True Markets API" went to "Iris"** (no details found) | Probably the "**12 projects shipped on the Gateway API in one weekend**" on truemarkets.co/builders **[inference]**. The X post was unreadable |
| ↳ example entry **VoiceAdvisor** ([repo](https://github.com/sunoeee/VoiceAdvisor)) | 24 Oct | Voice portfolio advisor: Gateway SDK + ElevenLabs + local Qwen. **Prepare → confirm** two-step trades, 30 s single-use quotes, **$10 per-trade cap, $40 daily cap, asset allowlist** | "AI advisor with guardrails" is the archetype they've already seen. To stand out you need *more* than that: passkey approval, execution receipts, a real user segment |
| **Orderbook Arena** trading competition | 1–30 Nov 2026 | $5k pool for traders ([page](https://truemarkets.co/orderbookarena)) | They are pushing order-book volume right now |
| **Call for Builders** (this one) | 26 Oct – 29 Nov | The first *online, global, multi-week* edition, on DevSpot (#91). No other True Markets hackathons on ETHGlobal, Devpost, Dorahacks, Encode or Colosseum | Winners will be the showcase for the "global" story |
| TrueX launch "equity competition" | 2024 | Up to $1M for top-volume traders (Decrypt) | Same habit: they reward real usage |

**[inference]** The AI-advisor idea is now *expected*. The NYU crowd built several. What will stand out is AI plus **user-held passkey signing**, plus **best-execution proof**, plus **a real non-US user base**.

## 2. Why they are running this hackathon

### 2.1 The real goal: put the new execution layer to work on real use cases
The Luma page, written by the host Marisa McKnight, is more candid than DevSpot **[confirmed]**:

> "When an app routes a tokenized stock order to a DeFi AMM, the user gets whatever price the pool gives them, with no record of whether it was a good fill. Routers like LI.FI and Relay help … At True Markets, we're launching an execution layer that goes a step further: we match orders on our own engine and only route out when there's a better price elsewhere."
>
> "We're opening a Call for Builders **to put it through real use cases**."

It then lists three selling points: **price protection on every order**, **a best-execution report you can share with your clients**, and **assets that stay in your control**.

**[inference]** The hackathon is a go-to-market and product-validation exercise for Gateway. They want:
1. **Live integrations** to point to ("take it live" is in every version of the brief). These serve as proof for sales conversations with neobanks and brokers.
2. **Real volume and real users** on Gateway. The dashboard tracks volume, orders, trading users and fees, so live usage is something they can measure.
3. **Use cases that show their three differentiators** (price protection, best-execution reporting, self-custody) better than their own marketing does.
4. **Feedback and bug reports** on a young API. The changelog shows near-daily releases (v1.43 → v1.56 between 28 Oct and 17 Nov), and Gateway docs still say "no fully working sandbox yet".
5. **Founders to fund or partner with.** The prize is small ($1,750), and the real reward is "warm introductions to investors and a 1:1 hour with Vishal CEO … to talk through building your business". **They are looking for companies, not just demos.**

### 2.2 The story they tell, in their own words (use this vocabulary)
| Their phrase | Where | What it means for your pitch |
|---|---|---|
| "Bring U.S. stocks — and more — everywhere", "just as stablecoins brought the dollar everywhere" | DevSpot, Luma | Global access. Your users outside the US are the story |
| "Everything is moving to the app layer" | DevSpot | Be the app layer: a consumer or business product, not infrastructure |
| "Execution layer", "best execution", "price protection", "reference price" | Luma, /tokenized-stocks, /builders | **Show the receipt**: reference price, fill, venue, slippage |
| "Self-custody. Faster trades. Better prices." | homepage hero | Keys stay with the user (passkeys) |
| "Passkeys: sign in with a passkey and confirm every trade" | homepage | A WebAuthn-signed trade is their own flagship UX |
| "One API for Trading, Payments & Agents", "Agent ready … scoped keys and guardrails — let autonomous strategies trade safely" | /gateway | AI agents with guardrails are a named pillar |
| "Gasless … gas is sponsored", "Fund with stablecoins", "24/7" | /neo-brokerages, /gateway | No gas tokens and no market hours in the UX |
| "12 projects shipped on the Gateway API in one weekend" | /builders | They have run a builder sprint before (see §1.3), and they showcase builder projects on X |
| "Gateway, not a gatekeeper"; "If you buy tokenized Nvidia, you should get Nvidia prices" | CEO, press | Open global access plus anchored pricing are the CEO's two beliefs |
| Coming soon: **Outcomes** (up/down contracts, Dec 2026), **Strategies/Microfunds** (algo strategies, waitlist), **UUSD** (yield stablecoin) | site | Roadmap: predictions, strategies and yield. Fitting your idea to these earns "vision" points |

### 2.3 Target customers of Gateway (whose problems you could be solving)
From /gateway, /neo-brokerages, /start-up and the docs **[confirmed]**: neobanks, neobrokerages, retail brokerages, fintech and payment apps, wallets, global apps (tokenized stocks for users outside the US and UK), and AI agent platforms. They position against **Zerohash, Coinbase CaaS, LI.FI, Relay** (on /gateway) and **AMMs like Uniswap and Aerodrome** (homepage). Their claims: non-custodial (Turnkey TEE plus Paxos), own order book plus on-chain liquidity, sponsored gas, 24/7 settlement, 0–20 bp fees with $0 on the first $250K, launch "in days", and "a best execution report on every trade".

**[inference]** The strongest entry looks like **a startup they could sign as a Gateway customer**: a real user segment, a real reason to need tokenized stocks, and their differentiators visible in the UI.

## 3. How they will judge

### 3.1 The criteria, unified
Combining the three sources (brief, DevSpot criteria, rules §10):

| Bucket | What it really means | Evidence they'll look at |
|---|---|---|
| **UI/UX** | A consumer-grade, mobile-first, jargon-free flow. Onboarding, funding and first trade in under a minute | Demo link, video |
| **Production readiness / technical execution** | Real orders that are signed and executed, error handling (quote_stale, 503, 429, token expiry), safe key handling, tests, deployed in an allowed region | Repo, README, live demo, on-chain proof |
| **Uniqueness / innovation** | Not "yet another stock-trading wallet". A clear wedge and a reason to exist | Summary, video hook |
| **Quality of sponsor integration** | How much of Gateway is used, and used *well*: users, wallets, orders, execute, transactions, plus newer features (passkeys, ramps, smart routing, perps) | Code, README "how to verify" |
| **Completeness of submission** | Every DevSpot field filled, a video, a working demo, a public repo | DevSpot completion meter |
| **Demo quality** | The video tells a story and shows a real trade end to end | Video |

### 3.2 Who judges and how
- **Marisa McKnight** (Business Development) is the only named judge, and she is also the host and organizer contact **[confirmed]**. The CEO judged in person at the NYU buildathon, so he may weigh in here too **[inference]**. `reveal_judge_names: false`, so other judges may exist **[confirmed]**. Evaluation mode is `split_judges`. The hackathon-level `use_judge_bot` flag is on, and the rules let them use "automated or AI-assisted judging tools" **[confirmed]**. **[inference]** An AI may pre-screen repos and READMEs. Make every claim easy to check: name the files, give order IDs and tx hashes, and describe the Gateway surface in plain words.
- **Judges will not fund wallets to test your app.** Stow requires Google sign-in plus a real USDC deposit, and moduwallet's demo returns 404 (see §4). **An instant, no-friction judge path is the cheapest win available.**
- The rules allow them to **award no prizes** if quality is low, and **disqualify a missing or broken Gateway integration** **[confirmed]**. A simulated-only app (like moduwallet) is at risk under "non-working … Gateway integration".

### 3.3 The DevSpot completion meter
Both submitted projects show `project_completion_rate: 90`. Neither has a pitch deck, and moduwallet has no logo or header **[confirmed via DevSpot API]**. **Fill every field**: logo, header image, tagline, description, video, demo, GitHub, technologies, **pitch deck URL**. Reaching 100% is free.

## 4. The competition (submitted as of 23 Nov)

### Stow: the one to beat
Savings goals and "budgets that pay you", where the app **refuses to sign** Gateway payloads that would break the user's plan.
- **Strong**: about 19k LOC; 22 commits from 5–20 Nov; about 248 tests, including a signing guard tested against a mock Gateway; bigint money maths; token cache with single-flight minting; full error envelope handling; 503 retry on user creation; unknown-outcome handling after execute; **real mainnet trades**; Claude plus the True Markets Market Data MCP for "Ask Stow"; GSAP landing page; hosted in **Vercel `dub1` (Dublin)**, moved there after UK IPs were refused for stocks.
- **Weak**: **judges cannot try it without Google sign-in and real USDC**; no hosted practice mode; funding is crypto deposit only (no ramps); **one server signer key controls every user's wallet**, cannot be rotated, and KMS is "later" on their roadmap; no passkeys; no perps; the AI answers questions but cannot act; narrow savings niche; web only, not a PWA.

### moduwallet: weak
Mobile-first PWA for tokenized stocks and perps with plain-language leverage and 6 languages.
- **The demo URL returns 404.** There are no tests. All 10 commits were made in about 2.5 hours on 15 Nov. The integration covers only assets, quotes and user creation: **execute is never called, and fills are simulated in localStorage**. One shared demo user. Quotes silently fall back to client-side estimates.
- **Good UX ideas**: "Will it go up or down?" instead of long/short, a liquidation meter, a share/dollar toggle, grouping the same stock across chains to the best listing, local-currency hints.

### What neither competitor has (your openings)
1. A **zero-friction judge path** that still proves real execution
2. **Passkey / user-held signing** (`auth_type: "web_authn"`, passkey users since Account v1.28 on 10 Nov)
3. **Fiat on-ramp**: `POST /v1/gateway/ramps` with COINBASE, PAYPAL, APPLE_PAY, GOOGLE_PAY
4. A **best-execution receipt** built from the API's `venue`, `route_reason`, reference price, fill and fee
5. **AI that acts** (proposes trades the user approves and signs, within hard limits)
6. A clear **non-US/UK global user story**, which is the market Gateway is pitched at
7. Real perps *with* execution (Stow blocks them; moduwallet simulates them)

## 5. API capabilities that serve their story (and are underused)

| Capability | API evidence | Why it impresses them |
|---|---|---|
| **Passkey users**, signed in the browser | Account `POST /organizations/{org}/users` takes `passkey` (WebAuthn `challenge`, `credential_id`, `client_data`, `attestation`) instead of `signer_public_key`; execute takes `auth_type: "web_authn"` with the browser's WebAuthn stamp | Their homepage pitch is "Sign in with a passkey and confirm every trade". This is the third wallet-control setup ("your user signs"), and it removes Stow-style central key risk |
| **Smart order routing, explained** | `CreateOrderResponse.venue` + `route_reason` (`best_price`, `limit_order`, `cefi_no_market`, `defi_unavailable`, `only_venue`…); order `price` = "the reference price at order creation" for market orders; `quote.price`, `fee`, `qty_out`, `issues` | Their main marketing message is the "best execution report you can share with your clients". Show one after every trade |
| **Ramps** (fiat ↔ stablecoin) | `POST /ramps {payment_method: COINBASE\|PAYPAL\|APPLE_PAY\|GOOGLE_PAY, direction: onramp\|offramp, amount, channel}` → `redirect_url`; statuses created → pending → completed/failed/expired | Fixes the hardest UX problem (getting money in). Caveat: provider preconditions (phone verification, terms, limits), likely region-limited, and not covered in the guides. Test it before you rely on it |
| **Portfolio with P&L** | `GET /portfolio`: `total_usd`, `cash_usd`, `unrealized_pnl_usd`, `realized_pnl_usd`, cost basis (FIFO avg entry), `incomplete` flags | A real brokerage-style portfolio without your own bookkeeping |
| **Perps with TP/SL** | `type: perp`, `leverage` up to 20×, `reduce_only`, `trigger`; `GET /positions` gives liquidation price, ROE | "and more" beyond stocks; guardrails make for a good AI story |
| **Limit orders, modify, cancel** | `PATCH /orders/{id}`, cancel → sign → cancel/execute | Shows you handle a full lifecycle, not just one market buy |
| **Org transactions feed + stats** | `GET /organizations/{org}/transactions` (filters, search) and `/transactions/stats?window=24h\|7d\|30d` | An admin/ops view for "your business" (they think B2B) |
| **Market Data** (no auth) | candles, prices, WebSocket trending/surging | Charts and discovery without a key |
| **Market Data MCP / agents** | `mcp.truemarkets.co/marketdata/mcp`; agent skills | Native fit for an AI-advisor surface |
| **Asset restrictions / availability** | `GET /assets/restrictions`, `GET /assets/availability` → `{country, allowed_product_types, allowed_asset_classes}` | Show only what each user can legally trade, a compliance-aware UX they will notice |
| **Paper trading (UAT)** | `api.uat.truemarkets.co` + `POST /paper/deposits` | Would be the ideal judge mode, **but UAT returned HTTP 521 on 23 Nov**. Ask on Discord; don't depend on it |

## 6. What they expect from you (the non-negotiables)

1. **A real Gateway integration on at least one surface, working live.** At minimum: mint org token → create user → read balances → `POST /orders` → sign payloads → `POST /orders/{id}/execute` → poll to a final status → show it. Anything less risks disqualification.
2. **A public demo URL that works for a stranger**, with the backend hosted where stocks are allowed. Not the US or UK; Vercel `fra1`/`dub1`/`cdg1` are fine. **Vercel's default `iad1` is in the US and will get `403 country_restricted` on stocks.**
3. **A video** showing a real trade end to end (no faked activity; rules §7 and §13).
4. **A public GitHub repo with a README** covering setup, architecture, and a "**How to verify the Gateway integration**" section (endpoints, files, sample order IDs, Solscan/Basescan tx links).
5. **A DevSpot summary** that names the user problem, the Gateway surface(s), what is new vs pre-existing, and how AI was used.
6. **No secrets in the repo.** Key files stay server-side and are never in client bundles.
7. **Safeguards** for anything automated: limits, confirmations, kill switch.
8. **Submitted on DevSpot well before 29 Nov 23:59 UTC**, with confirmation that it went through.

## 7. How to exceed expectations and become the obvious winner

### 7.1 Pick a wedge with a reason to exist
**[inference]** They named "neobrokerage" and "AI financial advisor" first, and the brief is about bringing U.S. stocks "everywhere". The strongest position for you is **a global (non-US/UK) user who currently can't easily own U.S. stocks**. That is their headline use case ("Global apps"), it lies outside Stow's niche, and you can speak to it credibly. Your requests resolve to **KE with stocks and perps allowed** **[confirmed via `/assets/availability`]**.

Candidate concepts, best first:
1. **AI investing copilot for emerging-market savers (recommended).** A user says what they want ("$20 a week into US tech, low risk"). The AI turns it into a plan and **proposes orders as cards**. The user approves each one **with a passkey** (Face ID / fingerprint). Every fill shows a **best-execution receipt**. It covers "AI financial advisor", "Agents with guardrails", "Passkeys" and "Best execution" in one flow.
2. **Group or social investing** (chama-style investment clubs: pooled goals, members approve with passkeys). Very unique, but heavier to build in 6 days.
3. **Execution-receipt neobroker**: a minimal stock app whose hero is "proof you got the real price", with shareable receipts. Easy to build, very on-message, less unique.

### 7.2 Features that set you apart, in priority order (time is short)
| # | Feature | Effort | Why judges care |
|---|---|---|---|
| 1 | **Real end-to-end trade** (buy, then sell back) with tx hashes shown in the UI | M | Production readiness; avoids disqualification; beats moduwallet |
| 2 | **Judge mode**: one click, no sign-up, pre-seeded wallet showing a real history plus live quotes; real trades capped at about $1 per click from a pre-funded demo user, rate-limited | M | Beats Stow's biggest weakness |
| 3 | **Best-execution receipt** after every order: reference price vs fill, venue + `route_reason` in plain words, fee, qty, slippage in bps, tx link; shareable image or link | S | Their #1 marketing message, built as product |
| 4 | **Passkey signing** (passkey user + `web_authn` execute) | M–L, the riskiest | Their homepage feature; self-custody story; beats Stow's server key. Fallback: server signer with per-user keys, clearly explained |
| 5 | **AI copilot** that proposes and explains but **never signs**: hard limits (max per trade/day, allowlist, no leverage unless enabled), with every proposal logged | M | AI-agent pillar done safely (rules §7) |
| 6 | **Grouped stock catalog**: one "NVIDIA" card routed to the best listing among Robinhood/Coinbase/xStocks, filtered by `/assets/availability` | S | Polish and compliance awareness |
| 7 | **Funding**: guided USDC-on-Solana deposit (QR code, network warning, live balance watch) plus a ramps button if a test shows it works | S / M | Hardest real-world UX problem |
| 8 | **Production hygiene**: token cache, `quote_stale` → re-quote and confirm, 503/429 backoff, idempotent user creation, decimal-safe maths, tests on the order/sign/execute path against a mock | M | Matches Stow's engineering level |
| 9 | Mobile-first **PWA**, fast, accessible, dark mode | S | UI/UX |
| 10 | **Admin view** from the org transactions feed and stats | S | Shows "business readiness" to a B2B company |

### 7.3 Make the submission irresistible
- **Video (2–3 min)**: hook with the user problem (5 s) → onboarding with passkey → AI proposes → approve with Face ID → **real fill + receipt + Solscan link** → portfolio → architecture slide naming the Gateway endpoints → the business (who pays, Gateway's revenue share). Show real money moving; they explicitly penalise fakes.
- **README** (written for an AI pre-screener and a busy human): 1-paragraph pitch, screenshots/GIF, **"Try it in 30 seconds" judge path**, **"Verify the Gateway integration"** table (feature → endpoint → file:line → sample order id/tx), architecture diagram, security model (who holds which key), error handling list, tests, region note, AI-usage disclosure, pre-existing vs new code.
- **Pitch deck** (5–7 slides): problem, user, solution, Gateway leverage, traction (real trades, users), business model, roadmap fitting *their* roadmap (Outcomes, Strategies, UUSD). It fills the field both rivals left empty and prepares the CEO conversation.
- **Speak their language**: "price protection", "best execution report", "self-custody", "passkeys", "agent-ready with guardrails", "bring U.S. stocks everywhere".
- **Show you're a company**: a name, a domain, a waitlist or real users, a stated business model. The top prize is investor intros.
- **Engage**: post the build on X tagging @truemarketsco (their builders page features projects shown on X) and join Friday 27 Nov office hours on Discord with one sharp question (e.g. UAT access, passkey stamping). Being known to the judge before judging helps.
- **Submit early** (aim for 28 Nov), then keep improving. Check whether DevSpot lets you edit until the deadline.

### 7.4 Pitfalls to avoid
- Backend in a US region gives `country_restricted` on stocks; client-side calls carry the user's IP.
- Org tokens last 1 hour with no refresh. Cache and re-mint, and mint at most 30/min per IP.
- Quotes expire in about 2 minutes, so sign and execute immediately and handle `quote_stale`.
- A 201 with an empty `order_id` is a failure (read `quote.issues`).
- Send funds on the **right chain** (USDC on Solana to the Solana address).
- Don't let the AI hold keys or place orders without user approval and hard caps.
- Don't fake or seed fake trade history. Use real small trades and label any simulation clearly.
- Don't leak the org key or signer key (keep them server-side, out of git and logs).
- Don't overbuild: one polished flow beats five half-finished ones (moduwallet is the warning).

## 8. Six-day plan (23 → 29 Nov)
| Day | Goal |
|---|---|
| Mon 23 | Lock concept and name. Scaffold. Server: token cache, create user, balances, assets/availability. Fund a test user with about $10 USDC on Solana. **First real trade from a script.** |
| Tue 24 | Order → sign → execute → poll → receipt in the UI. Sell-back. Error handling. Deploy to an EU region. |
| Wed 25 | Passkey user + `web_authn` signing spike (time-box to 1 day; otherwise fall back to a server signer). Funding screen. |
| Thu 26 | AI copilot (proposals + guardrails), portfolio, judge mode. Tests on the money path. |
| Fri 27 | Polish UI/UX, PWA, admin view. **Office hours 15:00 UTC.** Ask on X/Discord. |
| Sat 28 | README, verification table, pitch deck, video. **Submit on DevSpot.** |
| Sun 29 | Buffer: fixes, re-record if needed, confirm submission before 23:59 UTC. |

## 9. Open questions to ask True Markets (Discord / office hours)
1. Is UAT/paper trading (`api.uat.truemarkets.co`) open to hackathon teams? It returned 521 on 23 Nov.
2. What is the exact WebAuthn stamp format for `auth_type: "web_authn"` on passkey users? Is there a sample?
3. Which ramp providers work for non-US users, and do ramps work for Gateway users?
4. Is there a "best execution report" endpoint, or should apps build it from order fields?
5. Can a submission be edited after it's submitted, up to the deadline?
6. Are there judges besides Marisa, and is an AI judge used?

## 10. Not verified
- The X posts (the "12 projects" tweet and @truemarketsco), the Discord history and office-hours content, the YouTube channel, and details of the NYU winner "Iris". x.com blocks automated reads.
- Whether ramps and passkey signing work end to end for Gateway users. Both are in the spec but not in the guides, so spike them before you commit to them.
- Secondary sources give slightly inconsistent dates for the 2025 milestones.
