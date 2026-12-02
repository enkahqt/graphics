"""F18 Werkstatt: erzeugt Akquise-Unterlagen für das HQ (Website-Check, Anschreiben, Scorekarte).
Läuft als eigener Container nur im internen Docker-Netz; das HQ ruft ihn mit einem gemeinsamen Schlüssel auf.
POST /check      {name, website}                         -> {result, score, beobachtungen, pdf}
POST /brief      {club, empfaenger, datum, anrede, ...}  -> {docx}
POST /scorekarte {platz, logo, layout, oben, ...}        -> {pdf, layout}
Dateien gehen base64-kodiert zurück."""
import base64, io, json, os, subprocess, sys, tempfile, threading, urllib.request, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(os.environ.get('WERK_CODE', '/werk'))  # enthält f18-studio/…
AK = ROOT / 'akquise'
sys.path.insert(0, str(AK)); sys.path.insert(0, str(AK / 'website-check'))
TOKEN = os.environ.get('WERK_TOKEN', '')
LOCK = threading.Lock()  # immer nur ein Browser-Job gleichzeitig (Speicher)
b64 = lambda b: base64.b64encode(b).decode()

def score(r):  # gleiche Logik wie zielliste.py
    if not r or r.get('error') or (r.get('files') or 0) <= 2: return None
    s = 0; mb = r.get('mb') or 0; s += 2 if mb > 4 else 1 if mb > 2 else 0
    s += 1 if (r.get('files') or 0) > 90 else 0
    st = r.get('smallTargets') or 0; s += 2 if st > 30 else 1 if st > 10 else 0
    s += 0 if r.get('tel') else 1
    s += 2 if r.get('overflow') or r.get('viewport') is False else 0
    s += 1 if r.get('googleFonts') else 0
    s += 1 if r.get('cms') == 'WordPress' else 0
    s += 1 if r.get('year') and r['year'] < datetime.date.today().year - 1 else 0
    s += 2 if r.get('https') is False else 0
    return min(10, s)

def run(cmd, timeout):
    p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    if p.returncode != 0: raise RuntimeError((p.stderr or p.stdout).strip().splitlines()[-1:] or ['Fehler'])
    return p

def job_check(q):
    import render as wc
    url = str(q.get('website') or '').strip()
    if not url.startswith(('http://', 'https://')): url = 'https://' + url
    with tempfile.TemporaryDirectory() as t:
        t = Path(t); (t / 'in.json').write_text(json.dumps([{'id': 'c', 'name': q.get('name', ''), 'website': url}]))
        run(['node', str(AK / 'website-check' / 'check.js'), str(t / 'in.json'), str(t / 'out.json'), str(t)], 150)
        r = json.loads((t / 'out.json').read_text())['c']
        if r.get('error'): return {'error': 'Die Website ließ sich nicht prüfen: ' + r['error']}
        h = t / 'check.html'; h.write_text(wc.page({'name': q.get('name', ''), 'website': url}, r, t / 'c-mobil.jpg'))
        run(['node', str(AK / 'website-check' / 'pdf.js'), str(h), str(t / 'check.pdf')], 90)
        return {'result': r, 'score': score(r), 'beobachtungen': wc.beobachtungen(r), 'pdf': b64((t / 'check.pdf').read_bytes()),
                'bild': b64((t / 'c-mobil.jpg').read_bytes())}

def job_brief(q):
    from anschreiben import brief
    buf = io.BytesIO(); brief(q).save(buf); return {'docx': b64(buf.getvalue())}

def job_scorekarte(q):
    import qrcode, qrcode.image.svg
    platz = q.get('platz') or {}
    for k in ('name', 'kurz', 'tees', 'loecher', 'bbox'):
        if not platz.get(k): return {'error': f'In den Platzdaten fehlt „{k}“.'}
    with tempfile.TemporaryDirectory() as t:
        t = Path(t)
        (t / 'club.json').write_text(json.dumps(platz, ensure_ascii=False))
        bb = ','.join(str(float(x)) for x in platz['bbox'])
        req = urllib.request.Request(f'https://api.openstreetmap.org/api/0.6/map?bbox={bb}', headers={'User-Agent': 'F18-HQ-Werkstatt/1.0'})
        (t / 'osm.xml').write_bytes(urllib.request.urlopen(req, timeout=60).read())
        logo = base64.b64decode(q.get('logo') or '')
        if not logo: return {'error': 'Bitte ein Logo des Clubs (PNG oder JPG) mitgeben.'}
        (t / 'logo.png').write_bytes(logo)
        qrcode.make(platz.get('qr') or ('https://' + str(platz.get('web', 'f18studio.de'))), image_factory=qrcode.image.svg.SvgPathImage).save(str(t / 'qr.svg'))
        cmd = [sys.executable, str(AK / 'scorekarte' / 'scorekarte.py'), str(t / 'club.json'), str(t / 'osm.xml'), str(t / 'logo.png'), str(t / 'qr.svg'), str(t / 'karte.pdf'),
               '--layout', str(q.get('layout') or 'zufall')]
        for k in ('oben', 'unten', 'links', 'rechts'):
            if q.get(k): cmd += ['--' + k, str(q[k])]
        run(cmd, 180)
        return {'pdf': b64((t / 'karte.pdf').read_bytes()), 'layout': json.loads((t / 'club.json').read_text()).get('layout')}

JOBS = {'/check': job_check, '/brief': job_brief, '/scorekarte': job_scorekarte}

class H(BaseHTTPRequestHandler):
    def send(self, code, obj):
        b = json.dumps(obj).encode(); self.send_response(code); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        self.send(200, {'ok': True}) if self.path == '/ok' else self.send(404, {'error': 'not_found'})
    def do_POST(self):
        if not TOKEN or self.headers.get('X-Werk-Token') != TOKEN: return self.send(403, {'error': 'forbidden'})
        f = JOBS.get(self.path)
        if not f: return self.send(404, {'error': 'not_found'})
        try:
            q = json.loads(self.rfile.read(int(self.headers.get('Content-Length') or 0)) or b'{}')
            with LOCK: self.send(200, f(q))
        except Exception as e:
            self.send(500, {'error': str(e)[:300]})
    def log_message(self, fmt, *a): sys.stderr.write('werkstatt: ' + (fmt % a) + '\n')

if __name__ == '__main__':
    print('Werkstatt bereit', flush=True)
    ThreadingHTTPServer(('0.0.0.0', 8080), H).serve_forever()
