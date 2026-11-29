'use strict';
/* Bild-Upload: prüfen, verkleinern (max. Breite), als WebP im Upload-Ordner der Website ablegen. */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const sharp = require('sharp');
const { uploadDir } = require('./paths');
const { writeAtomic } = require('./publish');

class ImageError extends Error {}

const ALLOWED_FORMATS = ['jpeg', 'png', 'webp'];

async function saveNewsImage(config, site, file) {
  if (!file || !file.buffer || !file.buffer.length) throw new ImageError('Es wurde kein Bild übertragen.');
  let meta;
  try {
    meta = await sharp(file.buffer, { limitInputPixels: 60_000_000 }).metadata();
  } catch {
    throw new ImageError('Die Datei ist kein gültiges Bild.');
  }
  // Der tatsächliche Inhalt zählt, nicht Dateiendung oder Browser-Angabe
  if (!ALLOWED_FORMATS.includes(meta.format)) throw new ImageError('Bitte nur Bilder im Format JPG, PNG oder WebP hochladen.');
  const out = await sharp(file.buffer, { limitInputPixels: 60_000_000 })
    .rotate() // EXIF-Ausrichtung übernehmen (Handyfotos)
    .resize({ width: config.imageMaxWidth, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer(); // Metadaten (z. B. GPS) werden dabei entfernt
  const dir = uploadDir(config, site);
  fs.mkdirSync(dir, { recursive: true });
  const name = `news-${new Date().toISOString().slice(0, 10)}-${crypto.randomBytes(5).toString('hex')}.webp`;
  writeAtomic(path.join(dir, name), out);
  const relDir = site.upload_dir.replace(/\/+$/, '');
  return `${relDir}/${name}`;
}

/** Dateiname eines Bildes aus dem Upload-Ordner (für die Vorschau im Cockpit), sonst null. */
function uploadedName(site, image) {
  if (!image) return null;
  const prefix = site.upload_dir.replace(/\/+$/, '') + '/';
  if (!image.startsWith(prefix)) return null;
  const name = image.slice(prefix.length);
  return /^[a-z0-9-]{1,80}\.webp$/.test(name) ? name : null;
}

module.exports = { saveNewsImage, uploadedName, ImageError };
