#!/usr/bin/env python3
"""Baut aus den eingefangenen Cockpit-Seiten eine Offline-Demo (Doppelklick, ohne Server)."""
import json, re, shutil, sys, urllib.request
from pathlib import Path

RAW = Path(sys.argv[1])
OUT = Path(sys.argv[2])
SITE_SRC = Path(sys.argv[3])          # demo-site/sites/golf-duderstadt-v2
FONTS = Path(sys.argv[4])             # cockpit/public/fonts
IMG = Path(sys.argv[5])               # cockpit/public/img

if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir(parents=True)
shutil.copytree(RAW / 'assets', OUT / 'assets')
(OUT / 'assets/static/fonts').mkdir(parents=True, exist_ok=True)
for f in FONTS.glob('*.ttf'):
    shutil.copy(f, OUT / 'assets/static/fonts' / f.name)
(OUT / 'assets/static/img').mkdir(parents=True, exist_ok=True)
for f in IMG.glob('*'):
    shutil.copy(f, OUT / 'assets/static/img' / f.name)

# Schriften direkt ins CSS einbetten (Chrome blockiert Schriften über file://)
import base64
css_p = OUT / 'assets/static/css/cockpit.css'
css = css_p.read_text()
def _emb(m):
    fn = m.group(1).split('/')[-1]
    data = base64.b64encode((FONTS / fn).read_bytes()).decode()
    return 'url("data:font/ttf;base64,' + data + '")'
css = re.sub(r'url\(["\']?\.\./fonts/([^"\')]+)["\']?\)', _emb, css)
css_p.write_text(css)

S = 'duderstadt'
LINKS = [
    (f'/s/{S}/platzstatus', 'platzstatus.html'),
    (f'/s/{S}/news/neu', 'news-neu.html'),
    (f'/s/{S}/news', 'news.html'),
    (f'/s/{S}/turniere/neu', 'turniere.html'),
    (f'/s/{S}/turniere', 'turniere.html'),
    (f'/s/{S}/oeffnungszeiten', 'oeffnungszeiten.html'),
    (f'/s/{S}/versionen', 'versionen.html'),
    (f'/vorschau/{S}/', 'website/index.html'),
    ('/mehr', 'mehr.html'),
    ('/konto', 'konto.html'),
    ('/login', 'login.html'),
]

toast_html = re.search(r'<div class="toast".*?</div>', (RAW / '_raw_saved.html').read_text(), re.S).group(0)
toast_html = toast_html.replace(f'/vorschau/{S}/', 'website/index.html').replace('target="_blank"', 'target="_blank"')


def rewrite(html: str) -> str:
    html = re.sub(r'(src|href)="/static/', r'\1="assets/static/', html)
    html = re.sub(r'(src|href)="/s/' + S + r'/bild/', r'\1="assets/s/' + S + '/bild/', html)
    html = re.sub(r'\?v=\d+"', '"', html)
    html = re.sub(r'<link[^>]*rel="preload"[^>]*>', '', html)
    # News-/Turnier-Detailseiten auf das Formular lenken
    html = re.sub(r'href="/s/' + S + r'/news/[^"/]+"', 'href="news-neu.html"', html)
    html = re.sub(r'href="/s/' + S + r'/turniere/[^"/]+"', 'href="turniere.html"', html)
    for src, dst in LINKS:
        html = html.replace(f'href="{src}"', f'href="{dst}"').replace(f"href='{src}'", f"href='{dst}'")
    html = html.replace('Import · Import', 'Sekretariat Duderstadt').replace('von Import', 'von Sekretariat Duderstadt').replace('>Import<', '>Sekretariat Duderstadt<')
    html = html.replace(f'href="/s/{S}"', 'href="index.html"').replace('href="/"', 'href="index.html"')
    # Demo-Skript vor cockpit.js laden (defer behält die Reihenfolge)
    html = html.replace('<script src="assets/static/js/cockpit.js" defer=""', '<script src="assets/demo.js" defer=""></script><script src="assets/static/js/cockpit.js" defer=""', 1)
    return html


