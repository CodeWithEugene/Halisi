# Halisi screen map

Every screen, its purpose, its content (top → bottom), and where it leads. **IDs are stable**; use them in code, tickets and copy files. "Ref" names the Figma reference a layout borrows from: BE = BankEase, OB = Online Banking (dark), FB = Fintech Banking (violet/lime).

Phone layout is described. For the web/desktop arrangement of each screen see [web.md](web.md).

---

## A. First run and auth

### S01 Splash
- Purpose: brand moment while the app loads the session.
- Content: Ink canvas, the **3D logo** intro (2.6 s; static under reduced motion), wordmark.
- Next: S06 if a session exists → S07; else S02.

### S02 Welcome (3 slides) · Ref FB onboarding
- Slide 1: "Own U.S. stocks from **Nairobi**." (lime word). Visual: an Apple card with a lime ✓ Real price chip.
- Slide 2: "**Your** Face ID is the only key." Visual: fingerprint + "Halisi can't move your money".
- Slide 3: "**Mshauri** plans. You approve." Visual: a plan card with two order cards.
- Controls: dots, Skip, primary **"Create my wallet"** (S03) and secondary "I have a wallet" (S06).

### S03 Before you start (country + disclosures)
- Country detected ("You're in Kenya ✓"). Restricted countries see "Halisi isn't available in your country yet" + waitlist email field.
- Three short cards: *Prototype* (not a licensed service) · *Tokenized stocks aren't shares* · *Prices can move; you can lose money*.
- Checkbox "I understand" → **Continue**.

### S04 Create wallet · Ref BE fingerprint confirm
- Title "Create your Halisi wallet", fingerprint/face illustration, one line: "Your passkey stays on this phone and syncs with your Google account. No passwords, no seed phrase."
- Optional display name field.
- **"Create with fingerprint"** → OS passkey sheet.
- Errors: cancelled (retry), unsupported device (explain + device-key mode), network.

### S05 Wallet ready (success)
- Lime ✓ stamp; "Your wallet is ready".
- Two `AddressCard` mini rows (Solana, EVM) with copy.
- Practice credit: "**$1,000 practice USDC** added. Try everything risk-free."
- Buttons: **"Explore markets"** (S08), "Add real money" (S21).

### S06 Sign in
- Lockup, "Karibu tena" (welcome back), **"Sign in with passkey"**, "Create a new wallet" link, help link.

## B. Home

### S07 Home · Ref BE home + FB main
- **HeaderBand:**
  - avatar initial;
  - "Karibu, {name}";
  - mode chip;
  - **total value** (tabular, large);
  - today's change (+/− with arrow);
  - **QuickActions:** Buy · Fund · Mshauri · Receipts.
- **Sheet:**
  1. Banner (if practice): "Practice mode: prices are real, money isn't. **Go live with $1 →**".
  2. "Your holdings": top 3 `StockRow`s + "See all" → S18 (empty: "Nothing yet. Start with $1 of the S&P 500" → S09 SPY).
  3. "Real-price watch": 4 popular stocks with badges + "Markets" → S08.
  4. "Latest receipts": 2 receipt rows → S15.
  5. Market status line: "U.S. market opens in 2 h 14 m (17:30 EAT)" (computed with DST; never hard-coded).

## C. Markets

### S08 Markets
- Search bar (name or ticker); FilterChips: All · ETFs · Tech · Popular in Kenya · Watchlist.
- List of `StockRow`s (one per company): logo, name, price, change, `RealPriceBadge`.
- Sticky market-hours chip. Pull to refresh. Empty search state.

### S09 Stock detail · Ref FB statistics
- AppBar: back, name, watchlist star.
- Price (large) + change; `Segmented` 1D 1W 1M 1Y; line chart (Indigo line on canvas, no fill).
- **Real-Price Check card**:
  - badge;
  - "All 3 listings agree within 0.4%";
  - `ListingTable` (Robinhood chain / Base / Solana: price, deviation, ✓ chosen + reason);
  - "What is this?" → S10.
- About: issuer, what you own (plain words), 24/7 trading note.
- Your position (if any): value, shares, P&L → S19.
- Sticky bottom: **Buy** (primary) · Sell (secondary, if holding).

### S10 Real-Price Check explainer (bottom sheet)
How Halisi compares listings, what the badge colours mean, why the market being closed matters, and a link to our weekly price-gap data (marketing page).

## D. Trade (full-screen flow, tab bar hidden)

### S11 Amount
- Title "Buy Apple", available balance (practice or real).
- `AmountPad`: big amount, $/KSh toggle, chips $1 $5 $10 $25, keypad. Caps shown ("Up to $25 per trade").
- **Continue** (disabled until valid). Errors inline (below minimum, above balance → "Add money").

### S12 Preview · Ref BE confirm summary
- `PreviewCard`:
  - "You'll get ≈ 0.0284 Apple";
  - price vs real price "+3 bps";
  - fee;
  - listing + why;
  - mode;
  - issues (if any).
- 🔴 / market-closed: an extra "I understand the price may differ" checkbox.
- Quote timer ("Price held for 1:45"); auto-refresh on expiry.
- **"Buy with fingerprint"** → S13.

