# f18studio.de · Entwurf 2: „Tradition Refreshed“

Neuer Entwurf von Null, unabhängig vom Ordner `website/`. Statisch, ohne Framework, ohne Build-Schritt für die Startseite, ohne Cookies und Drittanbieter.

## Vorgaben, an die sich der Entwurf hält

1. Leitmotiv „Tradition Refreshed“
2. Editorial-Stil (helle Flächen, leichte Versalien, Serif trifft Grotesk)
3. F18 Studio als Kreativagentur, nicht als Fotograf mit Nebenleistungen
4. Bold, über die volle Breite, keine klassischen Raster
5. Die Seite verkauft und zeigt, was das Studio kann
6. Keine Auflistung von Leistungen, keine kleinen Überzeilen
7. Einzigartig und einprägsam, Technik auf aktuellem Stand
8. Stockfotos als Stellvertreter
9. Feste Daten aus dem Briefing (Logo, Kontakt, Preise, Rechtliches)

## Konzept

Jeder Club hat fünf Dinge. Beim Scrollen werden sie vor den Augen des Besuchers „refresht“, der Titel rollt dabei vom alten Begriff (Serif) zum neuen (Grotesk):

| Tradition | Refreshed | zeigt |
|---|---|---|
| Die Homepage | Die Website | alte gegen neue Club-Website (beide gebaut, Club „Mustertal“ ist erfunden) |
| Das Vereinsfoto | Das Shooting | gerahmtes Sepia-Bild wird zum randlosen Foto |
| Der Lageplan | Der Überflug | gezeichneter Plan wird zum Luftbild |
| Der Aushang | Der Platzstatus | Zettel am Brett wird zum Handy, Status antippbar |
| Die Preisliste | Die Scorekarte | getippte Liste dreht sich zur Scorekarte mit den vier Paketen |

Der Titel oben funktioniert genauso: ein Bild, links als vergilbter Abzug, rechts in Farbe, die Trennlinie folgt der Maus und dem Scrollen. Der kleine Regler „Tradition / Refreshed“ oben in der Mitte zeigt bei jedem Beispiel den Stand.

Danach: Studio („Eine Agentur. Ein Sport.“), Fragen, Kontakt mit kostenlosem Website-Check.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Startseite, direkt bearbeitbar |
| `assets/css/style.css` | Gestaltung |
| `assets/js/main.js` | Einpassen der Überschriften, Bühnen-Fortschritt (`--p`), Platzstatus-Demo, Formular |
| `tools/legal.py` | erzeugt `impressum.html`, `datenschutz.html`, `robots.txt`, `sitemap.xml` |
| `tools/stock.py` | lädt die Stockfotos und schreibt `assets/img/*.webp` |

Jede Bühne ist ein `<section class="ex" data-stage>`. Das Skript setzt ihren Scroll-Fortschritt als `--p`, das CSS leitet daraus `--t` (Verwandlung) und `--f` (Titelwechsel) ab.

## Vor dem Livegang

- [ ] Stockfotos (Pexels) durch eigene Bilder ersetzen, Namen und Breiten siehe `tools/stock.py`
- [ ] Texte prüfen, vor allem „Studio“
- [ ] Datenschutz: Hosting-Anbieter und Log-Frist eintragen, Impressum und Datenschutz juristisch prüfen
