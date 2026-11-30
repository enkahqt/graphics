"""Mini-Grafik jeder Bahn (Abschlag links, Grün rechts) aus OpenStreetMap: bahnen(osm.xml) -> {loch: svg}"""
import math, xml.etree.ElementTree as ET

def _dist_seg(p, a, b):
    ax, ay = a; bx, by = b; px, py = p
    dx, dy = bx - ax, by - ay; l2 = dx * dx + dy * dy or 1e-9
    t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / l2))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)

def bahnen(src, w=22, h=5.2):
    t = ET.parse(src).getroot()
    N = {n.get('id'): (float(n.get('lon')), float(n.get('lat'))) for n in t.iter('node')}
    tg = lambda e: {x.get('k'): x.get('v') for x in e.findall('tag')}
    ways = [(tg(wy), [N[n.get('ref')] for n in wy.findall('nd') if n.get('ref') in N]) for wy in t.iter('way')]
    lat0 = sum(p[1] for p in N.values()) / len(N)
    kx, ky = 111320 * math.cos(math.radians(lat0)), 110540
    M = lambda p: (p[0] * kx, p[1] * ky)
    holes = {int(a['ref']): [M(p) for p in c] for a, c in ways if a.get('golf') == 'hole' and a.get('ref', '').isdigit()}
    bunkers = [[M(p) for p in c] for a, c in ways if a.get('golf') == 'bunker']
    water = [[M(p) for p in c] for a, c in ways if a.get('natural') == 'water' or a.get('water')]
    out = {}
    longest = max(math.dist(l[0], l[-1]) for l in holes.values()) + 75
    S = w / longest  # gleicher Maßstab für alle Bahnen: Länge ist vergleichbar
    for n, line in holes.items():
        tee, green = line[0], line[-1]
        ang = math.atan2(green[1] - tee[1], green[0] - tee[0])
        ca, sa = math.cos(-ang), math.sin(-ang)
        R = lambda p: ((p[0] - tee[0]) * ca - (p[1] - tee[1]) * sa, -((p[0] - tee[0]) * sa + (p[1] - tee[1]) * ca))
        near = lambda poly, d: any(min(_dist_seg(q, line[i], line[i + 1]) for i in range(len(line) - 1)) < d for q in poly)
        L = [R(p) for p in line]
        B = [[R(q) for q in b] for b in bunkers if near(b, 45)]
        Wt = [[R(q) for q in wv] for wv in water if near(wv, 40)]
        ys = [p[1] for p in L]
        ymid = (max(ys) + min(ys)) / 2
        s = S
        sy = min(S, (h - 2.2) / max(1, max(ys) - min(ys)))  # starke Doglegs flacher zeichnen
        T = lambda p: (1.2 + (p[0] + 8) * s, h / 2 + (p[1] - ymid) * sy)
        P = lambda pts, close: 'M' + ' L'.join(f'{x:.2f},{y:.2f}' for x, y in map(T, pts)) + (' Z' if close else '')
        fw = 34 * s  # Fairwaybreite ca. 34 m
        g = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}mm" height="{h}mm">']
        for wv in Wt: g.append(f'<path d="{P(wv, True)}" fill="#a9cbd8"/>')
        g.append(f'<path d="{P(L, False)}" fill="none" stroke="#cfdcbf" stroke-width="{fw:.2f}" stroke-linecap="round" stroke-linejoin="round"/>')
        for b in B: g.append(f'<path d="{P(b, True)}" fill="#ecd9a4"/>')
        gx, gy = T(L[-1]); tx, ty = T(L[0])
        g.append(f'<path d="{P(L, False)}" fill="none" stroke="#0a120d" stroke-width="0.14" stroke-dasharray="0.45 0.35"/>')
        g.append(f'<circle cx="{gx:.2f}" cy="{gy:.2f}" r="{max(0.85, 15 * s):.2f}" fill="#6f9f45"/>')
        g.append(f'<rect x="{tx - .45:.2f}" y="{ty - .45:.2f}" width="0.9" height="0.9" rx=".12" fill="#0a120d"/>')
        g.append('</svg>')
        out[n] = ''.join(g)
    return out
