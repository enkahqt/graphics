# Offline-Demo des Cockpits (Ansicht Sekretariat)

Erzeugt eine Vorführversion, die per Doppelklick ohne Server läuft.

1. `npm run demo` (Cockpit lokal auf Port 3018)
2. `node capture-cockpit.js <raw-ordner>` und `node capture-toast.js <raw-ordner>/_raw_saved.html`
3. `python3 build-demo.py <raw-ordner> "<ausgabe>" demo-site/sites/golf-duderstadt-v2 public/fonts public/img`
4. Optional prüfen: `node test-demo.js` (Pfad in der Datei anpassen)

Änderungen am Platzstatus werden im Browser (localStorage) gespeichert und von der mitgelieferten Website-Kopie gelesen.
