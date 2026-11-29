# F18 Cockpit

Schlankes, mandantenfähiges Pflegewerkzeug von **F18 Studio** (Marke der Dina & Nico Koch GbR) für die
dynamischen Inhalte der Club-Websites: **Platzstatus, News, Turniere, Öffnungszeiten**.

Das Cockpit ist bewusst **kein CMS**. Seitentexte, Layout und Design ändert F18 weiter direkt im Code.
Das Cockpit pflegt nur, was Clubs regelmäßig ändern, und schreibt es in eine Datendatei der jeweiligen
Website (z. B. `status.js` oder `assets/js/data.js`). Die Websites bleiben statisch, schnell und ohne Datenbank.

- Node 22, Express 5, SQLite (better-sqlite3), argon2, sharp, multer – sonst keine Laufzeit-Abhängigkeiten
- serverseitig gerendertes HTML, ein kleines Skript für Komfort (Progressive Enhancement – Speichern funktioniert auch ohne JavaScript)
- moderne App-Oberfläche im F18-Design: Seitenleiste mit Website-Umschalter (Desktop), Kopfzeile + Tab-Leiste wie eine native App (Handy),
  Inter Tight für die UI, Fraunces als Marken-Akzent, Lucide-artige Icons als Inline-SVG, Dark Mode über `prefers-color-scheme`,
  Schnellsuche mit ⌘K / Strg+K. Alles selbst gehostet, strikte CSP ohne Inline-Styles/-Skripte.

---

## Inhalt

