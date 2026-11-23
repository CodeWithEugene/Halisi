# Halisi UI guide

> **Status: brand approved (23 Nov 2026).** Uses the colours in [../branding/brand-guide.md](../branding/brand-guide.md).
> Screen-by-screen contents: [screens.md](screens.md). Web and desktop layouts: [web.md](web.md).

One product, two surfaces: a **native Android app** and a **full web app** with every feature, built from one codebase (see [../docs/client-guide.md](../docs/client-guide.md)). Both share the same tokens, components and copy.

## 1. What we take from the references

| Reference (Figma) | What we borrow | What we leave |
|---|---|---|
| **BankEase** (indigo `#3629B7`, Poppins, 89 screens) | The **indigo header band with a white sheet overlapping it**; a service-tile grid on Home; full-width rounded primary buttons; the **fingerprint confirm** screen; one success screen per flow; OTP/confirm summaries | Card/bank-account metaphors (we have no cards), the orange accents, OTP (passkeys replace it) |
| **Online Banking App** (dark, slate cards, Inter) | A **dark theme** with raised slate surfaces; round quick-action buttons; a horizontal row of contacts (our "Ask family" recipients); **filter chips** (All / Income / Expense → All / Buys / Sells / Deposits) | Low-contrast grey text, gradient card |
| **Fintech Banking App** (violet `#5945FD` + lime `#D1F701`, Manrope) | **The two-flat-colour system**; a **lime-highlighted word** in headlines; pill buttons with icon discs; the **"Slide to confirm"** control; segmented Daily/Weekly/Monthly chips; a **raised centre tab action**; large tabular balance numerals | Stat cards that tilt or stack loosely |

## 2. Design principles
1. **Numbers first.** The amount, the price and the proof are the biggest things on screen. Labels come second.
2. **One lime moment per view.** Lime marks the verified, real thing (the proof chip, the key CTA on dark, the active tab).
3. **Sheet over band.** Indigo band for identity and totals, white/ink sheet for content. This is our depth: flat colour, no shadows.
4. **Every money action is preview → Face ID → receipt.** There are no shortcuts.
5. **Mode is always visible.** A chip in the header shows `Practice` (warn colour), `Paper` or `Live` (lime).
6. **Thumb-first.** Primary actions sit in the bottom third; minimum tap target 48 dp (Android) / 44 px (web).
7. **Plain words, two languages.** English by default, Swahili toggle; no jargon ("tokenized stock", never "xStock").

## 3. Navigation model

**Phone (Android and web < 600 px): bottom tab bar, five items, with a raised centre action.**

`Home` · `Markets` · **`Mshauri` (raised lime disc)** · `Portfolio` · `Account`

- Buy and Sell open as **full-screen flows** from Markets, Stock, Portfolio or a Mshauri card; the tab bar is hidden inside flows.
- Fund opens from the Home quick actions and from any "insufficient balance" state.
- Receipts open from Activity, a trade's final step, or a deep link `/r/:id` (public, no login).
- Android back = up/close; system back on the final receipt returns to Home.

**Tablet (600–1023 px): navigation rail** on the left, the same five items, content in one or two panes.

**Desktop web (≥ 1024 px): left sidebar plus top bar**, content in up to three columns. Trade happens **inline in a side panel** instead of separate screens (see [web.md](web.md)).

## 4. Layout and spacing
- 4-pt grid; screen gutters 16 / 24 / 32+; section gap 24; card padding 16–20.
- Header band height: Home 220 dp (balance + quick actions), other tabs 120 dp (title + mode chip).
- Sheet radius 28 (top corners); card radius 20; input and chip radius 12; buttons and tabs pill (999).
- Max reading width 640 px on web for flows; dashboards use a 12-column grid (max 1280 px).

## 5. Component inventory (build once, used everywhere)

| Component | Notes |
|---|---|
| `AppBar` | Title, back, mode chip (`Practice` / `Paper` / `Live`), optional action |
| `HeaderBand` | Indigo band; greeting, total, sub-line; children overlap into `Sheet` |
| `Sheet` | Canvas surface with 28 top radius, overlapping the band by 40 |
| `TabBar` / `NavRail` / `Sidebar` | Same 5 destinations; raised lime centre on phones |
| `QuickAction` | Round 56 dp disc (indigo or surface) + label; Buy, Fund, Mshauri, Receipts |
| `StockRow` | Logo, name, ticker group, price (tabular), change (sign + arrow + colour), `RealPriceBadge` |
| `RealPriceBadge` | 🟢 "Real price" / 🟡 "Check price" / 🔴 "Prices differ" / ⏸ "Market closed". Icon + text, never colour alone |
| `ListingTable` | Each chain listing: price, deviation %, chosen ✓, reason |
| `AmountPad` | Big tabular amount, $/KSh toggle, quick chips ($1, $5, $10, $25), numeric keypad (phone) or input (web) |
| `PreviewCard` | Est. shares, price vs consensus (bps), fee, listing + reason, issues, mode |
| `ConfirmBiometric` | Fingerprint/Face icon, "Approve with Face ID / fingerprint", fallback "Use device PIN"; web: passkey prompt |
| `SlideToConfirm` | For sells over $25 and for "Send out": accessible (also works with a keyboard and switch access) |
| `ProgressSteps` | Placed → Signed → Executed → Settled, with live status |
| `Receipt` | Mono block (JetBrains Mono): reference, fill, slippage bps, fee, route reason, listings snapshot, tx link, signed-by line; Share |
| `PlanCard` / `OrderCard` | Mshauri allocation (flat segmented bar) and per-order approve buttons |
| `AddressCard` | QR + monospace address + Copy + network warning |
| `Chip` / `FilterChips` / `Segmented` | Filters and ranges (1D 1W 1M 1Y) |
| `Banner` | Practice-mode notice, market closed, offline, prototype disclaimer |
| `EmptyState` / `Skeleton` / `ErrorState` | ErrorState shows the True Markets `request_id` and a Retry |
| `Toast` | Copy confirmations, deposit arrived |

## 6. States every screen must design
Loading (skeleton) · Empty · Error (with request id) · Offline · Practice vs Live · Market closed · Restricted country · Reduced motion · Large text (200%) · Dark mode · Swahili strings (≈20–30% longer).

## 7. Motion
Purposeful and short (150–250 ms), using transform and opacity only:
- sheets slide up;
- receipt "stamps" in (scale 0.96 → 1);
- the 3D logo plays on the splash once.

Respect reduced motion (no spatial movement; fades only) and offer Pause on anything that loops.

## 8. Accessibility checklist
- Contrast per the brand guide.
- Every icon button has a label.
- Amounts are announced with currency ("ten US dollars").
- Price changes are announced with direction words ("up 1.2 percent").
- Focus order follows the visual order.
- The biometric step has an accessible fallback.
- Charts have a text summary.
- Forced-colours/high-contrast support on web.
- TalkBack (Android) and VoiceOver/NVDA (web) passes before submission.
