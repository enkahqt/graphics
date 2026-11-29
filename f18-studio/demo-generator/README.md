# f/18 Demo-Generator

Erzeugt aus der Website eines Golfclubs automatisch einen **Turnierkalender 2027 im Look des Clubs** – für das Mailing (PDF, A4) und die Online-Demo (PNG).

## Aufruf

```bash
node generate.js https://www.golfclub-beispiel.de
# optional:
node generate.js https://… --name "GC Beispiel e.V." --primary "#1f4d3a" --accent "#c8a14a" --out demos/beispiel
```

Ergebnis in `demos/<domain>/`:

| Datei | Inhalt |
|---|---|
| `kalender.pdf` | Druckversion A4 |
| `kalender.png` | Bild für Online-Demo / QR-Seite |
| `club.json` | Erkannte Daten – hier nachbessern |
| `logo.*`, `bild-*.*` | Von der Website geholt |
| `_website.png` | Screenshot der Club-Website zum Vergleich |

## Nachbessern

`club.json` öffnen, Name, Farben (`primaer`, `akzent`, `tinte`), Logo- oder Bilddatei ändern, dann:

```bash
node render.js demos/<domain>
```

Eigene Turniere: In `club.json` ein Feld `"turniere": [...]` im gleichen Format wie `turniere-2027.json` ergänzen. Ohne dieses Feld werden die 18 Beispieltermine genutzt.

## Was automatisch erkannt wird

- **Name:** `og:site_name` oder Seitentitel
- **Logo:** Bild/SVG im Kopfbereich mit „logo“ im Namen bzw. Link zur Startseite
- **Farben:** gewichtet nach Fläche, Buttons, Überschriften und Logo-Pixeln; Primärfarbe wird bei Bedarf abgedunkelt, damit weiße Schrift lesbar bleibt
- **Bild:** größtes Foto weit oben auf der Seite (Hero)
- **Serif oder Sans:** nach der Überschriften-Schrift der Website

## Voraussetzungen

Node.js und Playwright mit Chromium. Schriften (Fraunces, Inter Tight, OFL) liegen in `fonts/`.

## Grenzen

- Cookie-Banner werden „best effort“ weggeklickt.
- Bei Logos als CSS-Hintergrund oder sehr verschachtelten Seiten kann das Logo fehlen → in `club.json` nachtragen.
- Die Turniertermine sind Beispiele. Echte Termine stehen oft in PC CADDIE/Albatros und müssen bei Bedarf manuell übernommen werden.
