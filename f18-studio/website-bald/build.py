"""Baut die Übergangsseite („Website kommt bald“) für f18studio.de.

    python3 build.py

Ergebnis: index.html, impressum.html, datenschutz.html, robots.txt. Alles in diesem Ordner
(außer build.py und README.md) per FTP in das Domain-Verzeichnis bei all-inkl laden.
"""
import datetime as dt
from pathlib import Path

ROOT = Path(__file__).resolve().parent
HEUTE = dt.date.today().strftime("%d.%m.%Y")

CSS = """
@font-face{font-family:"Fraunces";src:url(assets/fraunces-latin-full-normal.woff2) format("woff2");font-weight:100 900;font-display:swap}
@font-face{font-family:"Inter Tight";src:url(assets/inter-tight-latin-wght-normal.woff2) format("woff2");font-weight:100 900;font-display:swap}
:root{--ink:#152621;--paper:#f3f1eb;--gold:#b8975a;--line:rgba(21,38,33,.16);--g:clamp(18px,3vw,52px);
--serif:"Fraunces",Georgia,"Times New Roman",serif;--sans:"Inter Tight",system-ui,-apple-system,"Segoe UI",sans-serif}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--paper);color:var(--ink);font:400 clamp(16px,1vw + 11px,18px)/1.5 var(--sans);-webkit-font-smoothing:antialiased}
a{color:inherit}
:focus-visible{outline:2px solid var(--gold);outline-offset:3px}
.page{min-height:100vh;min-height:100svh;display:flex;flex-direction:column;justify-content:space-between;gap:6vh;padding:var(--g)}
.top{display:flex;justify-content:space-between;align-items:flex-start;gap:20px}
.top img{display:block;width:clamp(54px,5vw,84px);height:auto}
.top p{margin:0;font:400 clamp(15px,1.3vw,20px)/1.2 var(--serif);text-align:right}
.title{margin:0;font-weight:300;line-height:.86;text-transform:uppercase}
.title span{display:block;white-space:nowrap}
.title .t{font-family:var(--serif);font-size:18.6vw;letter-spacing:-.035em;font-variation-settings:"opsz" 144}
.title .r{font-family:var(--sans);font-size:17.3vw;letter-spacing:-.045em}
.foot{display:grid;gap:22px 48px;align-items:end;padding-top:22px;border-top:1px solid var(--line)}
.foot .big{margin:0;font:400 clamp(22px,2.6vw,44px)/1.14 var(--serif);letter-spacing:-.02em;max-width:19em}
.foot .big b{font-weight:400;color:var(--gold)}
.links{margin:0;display:grid;gap:4px;font:400 clamp(18px,1.7vw,26px)/1.3 var(--serif)}
.links a{text-decoration:none;width:max-content;max-width:100%;border-bottom:1px solid transparent;transition:border-color .3s}
.links a:hover{border-bottom-color:var(--gold)}
.links span{color:var(--gold);font-family:var(--sans);font-size:.7em}
.legal{margin:0;font-size:13px;opacity:.7}
.legal a{margin-right:16px}
@media(min-width:860px){.foot{grid-template-columns:1fr auto}.legal{grid-column:1/-1}}
@media(prefers-reduced-motion:no-preference){
.title span{animation:in 1.2s cubic-bezier(.22,1,.36,1) both}.title .r{animation-delay:.12s}
.foot,.top{animation:fade 1.2s .5s both}
@keyframes in{from{opacity:0;transform:translateY(.25em)}}@keyframes fade{from{opacity:0}}}
.text{max-width:44em;padding:var(--g);padding-top:clamp(40px,8vw,110px)}
.text h1{margin:0 0 36px;font:300 clamp(44px,8vw,110px)/.95 var(--serif);letter-spacing:-.035em;text-transform:uppercase}
.text h2{margin:36px 0 8px;font:400 22px var(--serif)}
.text p{margin:0 0 12px}
.back{display:inline-block;margin:var(--g) var(--g) 0;text-decoration:none;font:400 18px var(--serif)}
"""

KOPF = """<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
{extra}<meta name="theme-color" content="#f3f1eb">
<link rel="icon" href="assets/f18-favicon.svg" type="image/svg+xml">
<link rel="preload" href="assets/fraunces-latin-full-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/inter-tight-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<style>{css}</style>
</head>
<body>
"""

START = """<div class="page">
  <header class="top">
    <img src="assets/f18-logo-dunkel.svg" alt="F18 Studio" width="84" height="81">
    <p>Die Kreativagentur<br>für Golfanlagen</p>
  </header>
  <main>
    <h1 class="title"><span class="t">Tradition</span><span class="r">Refreshed</span></h1>
  </main>
  <footer class="foot">
    <p class="big">Unsere neue Website ist gerade auf der Runde. <b>Sie kommt bald ins Clubhaus.</b> Bis dahin erreichen Sie uns direkt.</p>
    <p class="links"><a href="mailto:hallo@f18studio.de">hallo@f18studio.de <span aria-hidden="true">↘</span></a><a href="tel:+491736603356">+49 173 660 33 56 <span aria-hidden="true">↘</span></a></p>
    <p class="legal"><a href="impressum.html">Impressum</a><a href="datenschutz.html">Datenschutz</a>F18 Studio ist eine Marke der Dina &amp; Nico Koch GbR · Bad Gandersheim</p>
  </footer>
</div>
</body>
</html>
"""

