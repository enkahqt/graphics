'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, statusForm, readGlobal } = require('./helpers');

let env;
before(async () => { env = await setup(); });
after(() => env.close());

test('Jede Änderung wird als Version gespeichert (wer, wann, was)', async () => {
  const c = await env.login('clubA');
  await c.post('/s/club-a/platzstatus', statusForm([{ label: 'Loch 1 – 18', state: 'open', text: 'Geöffnet' }]));
  const v = env.store.listVersions(env.siteA.id, ['status'])[0];
  assert.equal(v.module, 'status');
  assert.equal(v.user_id, env.users.clubA.id);
  assert.equal(v.user_name, 'Sekretariat A');
  assert.equal(v.summary, 'Platzstatus gespeichert');
  assert.ok(Date.now() - Date.parse(v.created_at) < 60_000);
  const page = await c.get('/s/club-a/versionen');
  assert.equal(page.status, 200);
  assert.match(page.text_, /Platzstatus gespeichert/);
  assert.match(page.text_, /Sekretariat A/);
});

test('Eine frühere Version lässt sich mit einem Klick wiederherstellen', async () => {
  const c = await env.login('clubA');
  await c.post('/s/club-a/platzstatus', statusForm([{ label: 'Stand A', state: 'open', text: 'Geöffnet' }]));
  const vA = env.store.listVersions(env.siteA.id, ['status'])[0];
  await c.post('/s/club-a/platzstatus', statusForm([{ label: 'Stand B', state: 'closed', text: 'Geschlossen' }]));
  assert.equal(readGlobal(env.paths.a, 'GCRR').status.items[0].label, 'Stand B');

  const r = await c.post(`/s/club-a/versionen/${vA.id}/wiederherstellen`, {});
  assert.equal(r.status, 303);
  const data = readGlobal(env.paths.a, 'GCRR');
  assert.equal(data.status.items[0].label, 'Stand A', 'Datei zeigt wiederhergestellten Stand');
  assert.equal(data.holes.length, 18, 'holes weiterhin vorhanden');
  assert.deepEqual(env.store.getContent(env.siteA.id, 'status').items, [{ label: 'Stand A', state: 'open', text: 'Geöffnet' }]);
  const latest = env.store.listVersions(env.siteA.id, ['status'])[0];
  assert.match(latest.summary, /^Wiederhergestellt: Stand vom /);
  assert.ok(latest.id > vA.id, 'Wiederherstellen erzeugt selbst eine neue Version');
});

test('Gelöschte News lassen sich über den Verlauf zurückholen', async () => {
  const c = await env.login('clubA');
  const before = env.store.getContent(env.siteA.id, 'news');
  const victim = before[0];
  await c.post(`/s/club-a/news/${victim.id}/loeschen`, {});
  assert.ok(!readGlobal(env.paths.a, 'GCRR').news.some((n) => n.title === victim.title));
  const del = env.store.listVersions(env.siteA.id, ['news'])[0];
  assert.match(del.summary, /gelöscht/);
  const prev = env.store.listVersions(env.siteA.id, ['news'])[1];
  await c.post(`/s/club-a/versionen/${prev.id}/wiederherstellen`, {});
  assert.ok(readGlobal(env.paths.a, 'GCRR').news.some((n) => n.title === victim.title));
});
