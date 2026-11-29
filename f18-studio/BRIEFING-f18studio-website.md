# Briefing: Website f18studio.de

Stand: 29.11.2026. Dieses Dokument enthält alles, was für den Bau der eigenen Website von F18 Studio nötig ist. Es kann komplett in einen neuen Chat kopiert werden.

---

## 1. Auftrag

Baue die Website **f18studio.de** für F18 Studio: eine schnelle, moderne, statische Website (HTML/CSS/JS, kein schweres CMS, keine Cookies, keine Drittanbieter), die Golfanlagen, Golfclubs und Golfhotels überzeugt, Anfragen bringt und F18 als Spezialisten für **Fotografie, Drohne, Film und Website für Golfanlagen** positioniert.

**Hauptziel der Seite:** Anfragen für einen kostenlosen Website-Check oder ein Erstgespräch.
**Nebenziel:** Vertrauen und Referenz, die man nach Pitches und Mailings verlinken kann.

---

## 2. Unternehmen und Rechtliches

| | |
|---|---|
| Marke | **F18 Studio** |
| Rechtsträger | **Dina & Nico Koch GbR** (gewerblich, Grafikdienstleistungen im Geschäftszweck) |
| Gesellschafter | Dina Koch, Nico Koch |
| Anschrift | Hüttenberg 2, 37581 Bad Gandersheim |
| Ansprechpartner | Nico Koch |
| Telefon | +49 173 6603356 |
| E-Mail | hallo@f18studio.de (Google Workspace) |
| Steuernummer | 35/232/31509 |
| USt-IdNr. | DE344358225 |
| Umsatzsteuer | regelbesteuert, 19 % (kein Kleinunternehmer) |
| Domain | f18studio.de (bei all-inkl, GbR-Vertrag). f18studio.com und f18-studio.de sind noch nicht registriert. |
| Hosting | Hostinger KVM 2 (VPS, Ubuntu, Docker + Caddy) oder all-inkl-Webspace |
| Schwester-Marke | DINA x NICO (dinaandnico.com): bestehende Fotografie der GbR |

**Impressum (Entwurf):**
> F18 Studio ist eine Marke der Dina & Nico Koch GbR · Hüttenberg 2 · 37581 Bad Gandersheim · Vertreten durch die Gesellschafter Dina Koch und Nico Koch · Telefon +49 173 6603356 · E-Mail hallo@f18studio.de · USt-IdNr. DE344358225 · Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV: Nico Koch, Anschrift wie oben.

Datenschutzerklärung: schlank, da keine Cookies, kein Tracking, keine eingebetteten Drittdienste. Hosting-Anbieter, Server-Logs, Kontaktaufnahme per E-Mail/Formular, Rechte der Betroffenen. Vor Livegang juristisch prüfen lassen.

---

## 3. Marke

### Name und Schreibweise
- **Im Text immer „F18 Studio“**: großes F, kein Schrägstrich, Leerzeichen vor „Studio“.
- Kleingeschrieben nur in Adressen: f18studio.de, hallo@f18studio.de, @f18studio.
- **Bedeutung:** F18 wie die Blende f/18, bei der vom Vordergrund bis zum Horizont alles scharf ist, und wie die 18 Löcher eines Golfplatzes. Der goldene Kreis um die 18 erinnert an eine Blendenöffnung und an das eingekreiste Birdie auf der Scorekarte.

### Logo
Wort-Bild-Marke: großes Serifen-„F“ (Fraunces ExtraBold), daneben hochgestellt die „18“ (Fraunces Regular) in einem handgezeichnet wirkenden goldenen Kreis, darunter „STUDIO“ (Inter Tight Medium, gesperrt, bündig von F bis 18).

Dateien im Repo `enkahqt/graphics`, Ordner `f18-studio/logo/`:
- `f18-logo-dunkel.svg`: für helle Hintergründe
- `f18-logo-hell.svg`: für dunkle Hintergründe
- `f18-bildmarke-dunkel.svg` / `f18-bildmarke-hell.svg`: eingekreiste 18 allein (Avatar, Wasserzeichen)
- `f18-favicon.svg`: Favicon (auf grünem Grund)
- `README.md`: Logo-Richtlinien

Offen: Der Kreis soll für die Reinzeichnung noch echt von Hand gezeichnet und vektorisiert werden. Die Marke ist noch nicht beim DPMA angemeldet (geplant: Wort-Bild-Marke, Klassen 35, 41, 42).