### S13 Approve · Ref BE Touch ID
- OS biometric prompt over a dimmed preview.
- Practice: same prompt (a WebAuthn assertion), caption "Practice trade: no real money moves".

### S14 Placing your order
- `ProgressSteps`: Placed → Signed (by you) → Executed → Settled.
- Live: polls the order. Practice: completes instantly.
- Failure branches → S16.

### S15 Halisi Receipt · our signature screen
- Lime ✓ "Halisi Receipt" chip; mode watermark if practice.
- Headline: "You bought 0.0284 Apple for $10.00".
- **Mono block:** Reference · Your fill · Slippage (bps) · Fee · Route (plain words) · Listings at that moment (3 rows, "you saved $0.61 vs the priciest") · Time (EAT) · Tx link (Solscan/Basescan) · "Approved with your passkey".
- Buttons: **Share** (image + link `/r/:id`) · Done → S07 · "Buy more".

### S16 Trade problems (one screen, variant per case)
| Case | Content | Action |
|---|---|---|
| Price moved (`quote_stale`) | "The price moved while you approved." New preview | Approve again |
| Not enough money (empty `order_id` / `insufficient_balance`) | Shows `quote.issues` in plain words | Add money → S21 / Switch to practice |
| Country restricted | Explains the rule | Learn more |
| Failed / unknown | Order id + request id | Check status / Contact |

### S17 Sell
Same as S11–S15. Amount in shares or "Sell all"; `SlideToConfirm` above $25; the receipt says "You sold".

## E. Portfolio

### S18 Portfolio
- HeaderBand: total value, unrealized and realized P&L, cash.
- Allocation bar (flat segments, legend below).
- Holdings list grouped by company (value, shares, P&L).
- Tabs or toggle: **Live** | **Practice** (never mixed).

### S19 Holding detail
Position summary, cost basis, P&L, listings held (e.g. AAPLC on Base), receipts for this holding, Buy more / Sell.

### S20 Activity
FilterChips All · Buys · Sells · Deposits · Practice. Rows (icon, title, amount, time, status) → S15 or deposit detail. Infinite scroll by cursor.

## F. Fund

### S21 Add money (hub) · Ref OB quick actions
- Cards: **Receive USDC** (recommended) · **Ask family abroad** · **From M-Pesa** (guide) · **Card / PayPal** (only if ramps are enabled).
- Note: "Halisi never holds your money. It goes straight to your own wallet."

### S22 Receive USDC
- Network segmented (Solana default · Base). `AddressCard` with QR, copy, share. ⚠ "Send USDC on Solana only".
- Live "Waiting for your deposit…" with balance watcher → S25.

### S23 Ask family abroad · Ref OB contacts row
- A message preview with the address, network and a 3-step guide ("Coinbase / Cash App / Kraken → send USDC on Solana").
- Share to WhatsApp / SMS / copy. Recent recipients row (optional).

### S24 From M-Pesa (guide)
Honest steps for current M-Pesa → USDC routes, a risk box (P2P scams, licensing), and a "coming soon: direct M-Pesa" waitlist.

### S25 Deposit arrived
Lime stamp "Deposit received: 25.00 USDC"; "You're now **Live**"; → Buy.

## G. Mshauri (AI guide)

### S26 Mshauri · Ref FB main (chip rows)
- Intro card: "I plan, you decide. I can't trade for you."
- Goal input (multiline, EN/SW).
- Example chips: "Save $20 a month for 3 years" · "Nataka kuanza na $10" (I want to start with $10) · "Low risk, long term".
- History of past plans.

### S27 Plan
- Summary, horizon, risk level.
- Allocation bar + rows (asset, %, why in one line).
- Risks list; disclaimer.
- **Order cards** (asset, amount, badge) each with **"Approve with fingerprint"** → S12 pre-filled.
- Expiry timer (10 min). "Ask again".

## H. Account

### S28 Account · Ref BE settings
Profile (name), wallet addresses, **mode** (Practice/Live status), limits, language (English/Kiswahili), theme (System/Light/Dark), Security → S29, Disclosures → S30, Help → S31, About (version, prototype notice), Sign out.

### S29 Security
Passkeys on this account (device, created), "How your wallet is protected" (two approvals: your passkey + True Markets), "What Halisi can't do", lost-device guidance.

### S30 Disclosures and legal
Risk disclosure, Terms, Privacy, "Tokenized stocks explained".

### S31 Help
FAQ (accordion), contact, status of True Markets services.

## I. Public and system

### S32 Public receipt `/r/:id` (web only, no login)
The S15 content (no personal data), the Halisi lockup, "Get Halisi" CTA, OG image for sharing.

### S33 System states
Offline banner, maintenance page, 404, update required (Android), and loading skeletons for S07 / S08 / S09 / S18.

---

## Flow summary
```
S01 → S02 → S03 → S04 → S05 → S07
S07/S08/S09/S19/S27 → S11 → S12 → S13 → S14 → S15 (→ S16 on problems)
S07/S16 → S21 → S22|S23|S24 → S25 → S11
S07 → S26 → S27 → S12 …
```
Total: **33 screens** (S01–S33), of which the hackathon demo path is S01–S09, S11–S15, S18, S21–S22, S26–S27, S32.
