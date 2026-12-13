# F18 HQ – Installation auf Hostinger (hq.f18studio.de)

CRM und Projektplanung für F18 Studio. Läuft mit PHP 8.1+ und SQLite, ohne weitere Installation.
Alle Schriften und Bibliotheken liegen auf dem eigenen Server (keine Google-Fonts-Abfragen).

## Inhalt

| Datei | Zweck |
|---|---|
| `index.php` | Einrichtung, Anmeldung, liefert die App aus |
| `api.php` | Speichern und Abgleich der Daten (nur angemeldet) |
| `lib.php`, `config.php` | Funktionen und Einstellungen (von außen gesperrt) |
| `app.html` | die Oberfläche |
| `assets/` | Schrift, Logo, React, Abgleich (`sync.js`) |
| `data/` | Datenbank `hq.sqlite`, Sitzungen (von außen gesperrt) |

## Installation auf Hostinger-Webhosting (hPanel)

1. **Subdomain anlegen:** hPanel → Websites → f18studio.de → Domains → Subdomains → `hq` eintragen.
   Als Ordner den Vorschlag übernehmen (meist `public_html/hq`).
   Liegt die DNS von f18studio.de nicht bei Hostinger, beim DNS-Anbieter einen A-Eintrag `hq` auf die IP des Hostinger-Pakets setzen (steht im hPanel unter „Details“).
2. **SSL aktivieren:** hPanel → Sicherheit → SSL → Zertifikat für `hq.f18studio.de` installieren (kostenlos, dauert wenige Minuten).
3. **PHP-Version prüfen:** hPanel → Erweitert → PHP-Konfiguration → 8.1 oder neuer.
4. **Dateien hochladen:** hPanel → Dateimanager → Ordner der Subdomain öffnen → `F18-HQ-Server.zip` hochladen → rechte Maustaste → Entpacken.
   Danach liegen `index.php`, `config.php` usw. direkt in diesem Ordner.
5. **Einrichtungs-Code setzen:** `config.php` im Dateimanager öffnen und `BITTE-AENDERN` durch ein eigenes Wort ersetzen (mindestens 8 Zeichen). Speichern.
6. **Einrichten:** https://hq.f18studio.de aufrufen → Code eingeben, Name, E-Mail und Passwort für den ersten Zugang (Admin) festlegen. Weitere Personen lädt ein Admin danach in der App unter **Team** ein.
   Die mitgelieferte `data/import.json` (alle Clubs, Projekte, Aufgaben) wird dabei automatisch übernommen und danach in `import.json.importiert` umbenannt.
7. **Prüfen:** https://hq.f18studio.de/data/hq.sqlite muss „403 Forbidden“ zeigen. Danach `data/import.json.importiert` im Dateimanager löschen.

### Optional: Daten außerhalb von public_html

Noch sicherer ist die Datenbank außerhalb des Web-Ordners:
Ordner `hq-daten` neben `public_html` anlegen, `import.json` dort hineinlegen und in `config.php` den Pfad eintragen,
z. B. `'DATEN_ORDNER' => '/home/u123456789/domains/f18studio.de/hq-daten'` (den genauen Pfad zeigt der Dateimanager oben an).

## Sicherung

- In der App unten links auf **Sicherung** klicken: lädt alle Daten als JSON herunter.
- Zusätzlich macht Hostinger automatische Backups (hPanel → Dateien → Backups).
- Wiederherstellen: Datei als `import.json` in den Daten-Ordner legen, `hq.sqlite` löschen, Seite aufrufen und neu einrichten.

## Benutzer

- Anmeldung mit **E-Mail und Passwort**. Beliebig viele Benutzer, Rollen **Admin** (verwaltet das Team) und **Mitglied**.
- Admins laden unter **Team** neue Personen ein (Name, E-Mail, Startpasswort). Beim ersten Anmelden legt die Person ein eigenes Passwort fest.
- **Passwort vergessen:** Ein Admin setzt es unter Team → ⋯ → „Passwort zurücksetzen“ zurück.
- Ältere Zugänge ohne E-Mail melden sich einmalig mit ihrem Kurznamen (z. B. `nico`) an und hinterlegen dann im Profil ihre E-Mail.
- Notfall (kein Admin kommt mehr hinein): Sicherung ziehen, in `hq.sqlite` die Tabelle `users` leeren – dann erscheint wieder die Einrichtung, die Daten bleiben erhalten.

## Auf einem VPS (nginx + PHP-FPM)

