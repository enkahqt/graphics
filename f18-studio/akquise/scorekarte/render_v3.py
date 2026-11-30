"""Scorekarte Variante 3 (editorial, Club-Farbe, Ergebnisfelder als Kästchen).
python3 render_v3.py club.json osm.xml lageplan.svg logo.png qr.svg out.pdf"""
import json, sys, subprocess, html
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from minibahn import bahnen
c = json.load(open(sys.argv[1])); OSM = sys.argv[2]
MAP, LOGO, QR, OUT = [Path(x).resolve() for x in sys.argv[3:7]]
FONTS = Path(__file__).resolve().parents[2] / 'demo-generator' / 'fonts'
L = c['loecher']; T = c['tees']; BAHN = bahnen(OSM, w=25, h=5.4)
A = c.get('farbe', '#106058')  # Club-Farbe aus dem Logo
tot = lambda rng, i: sum(r[1][i] for r in rng)
front, back = L[:9], L[9:]
W5 = ''.join(f'<td class="w{" first" if i == 0 else ""}"><div></div></td>' for i in range(5))
def row(n, lens, hcp, par):
    return (f'<tr><td class="n">{n}</td><td class="b">{BAHN.get(n, "")}</td><td class="par">{par}</td><td class="hcp">{hcp}</td>'
            + ''.join(f'<td class="len">{x}</td>' for x in lens) + W5 + '</tr>')
def sumrow(lab, rng, cls='sum'):
    return (f'<tr class="{cls}"><td class="n" colspan="2">{lab}</td><td class="par">{sum(r[3] for r in rng)}</td><td></td>'
            + ''.join(f'<td class="len">{tot(rng, i)}</td>' for i in range(len(T))) + W5 + '</tr>')
def rate(lab, vals, lab2):
    return f'<tr class="rate"><td class="n" colspan="4">{lab}</td>' + ''.join(f'<td class="len">{v}</td>' for v in vals) + f'<td class="lab" colspan="5">{lab2}</td></tr>'
teehead = ''.join(f'<th class="tee"><i style="background:{t["farbe"]}"></i>{t["g"][0]}</th>' for t in T)
COLS = ('<colgroup><col style="width:8mm"><col style="width:26.5mm"><col style="width:7mm"><col style="width:6mm">'
        + ''.join('<col style="width:8.3mm">' for _ in T) + '<col style="width:11mm"><col><col><col><col style="width:11mm"></colgroup>')
