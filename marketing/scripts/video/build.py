"""Render the Halisi demo film: narration per scene (Microsoft Edge neural voice), frames from stage.html, muxed with ffmpeg.

Run from marketing/scripts/video:  python3 build.py [--fps 30] [--only N]
Needs: Google Chrome, ffmpeg, Python packages playwright and edge-tts (pip install edge-tts).
Scenes live in scenes.json; screenshots and phone recordings in shots/. Output: out/halisi-demo.mp4.
"""
import argparse, asyncio, json, subprocess, sys
from pathlib import Path

import edge_tts
from playwright.async_api import async_playwright

HERE = Path(__file__).resolve().parent
OUT = HERE / "out"
VOICE = "en-US-AndrewNeural"
PAD = 0.7  # silence after each line before the next scene


def duration(path):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)]))


async def narrate(scenes):
    (OUT / "voice").mkdir(parents=True, exist_ok=True)
    for i, s in enumerate(scenes):
        mp3 = OUT / "voice" / f"{i:02d}.mp3"
        if s.get("voice"):
            await edge_tts.Communicate(s["voice"], VOICE, rate=s.get("rate", "+0%")).save(str(mp3))
            s["audio"], s["dur"] = mp3, max(duration(mp3) + PAD, s.get("min", 0))
        else:
            s["audio"], s["dur"] = None, s.get("min", 2.5)
    t = 0.0
    for s in scenes:
        s["start"], t = t, t + s["dur"]
    return t


def soundtrack(scenes, total):
    # Each line starts 0.35 s into its scene, after the colour wipe.
    inputs, filters = [], []
    for s in scenes:
        if s["audio"]:
            k = len(inputs) // 2
            inputs += ["-i", str(s["audio"])]
            filters.append(f"[{k}]adelay={int((s['start'] + 0.35) * 1000)}:all=1[a{k}]")
    n = len(filters)
    mix = "".join(f"[a{k}]" for k in range(n)) + f"amix=inputs={n}:normalize=0,apad,atrim=0:{total:.3f}[out]"
    subprocess.run(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", ";".join(filters + [mix]),
                    "-map", "[out]", "-ar", "48000", "-ac", "2", str(OUT / "voice.wav")], check=True)


async def frames(scenes, total, fps):
    tl = [{k: v for k, v in s.items() if k not in ("audio", "voice")} for s in scenes]
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "image2pipe", "-framerate", str(fps), "-i", "-",
                           "-i", str(OUT / "voice.wav"), "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p",
                           "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", str(OUT / "halisi-demo.mp4")],
                          stdin=subprocess.PIPE)
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", args=["--allow-file-access-from-files", "--autoplay-policy=no-user-gesture-required"])
        page = await browser.new_page(viewport={"width": 1920, "height": 1080})
        await page.goto((HERE / "stage.html").as_uri())
        await page.evaluate("tl => load(tl)", tl)
        await page.evaluate("document.fonts.ready")
        n = int(total * fps)
        for f in range(n):
            await page.evaluate("t => render(t)", f / fps)
            ff.stdin.write(await page.screenshot(type="jpeg", quality=95))
            if f % (fps * 10) == 0:
                print(f"  {f / fps:5.1f}s / {total:.1f}s", flush=True)
        await browser.close()
    ff.stdin.close()
    if ff.wait():
        sys.exit("ffmpeg failed")


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--only", type=int, help="render one scene only, for previews")
    a = ap.parse_args()
    scenes = json.loads((HERE / "scenes.json").read_text())
    if a.only is not None:
        scenes = [scenes[a.only]]
    total = await narrate(scenes)
    print(f"{len(scenes)} scenes, {total:.1f}s")
    soundtrack(scenes, total)
    await frames(scenes, total, a.fps)
    print(OUT / "halisi-demo.mp4")


asyncio.run(main())
