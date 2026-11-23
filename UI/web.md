# Halisi on the web (every service, desktop-first layouts)

The web app has **every feature of the Android app**: the same screens (IDs from [screens.md](screens.md)), the same API and the same passkey. Under 600 px it *is* the phone layout. From 600 px up, screens are recombined into panes so a desktop user never sees a stretched phone.

| Width | Navigation | Layout |
|---|---|---|
| < 600 | Bottom tabs (raised Mshauri) | Single column, full-screen flows (identical to Android) |
| 600–1023 | Navigation rail (icons + labels) | One or two panes; flows as centred 560 px cards |
| ≥ 1024 | **Sidebar** (lockup, 5 destinations, mode chip, Add money button) + **top bar** (search ⌘K, market status, account menu) | 12-column grid, max 1280 px |

## Desktop compositions (≥ 1024 px)

**Home (S07)**
```
┌ Sidebar ┬──────────────── Header band (indigo, full width of content) ─────────────────┐
│ Home    │  Karibu, Wanjiru · $1,250.00 · +1.2% today      [Buy] [Add money] [Mshauri]    │
│ Markets ├──────────────────────────────┬────────────────────────────────────────────────┤
│ Mshauri │  Holdings (table, 8 cols)    │  Real-price watch (badges)                     │
│ Portf.  │  Latest receipts             │  Market status · Practice banner               │
│ Account │                              │                                                │
└─────────┴──────────────────────────────┴────────────────────────────────────────────────┘
```

**Markets (S08)**: a sortable table (name, price, 1D %, badge, listings count, a sparkline drawn as a line only), filters as chips above, search in the top bar.

**Stock (S09) + Trade (S11–S15) on one page**
```
┌──────────── 8 cols ─────────────┬──────── 4 cols: Trade panel (sticky) ────────┐
│ Price, range chips, chart       │  Buy | Sell (segmented)                       │
│ Real-Price Check + ListingTable │  Amount ($/KSh) + quick chips                 │
│ About · Your position           │  Preview (S12 content, live-updating)         │
│                                 │  [Approve with passkey]  → progress → receipt │
└─────────────────────────────────┴───────────────────────────────────────────────┘
```
The receipt (S15) slides in as a **right drawer** with Share / Open full page (`/r/:id`).

**Portfolio (S18–S20)**: allocation bar + holdings table (left 8 cols), with activity feed with filters (right 4 cols). The holding detail opens in a drawer.

**Add money (S21–S25)**: the hub cards across the top. Receive shows a large QR and address side by side ("scan with your phone wallet"). Ask family shows the message preview with Copy and Open WhatsApp Web.

**Mshauri (S26–S27)**: a two-column page with the goal and conversation on the left and the **live plan** on the right (allocation, order cards). Approving a card opens the Trade panel in a drawer, pre-filled.

**Account (S28–S31)**: a settings layout (left list of sections, right detail).

## Web-specific behaviour
- **Passkeys:** WebAuthn in the browser (Chrome, Edge, Safari, Firefox). The same rpId as Android, so the same passkey works on both: a synced Google Password Manager passkey signs on the phone and on Chrome desktop. A QR "use your phone" hybrid flow works on desktops without a platform authenticator.
- **Keyboard:**
  - ⌘K / Ctrl+K search;
  - `B` buy on a stock page;
  - `Esc` closes drawers;
  - every flow is completable without a mouse.
- **Deep links:** `/markets/:ticker`, `/trade/:ticker?amount=10`, `/r/:id` (public), `/plan/:id`. The Android app handles the same links (App Links).
- **Installable PWA** for users who want an app icon on desktop or iOS, since there is no iOS app.
- **SEO:** app routes are `noindex`. Only `/r/:id` public receipts are indexable (opt-in, no personal data). Marketing lives at the site root (see [../marketing/README.md](../marketing/README.md)).
