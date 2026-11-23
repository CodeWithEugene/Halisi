"""Generate every Halisi logo SVG from the brand tokens and the Manrope font.

Run:  python3 -I branding/tools/build_logo.py   (needs fontTools; writes branding/logo/*)
Re-run after changing a colour or the mark geometry; never hand-edit the outputs.
"""
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "logo"
INDIGO, LIME, INK, WHITE = "#3D2BE0", "#C8F23A", "#121218", "#FFFFFF"

# --- The mark: indigo tile, two white pillars (two listings of one stock) locked level by a lime square:
# the "proof mark" (same square as the wordmark's i-dots). It is drawn first so its sides tuck under the pillars.
TILE = (0, 0, 512, 512, 112)  # x, y, w, h, radius
PILLARS = [(134, 124, 76, 264, 22), (302, 124, 76, 264, 22)]
LINE = (200, 210, 112, 92, 0)  # visible part: the 92 x 92 square between the pillars


def rect(x, y, w, h, r, fill):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}"/>'


def mark_body(tile=INDIGO, pillar=WHITE, line=LIME):
    return "".join([rect(*TILE, tile), rect(*LINE, line), *(rect(*p, pillar) for p in PILLARS)])


def svg(w, h, body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img" aria-labelledby="t">'
            f'<title id="t">{title}</title>{body}</svg>\n')


# --- The wordmark: "halisi" in Manrope ExtraBold; the two i-dots become square "proof marks".
font = instancer.instantiateVariableFont(TTFont(ROOT / "fonts" / "Manrope[wght].ttf"), {"wght": 800})
glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
TRACK = -24  # font units; display tracking
ASC = 1500   # top of the drawing box in font units (above the i-dot)


def bounds(name):
    pen = BoundsPen(glyphs)
    glyphs[name].draw(pen)
    return pen.bounds  # xMin, yMin, xMax, yMax


def wordmark_paths(letter_fill, dot_fill):
    x, parts = 0, []
    dot_top = bounds("i")[3]
    stem = bounds("dotlessi")
    for ch in "halisi":
        name = "dotlessi" if ch == "i" else cmap[ord(ch)]
        pen = SVGPathPen(glyphs)
        glyphs[name].draw(TransformPen(pen, (1, 0, 0, -1, x, ASC)))
        parts.append(f'<path d="{pen.getCommands()}" fill="{letter_fill}"/>')
        if ch == "i":
            side = stem[2] - stem[0]
            parts.append(rect(round(x + stem[0]), round(ASC - dot_top), round(side), round(side), round(side * 0.18), dot_fill))
        x += font["hmtx"][name][0] + TRACK
    return "".join(parts), x - TRACK


def write(name, content):
    (OUT / name).write_text(content)


OUT.mkdir(exist_ok=True)
(OUT / "android").mkdir(exist_ok=True)

write("halisi-mark.svg", svg(512, 512, mark_body(), "Halisi"))
write("halisi-mark-mono.svg", svg(512, 512, mark_body("currentColor", "#FFF", "#FFF").replace('fill="#FFF"', 'fill="Canvas"'), "Halisi"))

DESC = 400  # room below the baseline for descender-free word + breathing space
for variant, letters, dots in [("", INK, INDIGO), ("-on-dark", WHITE, LIME)]:
    paths, width = wordmark_paths(letters, dots)
    write(f"halisi-wordmark{variant}.svg", svg(round(width), ASC + 40, paths, "Halisi"))
    # Lockup: mark scaled to the wordmark's cap height area, 0.5 mark-width gap.
    h = ASC + 40
    s = h / 512
    lock = f'<g transform="scale({s:.4f})">{mark_body()}</g><g transform="translate({round(h * 1.32)} 0)">{paths}</g>'
    write(f"halisi-lockup{variant}.svg", svg(round(h * 1.32 + width), h, lock, "Halisi"))

# On Indigo: the tile can't be recoloured, so it is drawn as a white outline around the same white pillars and
# lime proof mark (lime on Indigo is 6.2:1). Use on Indigo grounds only (login panel, header bands, error screens).
STROKE = 32
OUTLINE = (f'<rect x="{STROKE // 2}" y="{STROKE // 2}" width="{512 - STROKE}" height="{512 - STROKE}" '
           f'rx="{112 - STROKE // 2}" fill="none" stroke="{WHITE}" stroke-width="{STROKE}"/>')
on_indigo = OUTLINE + "".join([rect(*LINE, LIME), *(rect(*p, WHITE) for p in PILLARS)])
write("halisi-mark-on-indigo.svg", svg(512, 512, on_indigo, "Halisi"))
paths, width = wordmark_paths(WHITE, LIME)
h = ASC + 40
lock = f'<g transform="scale({h / 512:.4f})">{on_indigo}</g><g transform="translate({round(h * 1.32)} 0)">{paths}</g>'
write("halisi-lockup-on-indigo.svg", svg(round(h * 1.32 + width), h, lock, "Halisi"))

# Favicon and Android adaptive icon (108dp canvas, art inside the 66dp safe circle).
write("favicon.svg", svg(512, 512, mark_body(), "Halisi"))
fg = '<g transform="translate(108 108) scale(0.578)">' + "".join([rect(*LINE, LIME), *(rect(*p, WHITE) for p in PILLARS)]) + "</g>"
write("android/ic_launcher_foreground.svg", svg(512, 512, fg, "Halisi"))
write("android/ic_launcher_background.svg", svg(512, 512, f'<rect width="512" height="512" fill="{INDIGO}"/>', "Halisi background"))
print("wrote", sorted(p.name for p in OUT.rglob("*.svg")))
