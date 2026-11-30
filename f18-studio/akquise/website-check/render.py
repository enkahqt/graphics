"""Erzeugt den einseitigen Website-Check (HTML -> PDF) aus den Prüfergebnissen.
python3 render.py ergebnisse.json clubs.json shots-dir out-dir [id ...]"""
import json, sys, html, subprocess, shutil, datetime
from pathlib import Path
HERE = Path(__file__).resolve().parent
FONTS = HERE.parent.parent / 'demo-generator' / 'fonts'
LOGO = HERE.parent.parent / 'logo' / 'f18-logo-dunkel.svg'
PDFJS = HERE / 'pdf.js'

def ampel(v, g, y, lower=True):
    if v is None: return 'na'
    return ('g' if v <= g else 'y' if v <= y else 'r') if lower else ('g' if v >= g else 'y' if v >= y else 'r')

def beobachtungen(r):
    b = []
    if r.get('overflow'): b.append('Die Startseite ist am Handy breiter als der Bildschirm. Gäste müssen seitlich wischen.')
    if r.get('viewport') is False: b.append('Die Seite ist nicht für Handys eingerichtet und wird verkleinert angezeigt.')
    if (r.get('smallTargets') or 0) > 20: b.append(f"{r['smallTargets']} Links und Knöpfe sind am Handy kleiner als ein Fingertipp (unter 32 Pixel).")
    if (r.get('mb') or 0) > 3: b.append(f"Die Startseite lädt {fmt(r['mb'])} MB. Unterwegs mit schwachem Netz dauert das spürbar.")
    if r.get('tel') is False: b.append('Auf der Startseite gibt es keine Telefonnummer zum Antippen.')
    if r.get('googleFonts'): b.append('Schriften werden von Google-Servern geladen. Das ist datenschutzrechtlich heikel (DSGVO).')
    if r.get('https') is False: b.append('Die Seite ist nicht verschlüsselt (kein https). Browser warnen Gäste davor.')
    if r.get('year') and r['year'] < datetime.date.today().year - 1: b.append(f"Der Copyright-Hinweis endet {r['year']}. Das wirkt auf Gäste nicht aktuell.")
    h = r.get('pageHeight') or 0
    if h > 9000: b.append(f"Die Startseite ist am Handy rund {round(h/750)} Bildschirmhöhen lang. Wichtiges geht leicht unter.")
    if r.get('cms') == 'WordPress': b.append('Die Seite läuft auf WordPress. Updates, Plugins und Sicherheit brauchen laufend Pflege.')
    return b

def fmt(x): return str(x).replace('.', ',')

CSS = '''
@font-face{font-family:F;font-weight:700;src:url(FONTS/Fraunces-Bold.ttf)}
@font-face{font-family:I;font-weight:500;src:url(FONTS/InterTight-Medium.ttf)}
@font-face{font-family:I;font-weight:600;src:url(FONTS/InterTight-SemiBold.ttf)}
@page{size:A4;margin:0}
*{box-sizing:border-box}body{margin:0;font-family:I,Arial,sans-serif;font-weight:500;color:#152621;font-size:9.4pt;line-height:1.45}
.pg{width:210mm;height:297mm;padding:15mm 16mm 13mm;position:relative;display:flex;flex-direction:column}
.top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1.2pt solid #152621;padding-bottom:5mm}
.ey{font-weight:600;font-size:7.5pt;letter-spacing:.18em;text-transform:uppercase;color:#B8975A}
h1{font-family:F;font-size:25pt;line-height:1.05;margin:2mm 0 1.5mm}
.url{color:#4A564F;font-size:9pt}
.logo{width:24mm}
.main{display:grid;grid-template-columns:62mm 1fr;gap:9mm;margin-top:7mm}
.phone{background:#07100c;border-radius:9mm;padding:3.2mm;box-shadow:0 2mm 6mm rgba(0,0,0,.18)}
.phone img{width:100%;display:block;border-radius:6mm}
.cap{font-size:7.8pt;color:#4A564F;margin-top:2.5mm;text-align:center}
h2{font-family:F;font-size:13pt;margin:0 0 3mm}
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:3mm}
.t{background:#F3F1EB;border-radius:2.5mm;padding:3mm 3.5mm;position:relative}
.t .v{font-family:F;font-size:19pt;line-height:1.1}
.t .l{font-weight:600;font-size:8.6pt;margin-top:.5mm}
.t .z{font-size:7.6pt;color:#4A564F}
.dot{position:absolute;right:3.5mm;top:3.5mm;width:3mm;height:3mm;border-radius:50%}
.g{background:#3E8E5B}.y{background:#D9A632}.r{background:#B5452F}.na{background:#AAB}
ul{margin:0;padding-left:4.5mm}li{margin-bottom:1.6mm}
.obs{margin-top:6mm}
.box{margin-top:auto;background:#152621;color:#F3F1EB;border-radius:3mm;padding:6mm 7mm;display:grid;grid-template-columns:1fr auto;gap:6mm;align-items:center}
.box h3{font-family:F;font-size:15pt;margin:0 0 1.5mm}.box h3 i{color:#CDAE6E}
.box p{margin:0;color:#dfe5e1;font-size:9pt}
.box .c{font-size:8.6pt;text-align:right;color:#F3F1EB;line-height:1.6}
.good{margin-top:8mm}.gg{display:grid;grid-template-columns:repeat(4,1fr);gap:3mm}
.gi{border-top:1.2pt solid #B8975A;padding-top:2.5mm}.gi b{display:block;font-weight:600;font-size:9pt;margin-bottom:1mm}.gi span{font-size:8.2pt;color:#4A564F}
.foot{font-size:6.8pt;color:#6B756F;margin-top:4mm}
'''.replace('FONTS', str(FONTS))