### Farben
| Name | Hex | Einsatz |
|---|---|---|
| F18-Grün | `#152621` | Hauptfarbe, dunkle Flächen, Text auf Hell |
| Creme | `#F3F1EB` | heller Hintergrund, Text auf Dunkel |
| Gold | `#B8975A` | Akzent (Logo-Kreis, Labels) |
| Gold hell | `#CDAE6E` | Akzent auf dunklem Grund / Beamer |
| Grün 2 | `#1D322B` | Karten auf dunklem Grund |
| Text weich (dunkel) | `#C3CDC7` | Fließtext auf Grün |
| Text weich (hell) | `#4A564F` | Fließtext auf Creme |

### Schriften (Google Fonts, OFL, selbst hosten)
- **Fraunces**: Überschriften (700–800), Akzentwörter kursiv (500, italic) in Gold
- **Inter Tight**: Fließtext, Labels, Navigation (400–700)
- TTF-Dateien liegen in `f18-studio/demo-generator/fonts/`; für die Website als WOFF2 einbinden.

### Gestaltungsprinzipien (aus dem Pitch-Deck übernommen)
- Große Fraunces-Überschriften mit einem kursiven, goldenen Akzentwort, z. B. „Bilder, die man *fühlt.*“, „Bereit für *2027.*“
- Kleine Labels in Inter Tight, Versalien, gesperrt, Gold („DER UNTERSCHIED“)
- Große Fotos über die ganze Fläche mit grünem Verlauf von links für Text
- Screenshots von Websites in Browser- und Handy-Rahmen
- Viel Weißraum, ruhig, hochwertig, golf- und naturnah
- Referenz für den Stil: das Pitch-Deck (Claude-Artifact, F18-Design) und das Logo-Übersichtsblatt `f18-studio/logo/f18-logo-uebersicht.png`

---

## 4. Positionierung

**Versprechen:** *Ein Auftritt, der Gäste und Mitglieder bringt. Website und Bilder aus einer Hand.*

**Kern der Marke (wichtig für Texte):** F18 ist **Golf-Fotograf und Filmer, der den ganzen Auftritt baut**, und keine Webagentur, die auch fotografiert. Fotografie, Drohne und Film sind das Premiumprodukt und das, was KI nicht ersetzen kann: echte Bilder vom echten Platz, mit den echten Menschen des Clubs. Die Website ist das Schaufenster dafür.

**Was F18 unterscheidet:**
1. Echte Fotos des eigenen Platzes, keine Bilddatenbank
2. Drohne und Film: Bahnen-Überflug, Platzfilm
3. Golf-Verständnis: Greenfee, Platzreife, Wettspiele, Vorstand, PC CADDIE/Albatros
4. Eine Person, die sich kümmert, keine zweite Agentur
5. Schnelle, schlanke Websites ohne Plugins, Cookies und Lizenzkosten
6. Eigenes Pflegewerkzeug (F18 Cockpit): Das Sekretariat ändert den Platzstatus am Handy in Sekunden

**Woran Kunden den Erfolg merken:** mehr Startzeit-Buchungen und Greenfee-Gäste, mehr Mitgliedschaftsanfragen, weniger Anrufe („Ist der Platz offen?“), ein Auftritt, auf den man stolz ist.

**Tonalität:** Sie-Form, klar, ruhig, selbstbewusst, golfnah, ohne Agentur-Floskeln und ohne Übertreibung. Kurze Sätze. Konkrete Nutzen statt Fachbegriffe.

---

## 5. Zielgruppen

**Kern:**
- **Betreiberanlagen** (GmbH/KG, ca. 180–200 in DE): entscheiden schnell, denken in Umsatz
- **Golfvereine** (e. V., ca. 520–550): Mitglieder halten und gewinnen, Ehrenamt entlasten
- **Golfhotels & Resorts** (ca. 100–200): Golfpakete, Events, zweisprachig, höchste Budgets

**Erweiterung (golfnah):** Golflehrer und Golfschulen, Indoor-Golf und Simulator-Lounges, Proshops und Fitting-Studios, Clubhaus-Gastronomie, Golfreise-Veranstalter, Firmen- und Charity-Turniere, Golfmarken und Start-ups, Golfimmobilien, Landesgolfverbände und Golfregionen.

---

## 6. Leistungen und Preise (Angebot 2027)

Quelle: `f18-studio/angebot/angebot-2027.md`. Alle Preise netto zzgl. 19 % USt.

**Empfehlung für die Website:** Auf der Website **„ab“-Preise** für die Pakete zeigen (schafft Vertrauen und filtert), Details im Gespräch. Fotopreise inklusive „Club-Lizenz“ (Nutzung auf allen eigenen Kanälen).

### Produktleiter
Website-Check (gratis) → Shooting → Website → Pflege

