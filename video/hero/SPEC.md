# Halisi hero film: spec

GOAL: In 20 s a visitor gets the whole promise: own U.S. stocks from Nairobi, see the price checked across listings, approve with a fingerprint, keep a receipt. The film loops invisibly as the website hero.
OUTPUT: HyperFrames, 1920 × 1080, 30 fps, silent (it autoplays muted on the site), H.264 MP4 + WebM, plus a poster frame.
TIME: 20 s × 30 = 600 frames. Last frame equals the first (bare Indigo ground + proof-square pattern at the same phase).

LOOK (brand: branding/brand-guide.md, approved 23 Nov 2026):
- Grounds are never the site's light (white) or dark (ink) colours: Indigo + proof-square pattern (A, E), solid Lime (B), solid Indigo (C), Lime + Indigo pattern (D). Grounds change by colour flood from an object on screen (clip-path circle, 0.45 s power2.inOut).
- The texture is the proof mark itself: a 120 px grid of 14 px rounded squares, white at 18% on Indigo, drifting one tile (120 px) diagonally over 16 s, so it loops.
- Ink: white on Indigo/Ink, #121218 on Paper. Accent: Lime #C8F23A, one focus per shot (the highlighted word, the real-price line, the fingerprint, the stamp).
- Type: Manrope 800, display 112 px, tracking -3%, line height 1.0. Body 32 px, Manrope 600. Receipt in a monospace (JetBrains Mono, bundled).
- Medium: Halisi's own product UI, built as HTML at native resolution from UI/screens.md (S07 Home, S09 Real-Price Check, S12 Preview, S13 Approve, S14 Progress, S15 Receipt). Phone: 440 × 900, 16 px Ink bezel, 64 px radius, no shadow (flat brand), on-screen text ≥ 24 px.
- Data: real measured values from docs/evidence/divergence-2026-11-23.txt (Amazon: AMZN Robinhood $262.84, AMZNC Base $264.23, AMZNX Solana $247.59; 6.72% apart in one hour).

MOTION: arrivals expo.out 0.8 s; floods power2.inOut 0.45 s; exits power2.in 0.25 s with 8 px blur; words blur 6 → 0 px, 0.15 s, 0.12 s apart; springs back.out(1.4) for the stamp only; counters driven by the timeline (no clocks).

SHOTS:
- A 0.0–3.6 Indigo: words "Own Apple / from Nairobi." (Nairobi on a lime block); phone S07 rises from +220 px; balance counts $0.00 → $1,250.00; "✓ Real price" chip stamps. Hand-off: an Ink flood opens from the chip.
- B 3.4–7.3 Ink: "Same stock. / Different prices." (Different on lime); three listing pillars rise out of step with real prices; a lime real-price line draws across; the closest listing (AMZN) gets "✓ chosen". Hand-off: a Paper flood opens from the line's end.
- C 7.2–10.7 Paper: "One tap. / Your fingerprint signs."; phone S12 Preview → fingerprint fills lime → Placed ✓ Signed by you ✓ Executed ✓.
- D 10.6–13.5 Paper: the receipt card carries out of the phone; mono lines print; the "✓ Halisi Receipt" stamp lands; title "Proof on every trade."
- E 13.3–16.0 Indigo flood from the stamp: the mark assembles (pillars out of step → lime square drops → lock), the wordmark wipes in, "The real price, proven."; at 15.4 it all clears to the bare ground = frame 0.

BANNED: gradients, glows, blur blobs, drop shadows, glass, dark void with tiny floating UI, three cards in a row as a feature list, tilted 3D UI, logo docked in a corner, text that drifts after landing, made-up numbers.
QA: snapshot 1.5, 3.0, 4.5, 6.5, 8.5, 10.0, 12.5, 14.6, 15.9 and 0.0 (loop seam: 15.97 vs 0.0 must match).