pages = {'start': 'index.html', 'platzstatus': 'platzstatus.html', 'news': 'news.html', 'news-neu': 'news-neu.html',
         'turniere': 'turniere.html', 'oeffnungszeiten': 'oeffnungszeiten.html', 'mehr': 'mehr.html',
         'konto': 'konto.html', 'versionen': 'versionen.html', 'login': 'login.html'}
for raw, out in pages.items():
    p = RAW / f'_raw_{raw}.html'
    if not p.exists():
        print('fehlt', raw)
        continue
    html = rewrite(p.read_text())
    if raw == 'login':
        html = html.replace('</body>', '<script src="assets/demo.js" defer></script></body>')
    (OUT / out).write_text(html)

# Demo-Skript
demo_js = r"""
/* F18 Cockpit – Offline-Demo. Speichert Änderungen im Browser (localStorage) statt auf dem Server. */
(function () {
  var KEY = 'f18demo-platzstatus';
  var KEYWEB = 'f18demo-website-status';
  var TOAST = __TOAST__;
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function load(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  var page = location.pathname.split('/').pop() || 'index.html';
  if (location.search.indexOf('zuruecksetzen') >= 0) { try { localStorage.removeItem(KEY); localStorage.removeItem(KEYWEB); } catch (e) {} }

  // Login: jede Eingabe führt ins Cockpit
  if (page === 'login.html') {
    var lf = document.querySelector('form');
    if (lf) lf.addEventListener('submit', function (e) { e.preventDefault(); location.href = 'index.html'; });
    var em = document.querySelector('input[name=email]'); if (em) em.value = 'sekretariat@golf-duderstadt.de';
    var pw = document.querySelector('input[name=password]'); if (pw) pw.value = 'demo-passwort';
    return;
  }

  // Abmelden -> Login-Seite
  document.querySelectorAll('form[action="/logout"]').forEach(function (f) {
    f.addEventListener('submit', function (e) { e.preventDefault(); location.href = 'login.html'; });
  });

  function showToast(msg) {
    var box = document.querySelector('[data-toasts]') || document.body;
    var wrap = document.createElement('div');
    wrap.innerHTML = TOAST.replace(/<span class="toast__msg">[^<]*<\/span>/, '<span class="toast__msg">' + msg + '</span>');
    var t = wrap.firstElementChild; box.appendChild(t);
    var c = t.querySelector('[data-toast-close]'); if (c) c.addEventListener('click', function () { t.remove(); });
    setTimeout(function () { t.classList.add('is-leaving'); setTimeout(function () { t.remove(); }, 400); }, 6000);
  }

  var form = document.getElementById('status-form');
  if (form) {
    // gespeicherten Demo-Stand wiederherstellen (vor cockpit.js, damit "unverändert" stimmt)
    var saved = load(KEY);
    var count = form.querySelector('input[name=count]');
    if (saved && count && String(saved.count) === count.value) {
      Object.keys(saved.fields).forEach(function (n) {
        var v = saved.fields[n];
        form.querySelectorAll('[name="' + n + '"]').forEach(function (el) {
          if (el.type === 'radio') el.checked = (el.value === v);
          else el.value = v;
        });
      });
    }
    if (saved) {
      // Anzeige, Farbstreifen und Vorschau an den wiederhergestellten Stand anpassen
      window.addEventListener('load', function () {
        var st = document.querySelector('[data-pv-stamp]'); if (st) st.textContent = 'Stand: ' + form.getAttribute('data-today');
        form.querySelectorAll('input[type=radio]:checked, input[name^="text_"]').forEach(function (el) {
          el.dispatchEvent(new Event(el.type === 'radio' ? 'change' : 'input', { bubbles: true }));
        });
      });
    }
    if (location.search.indexOf('gespeichert') >= 0) {
      history.replaceState(null, '', 'platzstatus.html');
      document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { showToast('Platzstatus veröffentlicht.'); }, 150); });
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(form), fields = {};
      fd.forEach(function (v, k) { if (k !== '_csrf' && k !== 'op' && k.indexOf('__i__') < 0) fields[k] = v; });
      var n = parseInt(fields.count || '0', 10), bereiche = [];
      // Reihenfolge so, wie die Zeilen im Formular stehen
      var rows = form.querySelectorAll('[name^="label_"]');
      rows.forEach(function (inp) {
        var i = inp.name.slice(6); if (i.indexOf('__') >= 0) return;
        var label = (fields['label_' + i] || '').trim(); if (!label) return;
        var state = fields['state_' + i] || 'open';
        var defs = { open: 'Geöffnet', closed: 'Geschlossen', none: 'Keine verfügbar' };
        var def = defs[state];
        var tx = (fields['text_' + i] || '').trim();
        if (tx && tx !== def && (tx === defs.open || tx === defs.closed || tx === defs.none)) { fields['text_' + i] = def; }
        bereiche.push({ name: label, state: state, label: (fields['text_' + i] || '').trim() || def });
      });
      var wetter = [0, 1, 2].map(function (i) { return { tag: fields['wtag_' + i] || '', temp: fields['wtemp_' + i] || '', text: fields['wtext_' + i] || '' }; });
      var today = form.getAttribute('data-today');
      store(KEY, { count: n, fields: fields });
      store(KEYWEB, { stand: today, hinweis: fields.notice || '', winterGreenfee: fields.season || '', bereiche: bereiche, wetter: wetter });
      location.href = 'platzstatus.html?gespeichert=1';
    }, false);
  }

  // Alle übrigen Formulare: nur Hinweis, nichts speichern
  document.querySelectorAll('form').forEach(function (f) {
    if (f === form || f.getAttribute('action') === '/logout' || f.getAttribute('role') === 'search') return;
    f.addEventListener('submit', function (e) { e.preventDefault(); showToast('Gespeichert (Demo).'); });
  });
})();
""".replace('__TOAST__', json.dumps(toast_html))
(OUT / 'assets/demo.js').write_text(demo_js)

