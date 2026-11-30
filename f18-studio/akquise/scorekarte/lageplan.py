"""Zeichnet einen Lageplan (SVG) eines Golfplatzes aus OpenStreetMap-Daten.
python3 lageplan.py osm.xml out.svg [breite_mm hoehe_mm]"""
import sys, math, xml.etree.ElementTree as ET
src, out = sys.argv[1], sys.argv[2]
W, H = (float(sys.argv[3]), float(sys.argv[4])) if len(sys.argv) > 4 and not sys.argv[3].startswith('--') else (134, 112)
# Nummern von Hand platzieren: --oben 12,7  --unten 3  --links 5  --rechts 8
PLACE = {}
for i, a in enumerate(sys.argv):
    if a in ('--oben', '--unten', '--links', '--rechts'):
        for n in sys.argv[i + 1].split(','): PLACE[int(n)] = a[2:]
t = ET.parse(src).getroot()
N = {n.get('id'): (float(n.get('lon')), float(n.get('lat'))) for n in t.iter('node')}
WAYS = {w.get('id'): w for w in t.iter('way')}
tags = lambda e: {x.get('k'): x.get('v') for x in e.findall('tag')}
def coords(w): return [N[n.get('ref')] for n in w.findall('nd') if n.get('ref') in N]
def rel_rings(r):
    rings = [coords(WAYS[m.get('ref')]) for m in r.findall('member') if m.get('type') == 'way' and m.get('role') in ('outer', '') and m.get('ref') in WAYS]
    # Teilstücke zu Ringen zusammensetzen
    out, segs = [], [s for s in rings if s]
    while segs:
        ring = segs.pop(0)
        changed = True
        while changed and ring[0] != ring[-1]:
            changed = False
            for i, s in enumerate(segs):
                if s[0] == ring[-1]: ring += s[1:]
                elif s[-1] == ring[-1]: ring += s[::-1][1:]
                elif s[-1] == ring[0]: ring = s[:-1] + ring
                elif s[0] == ring[0]: ring = s[::-1][:-1] + ring
                else: continue
                segs.pop(i); changed = True; break
        out.append(ring)
    return out
feats = []
for w in t.iter('way'): feats.append((tags(w), [coords(w)], 'way'))
for r in t.iter('relation'):
    tg = tags(r)
    if tg.get('type') == 'multipolygon': feats.append((tg, rel_rings(r), 'rel'))
course = [f for f in feats if f[0].get('leisure') == 'golf_course']
ring = max((rg for f in course for rg in f[1]), key=len)
lat0 = sum(p[1] for p in ring) / len(ring); kx = 111320 * math.cos(math.radians(lat0)); ky = 110540
P = lambda p: (p[0] * kx, -p[1] * ky)
xs = [P(p)[0] for p in ring]; ys = [P(p)[1] for p in ring]
# Drehen, damit der Platz das Format möglichst gut füllt
cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
best = None
for deg in range(-90, 91, 3):
    a = math.radians(deg); ca, sa = math.cos(a), math.sin(a)
    R = [((x - cx) * ca - (y - cy) * sa, (x - cx) * sa + (y - cy) * ca) for x, y in zip(xs, ys)]
    bw = max(r[0] for r in R) - min(r[0] for r in R); bh = max(r[1] for r in R) - min(r[1] for r in R)
    s = min(W / bw, H / bh)
    if best is None or s > best[0] + 1e-9: best = (s, deg, R)
s, deg, R = best
s *= 0.92
a = math.radians(deg); ca, sa = math.cos(a), math.sin(a)
rx0 = (max(r[0] for r in R) + min(r[0] for r in R)) / 2; ry0 = (max(r[1] for r in R) + min(r[1] for r in R)) / 2
def T(p):
    x, y = P(p); x, y = x - cx, y - cy
    x, y = x * ca - y * sa, x * sa + y * ca
    return (W / 2 + (x - rx0) * s, H / 2 + (y - ry0) * s)
def path(rg, close=True):
    pts = [T(p) for p in rg]
    if len(pts) < 2: return ''
    return 'M' + ' L'.join(f'{x:.2f},{y:.2f}' for x, y in pts) + (' Z' if close else '')
L = {k: [] for k in ['course', 'wood', 'water', 'bunker', 'build', 'range', 'tree', 'hole', 'track']}
for tg, rings, kind in feats:
    d = lambda c=True: ' '.join(path(r, c) for r in rings if r)
    if tg.get('leisure') == 'golf_course': L['course'].append(d())
    elif tg.get('natural') in ('wood', 'scrub') or tg.get('landuse') == 'forest': L['wood'].append(d())
    elif tg.get('natural') == 'water' or tg.get('water'): L['water'].append(d())
    elif tg.get('golf') == 'bunker': L['bunker'].append(d())
    elif tg.get('golf') == 'driving_range': L['range'].append(d())
    elif 'building' in tg: L['build'].append(d())
    elif tg.get('natural') == 'tree_row': L['tree'].append(d(False))
    elif tg.get('highway') in ('track', 'service', 'footway', 'path') and kind == 'way': L['track'].append(d(False))
holes = []
for tg, rings, kind in feats:
    if tg.get('golf') == 'hole' and rings and rings[0]:
        holes.append((int(tg.get('ref', 0)), [T(p) for p in rings[0]]))
