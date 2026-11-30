"""Moderne Scorekarte (A5, zwei Seiten) mit Mini-Bahngrafiken.
python3 render_modern.py club.json osm.xml lageplan.svg logo.png qr.svg out.pdf"""
import json, sys, subprocess, html
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from minibahn import bahnen
c = json.load(open(sys.argv[1])); OSM = sys.argv[2]
MAP, LOGO, QR, OUT = [Path(x).resolve() for x in sys.argv[3:7]]
FONTS = Path(__file__).resolve().parents[2] / 'demo-generator' / 'fonts'
L = c['loecher']; T = c['tees']; BAHN = bahnen(OSM)
tot = lambda rng, i: sum(r[1][i] for r in rng)
front, back = L[:9], L[9:]
def row(n, lens, hcp, par):
    return (f'<tr><td class="n">{n}</td><td class="b">{BAHN.get(n, "")}</td><td class="par">{par}</td><td class="hcp">{hcp}</td>'
            + ''.join(f'<td class="len">{x}</td>' for x in lens) + '<td class="w first"></td><td class="w"></td><td class="w"></td><td class="w"></td><td class="w last"></td></tr>')
def sumrow(lab, rng, cls='sum'):
    return (f'<tr class="{cls}"><td class="n" colspan="2">{lab}</td><td class="par">{sum(r[3] for r in rng)}</td><td></td>'
            + ''.join(f'<td class="len">{tot(rng, i)}</td>' for i in range(len(T))) + '<td class="w first"></td><td class="w"></td><td class="w"></td><td class="w"></td><td class="w last"></td></tr>')
def rate(lab, vals, lab2):
    return f'<tr class="rate"><td class="n" colspan="4">{lab}</td>' + ''.join(f'<td class="len">{v}</td>' for v in vals) + f'<td class="lab" colspan="5">{lab2}</td></tr>'
teehead = ''.join(f'<th class="tee"><i style="background:{t["farbe"]}"></i>{t["g"][0]}</th>' for t in T)
COLS = ('<colgroup><col style="width:7.5mm"><col style="width:23.5mm"><col style="width:7.5mm"><col style="width:6.5mm">'
        + ''.join('<col style="width:8.5mm">' for _ in T) + '<col style="width:11.5mm"><col><col><col><col style="width:11.5mm"></colgroup>')
