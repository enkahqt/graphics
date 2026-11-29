'use strict';
/*
 * Pfadprüfung gegen Path-Traversal. Alle Dateizugriffe auf Kunden-Websites
 * laufen über diese Funktionen.
 */
const fs = require('node:fs');
const path = require('node:path');

class PathError extends Error {}

/** Relativen Pfad prüfen: keine absoluten Pfade, kein "..", keine Steuerzeichen. */
function checkRelative(rel, what = 'Pfad') {
  if (typeof rel !== 'string' || rel.trim() === '') throw new PathError(`${what} fehlt.`);
  if (/[\0-\x1f\\]/.test(rel)) throw new PathError(`${what} enthält unzulässige Zeichen.`);
  if (path.isAbsolute(rel) || /^[a-zA-Z]:/.test(rel)) throw new PathError(`${what} muss relativ sein.`);
  const parts = rel.split('/');
  if (parts.some((p) => p === '..')) throw new PathError(`${what} darf kein „..“ enthalten.`);
  if (parts.some((p) => p.startsWith('.') && p !== '.')) throw new PathError(`${what} darf keine versteckten Ordner/Dateien enthalten.`);
  return rel;
}

/** base + rel zusammensetzen und sicherstellen, dass das Ergebnis innerhalb von base liegt. */
function safeJoin(base, rel, what) {
  checkRelative(rel, what);
  const baseAbs = path.resolve(base);
  const full = path.resolve(baseAbs, rel);
  if (full !== baseAbs && !full.startsWith(baseAbs + path.sep)) {
    throw new PathError(`${what || 'Pfad'} liegt außerhalb des erlaubten Ordners.`);
  }
  return full;
}

/** Wie safeJoin, prüft zusätzlich echte Pfade (Symlinks) soweit vorhanden. */
function safeJoinReal(base, rel, what) {
  const full = safeJoin(base, rel, what);
  const baseReal = fs.existsSync(base) ? fs.realpathSync(base) : path.resolve(base);
  // nächsten existierenden Elternordner auflösen
  let probe = full;
  while (!fs.existsSync(probe) && path.dirname(probe) !== probe) probe = path.dirname(probe);
  const probeReal = fs.realpathSync(probe);
  if (probeReal !== baseReal && !probeReal.startsWith(baseReal + path.sep)) {
    throw new PathError(`${what || 'Pfad'} zeigt (über einen Link) aus dem erlaubten Ordner heraus.`);
  }
  return full;
}

/** Wurzelordner einer Website innerhalb von SITES_ROOT. */
function siteRoot(config, site) {
  return safeJoinReal(config.sitesRoot, site.root_dir, 'Website-Ordner');
}

function outputPath(config, site) {
  return safeJoinReal(siteRoot(config, site), site.output_file, 'Ausgabedatei');
}

function uploadDir(config, site) {
  return safeJoinReal(siteRoot(config, site), site.upload_dir, 'Upload-Ordner');
}

module.exports = { PathError, checkRelative, safeJoin, safeJoinReal, siteRoot, outputPath, uploadDir };