1. [Lokal starten (Demo)](#lokal-starten-demo)
2. [Funktionen](#funktionen)
3. [Ausgabeformate und Einbindung in die Websites](#ausgabeformate-und-einbindung-in-die-websites)
4. [Konfiguration (.env)](#konfiguration-env)
5. [Skripte: Admin anlegen, Import, Backup](#skripte)
6. [Sicherheit](#sicherheit)
7. [Tests und Screenshots](#tests-und-screenshots)
8. [Deployment auf dem Hostinger-VPS](#deployment-auf-dem-hostinger-vps-kvm-2)
9. [Verantwortung eines eigenen Servers](#verantwortung-eines-eigenen-servers)
10. [Vor dem Livegang Duderstadt](#vor-dem-livegang-duderstadt)
11. [Bewusst noch nicht enthalten / Ideen](#bewusst-noch-nicht-enthalten--ideen)

---

## Lokal starten (Demo)

```bash
cd f18-studio/cockpit
npm install
npm run demo          # richtet die Demo ein und startet auf http://127.0.0.1:3018
```

`npm run demo` (bzw. `npm run demo:setup`) legt **Kopien** der Duderstadt-Websites unter
`demo-site/sites/` an – die Originale in `golf-duderstadt-v2/` und `golf-duderstadt/` werden nie verändert.
`demo-site/` ist per `.gitignore` ausgeschlossen. Neu aufsetzen: `node scripts/setup-demo.js --reset`.

| Demo-Website | Kopie von | Format | Module |
|---|---|---|---|
| **Golfclub Rittergut Rothenberger Haus** (`duderstadt`) | `golf-duderstadt-v2/` (aktueller Entwurf, geht an den Kunden) | `gcrr-status-v2` → `status.js` + Zusatzdatei `inhalte.js` | alle vier |
| Duderstadt – Prototyp v1 (`duderstadt-v1`) | `golf-duderstadt/` | `js-global` (`window.GCRR`) → `assets/js/data.js` | Platzstatus, News |

Demo-Zugänge (nur lokal!):

| Rolle | E-Mail | Passwort |
|---|---|---|
| F18-Admin (alle Websites) | `admin@demo.f18` | `demo-admin-2026` |
| Club-Zugang Duderstadt | `sekretariat@demo.f18` | `demo-club-2026` |

In der Demo ist `PREVIEW_SITES=true`: Die Websites sind unter `/vorschau/duderstadt/` bzw.
`/vorschau/duderstadt-v1/` im Cockpit abrufbar (nur angemeldet). Auf dem Server liefert Caddy die Websites aus.

## Funktionen

**Mandanten und Rollen**
- Websites (Tabelle `sites`): Kurzname, Name, Domain, Adresse für „Website ansehen“, Website-Ordner,
  Ausgabedatei + Format (+ optionale Zusatzdatei), Upload-Ordner, aktivierte Module.
- Nutzer mit Rolle `admin` (F18, alle Websites, Verwaltung) oder `club` (genau eine Website, nur freigegebene Module).
  Wirksam ist die Schnittmenge aus „für die Website aktiviert“ und „für den Nutzer freigegeben“.
- Admin-Dashboard mit allen Websites, letzter Änderung (wann, wer, was) und Schnellzugriff auf jedes Modul.
- Nutzerverwaltung (anlegen, Rechte, deaktivieren, Passwort setzen, löschen). Bei Rechte-/Passwortänderung
  werden die Sessions des Nutzers sofort beendet. Der letzte aktive Admin kann nicht entfernt werden.
- Jeder Nutzer kann unter „Konto“ sein Passwort ändern.

**Module**
- **Platzstatus:** jede Zeile als kompakte Karte mit Segmented Control (Offen / Geschlossen / –, animierter Indikator),
  Anzeigetext klappt erst bei Bedarf auf („Text anpassen“), Reihenfolge per Ziehen (Griff, Maus und Touch) oder ↑/↓ (Tastatur,
  ohne JavaScript), Einträge hinzufügen/entfernen, Hinweistext. Oben eine Live-Zusammenfassung („3 von 8 Bereichen offen ·
  zuletzt aktualisiert vor 2 Std. von …“), daneben eine **Live-Vorschau** im Stil der Website, die sich beim Umschalten ohne
  Speichern aktualisiert. Die Speichern-Leiste erscheint nur bei ungespeicherten Änderungen („2 Änderungen · Verwerfen ·
  Veröffentlichen“), danach bestätigt ein Toast. „Stand“ wird beim Speichern automatisch gesetzt.
  Beim v2-Format zusätzlich: **Wintergreenfee/Saisonhinweis** und **Wetter für 3 Tage** (manuell).
  Zustände: Offen / Geschlossen / Hinweis (v1) bzw. Offen / Geschlossen / Nicht verfügbar (`none`, v2);
  der Anzeigetext folgt dem Schalter automatisch („Geöffnet“, „Geschlossen“, „Keine verfügbar“).
- **News:** Datum, Kategorie (mit Vorschlägen), Titel, Text, optionales Bild, Entwurf/veröffentlicht.
  Bilder werden geprüft (echter Inhalt JPG/PNG/WebP), gedreht nach EXIF, Metadaten (GPS) entfernt,
  auf max. 1600 px Breite verkleinert und als WebP im Upload-Ordner **der Website** abgelegt.
- **Turniere:** Datum, optional Bis-Datum, Name, Format, optionaler Link (nur http/https).
- **Öffnungszeiten:** Bereiche (z. B. Sekretariat, Gastronomie, Proshop) mit Zeilen „Tage – Zeit“,
  saisonalem Hinweis je Bereich und allgemeinem Hinweis.

**Veröffentlichen und Verlauf**
- Jedes Speichern schreibt die Ausgabedatei sofort und **atomar** (temporäre Datei im selben Ordner, `fsync`, `rename`).
- Die vorhandene Datei wird vorher eingelesen; **Felder, die das Cockpit nicht verwaltet (z. B. `holes`), bleiben erhalten**,
  auch wenn F18 sie später von Hand ändert. Kann die vorhandene Datei nicht gelesen werden, wird nichts überschrieben
  und nichts gespeichert (eine Transaktion umfasst Datenbank + Datei).
- Jede Änderung wird als Version gespeichert (wer, wann, was, vollständiger Stand). Unter „Verlauf“ lässt sich jeder
  frühere Stand mit einem Klick wiederherstellen – das ist selbst wieder eine Version. Auch gelöschte News sind so zurückholbar.
- Nach dem Speichern: Erfolgsmeldung mit Knopf „Website ansehen“.

## Ausgabeformate und Einbindung in die Websites

Pro Website wird im Admin-Bereich (Websites → Bearbeiten) festgelegt:

| Feld | Beispiel v2 | Beispiel v1 |
|---|---|---|
| Website-Ordner (relativ zu `SITES_ROOT`) | `golf-duderstadt` | `golf-duderstadt` |
| Ausgabedatei | `status.js` | `assets/js/data.js` |
| Format | `gcrr-status-v2` | `js-global` |
| Variablenname | `GCRR_STATUS` | `GCRR` |
| Zusatzdatei / Format / Variable | `inhalte.js` / `js-global` / `GCRR_INHALTE` | – |
| Upload-Ordner | `uploads` | `assets/uploads` |

### `js-global` (Schema GCRR v1) und `json`

```js
window.GCRR = {
  status: { updated: "29.11.2026", items: [{ label, state: "open"|"closed"|"info", text }], notice },
  news:   [{ date: "2026-11-29", cat, title, text, image? }],      // nur veröffentlichte, neueste zuerst
  tournaments: [{ date, until?, name, format, link? }],             // aufsteigend nach Datum
  hours:  { notice, areas: [{ name, times: [{ days, time }], note }] },
  holes:  [ … ]                                                     // Fremdfeld: bleibt unverändert
};
```
`json` schreibt dasselbe Objekt als reine JSON-Datei. Module, die (noch) nie im Cockpit gespeichert wurden,
werden nicht angefasst.

### `gcrr-status-v2` (Duderstadt-Relaunch, `golf-duderstadt-v2/status.js`)

```js
window.GCRR_STATUS = {
  stand: "29. November 2026",          // automatisch beim Speichern
  hinweis: "…",
  winterGreenfee: "…",                 // leer = auf der Seite ausgeblendet
  bereiche: [{ name: "Loch 1 – 9", state: "open"|"closed"|"none", label: "Geöffnet" }],
  wetter: [{ tag: "Fr", temp: "7°", text: "Regen" }, …]
};
```
- Die v2-Seite (`main.js`) behandelt Einträge, deren Name mit **„Loch“** beginnt, als Spielbahnen; das steht auch im Cockpit.
- `main.js` setzt `name`, `label` und die Wetterfelder per `innerHTML` ein. Das Cockpit **escapet diese Felder deshalb
  HTML-sicher** beim Schreiben (aus `Range & Shop` wird `Range &amp; Shop`, angezeigt korrekt als „Range & Shop“).
  Empfehlung: in `main.js` später auf `textContent` bzw. eine Escape-Funktion umstellen (siehe offene Punkte).
- News, Turniere und Öffnungszeiten passen nicht ins v2-Status-Schema und gehen in die **Zusatzdatei** `inhalte.js`:

```js
window.GCRR_INHALTE = { news: [...], tournaments: [...], hours: {...} };   // Schema wie oben
```

**Spätere Einbindung in v2 (noch nicht umgesetzt, v2-HTML bleibt vorerst unverändert):** Auf den Seiten mit News,
Turnieren oder Öffnungszeiten `<script src="inhalte.js"></script>` vor `main.js` einbinden und die bisher fest im HTML
stehenden Blöcke durch Container ersetzen, die `main.js` füllt, z. B.:

```html
<div id="news-list"></div>
<script src="status.js"></script>
<script src="inhalte.js"></script>
<script src="main.js"></script>
```
```js
var I = window.GCRR_INHALTE || {};
var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]; }); };
put("news-list", function (el) {
  el.innerHTML = (I.news || []).slice(0, 3).map(function (n) {
    return '<article>' + (n.image ? '<img src="' + esc(n.image) + '" alt="" loading="lazy">' : '') +
      '<time>' + esc(n.date) + '</time><h3>' + esc(n.title) + '</h3><p>' + esc(n.text) + '</p></article>';
  }).join("");
});
```
Bildpfade in `news[].image` sind relativ zum Website-Ordner (z. B. `uploads/news-2026-11-29-ab12cd34ef.webp`).

## Konfiguration (.env)

`.env.example` nach `.env` kopieren. Wichtigste Werte:

| Variable | Bedeutung |
|---|---|
| `NODE_ENV` | `production` auf dem Server (aktiviert Pflicht-Secret, secure-Cookies, HSTS) |
| `SESSION_SECRET` | mind. 32 Zeichen, `openssl rand -hex 32`. Pflicht in Produktion |
| `DATABASE_PATH` | SQLite-Datei (Standard `data/cockpit.db`) |
| `SITES_ROOT` | Ordner, unter dem alle Kunden-Websites liegen. Das Cockpit schreibt **nur** darin |
| `COOKIE_SECURE`, `TRUST_PROXY` | hinter Caddy: `true` und `1` |
| `UPLOAD_MAX_MB`, `IMAGE_MAX_WIDTH` | Upload-Limit (10 MB) und Zielbreite (1600 px) |
| `LOGIN_MAX_ATTEMPTS`, `LOGIN_WINDOW_MINUTES` | Rate-Limit (10 Versuche / 15 min je IP und je E-Mail) |
| `PREVIEW_SITES` | Vorschau der Websites im Cockpit – nur lokal |

Eine andere Datei lässt sich mit `ENV_FILE=…` laden (so nutzt die Demo `demo.env`). Bereits gesetzte
Umgebungsvariablen haben Vorrang vor der Datei.

## Skripte

```bash
# Ersten Admin anlegen (Passwort mind. 10 Zeichen); --reset setzt das Passwort eines bestehenden Admins neu
ADMIN_EMAIL=nico@f18studio.de ADMIN_PASSWORD='…' ADMIN_NAME='Nico Koch' npm run create-admin

# Bestehende Datei als Startdaten übernehmen (nach dem Anlegen der Website im Cockpit)
node scripts/import-datajs.js --site duderstadt                    # liest die konfigurierte Ausgabedatei
node scripts/import-datajs.js --site club --file pfad/zu/data.js --format js-global --global GCRR
#   --extra  Zusatzdatei lesen   --force  vorhandene Cockpit-Daten überschreiben   --publish  danach veröffentlichen

# Sicherung (DB-Online-Backup + Upload-Ordner als tar.gz, behält 14 Tage)
npm run backup -- /pfad/zu/backups
```

## Sicherheit

- Passwörter mit **argon2id** gehasht; bei unbekannter E-Mail wird trotzdem ein Hash geprüft (gleiche Antwortzeit).
- Sessions: zufällige 256-Bit-ID, in der DB nur als SHA-256; Cookie `HttpOnly`, `SameSite=Lax`, in Produktion `Secure`;
  neue Session-ID bei jedem Login; Abmelden löscht die Session serverseitig.
- **CSRF-Schutz** für alle Formulare (auch Login und Upload): HMAC-Token, an Session bzw. Vor-Login-Cookie gebunden.
- **Login-Rate-Limit** je IP und je E-Mail (In-Memory; bei einem Prozess ausreichend).
- **Rechteprüfung serverseitig** bei jeder Aktion (Website-Zugriff + Modulfreigabe), auch beim Wiederherstellen und bei Bildern.
- **Uploads:** nur JPG/PNG/WebP, Inhalt wird mit sharp geprüft (getarnte Dateien, SVG, PDF werden abgewiesen),
  Größenlimit, Pixel-Limit, neue zufällige Dateinamen, immer als WebP neu kodiert.
- **Path-Traversal:** alle Pfade relativ, ohne `..`/versteckte Ordner, und nach Auflösen (inkl. Symlinks) innerhalb von
  `SITES_ROOT` bzw. des Website-Ordners. Bild-Route akzeptiert nur `[a-z0-9-].webp`.
- Strikte Content-Security-Policy, `X-Frame-Options: DENY`, `nosniff`, HSTS in Produktion, keine Fremd-Ressourcen.
- Ausgabe in `js-global`-Dateien wird gegen `</script>` abgesichert; v2-Felder für `innerHTML` werden escapet.
- Bestehende `data.js` werden zum Einlesen in einer leeren VM mit Zeitlimit ausgewertet. Diese Dateien stammen aus dem
  eigenen Website-Code von F18 bzw. vom Cockpit, nie von Club-Nutzern.

## Tests und Screenshots

```bash
npm test              # node --test, legt pro Testdatei einen temporären Ordner mit Kopien der Duderstadt-Daten an
```
Abgedeckt: Login (Erfolg, Fehler, secure-Cookie, Logout, Rate-Limit, Open-Redirect), Rechte (Club-Nutzer kann keine fremde
Website/Module/Verwaltung ändern, keine fremde Version wiederherstellen, Deaktivieren wirkt sofort), CSRF (fehlend, falsch,
fremd, Login, Multipart), Ausgabedatei (Erhalt von `holes` und Fremdfeldern, Reihenfolge, Stand-Datum, Entwürfe, Turniere,
Öffnungszeiten, v2-Schema mit `none`/Langdatum/Wetter/Escaping, Zusatzdatei, kaputte Datei wird nicht überschrieben, JSON,
atomares Schreiben), Versionen/Wiederherstellen, Upload (Verkleinern, WebP, falsche/zu große Dateien), Path-Traversal.

Oberflächen-Check mit Playwright (Demo muss laufen):
```bash
npm run demo &        # in einem zweiten Terminal
npm run screenshots   # schreibt docs/screenshots/*.png und prüft u. a., dass die Demo-Website den neuen Platzstatus zeigt
```
Screenshots: `docs/screenshots/desktop-0*.png` (1440 px) und `docs/screenshots/iphone-0*.png` (iPhone 13) – Login, Dashboard,
Platzstatus mit ungespeicherten Änderungen und Live-Vorschau, Toast nach dem Veröffentlichen, News-Liste, News-Formular.
Das Skript prüft zusätzlich Ziehen zum Sortieren, Listen-Suche, ⌘K, horizontale Überläufe auf allen Hauptseiten und
JavaScript-/CSP-Fehler.

## Deployment auf dem Hostinger-VPS (KVM 2)

Zielbild: **ein** Server (Ubuntu, 2 vCPU, 8 GB RAM) mit Docker. **Caddy** nimmt alle Anfragen auf Port 80/443 an,
holt automatisch HTTPS-Zertifikate, liefert die statischen Kunden-Websites je Domain aus und leitet
`cockpit.f18studio.de` an das Cockpit weiter. Das Cockpit schreibt in denselben `sites`-Ordner, den Caddy ausliefert.

```
/opt/f18/
├── cockpit/   ← dieses Verzeichnis (Code, .env, docker-compose.yml, deploy/Caddyfile)
├── data/      ← cockpit.db (SQLite)
├── sites/     ← golf-duderstadt/, golfclub-xyz/ …  (Website-Code + vom Cockpit gepflegte Dateien + Uploads)
└── backups/
```

### 1. Server vorbereiten
```bash
ssh root@<SERVER-IP>
apt update && apt upgrade -y
adduser f18 && usermod -aG sudo f18           # eigener Nutzer statt root
timedatectl set-timezone Europe/Berlin
apt install -y unattended-upgrades && dpkg-reconfigure -plow unattended-upgrades   # Sicherheitsupdates automatisch
```

### 2. SSH härten (kurz)
Auf dem eigenen Rechner: `ssh-copy-id f18@<SERVER-IP>`, Login mit Schlüssel testen. Dann in `/etc/ssh/sshd_config`:
```
PermitRootLogin no
PasswordAuthentication no
```
`sudo systemctl restart ssh` – **vorher** in einer zweiten Sitzung prüfen, dass der Schlüssel-Login funktioniert.
Optional: `sudo apt install fail2ban`.

### 3. Firewall (ufw)
```bash
sudo ufw default deny incoming && sudo ufw default allow outgoing
sudo ufw allow OpenSSH && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp && sudo ufw allow 443/udp
sudo ufw enable
```
Hinweis: Docker veröffentlicht Ports an ufw vorbei. Deshalb veröffentlicht nur Caddy Ports (80/443); das Cockpit hat bewusst
kein `ports:` in der `docker-compose.yml`. Zusätzlich die Hostinger-Firewall im hPanel entsprechend einstellen.

### 4. Docker installieren
```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker f18   # danach neu einloggen
docker compose version
```

### 5. Cockpit einrichten
```bash
sudo mkdir -p /opt/f18/{data,sites,backups} && sudo chown -R f18:f18 /opt/f18
sudo chown -R 1000:1000 /opt/f18/data /opt/f18/sites /opt/f18/backups   # Container-Nutzer "node" (UID 1000) muss schreiben dürfen
cd /opt/f18
git clone https://github.com/enkahqt/graphics.git repo     # oder nur den Ordner f18-studio/cockpit kopieren
ln -s /opt/f18/repo/f18-studio/cockpit /opt/f18/cockpit
cd /opt/f18/cockpit
cp .env.example .env && nano .env      # SESSION_SECRET setzen: openssl rand -hex 32
nano deploy/Caddyfile                  # E-Mail, Domains und Ordner eintragen
docker compose up -d --build
docker compose exec -e ADMIN_EMAIL=… -e ADMIN_PASSWORD='…' -e ADMIN_NAME='…' cockpit node scripts/create-admin.js
```
(Die Volumes in `docker-compose.yml` zeigen auf `../data`, `../sites`, `../backups` – also `/opt/f18/…`, wenn
`cockpit` wie oben ein Unterordner bzw. Symlink in `/opt/f18` ist. Bei einem Symlink ggf. absolute Pfade eintragen.)

### 6. Kunden-Website hinzufügen
1. Website-Code nach `/opt/f18/sites/<ordner>/` kopieren, z. B. vom Laptop:
   ```bash
   rsync -av --delete --exclude status.js --exclude inhalte.js --exclude uploads/ --exclude src/ \
     golf-duderstadt-v2/ f18@<SERVER-IP>:/opt/f18/sites/golf-duderstadt/
   ```
   **Wichtig:** Die vom Cockpit gepflegten Dateien und den Upload-Ordner beim Hochladen **ausschließen**
   (`--exclude`), sonst überschreibt ein Code-Update die aktuellen Club-Inhalte. Beim allerersten Hochladen die
   Datendatei einmal mitkopieren (Startdaten). Danach ggf. im Cockpit „Jetzt neu veröffentlichen“.
2. Im Cockpit unter **Websites → + Website anlegen** Ordner, Ausgabedatei, Format und Module eintragen.
3. Startdaten übernehmen: `docker compose exec cockpit node scripts/import-datajs.js --site <kurzname>`
4. Club-Zugang unter **Nutzer** anlegen, Passwort sicher übermitteln (nicht per unverschlüsselter E-Mail).
5. Domain-Block im `deploy/Caddyfile` ergänzen, dann `docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile`.

### 7. DNS-Einträge
Beim jeweiligen Domain-Anbieter (Club oder F18):
| Name | Typ | Wert |
|---|---|---|
| `cockpit.f18studio.de` | A | `<SERVER-IPv4>` (und AAAA `<IPv6>`, falls vorhanden) |
| `golf-duderstadt.de` | A | `<SERVER-IPv4>` |
| `www.golf-duderstadt.de` | A oder CNAME | `<SERVER-IPv4>` bzw. `golf-duderstadt.de` |

Caddy holt die Zertifikate, sobald die Einträge auf den Server zeigen (TTL vorher auf 300 s senken, damit der Umzug schnell geht).
E-Mail-Einträge (MX, SPF, DKIM) des Clubs **nicht** verändern.

### 8. Nächtliche Backups
`crontab -e` (Nutzer `f18`):
```
30 3 * * * cd /opt/f18/cockpit && docker compose exec -T cockpit node scripts/backup.js /backups >> /opt/f18/backups/backup.log 2>&1
```
Das sichert die Datenbank (konsistent im laufenden Betrieb) und die Upload-Ordner nach `/opt/f18/backups/<datum>/`
und löscht Sicherungen älter als 14 Tage. **Zusätzlich extern sichern** (ein Backup auf demselben Server schützt nicht vor
Serverausfall), z. B. mit `rclone`/`restic` zu einem Speicher bei einem anderen Anbieter oder per Hostinger-Snapshot.
Wiederherstellung testen: `cockpit.db` aus dem Backup nach `/opt/f18/data/` kopieren (Container vorher stoppen),
`uploads.tar.gz` in `/opt/f18/sites/` entpacken, im Cockpit je Website „Jetzt neu veröffentlichen“.

### 9. Updates einspielen
```bash
cd /opt/f18/repo && git pull
cd /opt/f18/cockpit && docker compose up -d --build     # Cockpit neu bauen und starten (Daten bleiben in Volumes)
docker compose pull caddy && docker compose up -d caddy # Caddy aktualisieren
docker image prune -f
```
Vor größeren Updates ein Backup auslösen. Das Datenbankschema wird beim Start automatisch angelegt.
Logs: `docker compose logs -f cockpit`.

## Verantwortung eines eigenen Servers

Mit einem eigenen VPS ist F18 selbst Betreiber – anders als bei Shared Hosting kümmert sich niemand sonst darum:
- **Sicherheitsupdates** für Ubuntu, Docker, Caddy und das Cockpit (automatische Updates + monatliche Kontrolle).
- **Backups und Wiederherstellung** – inklusive externer Kopie und gelegentlichem Test.
- **Überwachung:** Ist der Server erreichbar, laufen Zertifikate, ist die Platte voll? (z. B. kostenloser Uptime-Monitor)
- **Datenschutz:** Hostinger als Auftragsverarbeiter (AV-Vertrag abschließen), Server-Logs (Speicherdauer festlegen und in
  den Datenschutzerklärungen der Clubs nennen), Zugänge der Club-Nutzer sind personenbezogene Daten.
- **Erreichbarkeit/Störungen:** Fällt der Server aus, sind alle Kunden-Websites betroffen. Vereinbarte Reaktionszeiten
  und Zuständigkeiten (auch im Urlaub) sollten im Pflegevertrag stehen.
- **Zugangsdaten** (SSH-Schlüssel, `.env`, Hostinger-Konto mit 2FA) sicher verwahren.

## Vor dem Livegang Duderstadt

- `golf-duderstadt-v2` lädt Bilder noch per Hotlink von `www.golf-duderstadt.de` (alte WordPress-Seite). Vor dem Umzug der
  Domain auf den neuen Server müssen diese Bilder lokal in die Website übernommen werden – sonst fehlen sie, sobald die alte
  Seite abgeschaltet ist. (Im Cockpit wurde daran bewusst nichts geändert.)
- `main.js` der v2 setzt Statuswerte per `innerHTML` ein. Das Cockpit escapet diese Felder; sauberer wäre `textContent`
  im Website-Code.
- News, Turniere und Öffnungszeiten stehen in v2 noch fest im HTML; Einbindung von `inhalte.js` siehe oben.
- Die Kopie des v2-Entwurfs enthält den Ordner `v1/` (alter Zwischenstand) – vor dem Upload entfernen oder per Caddy sperren.

## Bewusst noch nicht enthalten / Ideen

- **Wetter automatisch:** Die 3-Tage-Wetterzeile wird derzeit manuell gepflegt. Später möglich: nächtlicher Abruf
  (z. B. Open-Meteo oder Bright Sky/DWD, beide ohne API-Schlüssel) mit den Koordinaten des Platzes, Ergebnis in `wetter` schreiben,
  manuelle Überschreibung bleibt möglich.
- Passwort vergessen per E-Mail (braucht SMTP), Zwei-Faktor-Anmeldung für Admins.
- Löschen von Websites in der Oberfläche (bewusst weggelassen – nur per Datenbank), Aufräumen alter Upload-Bilder
  (bleiben für die Wiederherstellung früherer Versionen erhalten).
- Ziehen-und-Ablegen zum Sortieren (heute ↑/↓, funktioniert ohne JavaScript), Vorschau vor dem Veröffentlichen.
- Rate-Limit liegt im Speicher (Neustart setzt es zurück) – für einen einzelnen Prozess ausreichend.
