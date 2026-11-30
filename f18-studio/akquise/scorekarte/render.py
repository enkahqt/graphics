"""Scorekarte (A5, zwei Seiten) aus Clubdaten: python3 render.py club.json lageplan.svg logo.png qr.svg out.pdf"""
import json, sys, subprocess, html
from pathlib import Path
c = json.load(open(sys.argv[1])); MAP, LOGO, QR, OUT = [Path(x).resolve() for x in sys.argv[2:6]]
FONTS = Path(__file__).resolve().parents[2] / 'demo-generator' / 'fonts'
L = c['loecher']; T = c['tees']
def sumrow(rows, i): return sum(r[1][i] for r in rows)
def dot(t): return f'<span class="dot" style="background:{t["farbe"]}"></span>'
head_tees = ''.join(f'<th class="tee">{dot(t)}</th>' for t in T)
def rows(rng):
    out = ''
    for n, lens, hcp, par in rng:
        out += f'<tr><td class="n">{n}</td>' + ''.join(f'<td class="len">{x}</td>' for x in lens) + f'<td class="hcp">{hcp}</td><td class="par">{par}</td>' + '<td class="w"></td>' * 5 + '</tr>'
    return out
def total(label, rng, parlabel):
    return f'<tr class="sum"><td class="n">{label}</td>' + ''.join(f'<td class="len">{sumrow(rng, i)}</td>' for i in range(len(T))) + f'<td class="hcp">{parlabel}</td><td class="par">{sum(r[3] for r in rng)}</td>' + '<td class="w"></td>' * 5 + '</tr>'
front, back = L[:9], L[9:]
groups = []
for t in T:
    if groups and groups[-1][0] == t['g']: groups[-1][1] += 1
    else: groups.append([t['g'], 1])
