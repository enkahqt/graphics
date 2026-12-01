<?php
// F18 HQ – Einstellungen
// Vor dem ersten Aufruf: EINRICHTUNGS_CODE auf ein eigenes Wort ändern.
// Den Code brauchst du nur einmal, um die Zugänge für Nico und Dina anzulegen.

return [
    // Einmaliger Code für die Einrichtung (mind. 8 Zeichen). Danach wird er nicht mehr gebraucht.
    'EINRICHTUNGS_CODE' => 'BITTE-AENDERN',

    // Wo die Datenbank liegt. Am besten AUSSERHALB von public_html, z. B.
    // '/home/u123456789/domains/f18studio.de/hq-daten'
    // Bleibt es leer, wird der Ordner "data" neben dieser Datei genutzt (per .htaccess gesperrt).
    'DATEN_ORDNER' => '',

    // Wie lange man angemeldet bleibt (Tage)
    'ANGEMELDET_TAGE' => 30,
];
