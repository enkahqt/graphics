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

## Echte Fotos einsetzen

Alle Bilder sind im Moment **Platzhalter** (Illustrationen mit dem Etikett „Platzhalter · Foto folgt“). Zum Austauschen das Foto unter demselben Namen in den Breiten ablegen und neu bauen:

| Name | Format | Breiten | Motiv |
|---|---|---|---|
| `unterschied` | 4:5 | 600, 1200 | Golfer am Abschlag, Gegenlicht |
| `drohne` | 4:3 | 600, 1200 | Bahn von oben |
| `fotografie` | 4:3 | 600, 1200 | Saison-Shooting, Fairway |
| `film` | 4:3 | 600, 1200 | Standbild Platzfilm |
| `galerie-1` … `galerie-6` | siehe `tools/placeholders.py` | 600, 1200 | Galerie |
| `nico` | 4:5 | 600, 1200 | Porträt Nico |
| `og` | 1200×630 | 1200 | Vorschaubild beim Teilen |

Beispiel mit Pillow: `Image.open("foto.jpg").resize((1200, 900)).save("assets/img/drohne-1200.webp", quality=80)`.
`tools/placeholders.py` überschreibt nie Dateien, die nicht in `assets/img/.platzhalter` stehen; nach dem Austausch den Namen dort löschen.

Platzhalter neu erzeugen: `node tools/render-placeholders.js && python3 tools/placeholders.py` (braucht Playwright und Pillow).

Der Hero ist bewusst eine SVG-Illustration (mit Parallax und Blenden-Animation). Später kann dort ein Luftbild oder ein kurzer, selbst gehosteter Drohnen-Clip hinein.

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

- [ ] Eigene Fotos einsetzen (siehe Tabelle), Porträt von Nico
- [ ] Texte „Über uns“ prüfen (Biografie, „Golfer“, Zusammenarbeit mit Dina)
- [ ] Datenschutz: Hosting-Anbieter und Log-Frist eintragen (`[…]` in `src/datenschutz.html`), Impressum und Datenschutz juristisch prüfen
- [ ] Entscheidung „ab“-Preise auf der Website (aktuell sichtbar, laut Angebot 2027)
- [ ] Referenzen erst nach Freigabe (Duderstadt nach Zusage, Hardenberg nur mit Erlaubnis)
- [ ] Optional: Social-Media-Links @f18studio im Footer ergänzen