clubhouse = next((f for f in feats if f[0].get('golf') == 'clubhouse'), None)
svg = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}mm" height="{H}mm">',
       f'<defs><clipPath id="c"><path d="{" ".join(L["course"])}"/></clipPath></defs>',
       f'<path d="{" ".join(L["course"])}" fill="#dfe6d3"/>',
       f'<g clip-path="url(#c)">',
       f'<path d="{" ".join(L["wood"])}" fill="#b7c9ad"/>',
       f'<path d="{" ".join(L["range"])}" fill="#d3dcc4"/>',
       f'<path d="{" ".join(L["tree"])}" fill="none" stroke="#9fb795" stroke-width="1.1" stroke-linecap="round" stroke-dasharray="0.1 1.4"/>',
       f'<path d="{" ".join(L["track"])}" fill="none" stroke="#f3f2ec" stroke-width="0.45"/>',
       f'<path d="{" ".join(L["water"])}" fill="#a9cbd8"/>',
       f'<path d="{" ".join(L["bunker"])}" fill="#f1e2b6" stroke="#cdb57a" stroke-width="0.15"/>',
       f'<path d="{" ".join(L["build"])}" fill="#b9b3a3"/>', '</g>',
       f'<path d="{" ".join(L["course"])}" fill="none" stroke="#1b2a21" stroke-width="0.25"/>']
labels = []
for n, pts in holes:
    tx, ty = pts[0]; dx, dy = pts[1][0] - tx, pts[1][1] - ty; l = math.hypot(dx, dy) or 1
    labels.append([n, tx - dx / l * 3.4, ty - dy / l * 3.4, tx, ty])
ch = None
if clubhouse and clubhouse[1] and clubhouse[1][0]:
    cp = [T(p) for p in clubhouse[1][0]]; ch = (sum(p[0] for p in cp) / len(cp), sum(p[1] for p in cp) / len(cp))
for it in range(200):  # Nummern auseinanderschieben
    for i, a in enumerate(labels):
        fx = (a[3] - dx_ if False else 0) if False else 0; fy = 0
        for j, b in enumerate(labels):
            if i == j: continue
            ddx, ddy = a[1] - b[1], a[2] - b[2]; d = math.hypot(ddx, ddy) or 0.01
            if d < 5.2: fx += ddx / d * (5.2 - d) * 0.5; fy += ddy / d * (5.2 - d) * 0.5
        if ch:
            ddx, ddy = a[1] - ch[0], a[2] - (ch[1] + 3.8); d = math.hypot(ddx, ddy) or 0.01
            if d < 8: fx += ddx / d * (8 - d) * 0.5; fy += ddy / d * (8 - d) * 0.5
        # zurück zum Abschlag ziehen
        ddx, ddy = a[1] - a[3], a[2] - a[4]; d = math.hypot(ddx, ddy)
        if d > 4.5: fx -= ddx / d * (d - 4.5) * 0.3; fy -= ddy / d * (d - 4.5) * 0.3
        a[1] += fx; a[2] += fy
for lab in labels:
    if lab[0] in PLACE:
        off = {'oben': (0, -3.6), 'unten': (0, 3.6), 'links': (-3.6, 0), 'rechts': (3.6, 0)}[PLACE[lab[0]]]
        lab[1], lab[2] = lab[3] + off[0], lab[4] + off[1]
for n, pts in holes:
    d = 'M' + ' L'.join(f'{x:.2f},{y:.2f}' for x, y in pts)
    svg.insert(-0, '')
    svg.append(f'<path d="{d}" fill="none" stroke="#cbd9b8" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>')
for n, pts in holes:
    d = 'M' + ' L'.join(f'{x:.2f},{y:.2f}' for x, y in pts)
    svg.append(f'<path d="{d}" fill="none" stroke="#1b2a21" stroke-width="0.32" stroke-dasharray="1.1 0.8"/>')
    gx, gy = pts[-1]; tx, ty = pts[0]
    svg.append(f'<circle cx="{gx:.2f}" cy="{gy:.2f}" r="1.6" fill="#7fae52" stroke="#fff" stroke-width="0.35"/><circle cx="{gx:.2f}" cy="{gy:.2f}" r="0.35" fill="#0a120d"/>')
    svg.append(f'<rect x="{tx-0.75:.2f}" y="{ty-0.75:.2f}" width="1.5" height="1.5" rx="0.2" fill="#1b2a21"/>')
for n, nx, ny, tx, ty in labels:
    svg.append(f'<line x1="{tx:.2f}" y1="{ty:.2f}" x2="{nx:.2f}" y2="{ny:.2f}" stroke="#1b2a21" stroke-width="0.2"/>')
    svg.append(f'<circle cx="{nx:.2f}" cy="{ny:.2f}" r="2.25" fill="#c9f26b" stroke="#1b2a21" stroke-width="0.25"/>')
    svg.append(f'<text x="{nx:.2f}" y="{ny+0.95:.2f}" text-anchor="middle" font-family="IT, Inter Tight, Arial" font-weight="700" font-size="2.7" fill="#0a120d">{n}</text>')
if clubhouse and clubhouse[1] and clubhouse[1][0]:
    pts = [T(p) for p in clubhouse[1][0]]; x = sum(p[0] for p in pts) / len(pts); y = sum(p[1] for p in pts) / len(pts)
    svg.append(f'<rect x="{x-6.6:.2f}" y="{y+2:.2f}" width="13.2" height="3.6" rx="1.8" fill="#0a120d"/><text x="{x:.2f}" y="{y+4.5:.2f}" text-anchor="middle" font-family="IT, Inter Tight, Arial" font-weight="600" font-size="2.2" fill="#f3f2ec">Clubhaus</text>')
svg.append('</svg>')
open(out, 'w').write('\n'.join(svg))
print('Löcher', len(holes), 'Drehung', deg)
