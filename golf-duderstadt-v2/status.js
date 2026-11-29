// Tagesaktuelle Daten an EINER Stelle. Im Livebetrieb kommt dieses Objekt aus dem CMS
// bzw. aus der Platzstatus-Pflege des Sekretariats; die Seite selbst bleibt unverändert.
// state: "open" | "closed" | "none"
window.GCRR_STATUS = {
  stand: "20. November 2026",
  hinweis: "Loch 10–18 sind über den Winter gesperrt. Restaurant und Proshop sind aufgrund der Jahreszeit geschlossen.",
  winterGreenfee: "Aktuell gilt das Wintergreenfee: 20 € pro Runde (Greenfee-Box im Eingangsbereich).",
  bereiche: [
    { name: "Loch 1 – 9", state: "open", label: "Geöffnet" },
    { name: "Loch 10 – 18", state: "closed", label: "Geschlossen" },
    { name: "Driving Range", state: "open", label: "Geöffnet" },
    { name: "Golf Carts", state: "none", label: "Keine verfügbar" },
    { name: "Trolleys", state: "none", label: "Keine verfügbar" },
    { name: "Proshop", state: "closed", label: "Geschlossen" },
    { name: "Büro", state: "closed", label: "Geschlossen" },
    { name: "Restaurant", state: "closed", label: "Geschlossen" }
  ],
  wetter: [
    { tag: "Fr", temp: "7°", text: "Regen" },
    { tag: "Sa", temp: "6°", text: "Regen" },
    { tag: "So", temp: "5°", text: "Regen" }
  ]
};
