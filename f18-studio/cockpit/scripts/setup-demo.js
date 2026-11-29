'use strict';
/*
 * Richtet die lokale Demo ein (idempotent):
 *  - kopiert golf-duderstadt-v2/ (aktueller Entwurf) und golf-duderstadt/ (v1)
 *    nach demo-site/sites/ – die Originale werden nie verändert
 *  - legt zwei Websites, einen Demo-Admin und einen Club-Zugang an
 *  - übernimmt die vorhandenen Inhalte als Startdaten und veröffentlicht sie
 * Mit --reset wird demo-site/ vorher gelöscht.
 */
const fs = require('node:fs');
const path = require('node:path');
process.env.ENV_FILE = process.env.ENV_FILE || 'demo.env';
const { loadConfig, APP_DIR } = require('../src/config');
const { openDb } = require('../src/db');
const { createStore } = require('../src/store');
const { hashPassword } = require('../src/auth');
const { readImport, importInto } = require('../src/importer');
const { validateSite } = require('../src/sites');
const { safeJoinReal, siteRoot } = require('../src/paths');

const REPO = path.resolve(APP_DIR, '..', '..');
const DEMO_DIR = path.join(APP_DIR, 'demo-site');

const SITES = [
  {
    source: 'golf-duderstadt-v2',
    site: {
      slug: 'duderstadt', name: 'Golfclub Rittergut Rothenberger Haus', domain: 'golf-duderstadt.de',
      public_url: '/vorschau/duderstadt/', root_dir: 'golf-duderstadt-v2',
      output_file: 'status.js', format: 'gcrr-status-v2', global_name: 'GCRR_STATUS',
      extra_file: 'inhalte.js', extra_format: 'js-global', extra_global_name: 'GCRR_INHALTE',
      upload_dir: 'uploads', modules: ['status', 'news', 'tournaments', 'hours'],
    },
  },
  {
    source: 'golf-duderstadt',
    site: {
      slug: 'duderstadt-v1', name: 'Duderstadt – Prototyp v1 (Testmandant)', domain: '',
      public_url: '/vorschau/duderstadt-v1/', root_dir: 'golf-duderstadt-v1',
      output_file: 'assets/js/data.js', format: 'js-global', global_name: 'GCRR',
      upload_dir: 'assets/uploads', modules: ['status', 'news'],
    },
  },
];

const DEMO_USERS = [
  { email: 'admin@demo.f18', name: 'F18 Demo-Admin', password: 'demo-admin-2026', role: 'admin', modules: [] },
  { email: 'sekretariat@demo.f18', name: 'Sekretariat Duderstadt', password: 'demo-club-2026', role: 'club', site: 'duderstadt', modules: ['status', 'news', 'tournaments', 'hours'] },
];

(async () => {
  if (process.argv.includes('--reset')) fs.rmSync(DEMO_DIR, { recursive: true, force: true });
  const config = loadConfig();
  fs.mkdirSync(config.sitesRoot, { recursive: true });

  for (const { source, site } of SITES) {
    const src = path.join(REPO, source);
    const dest = path.join(config.sitesRoot, site.root_dir);
    if (!fs.existsSync(dest)) {
      if (!fs.existsSync(src)) { console.warn(`Quelle fehlt, übersprungen: ${src}`); continue; }
      fs.cpSync(src, dest, { recursive: true, filter: (p) => !/(^|[\\/])\.git([\\/]|$)/.test(p) });
      console.log(`Kopie angelegt: ${path.relative(APP_DIR, dest)}  (Original: ${source}/)`);
    }
  }

  const db = openDb(config.databasePath);
  const store = createStore(db, config);
  for (const { site } of SITES) {
    if (!fs.existsSync(path.join(config.sitesRoot, site.root_dir))) continue;
    let s = store.getSiteBySlug(site.slug);
    if (!s) {
      validateSite(site, config, { store });
      s = store.createSite(site);
      console.log(`Website angelegt: ${s.name} (${s.slug})`);
      const root = siteRoot(config, s);
      const imported = readImport(safeJoinReal(root, s.output_file), s.format, s.global_name);
      const r = importInto(store, s, imported, { label: 'Import ' + s.output_file });
      console.log(`  Startdaten übernommen: ${r.done.join(', ') || '–'}`);
    }
  }
  // Demo-Inhalte für Module, die v2 noch nicht aus einer Datei liest
  const v2 = store.getSiteBySlug('duderstadt');
  if (v2) {
    if (store.getContent(v2.id, 'news') === undefined) {
      const v1file = path.join(REPO, 'golf-duderstadt', 'assets', 'js', 'data.js');
      if (fs.existsSync(v1file)) {
        const imp = readImport(v1file, 'js-global', 'GCRR');
        importInto(store, v2, { news: imp.news }, { label: 'Import News aus golf-duderstadt/data.js' });
      }
    }
    if (store.getContent(v2.id, 'tournaments') === undefined) {
      store.saveOnly(v2, 'tournaments', [
        { id: 'demo1', date: '2027-04-18', until: '', name: 'Saisoneröffnung', format: 'Vierer mit Auswahldrive, vorgabewirksam', link: '' },
        { id: 'demo2', date: '2027-08-28', until: '2027-08-29', name: 'Clubmeisterschaft', format: 'Zählspiel über 36 Loch', link: '' },
      ], null, 'Demo: Beispiel-Turniere');
    }
    if (store.getContent(v2.id, 'hours') === undefined) {
      store.saveOnly(v2, 'hours', {
        notice: 'Über die Feiertage gelten abweichende Zeiten.',
        areas: [
          { name: 'Sekretariat', note: 'Im Winter nur nach Vereinbarung.', times: [{ days: 'Mo – Fr', time: '9:00 – 13:00 Uhr' }] },
          { name: 'Restaurant', note: 'Winterpause bis März.', times: [{ days: 'Di – So', time: 'ab 11:30 Uhr' }] },
          { name: 'Proshop', note: '', times: [{ days: 'täglich', time: '9:00 – 18:00 Uhr (Saison)' }] },
        ],
      }, null, 'Demo: Beispiel-Öffnungszeiten');
    }
  }

  for (const u of DEMO_USERS) {
    if (store.getUserByEmail(u.email)) continue;
    const site = u.site ? store.getSiteBySlug(u.site) : null;
    if (u.site && !site) continue;
    store.createUser({ ...u, site_id: site ? site.id : null, password_hash: await hashPassword(u.password) });
    console.log(`Demo-Zugang: ${u.email} / ${u.password}`);
  }

  for (const s of store.listSites()) {
    try { store.republish(s); } catch (e) { console.warn(`Veröffentlichen ${s.slug}: ${e.message}`); }
  }
  db.close();
  console.log(`\nDemo bereit. Start: npm run demo  →  http://${config.host}:${config.port}/`);
  console.log('Admin: admin@demo.f18 / demo-admin-2026 · Club: sekretariat@demo.f18 / demo-club-2026');
})().catch((e) => { console.error(e); process.exit(1); });