### Websites (inkl. Fotografie)
| Paket | Für | Fotos | Preis |
|---|---|---|---|
| Kompakt | Golflehrer, Indoor, kleine Vereine (bis 5 Seiten) | 2 Std. Porträt/Detail | 3.900 € |
| Club | Vereine, Anlagen (bis 10 Seiten, Platzstatus, Bahnen-Tour) | halber Tag | 6.900 € |
| **Club + Saison** ⭐ | Anlagen, Vereine mit Anspruch | ganzer Tag + Luftbilder | **7.900 €** |
| Resort | Golfhotels, große Anlagen (zweisprachig, Hotel/Events) | ganzer Tag + Folgetermin + Platzfilm | ab 9.900 € |

### Fotografie & Drohne (einzeln buchbar, inkl. Club-Lizenz)
| Leistung | Preis |
|---|---|
| Porträt & Team (2 Std.) | 890 € |
| Saison halber Tag | 1.490 € |
| Saison ganzer Tag | 2.490 € |
| Saison-Abo (2 Tage/Jahr, Frühling + Spätsommer) | 4.490 €/Jahr |
| Turnier & Event (halber Tag) | 1.290 € |
| Mannschaftsfotos bis 6 Teams / bis 15 Teams | 1.690 € / 2.900 € |
| Marken & Produkte (Tag) | ab 2.900 € + Werbelizenz |
| Luftbilder als Zusatz / einzeln | 690 € / 1.190 € |
| Bahnen-Überflug (alle 18 Löcher, Foto + Clip je Bahn) | 2.900 € |
| Platzfilm (60–90 Sek.) | ab 3.900 € |

Drohne: Flüge nach EU-Drohnenverordnung mit Kenntnisnachweis und Haftpflicht, nur mit Zustimmung des Betreibers und nicht über Spielern.

### Pflege (Abo, 12 Monate)
| Paket | Inhalt | Preis |
|---|---|---|
| Pflege | Hosting, Sicherheit, Änderungen bis 1 Std./Monat, Saisonstart-Check | 149 €/Monat |
| Pflege Plus | bis 3 Std./Monat + 4 Grafiken/Monat + Jahresgespräch | 299 €/Monat |

### Zusatzleistungen
Grafik-Vorlagensystem im Club-Look 1.490 € · Turnierkalender 390 € · Zusatzseite 450 € · zweite Sprache 180 €/Seite · ausführlicher Website-Check 290 € (bei Auftrag angerechnet) · Arbeit nach Aufwand 95 €/Std.

---

## 7. Referenzen und Material

**Bitte nichts als Referenz darstellen, was nicht freigegeben ist.**

| Projekt | Status | Verwendung auf der Website |
|---|---|---|
| Golfclub Rittergut Rothenberger Haus (Duderstadt/Herzberg) | Website-Entwurf fertig, Pitch am 30.11.2026, **noch kein Auftrag** | erst nach Zusage und Freigabe als Fallstudie; bis dahin höchstens anonymisiert („Golfclub im Harz“) oder gar nicht |
| Golf Club Hardenberg | Mannschaftsfotos 2027 als Freundschaftsdienst, kein bezahlter Auftrag | Bilder nur mit Freigabe des Clubs zeigen, nicht als Kunde darstellen |
| DINA x NICO Fotografie | bestehende Arbeiten der GbR | Auswahl golfnaher bzw. passender Bilder als Fotografie-Beleg |

**Vorhandenes Bildmaterial im Repo** (nur Platzhalter, Rechte liegen beim Club Rothenberger Haus, für f18studio.de nicht ohne Freigabe verwenden): `golf-duderstadt/assets/img/*`.

**Screenshots** des Website-Entwurfs (für eine spätere Fallstudie): `f18-studio/pitch-duderstadt/screens-v2/`.

**Benötigt vom Nutzer:** 10–20 eigene starke Golf-, Landschafts-, Porträt- und Luftbilder, ein Porträt von Nico (und ggf. Dina), optional Drohnen-Clips.

---

## 8. Seitenstruktur (Vorschlag)

One-Pager mit Ankern plus Unterseiten für Rechtliches. Optional später eigene Unterseiten pro Leistung (SEO).

