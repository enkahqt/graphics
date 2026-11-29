"""Baut f18studio.de aus src/ in diesen Ordner.

    python3 build.py

- src/_layout.html   Grundgerüst (Kopf, Navigation, Footer, Aktionsleiste)
- src/_landscape.html  SVG-Landschaft (Hero und Blenden-Abschnitt)
- src/<seite>.html   Inhalt; Kopfkommentar mit title/description/path
- {{IMG name | alt | sizes | ratio}} wird zu <img srcset> aus assets/img/name-<breite>.webp
"""
import datetime as dt
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
IMG = ROOT / "assets" / "img"
SITE = "https://f18studio.de"

today = dt.date.today()
next_season = today.year + 1 if today.month >= 8 else today.year
version = today.strftime("%Y%m%d")

JSONLD = {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    "name": "F18 Studio",
    "description": "Kreativagentur für Golfanlagen, Golfclubs und Golfhotels: Konzept, Design, Website, Fotografie, Film und Drohne.",
    "url": SITE + "/",
    "image": SITE + "/assets/img/og-1200.webp",
    "logo": SITE + "/assets/img/f18-logo-dunkel.svg",
    "telephone": "+49 173 6603356",
    "email": "hallo@f18studio.de",
    "address": {"@type": "PostalAddress", "streetAddress": "Hüttenberg 2", "postalCode": "37581",
                "addressLocality": "Bad Gandersheim", "addressCountry": "DE"},
    "geo": {"@type": "GeoCoordinates", "latitude": 51.87, "longitude": 10.03},
    "areaServed": {"@type": "Country", "name": "Deutschland"},
    "parentOrganization": {"@type": "Organization", "name": "Dina & Nico Koch GbR"},
    "knowsAbout": ["Marketing für Golfanlagen", "Webdesign für Golfclubs", "Golffotografie", "Drohnenaufnahmen Golfplatz", "Platzfilm", "Website für Golfclubs", "Mannschaftsfotos Golf"],
    "priceRange": "€€",
}


def img_tag(m):
    parts = [p.strip() for p in m.group(1).split("|")]
    name, alt, sizes, ratio = parts[:4]
    eager = len(parts) > 4 and parts[4] == "eager"
    files = sorted(IMG.glob(f"{name}-*.webp"), key=lambda p: int(p.stem.rsplit("-", 1)[1]))
    if not files:
        raise SystemExit(f"Bild fehlt: {name} (python3 tools/placeholders.py ausführen)")
    widths = [int(p.stem.rsplit("-", 1)[1]) for p in files]
    rw, rh = ratio.split("/")
    w0 = widths[-1]
    h0 = round(w0 * float(rh) / float(rw))
    srcset = ", ".join(f"assets/img/{p.name} {w}w" for p, w in zip(files, widths))
    return (f'<img src="assets/img/{files[-1].name}" srcset="{srcset}" sizes="{sizes}" '
            f'width="{w0}" height="{h0}" alt="{alt}" '
            + ('fetchpriority="high" decoding="async">' if eager else 'loading="lazy" decoding="async">'))


def meta(text):
    m = re.match(r"\s*<!--(.*?)-->", text, re.S)
    data = {}
    for line in m.group(1).strip().splitlines():
        k, v = line.split(":", 1)
        data[k.strip()] = v.strip()
    return data, text[m.end():]


def main():
    layout = (SRC / "_layout.html").read_text()
    landscape = (SRC / "_landscape.html").read_text()
    pages = []
    for src in sorted(SRC.glob("[!_]*.html")):
        data, body = meta(src.read_text())
        n = 0
        while "{{LANDSCAPE}}" in body:
            n += 1
            ls = re.sub(r'id="(\w+)"', rf'id="\1-{n}"', landscape)
            ls = re.sub(r'url\(#(\w+)\)', rf'url(#\1-{n})', ls)
            if n > 1:  # Blenden-Abschnitt: rechts ausrichten, damit die Fahne auch mobil im Bild ist
                ls = ls.replace("xMidYMax slice", "xMaxYMax slice")
            body = body.replace("{{LANDSCAPE}}", ls, 1)
        body = re.sub(r"\{\{IMG (.*?)\}\}", img_tag, body)
        slug = src.stem
        jsonld = ""
        if slug == "index":
            jsonld = '<script type="application/ld+json">' + json.dumps(JSONLD, ensure_ascii=False) + "</script>"
        html = layout
        for k, v in {
            "CONTENT": body, "TITLE": data["title"], "DESCRIPTION": data["description"],
            "PATH": data["path"], "SLUG": slug, "JSONLD": jsonld, "VERSION": version,
            "YEAR": str(today.year), "NEXT_SEASON": str(next_season),
            "TODAY": today.strftime("%d.%m.%Y"),
        }.items():
            html = html.replace("{{" + k + "}}", v)
        left = re.findall(r"\{\{[A-Z_]+\}\}", html)
        if left:
            raise SystemExit(f"{src.name}: nicht ersetzt: {left}")
        (ROOT / src.name).write_text(html)
        pages.append(data["path"])
        print(f"  {src.name}")

    urls = "\n".join(f"  <url><loc>{SITE}{p}</loc><lastmod>{today}</lastmod></url>" for p in pages)
    (ROOT / "sitemap.xml").write_text(
        f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}\n</urlset>\n')
    (ROOT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n")


if __name__ == "__main__":
    main()
