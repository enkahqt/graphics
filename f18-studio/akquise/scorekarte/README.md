# Scorekarte im Club-Look

1. Lageplan aus OpenStreetMap: OSM-Ausschnitt (`api.openstreetmap.org/api/0.6/map?bbox=…`) laden, dann `python3 lageplan.py osm.xml lageplan.svg 136 86`. Nummern bei Bedarf von Hand setzen, z. B. `--oben 12` (Duderstadt) oder `--links 5,8`.
2. Clubdaten als JSON anlegen (Beispiel `duderstadt.json`: Abschläge, Längen, HCP, Par, CR/Slope, Platzregeln).
3. Logo des Clubs (PNG) und QR-Code (SVG, z. B. mit `python3 -c "import qrcode…"`) bereitlegen.
4. `python3 render.py club.json lageplan.svg logo.png qr.svg scorekarte.pdf` erzeugt A5, Vorder- und Rückseite.

Logos und Daten der Clubs nicht ins Repository legen (öffentlich).

## Moderne Variante

`python3 render_modern.py club.json osm.xml lageplan.svg logo.png qr.svg out.pdf` mit Mini-Bahngrafik in jeder Zeile (`minibahn.py`, gleicher Maßstab für alle Bahnen). Lageplan dafür: `python3 lageplan.py osm.xml lageplan.svg 140 92 --oben 12`.

## Variante 3 (noch moderner)

`python3 render_v3.py club.json osm.xml lageplan.svg logo.png qr.svg out.pdf`: Club-Farbe (`farbe` im JSON), Ergebnisfelder als Kästchen auf getöntem Feld, Rückseite mit Karte im Panel und großen Kennzahlen.

## Drei Layouts, per Los verteilt

`python3 scorekarte.py club.json osm.xml logo.png qr.svg out.pdf` lost eines der drei Layouts aus (`klassisch`, `modern`, `editorial` = Variante 3), passt die Kartengröße an und speichert die Wahl als `"layout"` im Club-JSON. Beim nächsten Druck bekommt der Club wieder dasselbe Design.

- Fest wählen: `--layout modern`
- Neu losen: `--neu` (oder `--layout zufall`)
- Nummern im Lageplan setzen: `--oben 12`, `--links 5,8` usw. werden an `lageplan.py` weitergereicht.
