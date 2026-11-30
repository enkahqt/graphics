"""Erzeugt impressum.html und datenschutz.html (gleicher Kopf und Fuß wie die Startseite)."""
import datetime as dt
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HEUTE = dt.date.today().strftime("%d.%m.%Y")

SEITEN = {
    "impressum": ("Impressum", """
<h2>Angaben gemäß § 5 DDG</h2>
<p>F18 Studio ist eine Marke der<br><strong>Dina &amp; Nico Koch GbR</strong><br>Hüttenberg 2<br>37581 Bad Gandersheim</p>
<h2>Vertreten durch</h2><p>Die Gesellschafter Dina Koch und Nico Koch</p>
<h2>Kontakt</h2><p>Telefon: <a href="tel:+491736603356">+49 173 6603356</a><br>E-Mail: <a href="mailto:hallo@f18studio.de">hallo@f18studio.de</a></p>
<h2>Umsatzsteuer</h2><p>Umsatzsteuer-Identifikationsnummer gemäß § 27 a Umsatzsteuergesetz: DE344358225</p>
<h2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2><p>Nico Koch, Anschrift wie oben</p>
<h2>Verbraucherstreitbeilegung</h2><p>Wir sind nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.</p>
"""),
    "datenschutz": ("Datenschutz", f"""
<p>Kurz gesagt: Diese Website setzt keine Cookies, verwendet kein Tracking und bindet keine Inhalte von Drittanbietern ein. Schriften und Bilder liegen auf unserem eigenen Server.</p>
<h2>1. Verantwortlicher</h2><p>Dina &amp; Nico Koch GbR (F18 Studio), Hüttenberg 2, 37581 Bad Gandersheim, Telefon <a href="tel:+491736603356">+49 173 6603356</a>, E-Mail <a href="mailto:hallo@f18studio.de">hallo@f18studio.de</a></p>
<h2>2. Hosting und Server-Logfiles</h2><p>Diese Website wird bei [Hosting-Anbieter, Anschrift] gehostet. Beim Aufruf verarbeitet der Server technisch notwendige Daten: IP-Adresse, Datum und Uhrzeit, aufgerufene Seite, Referrer-URL, Browser und Betriebssystem (Art. 6 Abs. 1 lit. f DSGVO). Die Logfiles werden nach spätestens [14] Tagen gelöscht. Mit dem Anbieter besteht ein Vertrag zur Auftragsverarbeitung.</p>
<h2>3. Cookies und Tracking</h2><p>Wir setzen keine Cookies und verwenden keine Analyse- oder Marketing-Werkzeuge. Es werden keine Inhalte von Drittanbietern geladen.</p>
<h2>4. Kontakt</h2><p>Wenn Sie uns schreiben oder anrufen, verarbeiten wir Ihre Angaben, um Ihre Anfrage zu beantworten (Art. 6 Abs. 1 lit. b DSGVO). Das Anfrageformular überträgt selbst keine Daten: Es öffnet Ihr E-Mail-Programm mit einer vorbereiteten Nachricht. Unsere E-Mails werden über Google Workspace (Google Ireland Limited, Dublin) verarbeitet; mit Google besteht ein Vertrag zur Auftragsverarbeitung.</p>
<h2>5. Ihre Rechte</h2><p>Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch (Art. 15 bis 21 DSGVO). Eine Mail an <a href="mailto:hallo@f18studio.de">hallo@f18studio.de</a> genügt. Sie können sich außerdem bei einer Aufsichtsbehörde beschweren, zum Beispiel bei der Landesbeauftragten für den Datenschutz Niedersachsen, Prinzenstraße 5, 30159 Hannover.</p>
<h2>6. Stand</h2><p>{HEUTE}. Entwurf, vor Livegang juristisch prüfen lassen.</p>
"""),
}

for slug, (titel, inhalt) in SEITEN.items():
    (ROOT / f"{slug}.html").write_text(f"""<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{titel} · F18 Studio</title>
<meta name="robots" content="noindex">
<link rel="icon" href="assets/img/f18-favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
<header class="top top--solid">
  <a class="top__logo" href="index.html" aria-label="F18 Studio, zur Startseite"><img src="assets/img/f18-logo-dunkel.svg" alt="F18 Studio" width="60" height="58"></a>
  <nav class="top__nav" aria-label="Hauptnavigation"><a href="index.html">Startseite</a><a href="index.html#kontakt">Website-Check <span aria-hidden="true">↘</span></a></nav>
</header>
<main class="legal">
<h1>{titel}</h1>
{inhalt.strip()}
</main>
<footer class="foot">
  <div class="foot__row">
    <p>F18 Studio ist eine Marke der Dina &amp; Nico Koch GbR<br>Hüttenberg 2 · 37581 Bad Gandersheim</p>
    <p><a href="impressum.html">Impressum</a><a href="datenschutz.html">Datenschutz</a></p>
    <p>Ohne Cookies. Ohne Tracking.</p>
  </div>
</footer>
</body>
</html>
""")
    print(" ", slug)

(ROOT / "robots.txt").write_text("User-agent: *\nAllow: /\n\nSitemap: https://f18studio.de/sitemap.xml\n")
(ROOT / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://f18studio.de/</loc><lastmod>{dt.date.today()}</lastmod></url>\n</urlset>\n')