ghead = ''.join(f'<th colspan="{n}" class="grp">{g}</th>' for g, n in groups)
cr = '<tr class="rating"><td class="n">CR</td>' + ''.join(f'<td class="len">{x}</td>' for x in c['cr']) + '<td colspan="2" class="lab">Vorgabe</td>' + '<td class="w"></td>' * 5 + '</tr>'
sl = '<tr class="rating"><td class="n">Slope</td>' + ''.join(f'<td class="len">{x}</td>' for x in c['slope']) + '<td colspan="2" class="lab">Netto</td>' + '<td class="w"></td>' * 5 + '</tr>'
teepick = ''.join(f'<span class="pick">{dot(t)}<i>{t["g"][0]}</i></span>' for t in T)
regeln = ''.join(f'<div class="rg"><b>{html.escape(a)}</b><span>{html.escape(b)}</span></div>' for a, b in c['regeln'])
CSS = f'''
@font-face{{font-family:IT;font-weight:500;src:url({FONTS}/InterTight-Medium.ttf)}}
@font-face{{font-family:IT;font-weight:600;src:url({FONTS}/InterTight-SemiBold.ttf)}}
@page{{size:148mm 210mm;margin:0}}
*{{box-sizing:border-box}}body{{margin:0;font-family:IT,Arial,sans-serif;font-weight:500;color:#0a120d;-webkit-print-color-adjust:exact;print-color-adjust:exact}}
.pg{{width:148mm;height:210mm;padding:7mm 6mm 6mm;position:relative;background:#fff;page-break-after:always;overflow:hidden}}
.top{{display:flex;align-items:center;gap:4mm;padding:0 0 3.2mm;border-bottom:.9pt solid #0a120d;position:relative}}
.top:after{{content:'';position:absolute;left:0;right:0;bottom:-1.3mm;border-bottom:.3pt solid #0a120d}}
.top img.logo{{width:21mm;height:21mm;object-fit:contain}}
.top .t1{{font-size:6pt;letter-spacing:.22em;text-transform:uppercase;color:#5f6a62;font-weight:600}}
.top .t2{{font-size:15.5pt;font-weight:600;line-height:1.05;letter-spacing:-.015em;margin-top:.9mm;color:#0a120d}}
.top .t3{{font-size:6.6pt;letter-spacing:.3em;text-transform:uppercase;margin-top:1.3mm;color:#1b2a21}}
.top .qr{{margin-left:auto;text-align:center;font-size:4.8pt;color:#5f6a62;line-height:1.25;letter-spacing:.04em}}
.top .qr img{{width:11mm;height:11mm;display:block;margin:0 auto .9mm}}
.fields{{display:grid;grid-template-columns:1.3fr 1fr;gap:2mm 4mm;margin:3.6mm 0 3mm;font-size:6pt;color:#5f6a62}}
.f{{border-bottom:.5pt solid #0a120d;height:7.4mm;position:relative}}
.tees{{display:flex;align-items:center;gap:0;font-size:6pt;color:#5f6a62;margin:-.4mm 0 3mm}}.tees>span:first-child{{margin-right:3.5mm}}.tees .line{{display:inline-block;width:22mm;border-bottom:.5pt solid #0a120d;height:3.5mm;margin-left:2mm}}.f > span{{position:absolute;left:0;top:0}}
.pick{{display:inline-flex;align-items:center;gap:.7mm;margin-right:3.2mm}}.pick i{{font-style:normal;font-size:5.5pt}}
table{{width:100%;table-layout:fixed;border-collapse:separate;border-spacing:0;font-variant-numeric:tabular-nums}}
th{{font-size:5.6pt;font-weight:600;color:#5f6a62;text-transform:uppercase;letter-spacing:.06em;padding:.6mm 0}}
th.grp{{border-bottom:.5pt solid #b9bdb3}}
td{{height:5.1mm;text-align:center;font-size:7.9pt;border-bottom:.4pt solid #d5d5cb}}
td.n{{font-weight:600;text-align:left;padding-left:1.2mm}}
td.len{{width:8.6mm;color:#1b2a21}}td.hcp{{width:7mm;color:#5f6a62;font-size:6.6pt}}td.par{{width:7mm;font-weight:600}}
td.w{{background:#fff;border-left:.4pt solid #d5d5cb}}
td.par{{border-right:1.2pt solid #0a120d}}
td.w{{border-bottom:.4pt solid #c9cbc2}}
tr.sum td{{background:#e3e7da;color:#0a120d;font-weight:600;border-top:.6pt solid #0a120d;border-bottom:.6pt solid #0a120d;font-size:6.9pt}}tr.sum td.w{{background:#fff}}
tr.sum td.hcp{{color:#5f6a62;font-size:4.8pt;letter-spacing:.04em}}
tr.gap td{{height:2mm;border:none;background:none}}
tr.rating td{{font-size:6.6pt;color:#5f6a62;height:4.5mm}}tr.rating td.lab{{font-size:6pt;text-transform:uppercase;letter-spacing:.06em}}
.dot{{display:inline-block;width:2.6mm;height:2.6mm;border-radius:50%;border:.4pt solid #0a120d;vertical-align:middle}}
th.tee{{padding-bottom:1mm}}
.sig{{position:absolute;left:6mm;right:6mm;bottom:10mm;display:grid;grid-template-columns:1fr 1fr;gap:8mm;font-size:6pt;color:#5f6a62}}.sig div{{border-top:.7pt solid #0a120d;padding-top:1mm}}
.foot{{position:absolute;left:6mm;right:6mm;bottom:4mm;display:flex;justify-content:space-between;font-size:5.2pt;color:#93a498}}

.bhead{{display:flex;align-items:flex-end;justify-content:space-between;padding-bottom:3mm;border-bottom:.9pt solid #0a120d;position:relative}}
.bhead:after{{content:'';position:absolute;left:0;right:0;bottom:-1.3mm;border-bottom:.3pt solid #0a120d}}
.t1b{{font-size:6pt;letter-spacing:.22em;text-transform:uppercase;color:#5f6a62;font-weight:600}}
.t2b{{font-size:15.5pt;font-weight:600;letter-spacing:-.015em;margin-top:.9mm}}
.meta{{font-size:6.4pt;color:#1b2a21;letter-spacing:.04em}}
h2{{font-size:13pt;font-weight:600;letter-spacing:-.02em;margin:0 0 2mm}}
.map{{margin:3.5mm 0 4mm}}.map svg{{width:100%;height:auto;display:block}}
.legend{{display:flex;justify-content:flex-end;gap:3.5mm;font-size:5.4pt;color:#5f6a62;margin-top:1mm}}
.lg{{display:inline-flex;align-items:center;gap:1mm}}
.cols{{display:grid;grid-template-columns:1.3fr 1fr;gap:5mm}}
.k{{font-size:5.6pt;font-weight:600;letter-spacing:.2em;text-transform:uppercase;color:#5f6a62;margin:0 0 1.2mm;padding-bottom:1mm;border-bottom:.6pt solid #0a120d}}
.rg{{display:grid;grid-template-columns:25mm 1fr;gap:1.5mm;font-size:5.9pt;line-height:1.3;padding:.75mm 0;border-bottom:.3pt solid #e1e2db}}.rg b{{font-weight:600}}
.small{{font-size:5.9pt;line-height:1.4;color:#1b2a21}}
.dist div{{display:flex;align-items:center;gap:1.4mm;font-size:5.9pt;margin:.9mm 0}}
.post{{display:inline-flex;flex-direction:column;width:2.2mm;height:5mm;border-radius:.4mm;overflow:hidden;border:.3pt solid #0a120d}}.post i{{flex:1}}
.flags{{display:flex;gap:2.6mm;margin-top:1mm}}.flag{{text-align:center;font-size:5.3pt;color:#5f6a62}}
.partners{{position:absolute;left:6mm;right:6mm;bottom:10mm;display:grid;grid-template-columns:repeat(4,1fr);gap:0;border-top:.6pt solid #0a120d;padding-top:2mm}}.partners div{{height:9mm;display:flex;align-items:center;justify-content:center;font-size:5.2pt;color:#a7aca4;letter-spacing:.12em;text-transform:uppercase;border-left:.3pt solid #e1e2db}}.partners div:first-child{{border-left:none}}
'''
def flag(pos, label):
    y = {'u': 13, 'm': 8.5, 'o': 4}[pos]
    return f'<div class="flag"><svg width="7mm" height="7mm" viewBox="0 0 16 18"><line x1="5" y1="2" x2="5" y2="17" stroke="#0a120d" stroke-width="1"/><path d="M5 2 L13 4.5 L5 7Z" fill="#e2332b"/><path d="M5 {y} L9.5 {y+1.6} L5 {y+3.2}Z" fill="#f2c230"/></svg><br>{label}</div>'
