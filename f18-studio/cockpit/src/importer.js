'use strict';
/* Übernimmt Inhalte aus einer bestehenden Ausgabedatei (z. B. data.js) als Startdaten. */
const fs = require('node:fs');
const { readExisting } = require('./publish');
const { fromOutput, fromStatusV2, FORMATS } = require('./modules');

/**
 * @param file     Pfad der einzulesenden Datei
 * @param format   'js-global' | 'json' | 'gcrr-status-v2'
 * @param globalName Variablenname bei JavaScript-Dateien
 * @returns { module: data } nur für gefundene Module
 */
function readImport(file, format, globalName) {
  if (!fs.existsSync(file)) throw new Error(`Datei nicht gefunden: ${file}`);
  if (!FORMATS[format]) throw new Error(`Unbekanntes Format: ${format}`);
  const value = readExisting(file, format, globalName);
  if (format === 'gcrr-status-v2') {
    return Object.keys(value).length ? { status: fromStatusV2(value) } : {};
  }
  const out = {};
  for (const m of ['status', 'news', 'tournaments', 'hours']) {
    if (value[m] !== undefined) out[m] = fromOutput(m, value[m]);
  }
  return out;
}

/** Schreibt importierte Module in die Datenbank (nur aktivierte Module). */
function importInto(store, site, imported, { force = false, label = 'Import' } = {}) {
  const done = [];
  const skipped = [];
  for (const [m, data] of Object.entries(imported)) {
    if (!site.modules.includes(m)) { skipped.push(`${m} (Modul nicht aktiviert)`); continue; }
    if (store.getContent(site.id, m) !== undefined && !force) { skipped.push(`${m} (schon Daten vorhanden, --force zum Überschreiben)`); continue; }
    store.saveOnly(site, m, data, null, `${label}: Startdaten übernommen`);
    done.push(m);
  }
  return { done, skipped };
}

module.exports = { readImport, importInto };
