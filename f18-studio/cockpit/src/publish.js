'use strict';
/*
 * Schreibt die Ausgabedatei einer Website.
 *
 * - Die vorhandene Datei wird eingelesen; Felder, die das Cockpit nicht
 *   verwaltet (z. B. `holes`), bleiben unverändert erhalten.
 * - Geschrieben wird atomar: erst in eine temporäre Datei im selben Ordner,
 *   dann per rename() ersetzt. Ein Besucher sieht nie eine halbe Datei.
 * - Lässt sich die vorhandene Datei nicht lesen, wird NICHT geschrieben
 *   (sonst gingen Fremdfelder verloren).
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { toOutput, statusV2, FORMATS } = require('./modules');
const { siteRoot, safeJoinReal } = require('./paths');

class PublishError extends Error {}

const GLOBAL_NAME_RE = /^[A-Za-z_$][A-Za-z0-9_$]{0,63}$/;

/**
 * Liest eine data.js im Format `window.NAME = {...}`. Die Datei wird in einer
 * leeren VM-Umgebung mit Zeitlimit ausgewertet. Sie stammt aus dem eigenen
 * Website-Repository von F18 bzw. vom Cockpit selbst, nicht von Club-Nutzern.
 */
function parseJsGlobal(code, globalName) {
  const sandbox = { window: {} };
  sandbox.self = sandbox.window;
  vm.runInNewContext(code, sandbox, { timeout: 1000, filename: 'data.js' });
  const value = sandbox.window[globalName] !== undefined ? sandbox.window[globalName] : sandbox[globalName];
  if (value === undefined) return {};
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new PublishError(`window.${globalName} ist kein Objekt.`);
  }
  return JSON.parse(JSON.stringify(value)); // Prototypen der VM entfernen
}

function readExisting(file, format, globalName) {
  if (!fs.existsSync(file)) return {};
  const code = fs.readFileSync(file, 'utf8');
  if (code.trim() === '') return {};
  try {
    if (format === 'json') {
      const v = JSON.parse(code);
      if (v === null || typeof v !== 'object' || Array.isArray(v)) throw new Error('kein Objekt');
      return v;
    }
    return parseJsGlobal(code, globalName);
  } catch (e) {
    throw new PublishError(`Die vorhandene Datei ${path.basename(file)} konnte nicht gelesen werden (${e.message}). Es wurde nichts überschrieben.`);
  }
}

function serialize(target, data) {
  const json = JSON.stringify(data, null, 2);
  if (target.format === 'json') return json + '\n';
  if (!GLOBAL_NAME_RE.test(target.globalName)) throw new PublishError('Ungültiger Variablenname für die JavaScript-Ausgabe.');
  // </script> und Zeilentrenner sicher machen, falls die Datei inline eingebunden wird
  const safe = json.replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return (
    '/*\n' +
    ' * Pflegbare Inhalte – erzeugt vom F18 Cockpit.\n' +
    ' * Im Cockpit gepflegt: ' + target.fields.join(', ') + '.\n' +
    ' * Andere Felder dürfen hier weiter von Hand geändert werden; sie bleiben\n' +
    ' * beim Speichern im Cockpit erhalten. Kommentare gehen dabei verloren.\n' +
    ' */\n' +
    `window.${target.globalName} = ${safe};\n`
  );
}

/** Atomares Schreiben: temp-Datei im Zielordner, fsync, rename. */
function writeAtomic(file, contents) {
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = path.join(dir, `.${path.basename(file)}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`);
  let fd;
  try {
    fd = fs.openSync(tmp, 'wx', 0o644);
    fs.writeSync(fd, contents);
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = undefined;
    fs.renameSync(tmp, file);
  } catch (e) {
    if (fd !== undefined) try { fs.closeSync(fd); } catch {}
    try { fs.unlinkSync(tmp); } catch {}
    throw e;
  }
}

/**
 * Ausgabeziele einer Website: Hauptdatei und optional Zusatzdatei.
 * Das Format der Hauptdatei bestimmt, welche Module dort landen; die übrigen
 * aktivierten Module gehen in die Zusatzdatei (falls konfiguriert).
 */
function targetsFor(site) {
  const fmt = FORMATS[site.format];
  if (!fmt) throw new PublishError('Unbekanntes Ausgabeformat ' + site.format);
  const mainModules = site.modules.filter((m) => fmt.modules.includes(m));
  const rest = site.modules.filter((m) => !fmt.modules.includes(m));
  const targets = [{ kind: 'main', rel: site.output_file, format: site.format, globalName: site.global_name, modules: mainModules }];
  if (rest.length && site.extra_file) {
    targets.push({ kind: 'extra', rel: site.extra_file, format: site.extra_format || 'js-global', globalName: site.extra_global_name, modules: rest });
  }
  const unrouted = rest.filter(() => !site.extra_file);
  return { targets, unrouted };
}

/**
 * Veröffentlicht alle aktivierten Module einer Website.
 * @param contentByModule { status: data|undefined, news: ..., ... }
 * Module ohne gespeicherte Daten werden nicht angefasst.
 * Alle Dateien werden erst vollständig vorbereitet (inkl. Lesen der alten
 * Dateien) und dann geschrieben – ein Lesefehler verhindert jedes Schreiben.
 */
function publishSite(config, site, contentByModule) {
  const { targets, unrouted } = targetsFor(site);
  const root = siteRoot(config, site);
  const tz = config.timeZone;
  const prepared = [];
  for (const t of targets) {
    const file = safeJoinReal(root, t.rel, t.kind === 'main' ? 'Ausgabedatei' : 'Zusatzdatei');
    const existing = readExisting(file, t.format, t.globalName);
    let out = { ...existing };
    const fields = [];
    if (t.format === 'gcrr-status-v2') {
      if (contentByModule.status !== undefined) {
        out = { ...existing, ...statusV2(contentByModule.status, tz) };
        fields.push('stand', 'hinweis', 'winterGreenfee', 'bereiche', 'wetter');
      }
    } else {
      for (const m of t.modules) {
        if (contentByModule[m] === undefined) continue;
        out[m] = toOutput(m, contentByModule[m], { format: t.format, timeZone: tz });
        fields.push(m);
      }
    }
    if (!fields.length) continue;
    prepared.push({ file, contents: serialize({ ...t, fields }, out), fields });
  }
  for (const p of prepared) writeAtomic(p.file, p.contents);
  return { files: prepared.map((p) => p.file), unrouted };
}

module.exports = { publishSite, targetsFor, readExisting, parseJsGlobal, writeAtomic, serialize, PublishError, GLOBAL_NAME_RE };