IMPRESSUM = """<h2>Angaben gemäß § 5 DDG</h2>
<p>F18 Studio ist eine Marke der<br><strong>Dina &amp; Nico Koch GbR</strong><br>Hüttenberg 2<br>37581 Bad Gandersheim</p>
<h2>Vertreten durch</h2><p>Die Gesellschafter Dina Koch und Nico Koch</p>
<h2>Kontakt</h2><p>Telefon: <a href="tel:+491736603356">+49 173 6603356</a><br>E-Mail: <a href="mailto:hallo@f18studio.de">hallo@f18studio.de</a></p>
<h2>Umsatzsteuer</h2><p>Umsatzsteuer-Identifikationsnummer gemäß § 27 a Umsatzsteuergesetz: DE344358225</p>
<h2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2><p>Nico Koch, Anschrift wie oben</p>
<h2>Verbraucherstreitbeilegung</h2><p>Wir sind nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.</p>"""

DATENSCHUTZ = f"""<p>Kurz gesagt: Diese Website setzt keine Cookies, verwendet kein Tracking und bindet keine Inhalte von Drittanbietern ein. Schriften und Bilder liegen auf unserem eigenen Webspace.</p>
<h2>1. Verantwortlicher</h2><p>Dina &amp; Nico Koch GbR (F18 Studio), Hüttenberg 2, 37581 Bad Gandersheim, Telefon <a href="tel:+491736603356">+49 173 6603356</a>, E-Mail <a href="mailto:hallo@f18studio.de">hallo@f18studio.de</a></p>
<h2>2. Hosting und Server-Logfiles</h2><p>Diese Website liegt bei ALL-INKL.COM – Neue Medien Münnich, Inhaber René Münnich, Hauptstraße 68, 02742 Friedersdorf. Beim Aufruf verarbeitet der Server technisch notwendige Daten: IP-Adresse, Datum und Uhrzeit, aufgerufene Seite, Referrer-URL, Browser und Betriebssystem. Das ist nötig, um die Website auszuliefern und ihre Sicherheit zu gewährleisten (Art. 6 Abs. 1 lit. f DSGVO). Mit dem Anbieter besteht ein Vertrag zur Auftragsverarbeitung.</p>
<h2>3. Cookies und Tracking</h2><p>Wir setzen keine Cookies und verwenden keine Analyse- oder Marketing-Werkzeuge. Es werden keine Inhalte von Drittanbietern geladen.</p>
<h2>4. Kontakt per E-Mail und Telefon</h2><p>Wenn Sie uns schreiben oder anrufen, verarbeiten wir Ihre Angaben, um Ihre Anfrage zu beantworten (Art. 6 Abs. 1 lit. b DSGVO). Unsere E-Mails werden über Google Workspace (Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland) verarbeitet; mit Google besteht ein Vertrag zur Auftragsverarbeitung. Wir löschen Anfragen, wenn sie erledigt sind und keine gesetzlichen Aufbewahrungspflichten bestehen.</p>
<h2>5. Ihre Rechte</h2><p>Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch (Art. 15 bis 21 DSGVO). Eine Mail an <a href="mailto:hallo@f18studio.de">hallo@f18studio.de</a> genügt. Sie können sich außerdem bei einer Aufsichtsbehörde beschweren, zum Beispiel bei der Landesbeauftragten für den Datenschutz Niedersachsen, Prinzenstraße 5, 30159 Hannover.</p>
<h2>6. Stand</h2><p>{HEUTE}</p>"""


def kopf(title, desc, extra=""):
    return KOPF.format(title=title, desc=desc, extra=extra, css=CSS.strip().replace("\n", ""))


def unterseite(titel, inhalt):
    return (kopf(f"{titel} · F18 Studio", f"{titel} von F18 Studio.", '<meta name="robots" content="noindex">\n')
            + f'<a class="back" href="./">← F18 Studio</a>\n<main class="text">\n<h1>{titel}</h1>\n{inhalt}\n</main>\n</body>\n</html>\n')


OG = ('<link rel="canonical" href="https://f18studio.de/">\n<meta property="og:type" content="website">\n'
      '<meta property="og:title" content="F18 Studio · Tradition Refreshed">\n'
      '<meta property="og:description" content="Die Kreativagentur für Golfanlagen. Die neue Website kommt bald.">\n'
      '<meta property="og:url" content="https://f18studio.de/">\n')

(ROOT / "index.html").write_text(kopf("F18 Studio · Die Kreativagentur für Golfanlagen",
                                      "F18 Studio ist die Kreativagentur für Golfclubs, Golfanlagen und Golfhotels. Die neue Website kommt bald.", OG) + START)
(ROOT / "impressum.html").write_text(unterseite("Impressum", IMPRESSUM))
(ROOT / "datenschutz.html").write_text(unterseite("Datenschutz", DATENSCHUTZ))
(ROOT / "robots.txt").write_text("User-agent: *\nAllow: /\n")
print("gebaut")
