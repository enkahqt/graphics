"""Stockfotos (Pexels, freie Lizenz) als Stellvertreter. Vor dem Livegang durch eigene Fotos ersetzen.

    python3 tools/stock.py

Originale landen in tools/out/ (nicht im Repo), die fertigen Bilder in assets/img/<name>-<breite>.webp.
"""
import subprocess
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
IMG = ROOT / "assets" / "img"
RAW = ROOT / "tools" / "out"

# name: (pexels-id, breite:höhe, breiten, fokus x, fokus y)
BILDER = {
    "hero":   (919335,   (16, 10), [900, 1600, 2400], .5, .45),
    "web":    (12389375, (16, 10), [800, 1600],       .5, .5),
    "alt":    (6360039,  (4, 3),   [400],             .6, .6),
    "foto":   (6256827,  (16, 10), [900, 1600, 2400], .55, .35),
    "flug":   (9736758,  (16, 10), [900, 1600, 2400], .5, .5),
    "studio": (6256834,  (4, 5),   [600, 1200],       .72, .45),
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


def main():
    for name, (pid, ratio, widths, fx, fy) in BILDER.items():
        src = crop(fetch(pid), ratio, fx, fy)
        for w in widths:
            w2 = min(w, src.width)
            src.resize((w2, round(w2 * ratio[1] / ratio[0])), Image.LANCZOS).save(IMG / f"{name}-{w}.webp", "WEBP", quality=74, method=6)
        print(f"  {name}  (Pexels {pid})")
    og = crop(fetch(BILDER["hero"][0]), (1200, 630), .5, .45).resize((1200, 630), Image.LANCZOS)
    og.save(IMG / "og.webp", "WEBP", quality=80)


if __name__ == "__main__":
    main()
