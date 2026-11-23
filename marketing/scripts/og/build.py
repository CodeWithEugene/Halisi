"""Render one 1200x630 social card per page into public/og/ (run after changing a page title).

Run: python3 -I scripts/og/build.py   (from marketing/; needs Google Chrome)
Base.astro picks /og/<name>.png for each page, where <name> is the path with "/" -> "--" ("home" for /).
"""
import re, subprocess, sys
from pathlib import Path
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parents[2]
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
OUT = ROOT / "public" / "og"
OUT.mkdir(exist_ok=True)
TEMPLATE = (ROOT / "scripts" / "og" / "og.html").as_uri()

def eyebrow(slug):
    for prefix, label in [("/learn", "Learn"), ("/developers", "For developers"), ("/agents", "For AI agents"),
                          ("/legal", "Legal"), ("/sw", "Kiswahili")]:
        if slug.startswith(prefix): return label
    return "Halisi"

pages = [("/", "Own U.S. stocks from anywhere. At the real price.", "Tokenized U.S. stocks for Kenya", "anywhere")]
for md in sorted((ROOT / "content").rglob("*.md")):
    fm = md.read_text().split("---")[1]
    slug = re.search(r"^slug:\s*['\"]?([^'\"\n]+)", fm, re.M).group(1).strip()
    if slug == "/": continue
    title = re.search(r"^title:\s*['\"]?(.+?)['\"]?\s*$", fm, re.M).group(1)
    title = re.sub(r"\s·\sHalisi.*$", "", title)
    hl = (m.group(1) if (m := re.search(r"^ogHighlight:\s*(.+)$", fm, re.M)) else "")
    pages.append((slug, title, eyebrow(slug), hl))
pages += [("/404", "This page isn't here", "Halisi", ""), ("/500", "Something broke on our side", "Halisi", "")]

for slug, title, eb, hl in pages:
    name = "home" if slug == "/" else slug.strip("/").replace("/", "--")
    url = f"{TEMPLATE}?{urlencode({'t': title, 'e': eb, 'h': hl})}"
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
                    "--force-device-scale-factor=1", "--window-size=1200,630", "--virtual-time-budget=2000",
                    f"--screenshot={OUT / (name + '.png')}", url], check=True, capture_output=True)
    print(name, "←", title)
print(len(pages), "cards", file=sys.stderr)
