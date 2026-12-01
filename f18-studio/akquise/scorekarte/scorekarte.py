"""Scorekarte in einem von drei Layouts erzeugen.
python3 scorekarte.py club.json osm.xml logo.png qr.svg out.pdf [--layout klassisch|modern|editorial|zufall] [--oben 12 ...]

Ohne --layout gilt das im JSON gespeicherte Layout, sonst wird gelost.
Das gewählte Layout wird als "layout" ins Club-JSON geschrieben, damit der Club
bei jedem neuen Druck dasselbe Design bekommt. --neu lost auch dann neu."""
import json, random, subprocess, sys, tempfile
from pathlib import Path

HIER = Path(__file__).resolve().parent
LAYOUTS = {  # Renderer, Kartengröße in mm, braucht OSM für Mini-Bahnen
    'klassisch': ('render.py', (136, 86), False),
    'modern': ('render_modern.py', (140, 92), True),
    'editorial': ('render_v3.py', (140, 92), True),
}
args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
wahl = opt('--layout')
neu = '--neu' in args
if neu: args.remove('--neu')
platz = []  # Nummern-Platzierung für lageplan.py durchreichen
for k in ('--oben', '--unten', '--links', '--rechts'):
    v = opt(k)
    if v: platz += [k, v]
if len(args) != 5: sys.exit(__doc__)
club, osm, logo, qr, out = args
daten = json.load(open(club))
if wahl in (None, 'zufall'):
    wahl = None if (neu or wahl == 'zufall') else daten.get('layout')
    wahl = wahl or random.choice(list(LAYOUTS))
if wahl not in LAYOUTS: sys.exit(f'Unbekanntes Layout: {wahl} (klassisch, modern, editorial, zufall)')
skript, (w, h), mit_osm = LAYOUTS[wahl]
if daten.get('layout') != wahl:
    daten['layout'] = wahl
    Path(club).write_text(json.dumps(daten, ensure_ascii=False, indent=1) + '\n')
with tempfile.TemporaryDirectory() as tmp:
    karte = Path(tmp) / 'lageplan.svg'
    subprocess.run([sys.executable, str(HIER / 'lageplan.py'), osm, str(karte), str(w), str(h), *platz], check=True, stdout=subprocess.DEVNULL)
    cmd = [sys.executable, str(HIER / skript), club] + ([osm] if mit_osm else []) + [str(karte), logo, qr, out]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL)
print(f'{wahl}: {out}')
