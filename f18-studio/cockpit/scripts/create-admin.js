'use strict';
/*
 * Legt den ersten Admin an (oder setzt mit --reset das Passwort neu).
 *   ADMIN_EMAIL=nico@f18studio.de ADMIN_PASSWORD='…' ADMIN_NAME='Nico' node scripts/create-admin.js
 */
const { loadConfig } = require('../src/config');
const { openDb } = require('../src/db');
const { createStore } = require('../src/store');
const { hashPassword, passwordProblem } = require('../src/auth');

(async () => {
  const config = loadConfig();
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = process.env.ADMIN_NAME || 'F18 Admin';
  const reset = process.argv.includes('--reset');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { console.error('ADMIN_EMAIL fehlt oder ist ungültig.'); process.exit(1); }
  const prob = passwordProblem(password);
  if (prob) { console.error('ADMIN_PASSWORD: ' + prob); process.exit(1); }
  const db = openDb(config.databasePath);
  const store = createStore(db, config);
  const existing = store.getUserByEmail(email);
  const hash = await hashPassword(password);
  if (existing) {
    if (!reset) { console.error(`Nutzer ${email} existiert bereits. Mit --reset wird das Passwort neu gesetzt.`); process.exit(1); }
    store.setPassword(existing.id, hash);
    store.updateUser(existing.id, { ...existing, role: 'admin', active: true });
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(existing.id);
    console.log(`Passwort für ${email} neu gesetzt (Rolle admin, aktiv).`);
  } else {
    store.createUser({ email, name, password_hash: hash, role: 'admin', modules: [] });
    console.log(`Admin ${email} angelegt.`);
  }
  db.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
