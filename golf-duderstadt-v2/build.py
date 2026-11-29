#!/usr/bin/env python3
"""Baut die Seiten: src/<name>.html (nur Inhalt) + gemeinsamer Kopf/Fuß -> <name>.html
Aufruf:  python3 build.py
Erste Zeile jeder Quelldatei:  <!--meta Titel | Beschreibung | schluessel -->
"""
import pathlib
import re

ROOT = pathlib.Path(__file__).parent
BOOK = "https://rothenberger.albatros9.net/a9online/#/"
ROUTE = "https://www.google.com/maps/dir/?api=1&destination=Rothenbergerhaus+1,+37412+Herzberg+am+Harz"
LOGO = "https://www.golf-duderstadt.de/wp-content/uploads/2025/03/golfclub-logo-230x230px.png"

NAV = [
    ("golfplatz", "golfplatz.html", "Platz"),
    ("greenfee", "greenfee.html", "Greenfee"),
    ("golf-lernen", "golf-lernen.html", "Golf lernen"),
    ("club", "club.html", "Club"),
    ("restaurant", "restaurant.html", "Restaurant"),
    ("kontakt", "kontakt.html", "Kontakt"),
]

# Bahnbeschreibungen (Par nur dort, wo es die bisherige Seite nennt)
HOLES = [
    (1, 4, "Auf diesem recht leichten Par 4 beginnt die Runde mit einem Drive in eine breite Senke. Das bergauf liegende Grün wird durch einen kleinen, fast nicht sichtbaren Bunker rechts verteidigt. Wer zu weit hinten im Grün liegt, hat mit unangenehmen Bergabputts zu kämpfen."),
    (2, None, "Vom erhöhten Abschlag über die Penalty Area zum Grün beeinflusst der Wind die Schlägerwahl. Bleibt man zu kurz, muss die Welle im Grün überwunden werden. Die Bunker auf beiden Seiten nehmen gerne Bälle auf."),
    (3, 5, "Nach dem möglichst langen und geraden Drive auf den stark nach links hängenden Fairway und einem beherzten zweiten Schlag über die Ecke dieses linken Doglegs geht es steil bergauf zum Grün. Links lauern zwei unsichtbare Bunker. Longhittern bietet dieses Par 5 eine Eagle-Chance."),
    (4, 4, "Dieses gerade Par 4 wirkt harmloser, als es ist. Ein Drive mit leichtem Hook bringt schon die Fairwaybunker ins Spiel. Die Bahn läuft mehr bergauf, als es scheint. Das große Grün hat einige Wellen und hängt nach vorn."),
    (5, 4, "Dieses lange Par-4-Dogleg verlangt einen weiten, geraden Drive, um beim zweiten Schlag die Fahne anvisieren zu können. Links droht die Auslinie, rechts dichtes Rough. Wer den rechten Grünbunker überwindet, hat ein großes, ebenes Grün zum Putten."),
    (6, 4, "Dieses kurze, gerade Par 4 verlangt weniger Länge als exaktes Spiel. Schon der Drive kann in der Penalty Area rechts landen. Das Wasser nimmt die ganze rechte Seite des Grüns ein, links wartet ein Bunker."),
    (7, 3, "Der spektakuläre Abschlag über die Senke dieses recht langen Par 3 bleibt oft zu kurz. Tiefes Rough auf beiden Seiten und zwei große Grünbunker machen es nicht einfacher. Das Grün auf zwei Ebenen erfordert exakte Puttgeschwindigkeit."),
    (8, None, "Weitschlagende können abkürzen: Ziel auf den Bunker und Vollgas. Sonst geradeaus in die Mitte des Fairways abschlagen. Beim zweiten Schlag auf die Penalty Area achtgeben."),
    (9, 5, "Bergab in Richtung Clubhaus kann der Longhitter mit zwei exakten Schlägen das Grün dieses Par 5 erreichen. Der große Bunker nimmt alle auf, die zu weit rechts landen. Das Grün ist breit, aber nicht tief."),
    (10, None, "Ein guter Drive entlang der Auslinie hinauf auf den Fairwayhügel. Nur mit einem gut platzierten zweiten Schlag erreicht man das auf einem vom Rough umrankten Plateau gelegene Grün. Zu kurze Schläge nimmt der vorgelagerte Bunker auf."),
    (11, 5, "Für die Herren das längste Par 5 auf dem Platz. Der runde Fairwayrücken verzeiht Richtungsabweichungen nur sehr bedingt. Zwei große Bunker bewachen das stark hängende Grün. Wer hier Par spielen will, braucht lange, fehlerfreie Schläge."),
    (12, 3, "Dieses kurze Par 3 bergauf ist als einfachstes Loch auf dem Platz auch nicht ohne Tücken. Das Grün ist groß und leicht hügelig."),
    (13, None, "Der blinde Abschlag über den Hügel führt bei entsprechender Länge in eine Senke, von der bergauf das Grün gut anzuspielen ist. Viel Rough rechts und links bestraft Richtungsfehler. Das Grün hängt stark nach vorn."),
    (14, 4, "Ein langes, gerades Par 4. Wer gut abschlägt, erreicht die Hügelkuppe. Links droht der Wald mit der Ausgrenze. Dann noch 200 m bergab zum Grün. Das Grün ist schmal und hängt nach rechts."),
    (15, 4, "Nach einem guten Abschlag ist der Weg zum Grün auf diesem Par 4 nicht mehr weit. Ein Hook wird mit großen Bunkern bestraft. Der zweite Schlag muss das kleine Grün exakt erreichen."),
    (16, 5, "Das spektakulärste Loch auf dem Platz. Vom erhöhten Abschlag über die erste Penalty Area, dann zielgenau in den schmalen Durchgang zwischen zwei weiteren. Von dort ist das zweistufige Grün mit einem guten dritten Schlag zu erreichen. Ein tolles Par 5."),
    (17, 3, "Das letzte Par 3 ist lang und feucht. Wer das Grün erreichen will, muss lang und gerade über das Wasser am Wald entlang spielen. Rechts liegt ein großer Bunker, kurz dahinter das Aus. Hier überqueren Sie die ehemalige innerdeutsche Grenze."),
    (18, 4, "Nach einem Abschlag, der links vom Wald und rechts vom Wasser bedroht ist, kommt über den Fairway dieses langen Par 4 das Clubhaus in Sicht. Zwischen linker Ausgrenze und dem letzten Teich liegt das wellige Grün."),
]