```
server {
  server_name hq.f18studio.de;
  root /var/www/hq;
  index index.php;
  location ~ ^/(data/|config\.php|lib\.php|app\.html|README\.md) { deny all; }
  location ~ \.php$ { include snippets/fastcgi-php.conf; fastcgi_pass unix:/run/php/php8.3-fpm.sock; }
}
```
Pakete: `php-fpm php-sqlite3`. SSL: `certbot --nginx -d hq.f18studio.de`. Der Ordner `data/` muss für den PHP-Benutzer (meist `www-data`) beschreibbar sein.

## Technik in Kürze

- Daten liegen als JSON-Dokumente in SQLite (`docs`: Sammlung, ID, Inhalt, Revision).
- Die App fragt alle 4 Sekunden nach Änderungen; Dina und Nico sehen Änderungen des anderen also fast sofort.
- Anmeldung mit Sitzungs-Cookie (HttpOnly, SameSite), Passwörter als bcrypt-Hash, Sperre nach 8 Fehlversuchen für 15 Minuten, Schreibzugriffe mit Token gegen fremde Seiten geschützt.

## Rechnungen, GoBD und E-Rechnung

- **Festschreibung:** „Rechnung stellen“ vergibt serverseitig die fortlaufende Nummer, friert Inhalt und Firmendaten ein, erzeugt das PDF mit eingebetteter **ZUGFeRD/Factur-X-Datei (EN 16931, PDF/A-3)** und legt beides mit SHA-256-Prüfsumme im Archiv ab. Danach ist die Rechnung gesperrt; Korrektur nur per **Stornorechnung**.
- **Gesendete Angebote** und **Zahlungserinnerungen** werden ebenfalls als PDF archiviert.
- **Änderungsprotokoll** (`audit`) und **Archiv** (`archiv`) sind per Datenbank-Trigger gegen Ändern und Löschen geschützt.
- **Exporte:** Finanzen → Archiv: Rechnungsausgangsbuch (CSV) und Archiv-Export (TAR mit PDFs, XMLs, Index, Protokoll) für Steuerberater und Aufbewahrung.
- **Bibliotheken:** `dompdf/dompdf` (PDF) und `horstoeko/zugferd` (E-Rechnung) werden per Composer installiert (`composer install --no-dev`); auf dem VPS erledigt das der Dienst `deps` in `deploy/docker-compose.yml`.
- **Verfahrensdokumentation:** Entwurf in `VERFAHRENSDOKUMENTATION.md`.

## Arbeitsplatz: Posteingang, Kalender, Dateien (Google)

Das HQ bindet das unter Einstellungen verbundene Google-Konto direkt ein (Code: `gwork.php` auf dem Server, `assets/gwork.js` in der Oberfläche, angedockt über `window.HQX` in `app.html`).

- **Posteingang** (`#mail`): Gmail lesen, antworten (im selben Verlauf), neue E-Mails, archivieren, Papierkorb, ungelesen. Mails werden über Absenderadresse oder Domain automatisch dem Club zugeordnet; „Club zuordnen“ merkt sich weitere Adressen am Club (`mailAdressen`). Aus einer Mail entsteht per Klick eine Aufgabe; Anhänge lassen sich in den Drive-Ordner des Clubs ablegen. HTML-Mails laufen in einem abgeschotteten Rahmen ohne Skripte, externe Bilder erst nach Klick. Tastatur: `j`/`k` blättern, `Enter` öffnen, `e` archivieren, `r` antworten, `a` allen antworten, `c` neue Mail, `/` suchen, `#` Papierkorb.
- **Kalender** (`#kalender`): Termine aller sichtbaren Google-Kalender, Termin anlegen (optional mit Club und Gästen; der Club wird im Termin verlinkt und im Club-Verlauf notiert).
- **Dateien** (`#dateien`): Drive-Ordner ab dem Hauptordner, Suche (Name und Inhalt), zuletzt bearbeitet, neue Google Docs/Tabellen/Präsentationen/Formulare, Hochladen per Klick oder Ziehen (direkt vom Browser zu Google). Google-Dateien öffnen sich im HQ (`#datei-…`); dafür muss der Browser bei Google angemeldet sein, sonst „In Google öffnen“.
- **Club-Seite**: Karten „E-Mails“ und „Termine“, Drive-Dateien öffnen sich im HQ.

Nach dem Update braucht das HQ zusätzliche Google-Berechtigungen (`gmail.modify`, `calendar`): einmal unter Einstellungen → Google Workspace **Neu verbinden**. Alle angemeldeten HQ-Nutzer sehen das verbundene Postfach.
Lokale Tests: `HQ_GOOGLE_MOCK=http://127.0.0.1:PORT` leitet alle Google-Aufrufe an eine Attrappe um (auf dem Server nie setzen).
