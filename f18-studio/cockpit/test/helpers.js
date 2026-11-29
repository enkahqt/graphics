'use strict';
/* Testumgebung: temporärer Ordner mit Kopien der Duderstadt-Daten, eigene DB, Server auf freiem Port. */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { loadConfig } = require('../src/config');
const { openDb } = require('../src/db');
const { createApp } = require('../src/app');
const { hashPassword } = require('../src/auth');
const { readImport, importInto } = require('../src/importer');

const REPO = path.resolve(__dirname, '..', '..', '..');
const V1_DATA = path.join(REPO, 'golf-duderstadt', 'assets', 'js', 'data.js');
const V2_STATUS = path.join(REPO, 'golf-duderstadt-v2', 'status.js');

const PASSWORDS = { admin: 'admin-passwort-123', clubA: 'club-a-passwort-123', clubB: 'club-b-passwort-123' };

async function setup(overrides = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'f18-cockpit-test-'));
  const sitesRoot = path.join(dir, 'sites');
  fs.mkdirSync(path.join(sitesRoot, 'club-a', 'assets', 'js'), { recursive: true });
  fs.copyFileSync(V1_DATA, path.join(sitesRoot, 'club-a', 'assets', 'js', 'data.js'));
  fs.mkdirSync(path.join(sitesRoot, 'club-b'), { recursive: true });
  if (fs.existsSync(V2_STATUS)) fs.copyFileSync(V2_STATUS, path.join(sitesRoot, 'club-b', 'status.js'));

  const config = loadConfig({
    databasePath: path.join(dir, 'test.db'), sitesRoot, sessionSecret: 'x'.repeat(40), cookieSecure: false,
    loginMaxAttempts: 50, previewSites: false, ...overrides,
  }, { readEnvFile: false });
  const db = openDb(config.databasePath);
  const app = createApp({ config, db });
  const store = app.locals.store;

  const siteA = store.createSite({
    slug: 'club-a', name: 'Club A (v1-Format)', domain: 'club-a.de', public_url: 'https://club-a.de/', root_dir: 'club-a',
    output_file: 'assets/js/data.js', format: 'js-global', global_name: 'GCRR', upload_dir: 'assets/uploads', modules: ['status', 'news', 'tournaments', 'hours'],
  });
  const siteB = store.createSite({
    slug: 'club-b', name: 'Club B (v2-Format)', domain: 'club-b.de', public_url: 'https://club-b.de/', root_dir: 'club-b',
    output_file: 'status.js', format: 'gcrr-status-v2', global_name: 'GCRR_STATUS',
    extra_file: 'inhalte.js', extra_format: 'js-global', extra_global_name: 'GCRR_INHALTE', upload_dir: 'uploads', modules: ['status', 'news'],
  });
  importInto(store, siteA, readImport(path.join(sitesRoot, 'club-a', 'assets', 'js', 'data.js'), 'js-global', 'GCRR'));
  if (fs.existsSync(V2_STATUS)) importInto(store, siteB, readImport(path.join(sitesRoot, 'club-b', 'status.js'), 'gcrr-status-v2', 'GCRR_STATUS'));

  const users = {
    admin: store.createUser({ email: 'admin@test.de', name: 'Admin', password_hash: await hashPassword(PASSWORDS.admin), role: 'admin', modules: [] }),
    clubA: store.createUser({ email: 'a@test.de', name: 'Sekretariat A', password_hash: await hashPassword(PASSWORDS.clubA), role: 'club', site_id: siteA.id, modules: ['status', 'news'] }),
    clubB: store.createUser({ email: 'b@test.de', name: 'Sekretariat B', password_hash: await hashPassword(PASSWORDS.clubB), role: 'club', site_id: siteB.id, modules: ['status', 'news'] }),
  };

  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;

  return {
    dir, config, db, app, store, siteA, siteB, users, base,
    paths: {
      a: path.join(sitesRoot, 'club-a', 'assets', 'js', 'data.js'),
      b: path.join(sitesRoot, 'club-b', 'status.js'),
      bExtra: path.join(sitesRoot, 'club-b', 'inhalte.js'),
    },
    client: () => new Client(base),
    async login(who) {
      const c = new Client(base);
      const r = await c.loginAs(users[who].email, PASSWORDS[who]);
      if (r.status !== 303) throw new Error('Login fehlgeschlagen: ' + r.status);
      return c;
    },
    async close() {
      await new Promise((r) => server.close(r));
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

/** Minimaler HTTP-Client mit Cookie-Speicher. */
class Client {
  constructor(base) { this.base = base; this.cookies = {}; }

  cookieHeader() { return Object.entries(this.cookies).map(([k, v]) => `${k}=${v}`).join('; '); }

  storeCookies(res) {
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(';');
      const i = pair.indexOf('=');
      const k = pair.slice(0, i); const v = pair.slice(i + 1);
      if (/expires=Thu, 01 Jan 1970/i.test(c) || v === '') delete this.cookies[k]; else this.cookies[k] = v;
    }
  }

  async request(method, url, { form, body, headers = {} } = {}) {
    const h = { cookie: this.cookieHeader(), ...headers };
    let b = body;
    if (form) { b = new URLSearchParams(form).toString(); h['content-type'] = 'application/x-www-form-urlencoded'; }
    const res = await fetch(this.base + url, { method, headers: h, body: b, redirect: 'manual' });
    this.storeCookies(res);
    res.text_ = await res.text();
    return res;
  }

  get(url) { return this.request('GET', url); }

  /** CSRF-Token aus einer Seite lesen. */
  async csrf(url = '/login') {
    const r = await this.get(url);
    const m = r.text_.match(/name="_csrf" value="([^"]+)"/);
    if (!m) throw new Error('kein CSRF-Token auf ' + url + ' (' + r.status + ')');
    return m[1].replace(/&amp;/g, '&');
  }

  async post(url, form, { csrfFrom, noCsrf } = {}) {
    const data = { ...form };
    if (!noCsrf && data._csrf === undefined) data._csrf = await this.csrf(csrfFrom || '/konto');
    return this.request('POST', url, { form: data });
  }

  async postMultipart(url, fields, file, { csrfFrom } = {}) {
    const fd = new FormData();
    fd.append('_csrf', await this.csrf(csrfFrom || '/konto'));
    for (const [k, v] of Object.entries(fields)) fd.append(k, v);
    if (file) fd.append('bild', new Blob([file.buffer], { type: file.type }), file.name);
    const res = await fetch(this.base + url, { method: 'POST', headers: { cookie: this.cookieHeader() }, body: fd, redirect: 'manual' });
    this.storeCookies(res);
    res.text_ = await res.text();
    return res;
  }

  async loginAs(email, password) {
    const t = await this.csrf('/login');
    return this.request('POST', '/login', { form: { _csrf: t, email, password } });
  }
}

/** Formularfelder für den Platzstatus aus einer Liste bauen. */
function statusForm(items, extra = {}) {
  const f = { count: String(items.length), op: 'save', notice: '', ...extra };
  items.forEach((it, i) => { f[`label_${i}`] = it.label; f[`state_${i}`] = it.state; f[`text_${i}`] = it.text || ''; });
  return f;
}

/** Ausgabedatei wie im Browser auswerten. */
function readGlobal(file, name) {
  const vm = require('node:vm');
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), sandbox);
  return JSON.parse(JSON.stringify(sandbox.window[name]));
}

module.exports = { setup, statusForm, readGlobal, PASSWORDS, V1_DATA, V2_STATUS };