MEISTER = [
    ("2026", "Inge Weber", "Falk Hartdegen", "Edeltraud Rohde", "Achim Borchardt", "Anna Lüder", "–"),
    ("2025", "Simona Lüder", "Finn Albertsmeyer", "Ute Groth", "Achim Borchardt", "Frieda Hecht", "David Lüder"),
    ("2024", "Ute Groth", "Finn Albertsmeyer", "Ute Groth", "Christian Bosold", "Anna Lüder", "David Lüder"),
    ("2023", "Linda Beuermann", "Finn Albertsmeyer", "Andrea Münch", "Uwe Groth", "–", "Amadeus Taubner"),
    ("2022", "Simona Lüder", "Benno Hoffmann", "Christina Meng", "Guido Lang", "–", "Amadeus Taubner"),
    ("2021", "Christhilde Klümper", "Benno Hoffmann", "Christhilde Klümper", "Uwe Groth", "–", "Finn Albertsmeyer"),
    ("2020", "Inge Weber", "Guido Lang", "Inge Weber", "Guido Lang", "–", "Finn Albertsmeyer"),
]


def holes_html(lo, hi):
    out = []
    for n, par, text in HOLES:
        if lo <= n <= hi:
            par_html = f'<span class="holecard__par">Par {par}</span>' if par else ""
            hot = " holecard--hot" if n == 17 else ""
            out.append(
                f'<article class="holecard{hot}" id="loch-{n}"><div class="holecard__top">'
                f'<span class="holecard__n">{n:02d}</span>{par_html}</div><p>{text}</p></article>'
            )
    return "\n".join(out)


def meister_html():
    head = "<tr>" + "".join(f'<th scope="col">{h}</th>' for h in
                            ["Jahr", "Damen", "Herren", "Seniorinnen", "Senioren", "Jugend (w)", "Jugend (m)"]) + "</tr>"
    rows = "".join("<tr>" + f'<th scope="row">{r[0]}</th>' + "".join(f"<td>{c}</td>" for c in r[1:]) + "</tr>" for r in MEISTER)
    return f'<table class="tbl"><thead>{head}</thead><tbody>{rows}</tbody></table>'


