# F18 HQ für den Mac

Eigene Mac-App (Apple Silicon) für hq.f18studio.de. Die App zeigt das HQ in einem eigenen Fenster und ergänzt:

- **Zahl am Dock-Symbol**: ungelesene E-Mails und neue Rückmeldungen auf Freigaben
- **Mitteilungen**: wenn ein Club auf eine Freigabe antwortet, dir jemand eine Aufgabe zuweist, neue Mails kommen, und morgens einmal die fälligen Aufgaben
- **Stoppuhr in der Menüleiste**: läuft eine Zeiterfassung, steht die Zeit oben rechts; über das Menü stoppen
- **⌥⌘A** überall: schnell eine Aufgabe notieren
- Downloads (PDF, CSV, DATEV-ZIP) landen direkt in „Downloads“
- Fremde Links öffnen im Standardbrowser, Belege in einem eigenen Fenster
- Rotes X versteckt das Fenster nur (Stoppuhr und Mitteilungen laufen weiter); beenden mit ⌘Q

Das HQ selbst bleibt auf dem Server: Jede Änderung am HQ ist sofort auch in der App. Neu bauen muss man die App nur,
wenn sich an diesem Ordner etwas ändert.

## Installieren

1. Neueste `F18-HQ.dmg` unter *Releases* im Repo laden (Builds heißen „F18 HQ für Mac (Build N)“).
2. DMG öffnen, **F18 HQ** auf **Programme** ziehen.
3. Beim ersten Start meldet macOS, dass die App nicht geprüft werden kann (sie ist nicht bei Apple registriert):
   Systemeinstellungen → Datenschutz & Sicherheit → ganz unten bei „F18 HQ“ auf **Dennoch öffnen**.
4. Mitteilungen erlauben, wenn macOS fragt.

## Bauen

Passiert automatisch über GitHub Actions (`.github/workflows/hq-mac.yml`), sobald sich etwas in `f18-studio/hq-mac/` ändert.
Lokal auf einem Mac: `npm ci && npx tauri build --bundles app`.

Die HQ-Seite dazu ist `f18-studio/hq/assets/desktop.js` (nur aktiv in der App).
