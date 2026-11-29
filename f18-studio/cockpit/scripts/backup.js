'use strict';
/*
 * Sicherung: Datenbank (konsistente Online-Kopie über die SQLite-Backup-API)
 * plus Upload-Ordner aller Websites als tar.gz.
 *   node scripts/backup.js [Zielordner]   (Standard: ./backups bzw. /backups im Container)
 * Behält die letzten BACKUP_KEEP_DAYS Tage (Standard 14).
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { loadConfig } = require('../src/config');
const { openDb } = require('../src/db');
const { createStore } = require('../src/store');
const { uploadDir } = require('../src/paths');

(async () => {
  const config = loadConfig();
  const target = path.resolve(process.argv[2] || (fs.existsSync('/backups') ? '/backups' : 'backups'));
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
  const dir = path.join(target, stamp);
  fs.mkdirSync(dir, { recursive: true });

  const db = openDb(config.databasePath);
  await db.backup(path.join(dir, 'cockpit.db'));
  const store = createStore(db, config);
  const uploads = [];
  for (const site of store.listSites()) {
    try {
      const u = uploadDir(config, site);
      if (fs.existsSync(u)) uploads.push(path.relative(config.sitesRoot, u));
    } catch { /* ungültiger Pfad → überspringen */ }
  }
  db.close();
  if (uploads.length) {
    execFileSync('tar', ['-czf', path.join(dir, 'uploads.tar.gz'), '-C', config.sitesRoot, ...uploads]);
  }
  console.log(`Sicherung erstellt: ${dir} (Datenbank${uploads.length ? ` + ${uploads.length} Upload-Ordner` : ''})`);

  const keepDays = parseInt(process.env.BACKUP_KEEP_DAYS, 10) || 14;
  const cutoff = Date.now() - keepDays * 86400000;
  for (const name of fs.readdirSync(target)) {
    const p = path.join(target, name);
    if (/^\d{4}-\d{2}-\d{2}-\d{2}-\d{2}$/.test(name) && fs.statSync(p).mtimeMs < cutoff) {
      fs.rmSync(p, { recursive: true, force: true });
      console.log(`Alte Sicherung gelöscht: ${name}`);
    }
  }
})().catch((e) => { console.error('Sicherung fehlgeschlagen: ' + e.message); process.exit(1); });