regeln = ''.join(f'<div class="rg"><b>{html.escape(a)}</b> {html.escape(b)}</div>' for a, b in c['regeln'])
CSS = f'''
@font-face{{font-family:IT;font-weight:500;src:url({FONTS}/InterTight-Medium.ttf)}}
@font-face{{font-family:IT;font-weight:600;src:url({FONTS}/InterTight-SemiBold.ttf)}}
@page{{size:148mm 210mm;margin:0}}*{{box-sizing:border-box}}
body{{margin:0;font-family:IT,Arial,sans-serif;font-weight:500;color:#0a120d;font-variant-numeric:tabular-nums;-webkit-print-color-adjust:exact;print-color-adjust:exact}}
.pg{{width:148mm;height:210mm;padding:7mm 6mm 6mm;position:relative;background:#fff;page-break-after:always;overflow:hidden}}
.head{{display:grid;grid-template-columns:auto 1fr auto;gap:4mm;align-items:center}}
.head img.logo{{width:19mm;height:19mm;object-fit:contain}}
.ey{{font-size:5.6pt;letter-spacing:.24em;text-transform:uppercase;color:#6b766e;font-weight:600}}
.name{{font-size:16pt;font-weight:600;letter-spacing:-.02em;line-height:1.02;margin-top:1mm}}
.qr{{text-align:right;font-size:4.8pt;color:#6b766e;letter-spacing:.06em;text-transform:uppercase}}.qr img{{width:12mm;display:block;margin:0 0 .8mm auto}}
.fields{{display:grid;grid-template-columns:1.25fr 1fr 1.25fr 1fr;gap:0 3.5mm;margin:5.5mm 0 4.5mm}}
.f{{border-bottom:.6pt solid #0a120d;height:7.5mm;font-size:5.4pt;letter-spacing:.14em;text-transform:uppercase;color:#6b766e;padding-top:.2mm}}
table{{width:100%;table-layout:fixed;border-collapse:collapse}}
th{{font-size:5pt;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:#6b766e;padding:0 0 1.2mm;text-align:center}}
th.l{{text-align:left}}th.tee i{{display:block;height:1.3mm;margin:0 1mm 1mm;border-radius:.65mm;box-shadow:inset 0 0 0 .3pt rgba(10,18,13,.55)}}
td{{height:5.85mm;text-align:center;border-bottom:.35pt solid #e2e4dc;padding:0}}
td.n{{text-align:left;font-size:10.5pt;font-weight:600;letter-spacing:-.02em}}
td.b svg{{display:block;width:22mm;height:5.2mm;margin-top:.2mm}}
td.par{{font-size:9.5pt;font-weight:600}}td.hcp{{font-size:6pt;color:#8a948c}}
td.len{{font-size:7pt;color:#2f3d34}}
td.w{{border-left:.35pt solid #e2e4dc}}td.w.first{{border-left:.9pt solid #0a120d}}
tr.sum td{{border-top:.9pt solid #0a120d;border-bottom:.9pt solid #0a120d;height:6mm}}
tr.sum td.n{{font-size:6pt;letter-spacing:.2em;text-transform:uppercase}}tr.sum td.len{{font-weight:600;color:#0a120d}}
tr.gap td{{height:2.4mm;border:none}}
tr.rate td{{height:4.4mm;border-bottom:none;font-size:6pt;color:#6b766e}}tr.rate td.n{{font-size:5.4pt;letter-spacing:.2em;text-transform:uppercase;font-weight:600;color:#6b766e}}
tr.rate td.lab{{text-align:right;font-size:5.4pt;letter-spacing:.14em;text-transform:uppercase;padding-right:1mm}}
.sig{{position:absolute;left:6mm;right:6mm;bottom:10mm;display:grid;grid-template-columns:1fr 1fr;gap:8mm;font-size:5.4pt;letter-spacing:.14em;text-transform:uppercase;color:#6b766e}}
.sig div{{border-top:.7pt solid #0a120d;padding-top:1.2mm}}
.foot{{position:absolute;left:6mm;right:6mm;bottom:4.2mm;display:flex;justify-content:space-between;font-size:5pt;color:#9aa39c}}
.bh{{display:flex;justify-content:space-between;align-items:flex-end}}.bh .t{{font-size:16pt;font-weight:600;letter-spacing:-.02em}}
.bh .m{{font-size:6.2pt;color:#2f3d34;text-align:right;line-height:1.5}}
.map{{margin:4mm -2mm 3mm}}.map svg{{width:100%;height:auto;display:block}}
.grid2{{display:grid;grid-template-columns:1.45fr 1fr;gap:6mm}}
.k{{font-size:5.4pt;font-weight:600;letter-spacing:.22em;text-transform:uppercase;color:#6b766e;margin-bottom:1.6mm}}
.rg{{font-size:6pt;line-height:1.42;margin-bottom:.9mm;color:#2f3d34}}.rg b{{font-weight:600;color:#0a120d}}
.side .qrbig{{display:flex;gap:3mm;align-items:center;margin-bottom:3.5mm}}.side .qrbig img{{width:15mm}}
.side .qrbig div{{font-size:6.4pt;line-height:1.35}}.side .qrbig b{{display:block;font-weight:600;font-size:7.4pt}}
.mk{{display:flex;align-items:center;gap:1.6mm;font-size:6pt;margin:.9mm 0;color:#2f3d34}}.mk i{{display:inline-block;width:5mm;height:1.6mm;border-radius:.8mm}}
.partners{{position:absolute;left:6mm;right:6mm;bottom:10.5mm;display:grid;grid-template-columns:repeat(4,1fr);border-top:.6pt solid #0a120d;padding-top:2mm}}
.partners div{{height:8mm;display:flex;align-items:center;justify-content:center;font-size:5pt;letter-spacing:.16em;text-transform:uppercase;color:#b0b6af;border-left:.35pt solid #e2e4dc}}.partners div:first-child{{border-left:none}}
'''
P1 = f'''<div class="pg">
<div class="head"><img class="logo" src="{LOGO}"><div><div class="ey">Scorekarte</div><div class="name">{html.escape(c['kurz'])}</div></div><div class="qr"><img src="{QR}">Platzstatus</div></div>
<div class="fields"><div class="f">Wettspiel</div><div class="f">Datum</div><div class="f">Spieler</div><div class="f">Vorgabe</div></div>
<table>{COLS}<thead><tr><th class="l">Loch</th><th class="l">Bahn</th><th>Par</th><th>HCP</th>{teehead}<th>Spieler</th><th></th><th></th><th></th><th>Zähler</th></tr></thead>
<tbody>{''.join(row(*r) for r in front)}{sumrow('Out', front)}<tr class="gap"><td colspan="{9 + len(T)}"></td></tr>{''.join(row(*r) for r in back)}{sumrow('In', back)}{sumrow('Gesamt', L)}
{rate('Course Rating', c['cr'], 'Vorgabe')}{rate('Slope', c['slope'], 'Netto')}</tbody></table>
<div class="sig"><div>Unterschrift Spieler</div><div>Unterschrift Zähler</div></div>
<div class="foot"><span>{html.escape(c['name'])} · {c['web']} · Tel. {c['tel']}</span><span>Entwurf: F18 Studio</span></div></div>'''
P2 = f'''<div class="pg">
<div class="bh"><div><div class="ey">{html.escape(c['name'])}</div><div class="t">Der Platz</div></div><div class="m">18 Löcher · Par {sum(r[3] for r in L)}<br>{tot(L, 0)} m von Weiß</div></div>
<div class="map">{MAP.read_text()}</div>
<div class="grid2"><div><div class="k">Platzregeln</div>{regeln}</div>
<div class="side"><div class="qrbig"><img src="{QR}"><div><b>Platzstatus live</b>Offene Bahnen, Wetter und Startzeiten</div></div>
<div class="k">Entfernung bis Grünanfang</div>
<div class="mk"><i style="background:linear-gradient(90deg,#3e8e5b 50%,#e2332b 50%)"></i>100 m</div>
<div class="mk"><i style="background:linear-gradient(90deg,#3e8e5b 50%,#f2c230 50%)"></i>150 m</div>
<div class="mk"><i style="background:linear-gradient(90deg,#3e8e5b 50%,#3d7fd1 50%)"></i>200 m</div>
<div class="k" style="margin-top:3mm">Fahnenposition</div><div class="rg">Die kleine Fahne zeigt die Lage: unten vorne, mittig mittig, oben hinten.</div>
<div class="k" style="margin-top:2.5mm">Etikette</div><div class="rg">{html.escape(c['etikette'])}</div></div></div>
<div class="partners"><div>Partner</div><div>Partner</div><div>Partner</div><div>Partner</div></div>
<div class="foot"><span>Es gelten die Golfregeln des DGV und die Platzregeln laut Aushang.</span><span>Lageplan: © OpenStreetMap-Mitwirkende</span></div></div>'''
h = OUT.with_suffix('.html'); h.write_text(f'<!doctype html><html lang="de"><head><meta charset="utf-8"><style>{CSS}</style></head><body>{P1}{P2}</body></html>')
subprocess.run(['node', str(Path(__file__).resolve().parents[1] / 'website-check' / 'pdf.js'), str(h), str(OUT)], check=True)
h.unlink(); print('ok', OUT)
