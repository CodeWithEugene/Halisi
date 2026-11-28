# DevSpot submission (paste-ready)

Fill these into https://truemarkets.devspot.app, then reload the project page and confirm it shows as submitted. Replace every `‹…›` after the live trade.

## Fields

- **Name:** Halisi
- **Tagline:** Own U.S. stocks from Kenya with one fingerprint, at the real price, with a receipt that proves it.
- **Demo:** https://halisi.codewitheugene.top/app/try
- **Repository:** https://github.com/CodeWithEugene/Halisi (must be public before submitting)
- **Video:** https://youtu.be/TyXt7_h9Uac
- **Technologies:** True Markets Gateway, Passkeys (WebAuthn), Turnkey, Kotlin, Jetpack Compose, React, TypeScript, Hono, PostgreSQL, Solana, Base, USDC, Claude API, Vercel

## Summary

> Halisi (Swahili for "genuine") lets M-Pesa-native savers in Kenya own tokenized U.S. stocks from $1, in a wallet only their fingerprint can open, and gives every fill a receipt that proves the price.
>
> **The problem.** A saver in Nairobi can technically buy Apple as a token today, but the same stock trades at different prices on different chains (we measured gaps of up to 6.7% on 23 Nov), custodial apps can freeze accounts, and seed phrases and gas lose most people at step one.
>
> **What makes it different**
> - **Passkey self-custody, from the Gateway itself.** Sign-up creates a True Markets user with Account API v1.28 passkey attestation. Only the user's passkey can sign; the Halisi server holds the org key only and cannot move funds. Every order payload is stamped on the device in the `@turnkey/webauthn-stamper` format.
> - **Real-Price Check.** One card per company. Halisi prices every listing of that stock (Robinhood Chain, Base, Solana), drops broken prints, picks the listing closest to consensus, and warns when listings disagree or the market is closed.
> - **Halisi Receipt.** Every fill shows the reference price, the fill, the fee, the venue and route reason, every listing's price at that moment, and the on-chain link. It is public, shareable and machine-verifiable at `/api/v1/receipts/{id}`.
> - **A native Android app** (Kotlin + Compose, Credential Manager passkeys), plus the web app on one origin.
> - **Mshauri**, an AI guide in English and Kiswahili, turns a goal into order cards the user approves one by one. The AI never signs; caps are enforced in code.
> - **Built for Kenya:** amounts in dollars with a KSh hint, Kiswahili, an M-Pesa → PayPal → Gateway onramp route, and a live country gate that reads the Gateway restrictions list.
>
> **Real orders on Solana mainnet, 28 Nov** (each signed with the user's passkey and executed through the Gateway):
> - Buy $1.00 of Apple (0.00276088 AAPLX at $362.20): receipt https://halisi.codewitheugene.top/app/r/T6BSSAZyE1 · Solscan https://solscan.io/tx/2Ss5Dgo2jF3pXD7xzbtpEnqvUoLQd5PxsoUvFNehou5S8HSNmmg5ZvPqbxXs7XcQoJQanU1yyMWM3Vx3PBVbFTTk
> - Buy $1.00 more (0.00276425 AAPLX at $361.76): receipt https://halisi.codewitheugene.top/app/r/E4agRQLHN0 · Solscan https://solscan.io/tx/2xbrd6NfdBwofbortKqQ1Ey6SAk5whvP5QCtNT6E5j2qvBHo7cY9XgWGoMGN4erRxaCtmvK9sus32UA9YxAiBbUa
> - Sell all 0.00552513 AAPLX for $1.98: receipt https://halisi.codewitheugene.top/app/r/Bo6BPbQKre · Solscan https://solscan.io/tx/2Uawi7vJZZ7QqmXipq8wAVu5RFSnatv9uXBo9EoGYq9wynJ7icnuej2nPN6nMGm2mMpCFCY1LNb3b7JjbeVLty6R
> - Anyone can recheck a receipt by machine: `GET /api/v1/receipts/{id}` recomputes the fill and returns the on-chain link.
>
> **Which surface uses the Gateway:** all of it. Sign-up (passkey users), markets (catalog, restrictions, market data), trading (quotes, orders, execute, order status), portfolio and activity (balances, portfolio, transactions), and funding (ramps). The README's "Verify the Gateway integration" table maps each endpoint to the file that calls it and the test that covers it.
>
> **Judge path, 60 seconds, no money:** open https://halisi.codewitheugene.top/app/try on a phone, create a wallet with your fingerprint (a real Gateway user with Solana and EVM wallets), buy $10 in demo mode priced from a live Gateway quote, open and share the receipt, then ask Mshauri for a plan. Demo trades are always labelled DEMO.
>
> **Production readiness:** `quote_stale` re-preview, 503 retries with backoff, execute never retried (an unknown outcome reads the order instead), per-route rate limits, Origin checks, httpOnly sessions storing only a hash, error screens with request IDs, the API pinned to Frankfurt (no U.S. or U.K. egress), and 58 server tests plus 15 Android tests against a mock Gateway.
>
> **Public Developer API:** `/api/v1` (real price, price gaps as JSON or CSV, market hours, receipt verification), with an OpenAPI spec.
>
> **New vs pre-existing:** everything was built during the challenge, starting with the first commit on 23 Nov 2026. No pre-existing code.

## Video (2:00 to 2:30, phone screen recording plus voice)

| Time | Show | Say |
|---|---|---|
| 0:00 | The marketing hero, then the 6.7% gap number | "The same Apple stock costs different amounts on different chains. Kenyan savers can't see that." |
| 0:15 | `/app`, Create wallet, fingerprint | "One fingerprint creates a real True Markets wallet. No email, no seed phrase. Only my passkey can sign." |
| 0:35 | Markets, open Apple, the Real-Price Check | "Halisi prices every listing and picks the one closest to the real price." |
| 0:55 | **Live mode:** buy $1, fingerprint, filled | "This is real money: $1 of USDC, signed on my phone, executed through the Gateway." |
| 1:15 | The receipt, then tap the Solscan link | "Every fill gets a receipt: reference price, fill, fee, venue, why it routed there, and the on-chain proof." |
| 1:35 | Sell it in full, receipt | "And I can sell it all just as easily." |
| 1:45 | Mshauri in Kiswahili, approve a card | "Mshauri plans in Kiswahili. The AI suggests; only I approve." |
| 2:00 | The Android app, same receipt | "Native Android and web, one wallet." |
| 2:10 | The README Gateway table | "Every Gateway call is listed with its file and test. Halisi: genuine stocks, genuine prices." |

## Where we stand against the field (internal, do not paste)

Seven projects were submitted as of 28 Nov, all solo:

- **Allot:** USDC paycheck split into stocks. It has a live Base mainnet receipt, a judge path, tamper tests and browser-key signing.
- **Mandate:** an AI agent with signing guardrails. It has one live mainnet trade.
- **Fill Ledger:** an org-wide execution audit console, read-only, with recorded mainnet orders.
- **Jarful:** goal jars with auto-invest. It signs with a server key.
- **Stow:** savings locks. It signs with a server key.
- **usetenth:** a Telegram bot.
- **moduwallet:** a PWA with simulated fills.

Halisi's edges:
- It is the only entry with a native mobile app.
- It is the only one using Gateway passkey users, where the user's own passkey signs.
- It is the only one built for a specific emerging market, with a local language and an M-Pesa route.
- It has consumer-facing best-execution receipts, cross-listing Real-Price Checks, and a public API.

Gaps to close today:
- A real mainnet buy and sell, shown in the video and the summary.
- A public repo.
- A video.
- Submitting the entry.