regeln = ''.join(f'<div class="rg"><b>{html.escape(a)}</b> {html.escape(b)}</div>' for a, b in c['regeln'])
CSS = f'''
@font-face{{font-family:IT;font-weight:500;src:url({FONTS}/InterTight-Medium.ttf)}}
@font-face{{font-family:IT;font-weight:600;src:url({FONTS}/InterTight-SemiBold.ttf)}}
@page{{size:148mm 210mm;margin:0}}*{{box-sizing:border-box}}
body{{margin:0;font-family:IT,Arial,sans-serif;font-weight:500;color:#0a120d;font-variant-numeric:tabular-nums;-webkit-print-color-adjust:exact;print-color-adjust:exact}}
.pg{{width:148mm;height:210mm;padding:7mm 6mm 6mm;position:relative;background:#fff;page-break-after:always;overflow:hidden}}
.head{{display:grid;grid-template-columns:auto 1fr auto;gap:3.5mm;align-items:center}}
.head img.logo{{width:15mm;height:15mm;object-fit:contain}}
.ey{{font-size:5.6pt;letter-spacing:.26em;text-transform:uppercase;color:{A};font-weight:600}}
.name{{font-size:19pt;font-weight:600;letter-spacing:-.03em;line-height:.98;margin-top:1mm}}
.qr{{text-align:center;font-size:4.6pt;color:#6b766e;letter-spacing:.08em;text-transform:uppercase}}.qr img{{width:11.5mm;display:block;margin:0 auto .8mm}}
.fields{{display:grid;grid-template-columns:1.3fr .9fr 1.3fr .9fr;gap:1.6mm;margin:5mm 0 4.2mm}}
.f{{background:#eef2ef;border-radius:1.6mm;height:9.5mm;padding:1.3mm 1.8mm;font-size:5pt;letter-spacing:.16em;text-transform:uppercase;color:#6b766e}}
table{{width:100%;table-layout:fixed;border-collapse:collapse}}
th{{font-size:4.8pt;font-weight:600;letter-spacing:.16em;text-transform:uppercase;color:#6b766e;padding:0 0 1.4mm;text-align:center}}
th.l{{text-align:left}}th.tee i{{display:block;width:2.4mm;height:2.4mm;border-radius:50%;margin:0 auto .9mm;box-shadow:inset 0 0 0 .35pt rgba(10,18,13,.6)}}
th.res{{background:#eef2ef;border-radius:1.6mm 1.6mm 0 0;padding-top:1.4mm}}
td{{height:5.8mm;text-align:center;border-bottom:.35pt solid #e6e9e4;padding:0}}
td.n{{text-align:left;font-size:11pt;font-weight:600;letter-spacing:-.03em}}
td.b svg{{display:block;width:25mm;height:5.4mm}}
td.par{{font-size:10pt;font-weight:600;color:{A}}}td.hcp{{font-size:5.8pt;color:#9aa39c}}
td.len{{font-size:6.8pt;color:#3a463e}}
td.w{{background:#eef2ef;border-bottom:none;padding:.45mm .3mm}}td.w div{{background:#fff;border-radius:.9mm;height:100%}}
td.w.first{{padding-left:.9mm}}td.w:last-child{{padding-right:.9mm}}
tr.sum td{{height:6.2mm;border-bottom:none;border-top:.9pt solid {A}}}tr.sum td.w{{border-top:.9pt solid {A}}}
tr.sum td.n{{font-size:5.6pt;letter-spacing:.24em;text-transform:uppercase;color:{A}}}tr.sum td.len{{font-weight:600;color:#0a120d;font-size:7pt}}
tr.sum td.w div{{box-shadow:inset 0 0 0 .5pt {A}}}
tr.gap td{{height:2.2mm;border:none}}tr.gap td.w{{background:#eef2ef}}
tr.rate td{{height:4.4mm;border-bottom:none;font-size:5.8pt;color:#6b766e}}tr.rate td.n{{font-size:5pt;letter-spacing:.22em;text-transform:uppercase;font-weight:600;color:#6b766e}}
tr.rate td.lab{{text-align:right;font-size:5pt;letter-spacing:.16em;text-transform:uppercase;padding-right:1mm}}
.sig{{position:absolute;left:6mm;right:6mm;bottom:10mm;display:grid;grid-template-columns:1fr 1fr;gap:8mm;font-size:5pt;letter-spacing:.16em;text-transform:uppercase;color:#6b766e}}
.sig div{{border-top:.7pt solid #0a120d;padding-top:1.2mm}}
.foot{{position:absolute;left:6mm;right:6mm;bottom:4.2mm;display:flex;justify-content:space-between;font-size:4.8pt;color:#9aa39c}}
.panel{{background:#eef2ef;border-radius:3mm;padding:5mm 4mm 2mm;margin:-1mm -1mm 0}}
.bh{{display:flex;justify-content:space-between;align-items:flex-start}}.bh .t{{font-size:19pt;font-weight:600;letter-spacing:-.03em;line-height:1}}
.stats{{display:flex;gap:5mm}}.stats div{{text-align:right}}.stats b{{display:block;font-size:13pt;font-weight:600;color:{A};letter-spacing:-.02em;line-height:1}}.stats span{{font-size:4.8pt;letter-spacing:.18em;text-transform:uppercase;color:#6b766e}}
.map{{margin:2.5mm -1mm 0}}.map svg{{width:100%;height:auto;display:block}}
.grid3{{display:grid;grid-template-columns:1.5fr 1fr;gap:6mm;margin-top:4.5mm}}
.k{{font-size:5pt;font-weight:600;letter-spacing:.24em;text-transform:uppercase;color:{A};margin-bottom:1.6mm}}
.rg{{font-size:5.9pt;line-height:1.42;margin-bottom:.8mm;color:#3a463e}}.rg b{{font-weight:600;color:#0a120d}}
.side .qrbig{{display:flex;gap:2.5mm;align-items:center;margin-bottom:3.5mm;background:#eef2ef;border-radius:1.6mm;padding:2mm}}.side .qrbig img{{width:13mm}}
.side .qrbig div{{font-size:5.9pt;line-height:1.35;color:#3a463e}}.side .qrbig b{{display:block;font-weight:600;font-size:7pt;color:#0a120d}}
.mk{{display:flex;align-items:center;gap:1.6mm;font-size:5.9pt;margin:.9mm 0;color:#3a463e}}.mk i{{display:inline-block;width:5mm;height:1.6mm;border-radius:.8mm}}
.partners{{position:absolute;left:6mm;right:6mm;bottom:10.5mm;display:grid;grid-template-columns:repeat(4,1fr);gap:1.6mm}}
.partners div{{height:8.5mm;display:flex;align-items:center;justify-content:center;font-size:4.8pt;letter-spacing:.18em;text-transform:uppercase;color:#a9b1aa;background:#f5f7f4;border-radius:1.4mm}}
'''
P1 = f'''<div class="pg">
<div class="head"><img class="logo" src="{LOGO}"><div><div class="ey">Scorekarte</div><div class="name">{html.escape(c['kurz'])}</div></div><div class="qr"><img src="{QR}">Platzstatus</div></div>
<div class="fields"><div class="f">Wettspiel</div><div class="f">Datum</div><div class="f">Spieler</div><div class="f">Vorgabe</div></div>
<table>{COLS}<thead><tr><th class="l">Loch</th><th class="l">Bahn</th><th>Par</th><th>HCP</th>{teehead}<th class="res">Spieler</th><th class="res"></th><th class="res"></th><th class="res"></th><th class="res">Zähler</th></tr></thead>
<tbody>{''.join(row(*r) for r in front)}{sumrow('Out', front)}<tr class="gap"><td colspan="{4 + len(T)}"></td><td class="w" colspan="5"></td></tr>{''.join(row(*r) for r in back)}{sumrow('In', back)}{sumrow('Gesamt', L)}
{rate('Course Rating', c['cr'], 'Vorgabe')}{rate('Slope', c['slope'], 'Netto')}</tbody></table>
<div class="sig"><div>Unterschrift Spieler</div><div>Unterschrift Zähler</div></div>
<div class="foot"><span>{html.escape(c['name'])} · {c['web']} · Tel. {c['tel']}</span><span>Entwurf: F18 Studio</span></div></div>'''
MAPSVG = MAP.read_text().replace('fill="#c9f26b" stroke="#1b2a21"', f'fill="{A}" stroke="#ffffff"').replace('fill="#0a120d">', 'fill="#ffffff">')
P2 = f'''<div class="pg">
<div class="panel"><div class="bh"><div><div class="ey">{html.escape(c['kurz'])}</div><div class="t">Der Platz</div></div>
<div class="stats"><div><b>18</b><span>Löcher</span></div><div><b>{sum(r[3] for r in L)}</b><span>Par</span></div><div><b>{format(tot(L, 0), ',').replace(',', '.')}</b><span>Meter</span></div></div></div>
<div class="map">{MAPSVG}</div></div>
<div class="grid3"><div><div class="k">Platzregeln</div>{regeln}</div>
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
