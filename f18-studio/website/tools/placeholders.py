"""Erzeugt Platzhalterbilder für f18studio.de (nur bis die echten Fotos da sind).

Jedes Motiv wird in mehreren Breiten als WebP geschrieben:
  assets/img/<name>-<breite>.webp

Echte Fotos ersetzen die Platzhalter einfach unter demselben Namen
(z. B. hero-800.webp, hero-1600.webp, hero-2400.webp). Bestehende Dateien,
die keine Platzhalter sind, werden nie überschrieben (siehe .platzhalter-Liste).

Aufruf:  python3 tools/placeholders.py
Benötigt: Pillow (pip install pillow)
"""
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
IMG = ROOT / "assets" / "img"
FONT = ROOT.parent / "demo-generator" / "fonts" / "InterTight-Medium.ttf"
MARKER = IMG / ".platzhalter"

GREEN = (21, 38, 33)
GREEN2 = (29, 50, 43)
FAIR = (52, 82, 60)
GOLD = (184, 151, 90)
CREAM = (243, 241, 235)

# name: (seitenverhältnis b/h, breiten, beschriftung, stil)
MOTIVE = {
    "unterschied": (4 / 5,   [600, 1200],       "Golfer am Abschlag, Gegenlicht", "nah"),
    "fotografie":  (4 / 3,   [600, 1200],       "Saison-Shooting: Fairway mit Bäumen", "land"),
    "drohne":      (4 / 3,   [600, 1200],       "Drohne: Bahn von oben", "luft"),
    "film":        (4 / 3,   [600, 1200],       "Standbild aus dem Platzfilm", "land"),
    "galerie-1":   (3 / 2,   [600, 1200],       "Galerie: Grün mit Fahne", "nah"),
    "galerie-2":   (4 / 5,   [600, 1200],       "Galerie: Porträt Golflehrer", "nah"),
    "galerie-3":   (4 / 5,   [600, 1200],       "Galerie: Luftbild Teich und Bahn", "luft"),
    "galerie-4":   (3 / 2,   [600, 1200],       "Galerie: Mannschaftsfoto", "land"),
    "galerie-5":   (3 / 2,   [600, 1200],       "Galerie: Detail Ball und Tee", "nah"),
    "galerie-6":   (3 / 2,   [600, 1200],       "Galerie: Clubhaus am Abend", "land"),
    "nico":        (4 / 5,   [600, 1200],       "Porträt Nico Koch", "nah"),
    "og":          (1200 / 630, [1200],         "", "og"),
}


def gradient(w, h, top, bottom):
    col = Image.new("RGB", (1, h))
    for y in range(h):
        t = y / max(1, h - 1)
        col.putpixel((0, y), tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)))
    return col.resize((w, h))


def og_text(img):
    """Text für das Open-Graph-Bild (Vorschau beim Teilen)."""
    w, h = img.size
    d = ImageDraw.Draw(img, "RGBA")
    d.rectangle((0, 0, w * 0.75, h), fill=(21, 38, 33, 170))
    serif = ROOT.parent / "demo-generator" / "fonts" / "Fraunces-Bold.ttf"
    fb = ImageFont.truetype(str(serif), 76)
    fs = ImageFont.truetype(str(FONT), 30)
    fl = ImageFont.truetype(str(FONT), 22)
    d.text((80, 150), "F18 STUDIO", font=fl, fill=GOLD)
    d.text((80, 200), "Bilder und Websites", font=fb, fill=CREAM)
    d.text((80, 290), "für Golfanlagen.", font=fb, fill=GOLD)
    d.text((80, 420), "Fotografie · Drohne · Film · Website", font=fs, fill=(195, 205, 199))
    d.text((80, 470), "f18studio.de", font=fs, fill=CREAM)
    return img


