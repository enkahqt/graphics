'use strict';
/*
 * Import einer bestehenden data.js / status.js / JSON-Datei als Startdaten.
 *
 *   node scripts/import-datajs.js --site duderstadt-v1 --file ../../golf-duderstadt/assets/js/data.js
 *   node scripts/import-datajs.js --site duderstadt            (liest die konfigurierte Ausgabedatei)
 *
 * Optionen: --format js-global|json|gcrr-status-v2 (Standard: Format der Website)
 *           --global NAME   (Standard: Variablenname der Website)
 *           --force         vorhandene Cockpit-Daten überschreiben
 *           --publish       danach sofort veröffentlichen
 * Mit --extra wird die Zusatzdatei der Website gelesen statt der Hauptdatei.
 */
const path = require('node:path');
const { loadConfig } = require('../src/config');
const { openDb } = require('../src/db');
const { createStore } = require('../src/store');
const { readImport, importInto } = require('../src/importer');
const { siteRoot, safeJoinReal } = require('../src/paths');

function arg(name) {
  const i = process.argv.indexOf('--' + name);
  return i > 0 ? process.argv[i + 1] : undefined;
}
const flag = (name) => process.argv.includes('--' + name);

const config = loadConfig();
const db = openDb(config.databasePath);
const store = createStore(db, config);
const site = store.getSiteBySlug(arg('site') || '');
if (!site) { console.error('Website nicht gefunden. Bitte --site <kurzname> angeben.'); process.exit(1); }

const extra = flag('extra');
let file = arg('file');
let format = arg('format') || (extra ? site.extra_format : site.format);
let globalName = arg('global') || (extra ? site.extra_global_name : site.global_name);
file = file ? path.resolve(file) : safeJoinReal(siteRoot(config, site), extra ? site.extra_file : site.output_file, 'Datei');

try {
  const imported = readImport(file, format, globalName);
  const { done, skipped } = importInto(store, site, imported, { force: flag('force'), label: 'Import ' + path.basename(file) });
  console.log(`Gelesen: ${file}`);
  console.log(`Übernommen: ${done.join(', ') || '–'}`);
  if (skipped.length) console.log(`Übersprungen: ${skipped.join('; ')}`);
  if (flag('publish') && done.length) {
    const r = store.republish(store.getSiteBySlug(site.slug));
    console.log(`Veröffentlicht: ${r.files.join(', ')}`);
  }
} catch (e) {
  console.error('Import fehlgeschlagen: ' + e.message);
  process.exit(1);
} finally {
  db.close();
}