def nav_html(active):
    links = ""
    for key, href, label in NAV:
        cur = ' class="is-active" aria-current="page"' if key == active else ""
        links += f'<a href="{href}"{cur}>{label}</a>'
    return f"""<header class="nav" id="navbar">
  <a href="index.html" class="nav__brand" aria-label="Zur Startseite">
    <img src="{LOGO}" alt="" width="36" height="36">
    <span>Rothenberger Haus</span>
  </a>
  <nav class="nav__links" id="nav" aria-label="Hauptnavigation">
    {links}
    <a class="nav__login" href="{BOOK}" target="_blank" rel="noopener">Mitglieder-Login ↗</a>
  </nav>
  <a href="index.html#heute" class="nav__live" title="Zum Platzstatus">
    <i class="dot dot--warn" id="sb-dot"></i><span id="sb-text">Platzstatus</span>
  </a>
  <a class="btn btn--lime nav__cta" href="{BOOK}" target="_blank" rel="noopener">Startzeit buchen</a>
  <button class="burger" id="burger" aria-label="Menü öffnen" aria-expanded="false" aria-controls="nav"><span></span><span></span></button>
</header>"""


FOOTER = f"""<footer class="footer" id="kontakt">
  <div class="wrap">
    <div class="footer__cta" data-reveal>
      <h2>Bis bald auf<br>dem Rothenberg.</h2>
      <div class="btnrow">
        <a class="btn btn--lime btn--lg" href="{BOOK}" target="_blank" rel="noopener">Startzeit buchen <span class="arr">↗</span></a>
        <a class="btn btn--glass btn--lg" href="{ROUTE}" target="_blank" rel="noopener">Route planen</a>
      </div>
    </div>
    <div class="footer__grid" data-reveal>
      <div>
        <p class="tile__label">Fürs Navi</p>
        <p>Rothenbergerhaus 1<br>37412 Herzberg am Harz</p>
        <p class="footer__small">Post: Rittergut Rothenberger Haus, 37115 Duderstadt</p>
      </div>
      <div>
        <p class="tile__label">Kontakt</p>
        <p><a href="tel:+4955298992">05529 8992</a><br><a href="mailto:info@golf-duderstadt.de">info@golf-duderstadt.de</a></p>
      </div>
      <div>
        <p class="tile__label">Öffnungszeiten</p>
        <dl>
          <dt>Platz &amp; Range</dt><dd>Sonnenauf- bis -untergang</dd>
          <dt>Proshop &amp; Büro</dt><dd>Di – So, 10:30 – 18 Uhr</dd>
          <dt>Restaurant</dt><dd>Di – So, 12 – 18 Uhr</dd>
        </dl>
      </div>
    </div>
    <p class="footer__mark" aria-hidden="true">Rothenberg</p>
    <div class="footer__legal">
      <p>© 2026 Golfclub Rittergut Rothenberger Haus e.V.</p>
      <nav aria-label="Rechtliches">
        <a href="kontakt.html">Kontakt</a>
        <a href="https://www.golf-duderstadt.de/impressum/">Impressum</a>
        <a href="https://www.golf-duderstadt.de/datenschutzerklaerung/">Datenschutz</a>
        <a href="club.html#turniere">Wettspielkalender</a>
      </nav>
    </div>
  </div>
</footer>

<div class="dock">
  <a href="tel:+4955298992">Anrufen</a>
  <a href="{ROUTE}" target="_blank" rel="noopener">Route</a>
  <a class="dock__main" href="{BOOK}" target="_blank" rel="noopener">Startzeit buchen</a>
</div>"""


def page(title, desc, key, body):
    return f"""<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#0a120d">
<script>document.documentElement.classList.add("js");</script>
<link rel="stylesheet" href="styles.css">
</head>
<body class="page-{key}">

{nav_html(key)}

<main id="top">
{body}</main>

{FOOTER}

<script src="status.js"></script>
<script src="main.js"></script>
</body>
</html>
"""


def main():
    for src in sorted((ROOT / "src").glob("*.html")):
        text = src.read_text(encoding="utf-8")
        first, _, body = text.partition("\n")
        if not first.startswith("<!--meta "):
            raise SystemExit(f"{src.name}: Meta-Zeile fehlt")
        parts = first[len("<!--meta "):-len(" -->")].split(" | ")
        title, desc, key = " | ".join(parts[:-2]), parts[-2], parts[-1]
        body = (body.replace("{{HOLES_FRONT}}", holes_html(1, 9))
                    .replace("{{HOLES_BACK}}", holes_html(10, 18))
                    .replace("{{MEISTER}}", meister_html())
                    .replace("{{BOOK}}", BOOK).replace("{{ROUTE}}", ROUTE))
        (ROOT / src.name).write_text(page(title, desc, key, body), encoding="utf-8")
        print("gebaut:", src.name)


if __name__ == "__main__":
    main()