MAPSVG = MAP.read_text()
COLS = '<colgroup><col style="width:9mm">' + ''.join('<col style="width:13mm">' for _ in T) + '<col style="width:8.6mm"><col style="width:8.6mm">' + '<col style="width:11.5mm">' + '<col>' * 3 + '<col style="width:11.5mm">' + '</colgroup>'
P1 = f'''<div class="pg">
<div class="top"><img class="logo" src="{LOGO}"><div><div class="t1">Golfclub</div><div class="t2">{html.escape(c['kurz'])}</div><div class="t3">Scorekarte</div></div>
<div class="qr"><img src="{QR}">Platzstatus</div></div>
<div class="fields"><div class="f"><span>Wettspiel</span></div><div class="f"><span>Datum</span></div><div class="f"><span>Spieler</span></div><div class="f"><span>Vorgabe / Spielvorgabe</span></div></div><div class="tees"><span>Abschlag</span>{teepick}<span style="margin-left:auto">Startzeit</span><i class="line"></i></div>
<table>{COLS}<thead><tr><th></th>{ghead}<th></th><th></th><th colspan="5" class="grp">Ergebnis</th></tr>
<tr><th style="text-align:left;padding-left:1.4mm">Loch</th>{head_tees}<th>HCP</th><th>Par</th><th>Spieler</th><th></th><th></th><th></th><th>Zähler</th></tr></thead>
<tbody>{rows(front)}{total('Out', front, 'OUT')}<tr class="gap"><td colspan="{8+len(T)}"></td></tr>{rows(back)}{total('In', back, 'IN')}{total('Total', L, 'TOTAL')}{cr}{sl}</tbody></table>
<div class="sig"><div>Unterschrift Spieler</div><div>Unterschrift Zähler</div></div>
<div class="foot"><span>{html.escape(c['name'])} · {c['web']} · Tel. {c['tel']}</span><span>Entwurf: F18 Studio</span></div></div>'''
P2 = f'''<div class="pg">
<div class="bhead"><div><div class="t1b">Golfclub {html.escape(c['kurz'])}</div><div class="t2b">Platzübersicht</div></div><div class="meta">18 Löcher · Par {sum(r[3] for r in L)} · {sumrow(L,0)} m</div></div>
<div class="map">{MAPSVG}<div class="legend"><span class="lg"><svg width="3mm" height="3mm" viewBox="0 0 4 4"><rect x="1" y="1" width="2" height="2" fill="#1b2a21"/></svg>Abschlag</span>
<span class="lg"><svg width="3mm" height="3mm" viewBox="0 0 4 4"><circle cx="2" cy="2" r="1.6" fill="#7fae52"/></svg>Grün</span>
<span class="lg"><svg width="3mm" height="3mm" viewBox="0 0 4 4"><rect x=".5" y="1" width="3" height="2" rx="1" fill="#f1e2b6" stroke="#cdb57a" stroke-width=".3"/></svg>Bunker</span>
<span class="lg"><svg width="3mm" height="3mm" viewBox="0 0 4 4"><rect x=".5" y=".8" width="3" height="2.4" rx="1" fill="#a9cbd8"/></svg>Wasser</span></div></div>
<div class="cols"><div><div class="k">Platzregeln</div>{regeln}</div>
<div><div class="k">Entfernungen bis Grünanfang</div><div class="dist">
<div><span class="post"><i style="background:#3e8e5b"></i><i style="background:#e2332b"></i></span>100 Meter</div>
<div><span class="post"><i style="background:#3e8e5b"></i><i style="background:#f2c230"></i></span>150 Meter</div>
<div><span class="post"><i style="background:#3e8e5b"></i><i style="background:#3d7fd1"></i></span>200 Meter</div></div>
<div class="k" style="margin-top:2.5mm">Fahnenposition</div><div class="small">Kleine Fahne zeigt, wo die Fahne steht.</div>
<div class="flags">{flag('u','vorne')}{flag('m','mittig')}{flag('o','hinten')}</div>
<div class="k" style="margin-top:2.5mm">Etikette</div><div class="small">{html.escape(c['etikette'])}</div></div></div>
<div class="partners"><div>Partner</div><div>Partner</div><div>Partner</div><div>Partner</div></div>
<div class="foot"><span>Es gelten die Golfregeln des DGV und die Platzregeln laut Aushang im Clubhaus.</span><span>Lageplan: © OpenStreetMap-Mitwirkende</span></div></div>'''
h = OUT.with_suffix('.html'); h.write_text(f'<!doctype html><html lang="de"><head><meta charset="utf-8"><style>{CSS}</style></head><body>{P1}{P2}</body></html>')
subprocess.run(['node', str(Path(__file__).resolve().parents[1] / 'website-check' / 'pdf.js'), str(h), str(OUT)], check=True)
print('ok', OUT)
