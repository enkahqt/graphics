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
6. **Einrichten:** https://hq.f18studio.de aufrufen → Code eingeben, Passwörter für Nico und Dina festlegen (je mindestens 10 Zeichen).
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

## Passwort vergessen

Im Dateimanager `data/hq.sqlite` herunterladen (Sicherung!) und mit einem SQLite-Programm die Tabelle `users` leeren.
Danach erscheint wieder die Einrichtung (Daten bleiben erhalten). Alternativ: Sicherung ziehen, `hq.sqlite` löschen, mit `import.json` neu einrichten.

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
