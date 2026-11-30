# f18studio.de

Website von F18 Studio. Statisch (HTML/CSS/JS), ohne Framework, ohne Cookies, ohne Tracking, ohne Drittanbieter. Schriften (Fraunces, Inter Tight, OFL) liegen selbst gehostet in `assets/fonts/`.

## Bauen

```bash
python3 build.py
```

Erzeugt `index.html`, `impressum.html`, `datenschutz.html`, `sitemap.xml` und `robots.txt` aus `src/`. Nur die Dateien in `src/` bearbeiten.

| Datei | Inhalt |
|---|---|
| `src/_layout.html` | Kopf, Navigation, Footer, mobile Aktionsleiste |
| `src/_landscape.html` | SVG-Landschaft für Hero und Blenden-Abschnitt |
| `src/index.html` | Startseite (One-Pager) |
| `src/impressum.html`, `src/datenschutz.html` | Rechtliches |
| `assets/css/style.css` | Gestaltung |
| `assets/js/site.js` | Blende, Parallax, Blendenregler, Cockpit-Demo, Formular |

Bilder im Inhalt: `{{IMG name | Alt-Text | sizes | Seitenverhältnis}}` wird zu `<img srcset>` aus `assets/img/name-<breite>.webp`.

## Konzept: Die Runde

Leitmotiv „Tradition Refreshed“: Serif (Tradition) trifft Grotesk (Refreshed), editorial, helle Flächen.
Die Startseite ist eine Runde Golf. Jeder Abschnitt ist ein Loch mit genau einem Argument, erkennbar an der Lochmarke (eingekreiste Zahl wie im Logo, Name, Par). Das Menü ist die Scorekarte (Out, In, 19. Loch), gespielte Löcher werden eingekreist, die Navigation zeigt das aktuelle Loch.

| Loch | Inhalt |
|---|---|
| 1 | Abschlag: Hero, Ball aus der Schachtel, Tee, Drive |
| 2 | Die Haltung: Manifest |
| 3 | Vorher, nachher: Schieber mit zwei gebauten Beispielseiten (erfundener Club „Mustertal“) |
| 4 | Auf dem Handy |
| 5, 6, 7 | Fotografie, Menschen, Film & Drohne als Vollbild-Kapitel |
| 8 | Bilder: Galerie im Seitwärtslauf |
| 9 | Aus einem Haus, danach „Halfway“ mit Aufruf zum Website-Check |
| 10 | Der Name: Blendenregler f/1.8 bis f/18 |
| 11, 12 | Platzstatus (Cockpit-Demo), Betreuung |
| 13, 14 | Ablauf, Pakete als gestapelte Karten |
| 15 | Ohne Ballast |
| 16, 17 | Das Studio, Fragen |
| 18 | Das letzte Grün: Putt |
| 19 | Das 19. Loch: Kontakt |

Der Ball liegt jeweils auf der Lochmarke und springt zum nächsten Loch, sobald es ins Bild kommt (`assets/js/ball.js`). Neue Löcher: Abschnitt mit `data-hole`, `data-hole-name` und `id="loch-N"` anlegen und im Menü in `src/_layout.html` eintragen.

## Bilder: im Moment Stockfotos

Alle Fotos sind **Stockfotos von Pexels** (freie Pexels-Lizenz) und dienen nur als Stellvertreter, damit man sieht, wie die Seite mit echten Bildern wirkt. **Vor dem Livegang durch eigene Fotos ersetzen**, die Seite verspricht „echte Bilder statt Bilddatenbank“.

Welches Motiv wo sitzt, steht in `tools/stock.py` (Name, Pexels-Nummer, Format, Breiten). Austauschen: eigenes Foto unter demselben Namen und in denselben Breiten nach `assets/img/` legen (z. B. `hero-900.webp`, `hero-1600.webp`, `hero-2400.webp`) und neu bauen. `python3 tools/stock.py` lädt die Stockfotos erneut und überschreibt dabei eigene Bilder gleichen Namens, also danach nicht mehr ausführen.

Die Szene „Loch 18“ ist bewusst eine Illustration. `src/_landscape.html` und `tools/render-placeholders.js` stammen aus der ersten Fassung und werden nicht mehr gebraucht.

## Schrift

Fraunces liegt als variable Schrift vor (Achsen Gewicht und optische Größe). Damit ändern Überschriften ihr Gewicht beim Scrollen und beim Überfahren der Leistungen. Für die Outline-Wörter („Abschlag.“, „18“) gibt es zusätzlich einen statischen Schnitt.

## Kontaktformular

Das Formular öffnet das E-Mail-Programm mit einer fertigen Nachricht an hallo@f18studio.de (`mailto:`), es werden keine Daten übertragen. Honeypot-Feld ist vorbereitet, falls später ein eigenes Formular-Backend auf dem VPS dazukommt.

## Hosting

Reine Dateien: Ordnerinhalt (ohne `src/`, `tools/`, `build.py`) auf den Webspace kopieren, oder auf dem VPS mit Caddy ausliefern:

```
f18studio.de, www.f18studio.de {
    root * /srv/f18studio
    file_server
    encode zstd gzip
    header /assets/* Cache-Control "public, max-age=31536000, immutable"
}
```

## Vor dem Livegang

- [ ] Stockfotos durch eigene Fotos ersetzen (Pflicht), Bild fürs Studio
- [ ] Texte „Das Studio“ prüfen (Agentur-Positionierung, Rolle von Dina, DINA x NICO)
- [ ] Datenschutz: Hosting-Anbieter und Log-Frist eintragen (`[…]` in `src/datenschutz.html`), Impressum und Datenschutz juristisch prüfen
- [ ] Entscheidung „ab“-Preise auf der Website (aktuell sichtbar, laut Angebot 2027)
- [ ] Referenzen erst nach Freigabe (Duderstadt nach Zusage, Hardenberg nur mit Erlaubnis)
- [ ] Optional: Social-Media-Links @f18studio im Footer ergänzen
