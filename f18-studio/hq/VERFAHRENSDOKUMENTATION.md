# Verfahrensdokumentation – Ausgangsrechnungen und Angebote (Entwurf)

**Unternehmen:** F18 Studio · Dina & Nico Koch GbR
**System:** F18 HQ (selbst betrieben unter https://hq.f18studio.de)
**Stand:** Dezember 2026 · Version 1.0 · *Entwurf – bitte mit dem Steuerberater abstimmen und jährlich prüfen*

> Diese Dokumentation beschreibt nach den GoBD (BMF-Schreiben vom 28.11.2019, geändert 2024/2025), wie Angebote, Ausgangsrechnungen, Stornorechnungen und Zahlungserinnerungen erstellt, festgeschrieben, aufbewahrt und gesichert werden. Abschnitte in eckigen Klammern sind vom Unternehmen zu ergänzen.

## 1. Allgemeine Beschreibung

- **Geschäftstätigkeit:** Design, Fotografie, Drohnenaufnahmen und Websites, vor allem für Golfclubs. Umsätze aus Projekten (Pauschalpreise) und monatlichen Pflege-Abos.
- **Belegarten:** Angebote, Ausgangsrechnungen, Stornorechnungen (Rechnungskorrektur), Zahlungserinnerungen.
- **Buchführung:** [Einnahmen-Überschuss-Rechnung / Bilanz] durch [Steuerberater, Programm]. Das F18 HQ ist ein **Vorsystem** (Fakturierung); die Buchung erfolgt im Buchhaltungssystem anhand des Rechnungsausgangsbuchs und der archivierten Belege.
- **Verantwortlich:** Nico Koch, Dina Koch (Gesellschafter). Zugriff haben nur angemeldete Teammitglieder (persönliche Zugänge, E-Mail und Passwort).

## 2. Anwenderdokumentation – Ablauf

### 2.1 Angebot
1. Angebot wird als **Entwurf** angelegt und erhält sofort eine fortlaufende Angebotsnummer (Format `A-JJJJ-NNN`).
2. Positionen werden aus Vorlagen oder frei erfasst; Netto, Umsatzsteuer und Brutto berechnet das System.
3. Mit **„Als gesendet markieren“** erzeugt der Server das PDF, legt es mit SHA-256-Prüfsumme im Archiv ab und sperrt das Angebot gegen Änderungen. Änderungen sind danach nur als **neue Version** (neue Nummer, Verweis auf Vorgänger) möglich.
4. Annahme oder Ablehnung (mit Grund) wird vermerkt.

### 2.2 Rechnung
1. Rechnung wird als **Entwurf** angelegt (ohne Nummer), z. B. aus einem angenommenen Angebot oder einem Pflege-Abo.
2. Pflichtangaben nach § 14 Abs. 4 UStG werden erfasst bzw. vom System geprüft: vollständige Anschrift von Leistendem und Empfänger, Steuernummer oder USt-IdNr., Ausstellungsdatum, fortlaufende Rechnungsnummer, Menge und Art der Leistung, Leistungsdatum oder -zeitraum, Entgelt, Steuersatz und Steuerbetrag (bzw. Hinweis auf § 19 UStG).
3. Mit **„Rechnung stellen“** führt der Server in **einer Datenbank-Transaktion** aus:
   - Vergabe der nächsten Rechnungsnummer (`R-JJJJ-NNN`, lückenlos, je Kalenderjahr),
   - Einfrieren aller Inhalte einschließlich der Firmendaten zu diesem Zeitpunkt,
   - Erzeugung der E-Rechnung im Format **ZUGFeRD 2 / Factur-X, Profil EN 16931** (XML, Prüfung gegen das XML-Schema),
   - Erzeugung des PDF und Einbettung der XML-Datei (**PDF/A-3**, hybride E-Rechnung),
   - Ablage von PDF und XML im Archiv mit SHA-256-Prüfsummen,
   - Sperre der Rechnung.
   Scheitert ein Schritt, wird alles zurückgenommen; es entsteht keine Nummernlücke.
4. Versand: Das archivierte PDF wird [per E-Mail an die Rechnungsadresse des Kunden] verschickt. Bis 31.12.2027 ist der PDF-Versand bei einem Vorjahresumsatz bis 800.000 € zulässig, sofern der Empfänger zustimmt; die hybride ZUGFeRD-Datei erfüllt bereits die Anforderungen an eine E-Rechnung nach § 14 UStG (strukturierter Teil maßgeblich).
5. Zahlungseingang wird mit Datum vermerkt (änderbar nur Status und Zahlungsdatum; jede Änderung wird protokolliert).

### 2.3 Korrektur und Storno
- Gestellte Rechnungen werden **nie geändert oder gelöscht**. Korrekturen erfolgen über eine **Stornorechnung** mit eigener Nummer, negativen Beträgen und Verweis auf die ursprüngliche Rechnung (E-Rechnung Typ 384). Anschließend kann eine neue Rechnung gestellt werden.

### 2.4 Zahlungserinnerung
- Für offene Rechnungen kann eine Zahlungserinnerung erzeugt werden; sie wird ebenfalls als PDF archiviert.

## 3. Technische Systemdokumentation

- **Betrieb:** Virtueller Server bei Hostinger (Rechenzentrum in der EU), Docker-Container mit PHP 8.3 und Apache hinter einem HTTPS-Proxy (Caddy, Let's-Encrypt-Zertifikate).
- **Datenhaltung:** SQLite-Datenbank im Volume `f18-hq_data`.
  - Tabelle `docs`: aktueller Stand aller Datensätze.
  - Tabelle `audit`: **Änderungsprotokoll** – jede Änderung mit Zeitpunkt, Benutzer, Art und vollständigem neuen Inhalt. Durch Datenbank-Trigger ist das Ändern oder Löschen von Einträgen technisch ausgeschlossen.
  - Tabelle `archiv`: **Beleg-Archiv** – Verweis auf PDF/XML-Datei, SHA-256-Prüfsummen und eingefrorener Beleginhalt (JSON). Ebenfalls durch Trigger gegen Ändern und Löschen geschützt.
  - Dateien: `archiv/JJJJ/<Nummer>_<Art>.pdf` und `.xml`, nur lesbar (Dateirechte 0440).
- **Sperrlogik:** Der Server weist jede Änderung an gestellten Rechnungen und gesendeten Angeboten ab (Ausnahme: Zahlungsstatus, Zahlungsdatum, Verlauf). Nummern, Firmendaten-Snapshot, Summen und Archivverweise kann nur der Server setzen.
- **Integritätsprüfung:** Beim Abruf eines archivierten Belegs und in der Archivübersicht wird die SHA-256-Prüfsumme der Datei neu berechnet und mit dem gespeicherten Wert verglichen.
- **Zugriffsschutz:** Persönliche Zugänge (Rollen Admin/Mitglied), Passwörter als bcrypt-Hash, Sperre nach Fehlversuchen, HTTPS, Schutz vor fremden Formularen (Token), Sitzungen mit HttpOnly/Secure-Cookies.

## 4. Datensicherung und Aufbewahrung

- **Tägliche Sicherung** aller Daten (JSON) im Datenbereich, 30 Tage rollierend; **monatliche Sicherung**, die nicht automatisch gelöscht wird.
- **Archiv-Export** (Admins, Finanzen → Archiv): TAR-Datei mit allen Beleg-PDFs und -XMLs, Index mit Prüfsummen, Rechnungsausgangsbuch und Änderungsprotokoll.
  **Festlegung:** [Monatlich] lädt [Name] den Archiv-Export herunter und legt ihn in [Google Drive „00 Verwaltung/Archiv“ und auf einer externen Festplatte] ab.
- **Aufbewahrungsfristen:** Rechnungen und Buchungsbelege **8 Jahre**, Angebote mit Auftragsfolge und Geschäftsbriefe **6 Jahre** (jeweils ab Ende des Kalenderjahres). Archiveinträge werden vom System nie gelöscht.
- **Wiederherstellung:** Aus einer Sicherung (JSON) über den Import bei der Einrichtung; das Beleg-Archiv aus dem Archiv-Export. [Wiederherstellung einmal jährlich testen.]

## 5. Internes Kontrollsystem

- Rechnungen werden nur von [Nico Koch / Dina Koch] gestellt; [Vier-Augen-Prüfung bei Beträgen über X €].
- [Monatlich] Abgleich offener Posten (Finanzen → Übersicht) mit den Kontoauszügen; Zahlungseingänge werden zeitnah vermerkt.
- [Monatlich] Prüfung der Archivübersicht auf „Prüfsumme ok“.
- Änderungen an Firmendaten (z. B. Bankverbindung) werden protokolliert und gelten nur für neue Belege.

## 6. Datenzugriff der Finanzverwaltung (§ 147 Abs. 6 AO)

- Bereitstellung des Rechnungsausgangsbuchs (CSV), des Änderungsprotokolls (CSV) und der archivierten Belege (PDF/A-3 mit XML) über den Archiv-Export; bei Bedarf Lesezugang für Prüfer (Rolle „Mitglied“).

## 7. Änderungshistorie dieser Dokumentation

| Datum | Version | Änderung | Verantwortlich |
|---|---|---|---|
| 12/2026 | 1.0 | Ersterstellung (Entwurf) | [Name] |