# Club-Website kopieren, Bilder lokal holen, Demo-Status einspielen
web = OUT / 'website'
shutil.copytree(SITE_SRC, web, ignore=shutil.ignore_patterns('v1', 'src', 'build.py', '*.db', 'uploads'))
(web / 'img').mkdir(exist_ok=True)
urls = set()
for f in list(web.glob('*.html')) + list(web.glob('*.css')) + list(web.glob('*.js')):
    urls |= set(re.findall(r'https://www\.golf-duderstadt\.de/[^"\')\s]+\.(?:jpe?g|png|webp|gif|svg)', f.read_text()))
mapping = {}
for u in sorted(urls):
    name = re.sub(r'[^A-Za-z0-9._-]', '_', u.split('/wp-content/uploads/')[-1])
    try:
        req = urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'})
        (web / 'img' / name).write_bytes(urllib.request.urlopen(req, timeout=30).read())
        mapping[u] = 'img/' + name
    except Exception as e:
        print('Bild nicht geladen:', u, e)
for f in list(web.glob('*.html')) + list(web.glob('*.css')) + list(web.glob('*.js')):
    t = f.read_text()
    for u, l in mapping.items():
        t = t.replace(u, l)
    if f.suffix == '.html':
        t = t.replace('<script src="status.js"></script>', '<script src="status.js"></script><script src="demo-status.js"></script>')
    f.write_text(t)
(web / 'demo-status.js').write_text("""/* Offline-Demo: zuletzt im Cockpit veröffentlichten Status übernehmen */
try { var d = JSON.parse(localStorage.getItem('f18demo-website-status') || 'null'); if (d) window.GCRR_STATUS = Object.assign({}, window.GCRR_STATUS || {}, d); } catch (e) {}
""")
print('Bilder lokal:', len(mapping), 'von', len(urls))
print('fertig:', OUT)
