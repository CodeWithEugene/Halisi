# Halisi brand guide

> **Status: approved by Eugene on 23 Nov 2026.** These colours, type and logo are final; changes need his sign-off.
> Visual board: `branding/index.html` (serve the `branding/` folder and open it). Animated logo: `branding/logo/halisi-logo-3d.html`.

## 1. The idea in one line
**Halisi** is Swahili for *genuine, real*. The brand says one thing everywhere: **the real price, proven**. Every visual element is a variation of a single motif, the **proof mark**: a small square that marks what has been checked and is true.

## 2. Colour: three colours, flat, no gradients

| Token | Hex | Name | Role | Share of a screen |
|---|---|---|---|---|
| `indigo` | **#3D2BE0** | Halisi Indigo | Trust and depth. Primary surfaces (header band, balance card, primary buttons), the logo tile | ~30% |
| `lime` | **#C8F23A** | Proof Lime | The proof mark. Highlights the true thing: verified price, the key number, the main CTA on dark/indigo, the i-dots | ≤10% |
| `ink` | **#121218** | Receipt Ink | Text, icons, dark-mode canvas | ~60% (with white) |
| `paper` | #FFFFFF | Paper | Light canvas, text on indigo/ink | (neutral) |

Why these three:
- **Indigo** sits in the family of every banking reference you liked (BankEase `#3629B7`, Fintech `#5945FD`) but is our own. It is deep enough for white text at **8.0:1**, which is AAA for large text, and it stays clearly apart from True Markets' blue `#116FD4`, Safaricom/M-Pesa green and the red of the major Kenyan banks.
- **Lime** is a highlighter: the colour you'd mark the real number with on a receipt. Against Ink it is **14.4:1**. Against Indigo it is **6.2:1**, so "lime word inside an indigo hero" passes AA. It is bright enough to make one thing on a screen unmissable, which is why it is rationed.
- **Ink** rather than pure black reads softer on OLED phones and pairs with white at **18.7:1**.

**Rules**
1. **Flat fills only.** No gradients, glows or gradient text. Depth comes from layering (sheets over bands), spacing and the 3D logo's stepped shading.
2. **Lime is never text or an icon on white** (1.3:1). On white backgrounds use a lime *fill* with Ink text on top, or use Indigo.
3. **Indigo is never text on Ink** (2.3:1). On dark, interactive text is Lime or White, and Indigo appears only as filled surfaces with white text.
4. **One lime moment per view.** If two things are lime, neither is the proof.

### Contrast (WCAG 2.2, verified)
| Pair | Ratio | Use |
|---|---|---|
| White on Indigo | 8.01 | Buttons, header band, balance card |
| Ink on Lime | 14.41 | Lime CTA / proof chip text |
| Lime on Indigo | 6.19 | Highlighted word in an indigo hero |
| Ink on White | 18.66 | Body text |
| Lime on Ink | 14.41 | Dark-mode highlight and links |
| White on raised dark `#1E1E28` | 16.52 | Dark cards |
| Lime on White | **1.29 ✗** | Never as text or icon |
| Indigo on Ink | **2.33 ✗** | Never as text |

### Neutrals (not brand colours; tints of Ink for structure)
| Token | Light | Dark | Use |
|---|---|---|---|
| `canvas` | #FFFFFF | #121218 | Page |
| `surface` | #F5F5F8 | #1E1E28 | Cards, sheets, inputs |
| `line` | #E6E6EE | #2C2C38 | Dividers, decorative only |
| `control-border` | #8A8A9A (3.4:1) | #6E6E80 (3.7:1) | Input/control outlines (meets 3:1 non-text) |
| `text-muted` | #5B5B6B (6.7:1) | #A1A1B0 (7.3:1) | Secondary text |

### Functional colours (data states only, never decoration)
| Token | Light (on white) | Dark (on ink) | Use |
|---|---|---|---|
| `gain` | #15803D (5.0:1) | #4ADE80 (10.7:1) | Price up, P&L positive, 🟢 Real-Price badge |
| `loss` | #C62828 (5.6:1) | #FF6B6B (6.7:1) | Price down, errors, 🔴 badge |
| `warn` | #B45309 (5.0:1) | #FBBF24 (11.2:1) | Market closed, 🟡 badge, practice-mode notices |

