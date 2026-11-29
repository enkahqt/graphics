'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { setup, statusForm } = require('./helpers');

let env;
before(async () => { env = await setup(); });
after(() => env.close());

test('Club-Nutzer sieht nur die eigene Website', async () => {
  const a = await env.login('clubA');
  const home = await a.get('/');
  assert.equal(home.status, 303);
  assert.equal(home.headers.get('location'), '/s/club-a');
  assert.equal((await a.get('/s/club-a')).status, 200);
  assert.equal((await a.get('/s/club-a/platzstatus')).status, 200);
  assert.equal((await a.get('/s/club-b')).status, 403);
  assert.equal((await a.get('/s/club-b/platzstatus')).status, 403);
  assert.equal((await a.get('/s/club-b/versionen')).status, 403);
});

test('Club-Nutzer kann keine fremde Website ändern', async () => {
  const a = await env.login('clubA');
  const before = fs.readFileSync(env.paths.b, 'utf8');
  const r = await a.post('/s/club-b/platzstatus', statusForm([{ label: 'Gehackt', state: 'closed', text: 'x' }]));
  assert.equal(r.status, 403);
  assert.equal(fs.readFileSync(env.paths.b, 'utf8'), before, 'Datei von Club B unverändert');
  const news = await a.post('/s/club-b/news', { date: '2026-11-29', title: 'Fremd', cat: '', text: '', published: '1' });
  assert.equal(news.status, 403);
  assert.equal(env.store.getContent(env.siteB.id, 'news'), undefined);
});

test('Club-Nutzer kann nicht freigegebene Module nicht nutzen', async () => {
  const a = await env.login('clubA'); // Club A hat nur status + news
  assert.equal((await a.get('/s/club-a/turniere')).status, 403);
  const r = await a.post('/s/club-a/turniere', { date: '2027-05-01', name: 'Test', format: '', link: '' });
  assert.equal(r.status, 403);
  assert.equal((await a.get('/s/club-a/oeffnungszeiten')).status, 403);
});

test('Club-Nutzer hat keinen Zugriff auf die Verwaltung', async () => {
  const a = await env.login('clubA');
  for (const url of ['/admin/websites', '/admin/nutzer', '/admin/nutzer/1', '/admin/websites/1']) {
    assert.equal((await a.get(url)).status, 403, url);
  }
  const r = await a.post('/admin/nutzer', { email: 'neu@test.de', password: 'langes-passwort-1', role: 'admin' });
  assert.equal(r.status, 403);
  assert.equal(env.store.getUserByEmail('neu@test.de'), undefined);
});

test('Club-Nutzer kann keine Version einer fremden Website wiederherstellen', async () => {
  const b = await env.login('clubB');
  await b.post('/s/club-b/platzstatus', statusForm([{ label: 'Loch 1 – 9', state: 'open', text: 'Geöffnet' }]));
  const vB = env.store.listVersions(env.siteB.id, ['status'])[0];
  const a = await env.login('clubA');
  const r = await a.post(`/s/club-b/versionen/${vB.id}/wiederherstellen`, {});
  assert.equal(r.status, 403);
  // Version von B über die URL von A → nicht gefunden
  const r2 = await a.post(`/s/club-a/versionen/${vB.id}/wiederherstellen`, {});
  assert.equal(r2.status, 404);
});

test('Admin darf alle Websites bearbeiten', async () => {
  const admin = await env.login('admin');
  assert.equal((await admin.get('/s/club-a/turniere')).status, 200);
  assert.equal((await admin.get('/s/club-b/platzstatus')).status, 200);
  const r = await admin.post('/s/club-a/turniere', { date: '2027-05-01', until: '', name: 'Frühjahrspreis', format: 'Stableford', link: '' });
  assert.equal(r.status, 303);
});

test('Deaktivierter Nutzer verliert sofort den Zugang', async () => {
  const a = await env.login('clubA');
  const admin = await env.login('admin');
  const u = env.users.clubA;
  const r = await admin.post(`/admin/nutzer/${u.id}`, { name: u.name, email: u.email, role: 'club', site_id: String(env.siteA.id), modules: 'status' });
  assert.equal(r.status, 303);
  assert.equal((await a.get('/s/club-a')).status, 303); // Session ungültig
  assert.equal((await a.loginAs(u.email, 'club-a-passwort-123')).status, 401);
});
