'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { setup, statusForm } = require('./helpers');

let env;
before(async () => { env = await setup(); });
after(() => env.close());

test('POST ohne CSRF-Token wird abgelehnt', async () => {
  const c = await env.login('admin');
  const before = fs.readFileSync(env.paths.a, 'utf8');
  const r = await c.post('/s/club-a/platzstatus', statusForm([{ label: 'X', state: 'open' }]), { noCsrf: true });
  assert.equal(r.status, 403);
  assert.match(r.text_, /Sicherheitsprüfung fehlgeschlagen/);
  assert.equal(fs.readFileSync(env.paths.a, 'utf8'), before);
});

test('POST mit falschem oder fremdem CSRF-Token wird abgelehnt', async () => {
  const c = await env.login('admin');
  const other = await env.login('clubA');
  const foreign = await other.csrf('/konto');
  let r = await c.post('/s/club-a/platzstatus', { ...statusForm([{ label: 'X', state: 'open' }]), _csrf: 'falsch' });
  assert.equal(r.status, 403);
  r = await c.post('/s/club-a/platzstatus', { ...statusForm([{ label: 'X', state: 'open' }]), _csrf: foreign });
  assert.equal(r.status, 403);
});

test('Login-Formular ist ebenfalls CSRF-geschützt', async () => {
  const c = env.client();
  const r = await c.request('POST', '/login', { form: { email: 'admin@test.de', password: 'admin-passwort-123' } });
  assert.equal(r.status, 403);
});

test('Multipart-Formular (Bild-Upload) ohne Token wird abgelehnt', async () => {
  const c = await env.login('admin');
  const fd = new FormData();
  fd.append('date', '2026-11-29'); fd.append('title', 'Ohne Token');
  const r = await fetch(env.base + '/s/club-a/news', { method: 'POST', headers: { cookie: c.cookieHeader() }, body: fd, redirect: 'manual' });
  assert.equal(r.status, 403);
});

test('POST mit gültigem Token funktioniert', async () => {
  const c = await env.login('admin');
  const r = await c.post('/s/club-a/platzstatus', statusForm([{ label: 'Loch 1 – 9', state: 'open', text: 'Geöffnet' }]));
  assert.equal(r.status, 303);
});