Gains and losses always carry a sign (+/−) and an arrow, never colour alone.

## 3. Typography
- **Manrope** (OFL, in `branding/fonts/`) for everything in the UI and marketing: ExtraBold 800 for display and numbers, Bold 700 for headings, SemiBold 600 for buttons and labels, Medium 500 for body. Use its tabular figures (`font-variant-numeric: tabular-nums`) for every amount.
- **JetBrains Mono** (OFL) only on the **Halisi Receipt** and transaction hashes: the "printed proof" voice.
- Scale (mobile → desktop): Display 40/56 · H1 28/40 · H2 22/28 · Title 18/20 · Body 16 · Small 14 · Caption 12. Line height 1.2 for headings and 1.5 for body.

## 4. Logo
| Asset | File | Use |
|---|---|---|
| Mark | `logo/halisi-mark.svg` | App icon, favicon, avatar, small spaces |
| Wordmark (light) | `logo/halisi-wordmark.svg` | Ink letters, Indigo proof dots, on white |
| Wordmark (dark) | `logo/halisi-wordmark-on-dark.svg` | White letters, Lime proof dots, on Ink or Indigo |
| Lockup | `logo/halisi-lockup.svg` / `-on-dark.svg` | Headers, marketing nav, deck |
| Mark / lockup on Indigo | `logo/halisi-mark-on-indigo.svg` / `halisi-lockup-on-indigo.svg` | Indigo grounds only (login panel, header bands). The tile becomes a white outline; pillars white, proof mark Lime |
| Mono mark | `logo/halisi-mark-mono.svg` | One-colour print, embossing (uses `currentColor`) |
| Android adaptive icon | `logo/android/ic_launcher_foreground.svg` + `ic_launcher_background.svg` | Launcher icon (art inside the 66 dp safe zone) |
| Favicon | `logo/favicon.svg` | Browser tab |
| **Animated 3D logo** | `logo/halisi-logo-3d.html` | Splash screen, video intro and outro, marketing hero. Its "Record 6s" button exports a WebM |

**Construction.** On a 512 grid: a rounded tile (radius 112) holds two pillars (76 × 264), the two listings of one stock. A 92 × 92 **proof mark** locks them level, forming the H. The wordmark is Manrope ExtraBold, tracked −24, and its i-dots are the same proof mark.

**The 3D story** (2.6 s, then a gentle idle sway):
1. The tile tilts in.
2. The pillars rise **out of step** (prices disagree).
3. The lime proof mark drops in.
4. The pillars **lock level** (the real price).

It has a Pause button (WCAG 2.2.2) and shows a still final pose under `prefers-reduced-motion`. Its shading is stepped (toon) so it stays gradient-free.

**Don'ts:** recolour the tile (on Indigo use the outline version); put the mark on lime; stretch it; add shadows or gradients; animate it faster than the original; use the wordmark below 20 px high (use the mark instead).

**Clear space:** half the mark's width on all sides. **Minimum size:** mark 16 px; wordmark 20 px high.

Regenerate every SVG with `python3 -I branding/tools/build_logo.py` (needs `fontTools`). Never hand-edit the outputs.

## 5. Shape, space, iconography
- Radius: 12 for inputs and chips, 20 for cards, 28 for sheets, 999 for pills and buttons. The logo tile's ratio (112/512) is the brand's "squircle feel".
- Spacing: a 4-pt grid; 16 screen gutters on phones, 24 on tablets, 32 or more on desktop.
- Icons: 24 px, 2 px stroke, rounded joins (Lucide-style line icons) in Ink or White; active state uses an Indigo or Lime filled container.
- Elevation: flat, with no drop shadows. Separate layers with colour (sheet on band) or a 1 px `line`.

## 6. Voice
Plain, warm, exact. Numbers first. Short sentences. English with natural Swahili touches ("Karibu", "Mshauri", "Halisi"), never forced. We say "tokenized stock", never "share". We say "practice", never "fake". We never promise returns.