def draw_motif(w, h, style, seed):
    rnd = random.Random(seed)
    img = gradient(w, h, GREEN2, GREEN) if style != "land" else gradient(w, h, (44, 66, 58), GREEN)
    d = ImageDraw.Draw(img, "RGBA")

    if style in ("luft", "og"):
        # Fairway-Bänder wie von oben gesehen
        for k in range(3):
            pts = []
            off = rnd.uniform(0.15, 0.85) * w
            amp = rnd.uniform(0.08, 0.18) * w
            for i in range(0, 41):
                y = h * i / 40
                pts.append((off + amp * math.sin(i / 6 + k * 2), y))
            width = int(w * rnd.uniform(0.07, 0.12))
            d.line(pts, fill=(*FAIR, 150), width=width, joint="curve")
        # Grüns
        for _ in range(3):
            cx, cy, r = rnd.uniform(0.1, 0.9) * w, rnd.uniform(0.1, 0.9) * h, w * 0.035
            d.ellipse((cx - r, cy - r * 0.8, cx + r, cy + r * 0.8), fill=(70, 104, 76, 170))
        # Höhenlinien
        for i in range(14):
            cx, cy = w * 0.7, h * 0.3
            r = w * 0.06 * (i + 1)
            d.ellipse((cx - r, cy - r * 0.6, cx + r, cy + r * 0.6), outline=(*GOLD, 26), width=max(1, w // 800))
    elif style == "land":
        # Horizont, Hügel, Baumreihe
        hor = h * 0.55
        d.rectangle((0, hor, w, h), fill=(*FAIR, 120))
        for k in range(2):
            pts = [(0, h)]
            for i in range(0, 21):
                pts.append((w * i / 20, hor + h * 0.06 * math.sin(i / 3 + k) + k * h * 0.12))
            pts.append((w, h))
            d.polygon(pts, fill=(60 + k * 10, 92 + k * 8, 66, 140))
        for i in range(18):
            x = w * i / 17 + rnd.uniform(-20, 20)
            r = w * rnd.uniform(0.02, 0.045)
            d.ellipse((x - r, hor - r * 2.2, x + r, hor + r * 0.2), fill=(18, 34, 28, 200))
    else:  # nah
        cx, cy = w * 0.5, h * 0.62
        for i in range(10, 0, -1):
            r = w * 0.05 * i
            d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(*FAIR, 14))
        d.ellipse((cx - w * 0.12, cy - w * 0.12, cx + w * 0.12, cy + w * 0.12), outline=(*GOLD, 70), width=max(2, w // 300))

    img = img.filter(ImageFilter.GaussianBlur(radius=max(1, w // 400)))
    # leichtes Korn
    noise = Image.effect_noise((w, h), 12).convert("L")
    img = Image.blend(img, Image.merge("RGB", (noise, noise, noise)), 0.035)
    return img


def label(img, text):
    if not text:
        return img
    w, h = img.size
    d = ImageDraw.Draw(img, "RGBA")
    size = max(13, w // 42)
    try:
        f = ImageFont.truetype(str(FONT), size)
        fs = ImageFont.truetype(str(FONT), int(size * 0.75))
    except OSError:
        f = fs = ImageFont.load_default()
    pad = size
    small = "PLATZHALTER · FOTO FOLGT"
    tw = max(d.textlength(text, font=f), d.textlength(small, font=fs))
    x, y = pad * 1.4, pad * 1.4
    d.rounded_rectangle((x - pad * 0.6, y - pad * 0.5, x + tw + pad * 0.6, y + size * 2.35),
                        radius=size // 2, fill=(14, 26, 22, 170))
    d.text((x, y), small, font=fs, fill=(*GOLD, 255))
    d.text((x, y + size * 1.0), text, font=f, fill=(*CREAM, 235))
    return img


def main():
    IMG.mkdir(parents=True, exist_ok=True)
    known = set(MARKER.read_text().split()) if MARKER.exists() else set()
    written = set(known)
    for idx, (name, (ratio, widths, text, style)) in enumerate(MOTIVE.items()):
        big = max(widths)
        base = None
        for wd in widths:
            out = IMG / f"{name}-{wd}.webp"
            if out.exists() and out.name not in known:
                print(f"  übersprungen (echtes Foto): {out.name}")
                continue
            if base is None:
                render = ROOT / "tools" / "out" / f"{name}.png"
                if render.exists():  # Illustration aus tools/render-placeholders.js
                    src = Image.open(render).convert("RGB")
                    th = round(big / ratio)
                    k = max(big / src.width, th / src.height)
                    src = src.resize((round(src.width * k), round(src.height * k)), Image.LANCZOS)
                    l, t = (src.width - big) // 2, (src.height - th) // 2
                    base = label(src.crop((l, t, l + big, t + th)), text)
                else:
                    base = label(draw_motif(big, round(big / ratio), style, idx), text)
                if style == "og":
                    base = og_text(base)
            im = base.resize((wd, round(wd / ratio)), Image.LANCZOS)
            im.save(out, "WEBP", quality=72, method=6)
            written.add(out.name)
            print(f"  {out.name}")
    MARKER.write_text("\n".join(sorted(written)) + "\n")


if __name__ == "__main__":
    main()