1. **Hero:** großes Golffoto/Luftbild, Überschrift z. B. „Ihr Platz. In seinem *besten Licht.*“ oder „Bilder und Websites für *Golfanlagen.*“, Unterzeile: Versprechen. Buttons: „Kostenlosen Website-Check anfragen“ · „Leistungen ansehen“.
2. **Der Unterschied:** „Golf-Fotograf, der den ganzen Auftritt baut.“ Drei bis vier Punkte: echte Bilder, Drohne & Film, Golf-Verständnis, ein Ansprechpartner.
3. **Leistungen:** drei Säulen: **Fotografie & Drohne** · **Websites** · **Pflege & Cockpit**, jeweils mit „ab“-Preis und Link.
4. **Pakete:** Kompakt / Club / Club + Saison (empfohlen) / Resort.
5. **So arbeiten wir:** Check → Gespräch → Konzept & Shooting → Livegang → Pflege. Typischer Zeitrahmen 6–8 Wochen.
6. **Cockpit:** „Ihr Sekretariat ändert den Platzstatus in zehn Sekunden, am Handy.“ Screenshot aus `f18-studio/cockpit/docs/screenshots/`.
7. **Arbeiten/Referenzen:** Bildergalerie (eigene Fotos), später Fallstudien.
8. **Über uns:** Nico (Fotograf, Designer, Golfer) und die GbR, Herkunft Südniedersachsen/Harz, bundesweit tätig. Die F18-Geschichte (Blende f/18 + 18 Löcher).
9. **FAQ:** Kosten? Dauer? Was muss der Club liefern? Wer pflegt die Seite? Datenschutz? Drohne erlaubt? Bundesweit?
10. **Kontakt / CTA:** „Kostenloser Website-Check: Wir sehen uns Ihren Auftritt als Gast an und schicken Ihnen eine Seite mit konkreten Verbesserungen.“ Formular (Name, Club, Website, E-Mail, Telefon optional, Nachricht) oder einfach mailto + Telefon. Kein Formular-Dienst von Drittanbietern.
11. **Footer:** Logo, Kontakt, Impressum, Datenschutz, „F18 Studio ist eine Marke der Dina & Nico Koch GbR“.

---

## 9. Technische Anforderungen

- Statisches HTML/CSS/JS, kein Framework-Zwang. Wenn ein Generator, dann einfach (z. B. ein Python-Build wie bei `golf-duderstadt/`).
- **Keine Cookies, kein Tracking, keine Google Fonts von Google, keine eingebetteten Karten/Videos von Drittanbietern** (Schriften selbst hosten, Videos selbst hosten).
- Sehr schnell: Bilder als WebP/AVIF mit `srcset`, lazy loading, Ziel Lighthouse ≥ 95.
- Mobil zuerst, Aktionsleiste auf dem Handy (Anrufen · E-Mail · Check anfragen).
- Barrierearm: Kontraste, Fokuszustände, Alt-Texte, semantisches HTML.
- SEO: sprechende Titel und Beschreibungen, strukturierte Daten (`LocalBusiness`/`ProfessionalService`, Kontakt), Open-Graph-Bild, `sitemap.xml`, `robots.txt`.
- Kontaktformular: entweder `mailto:` oder ein kleines eigenes Formular-Backend auf dem VPS (kein Drittanbieter). Spam-Schutz per Honeypot.
- Hosting: Hostinger KVM 2 mit Docker + Caddy (automatisches HTTPS), siehe `f18-studio/cockpit/README.md` und `f18-studio/cockpit/deploy/Caddyfile`. Alternativ all-inkl-Webspace.
- Repo: `enkahqt/graphics`, Branch `claude/peaceful-archimedes-v7rrql`; Vorschlag Ordner `f18-studio/website/`.

**SEO-Begriffe:** Golffotograf, Golfplatz Fotografie, Drohnenaufnahmen Golfplatz, Website für Golfclub, Golfclub Website erstellen, Golfanlage Marketing, Mannschaftsfotos Golf, Platzfilm Golf, Golfhotel Fotografie.

---

## 10. Weitere Bausteine im Repo (zur Orientierung)

| Ordner | Inhalt |
|---|---|
| `f18-studio/logo/` | Logo-Dateien und Richtlinien |
| `f18-studio/angebot/angebot-2027.md` | vollständiges Angebot 2027 inkl. Zielgruppen, Planung |
| `f18-studio/vorlagen/` | Angebotsvorlage als .docx (für Google Docs) |
| `f18-studio/pitch-duderstadt/` | Pitch-Material, Angebot, Leitfaden, Screenshots |
| `f18-studio/demo-generator/` | Generator für Club-Demos (liest Logo/Farben/Bilder aus Club-Websites) |
| `f18-studio/cockpit/` | F18 Cockpit (Pflegewerkzeug für Club-Websites) |
| `golf-duderstadt/`, `golf-duderstadt-v2/` | Website-Entwürfe für den Golfclub Rittergut Rothenberger Haus (nicht öffentlich als Referenz verwenden, bis freigegeben) |

---

## 11. Offene Punkte für die Website

- Eigene Bilder von Nico für Hero, Galerie, Über-uns
- Entscheidung: Preise auf der Website als „ab“-Preise (empfohlen) oder nur auf Anfrage
- Referenzen: erst nach Freigabe (Duderstadt nach Zusage, Hardenberg nur Bilder mit Erlaubnis)
- Impressum und Datenschutz juristisch prüfen
- Hosting-Entscheidung: VPS (zusammen mit Cockpit) oder all-inkl
- Optional: Social-Media-Profile @f18studio (Instagram, LinkedIn) anlegen und verlinken