def page(club, r, shot):
    t = lambda v, l, z, a: f'<div class="t"><span class="dot {a}"></span><div class="v">{v}</div><div class="l">{l}</div><div class="z">{z}</div></div>'
    tiles = ''.join([
        t(f"{fmt(r.get('mb','–'))} MB", 'Datenmenge Startseite', 'Gut: unter 2 MB', ampel(r.get('mb'), 2, 4)),
        t(r.get('files', '–'), 'Dateien beim Laden', 'Gut: unter 50', ampel(r.get('files'), 50, 90)),
        t(r.get('smallTargets', '–'), 'zu kleine Tippflächen', 'Gut: unter 10', ampel(r.get('smallTargets'), 10, 30)),
        t('Ja' if r.get('tel') else 'Nein', 'Anrufen per Fingertipp', 'Telefonnummer als Link', 'g' if r.get('tel') else 'r'),
        t('Nein' if r.get('overflow') else 'Ja', 'passt auf den Handybildschirm', 'ohne seitliches Wischen', 'r' if r.get('overflow') else 'g'),
        t('lokal' if not r.get('googleFonts') else 'Google', 'Schriften', 'Datenschutz: lokal laden', 'r' if r.get('googleFonts') else 'g'),
    ])
    obs = beobachtungen(r)[:4] or ['Technisch solide. Spannend wäre der Blick auf Inhalte, Bilder und Buchungswege.']
    cms = f" · System: {html.escape(r['cms'])}" if r.get('cms') else ''
    d = datetime.date.fromisoformat(r['checked']).strftime('%d.%m.%Y')
    return f'''<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Website-Check {html.escape(club['name'])}</title><style>{CSS}</style></head><body><div class="pg">
<div class="top"><div><div class="ey">Website-Check aus Gästesicht</div><h1>{html.escape(club['name'])}</h1>
<div class="url">{html.escape(r.get('finalUrl') or club['website'])} · geprüft am {d} mit einem iPhone-Profil{cms}</div></div>
<img class="logo" src="{LOGO}"></div>
<div class="main"><div><div class="phone"><img src="{shot}"></div><div class="cap">Das sieht ein Gast am Handy zuerst.</div></div>
<div><h2>Die Zahlen</h2><div class="tiles">{tiles}</div>
<div class="obs"><h2>Was mir aufgefallen ist</h2><ul>{''.join(f'<li>{html.escape(o)}</li>' for o in obs)}</ul></div></div></div>
<div class="good"><h2>Worauf es am Handy ankommt</h2><div class="gg">
<div class="gi"><b>Erst das, was zählt</b><span>Greenfee, Startzeit und Platzstatus ganz oben.</span></div>
<div class="gi"><b>Einen Daumen entfernt</b><span>Anrufen, Route und Buchen auf jeder Seite.</span></div>
<div class="gi"><b>Schnell im Funkloch</b><span>Unter 2 MB, damit die Seite auch am Platz lädt.</span></div>
<div class="gi"><b>Aktuell ohne Aufwand</b><span>Platzstatus in zehn Sekunden geändert.</span></div>
</div></div>
<div class="box"><div><h3>Bis zum Saisonstart <i>gelöst.</i></h3>
<p>Website, Fotos und Drohne aus einer Hand, von einem Golfer. Platzstatus, News und Turniere pflegt Ihr Sekretariat im F18 Cockpit in Sekunden, auch am Handy.</p></div>
<div class="c">Nico Koch<br>+49 173 6603356<br>hallo@f18studio.de<br>f18studio.de</div></div>
<div class="foot">Automatische Messung der Startseite mit mobilem Browserprofil (iPhone 13). Werte schwanken je nach Netz und Tageszeit leicht. F18 Studio · Dina &amp; Nico Koch GbR · Hüttenberg 2 · 37581 Bad Gandersheim</div>
</div></body></html>'''

if __name__ == '__main__':
    res = json.load(open(sys.argv[1])); clubs = {c['id']: c for c in json.load(open(sys.argv[2]))}
    shots, out = Path(sys.argv[3]).resolve(), Path(sys.argv[4]).resolve(); out.mkdir(parents=True, exist_ok=True)
    ids = sys.argv[5:] or [i for i, r in res.items() if not r.get('error')]
    for i in ids:
        r = res[i]; c = clubs[i]
        h = out / f'website-check-{i}.html'
        h.write_text(page(c, r, shots / f'{i}-mobil.jpg'))
        subprocess.run(['node', str(PDFJS), str(h), str(h.with_suffix('.pdf'))], check=True)
        print('ok', i)
