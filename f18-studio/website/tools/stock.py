"""Stockfotos (Pexels, freie Lizenz) als Stellvertreter, bis die eigenen Bilder da sind.

    python3 tools/stock.py

Lädt die Originale nach tools/out/stock/ (nicht im Repo) und schreibt
assets/img/<name>-<breite>.webp. Vor dem Livegang durch eigene Fotos ersetzen:
einfach Dateien mit demselben Namen ablegen.
"""
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
IMG = ROOT / "assets" / "img"
RAW = ROOT / "tools" / "out" / "stock"
FONTS = ROOT.parent / "demo-generator" / "fonts"

# name: (pexels-id, breite:höhe, breiten, fokus x, fokus y)
BILDER = {
    "hero":        (919335,   (16, 10), [900, 1600, 2400], .5, .6),
    "blende":      (6256829,  (16, 9),  [900, 1800],       .5, .6),
    "unterschied": (6256834,  (4, 5),   [600, 1200],       .72, .45),
    "konzept":     (6256831,  (4, 5),   [500, 1000],       .5, .5),
    "web":         (6360039,  (4, 3),   [500, 1000],       .6, .6),
    "foto":        (6256827,  (4, 3),   [500, 1000],       .55, .4),
    "film":        (9736758,  (4, 3),   [500, 1000],       .5, .5),
    "betreuung":   (274108,   (4, 3),   [500, 1000],       .5, .6),
    "galerie-1":   (12389375, (3, 2),   [700, 1400],       .5, .5),
    "galerie-2":   (9207385,  (4, 5),   [600, 1200],       .5, .55),
    "galerie-3":   (3140186,  (4, 5),   [600, 1200],       .45, .5),
    "galerie-4":   (3414145,  (3, 2),   [700, 1400],       .55, .45),
    "galerie-5":   (6572968,  (3, 2),   [700, 1400],       .5, .6),
    "galerie-6":   (12389376, (3, 2),   [700, 1400],       .5, .55),
    "studio":      (31712369, (4, 5),   [600, 1200],       .5, .5),
}


def fetch(pid):
    RAW.mkdir(parents=True, exist_ok=True)
    f = RAW / f"{pid}.jpg"
    if not f.exists() or f.stat().st_size < 5000:
        url = f"https://images.pexels.com/photos/{pid}/pexels-photo-{pid}.jpeg?auto=compress&cs=tinysrgb&w=2600"
        subprocess.run(["curl", "-s", "-m", "60", "-o", str(f), url], check=True)
    return Image.open(f).convert("RGB")


def crop(im, ratio, fx, fy):
    rw, rh = ratio
    w, h = im.size
    if w / h > rw / rh:
        nw = round(h * rw / rh); x = round((w - nw) * fx)
        return im.crop((x, 0, x + nw, h))
    nh = round(w * rh / rw); y = round((h - nh) * fy)
    return im.crop((0, y, w, y + nh))


def og(hero):
    im = crop(hero, (1200, 630), .5, .6).resize((1200, 630), Image.LANCZOS)
    d = ImageDraw.Draw(im, "RGBA")
    d.rectangle((0, 0, 1200, 630), fill=(14, 26, 22, 150))
    fb = ImageFont.truetype(str(FONTS / "Fraunces-Bold.ttf"), 84)
    fs = ImageFont.truetype(str(FONTS / "InterTight-Medium.ttf"), 30)
    d.text((80, 190), "Die Kreativagentur", font=fb, fill=(243, 241, 235))
    d.text((80, 290), "für Golfanlagen.", font=fb, fill=(205, 174, 110))
    d.text((80, 440), "F18 Studio · Konzept, Design, Website, Fotografie, Film", font=fs, fill=(225, 230, 226))
    im.save(IMG / "og-1200.webp", "WEBP", quality=80)


def main():
    for name, (pid, ratio, widths, fx, fy) in BILDER.items():
        src = crop(fetch(pid), ratio, fx, fy)
        for w in widths:
            w2 = min(w, src.width)
            im = src.resize((w2, round(w2 * ratio[1] / ratio[0])), Image.LANCZOS)
            im.save(IMG / f"{name}-{w}.webp", "WEBP", quality=74, method=6)
        print(f"  {name}  (Pexels {pid}, {src.size[0]}px)")
    og(fetch(BILDER["hero"][0]))


if __name__ == "__main__":
    main()
