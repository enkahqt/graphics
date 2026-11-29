'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { setup, statusForm, readGlobal, V1_DATA, V2_STATUS } = require('./helpers');
const { germanDate, germanLongDate } = require('../src/modules');
const { writeAtomic } = require('../src/publish');

let env;
before(async () => { env = await setup(); });
after(() => env.close());

const original = readGlobal(V1_DATA, 'GCRR');

test('Platzstatus speichern schreibt data.js und erhält holes unverändert', async () => {
  const c = await env.login('clubA');
  const r = await c.post('/s/club-a/platzstatus', statusForm([
    { label: 'Loch 1 – 9', state: 'open', text: 'Geöffnet' },
    { label: 'Loch 10 – 18', state: 'open', text: '' },
    { label: 'Proshop', state: 'info', text: 'Nach Vereinbarung' },
  ], { notice: 'Alle 18 Loch bespielbar.' }));
  assert.equal(r.status, 303);
  const data = readGlobal(env.paths.a, 'GCRR');
  assert.deepEqual(data.holes, original.holes, 'holes unverändert');
  assert.equal(data.holes.length, 18);
  assert.equal(data.status.items.length, 3);
  assert.deepEqual(data.status.items[1], { label: 'Loch 10 – 18', state: 'open', text: 'Geöffnet' }, 'Standardtext ergänzt');
  assert.equal(data.status.notice, 'Alle 18 Loch bespielbar.');
  assert.equal(data.status.updated, germanDate(new Date()), 'Stand automatisch auf heute');
  assert.deepEqual(data.news, original.news, 'News unverändert (importiert)');
  assert.deepEqual(Object.keys(data).slice(0, 3), ['status', 'news', 'holes'], 'Reihenfolge der Felder bleibt');
  const leftovers = fs.readdirSync(path.dirname(env.paths.a)).filter((f) => f.endsWith('.tmp'));
  assert.deepEqual(leftovers, [], 'keine temporären Dateien übrig');
});

test('Von Hand ergänzte Fremdfelder bleiben beim nächsten Speichern erhalten', async () => {
  const code = fs.readFileSync(env.paths.a, 'utf8') + '\nwindow.GCRR.sponsoren = ["Autohaus Muster"];\n';
  fs.writeFileSync(env.paths.a, code);
  const c = await env.login('admin');
  await c.post('/s/club-a/platzstatus', statusForm([{ label: 'Loch 1 – 18', state: 'closed', text: 'Frost' }]));
  const data = readGlobal(env.paths.a, 'GCRR');
  assert.deepEqual(data.sponsoren, ['Autohaus Muster']);
  assert.deepEqual(data.holes, original.holes);
  assert.equal(data.status.items[0].text, 'Frost');
});

test('News: Entwürfe erscheinen nicht, veröffentlichte schon (neueste zuerst)', async () => {
  const c = await env.login('clubA');
  await c.postMultipart('/s/club-a/news', { date: '2026-11-28', cat: 'Club', title: 'Entwurf-Meldung', text: 'geheim' });
  await c.postMultipart('/s/club-a/news', { date: '2026-11-29', cat: 'Platz', title: 'Neue Grüns', text: 'Die Grüns sind gestanzt.', published: '1' });
  const data = readGlobal(env.paths.a, 'GCRR');
  assert.equal(data.news[0].title, 'Neue Grüns');
  assert.ok(!data.news.some((n) => n.title === 'Entwurf-Meldung'));
  assert.deepEqual(Object.keys(data.news[0]), ['date', 'cat', 'title', 'text']);
  assert.deepEqual(data.holes, original.holes);
});

test('Turniere und Öffnungszeiten landen unter tournaments/hours in derselben Datei', async () => {
  const c = await env.login('admin');
  await c.post('/s/club-a/turniere', { date: '2027-08-28', until: '2027-08-29', name: 'Clubmeisterschaft', format: 'Zählspiel', link: 'https://example.org/ausschreibung' });
  await c.post('/s/club-a/turniere', { date: '2027-04-18', until: '', name: 'Saisoneröffnung', format: '', link: '' });
  await c.post('/s/club-a/oeffnungszeiten', { count: '1', name_0: 'Sekretariat', note_0: 'Im Winter nach Vereinbarung', rows_0: '2', days_0_0: 'Mo – Fr', time_0_0: '9 – 13 Uhr', days_0_1: '', time_0_1: '', notice: '', op: 'save' });
  const data = readGlobal(env.paths.a, 'GCRR');
  assert.deepEqual(data.tournaments.map((t) => t.name), ['Saisoneröffnung', 'Clubmeisterschaft']);
  assert.equal(data.tournaments[1].until, '2027-08-29');
  assert.equal(data.tournaments[1].link, 'https://example.org/ausschreibung');
  assert.deepEqual(data.hours, { notice: '', areas: [{ name: 'Sekretariat', times: [{ days: 'Mo – Fr', time: '9 – 13 Uhr' }], note: 'Im Winter nach Vereinbarung' }] });
  assert.deepEqual(data.holes, original.holes);
});

test('Ungültiger Turnier-Link wird abgewiesen', async () => {
  const c = await env.login('admin');
  const r = await c.post('/s/club-a/turniere', { date: '2027-05-01', name: 'X', format: '', link: 'javascript:alert(1)' });
  assert.equal(r.status, 422);
  assert.match(r.text_, /https:\/\//);
});

test('v2-Format: status.js im Schema GCRR_STATUS mit „none“, Langdatum, Saisonhinweis und Wetter', { skip: !fs.existsSync(V2_STATUS) }, async () => {
  fs.appendFileSync(env.paths.b, '\nwindow.GCRR_STATUS.extraVonHand = 42;\n');
  const c = await env.login('clubB');
  const r = await c.post('/s/club-b/platzstatus', statusForm([
    { label: 'Loch 1 – 9', state: 'open', text: 'Geöffnet' },
    { label: 'Golf Carts', state: 'none', text: '' },
    { label: 'Range <b>&</b> Shop', state: 'closed', text: 'Zu' },
  ], { notice: 'Hinweis "mit" Zeichen', season: 'Wintergreenfee 20 €', wtag_0: 'Mo', wtemp_0: '4°', wtext_0: 'Nebel', wtag_1: 'Di', wtemp_1: '6°', wtext_1: 'Sonne' }));
  assert.equal(r.status, 303);
  const s = readGlobal(env.paths.b, 'GCRR_STATUS');
  assert.equal(s.stand, germanLongDate(new Date()));
  assert.match(s.stand, /^\d{1,2}\. [A-ZÄÖÜ][a-zä]+ \d{4}$/);
  assert.equal(s.hinweis, 'Hinweis "mit" Zeichen', 'per textContent genutzt → nicht escapet');
  assert.equal(s.winterGreenfee, 'Wintergreenfee 20 €');
  assert.deepEqual(s.bereiche[1], { name: 'Golf Carts', state: 'none', label: 'Keine verfügbar' });
  assert.equal(s.bereiche[2].name, 'Range &lt;b&gt;&amp;&lt;/b&gt; Shop', 'innerHTML-Felder werden escapet');
  assert.deepEqual(s.wetter, [{ tag: 'Mo', temp: '4°', text: 'Nebel' }, { tag: 'Di', temp: '6°', text: 'Sonne' }]);
  assert.equal(s.extraVonHand, 42, 'Fremdfeld erhalten');
});

test('v2-Format: News gehen in die Zusatzdatei', { skip: !fs.existsSync(V2_STATUS) }, async () => {
  const c = await env.login('clubB');
  const r = await c.postMultipart('/s/club-b/news', { date: '2026-11-29', cat: 'Club', title: 'Weihnachtsfeier', text: 'Am 12.12.', published: '1' });
  assert.equal(r.status, 303);
  const x = readGlobal(env.paths.bExtra, 'GCRR_INHALTE');
  assert.equal(x.news[0].title, 'Weihnachtsfeier');
  const s = readGlobal(env.paths.b, 'GCRR_STATUS');
  assert.equal(s.news, undefined, 'status.js bleibt im v2-Schema');
});

test('Unlesbare Ausgabedatei wird nicht überschrieben und nichts gespeichert', async () => {
  fs.writeFileSync(env.paths.a, 'window.GCRR = { kaputt: ');
  const versionsBefore = env.store.listVersions(env.siteA.id, ['status']).length;
  const c = await env.login('admin');
  const r = await c.post('/s/club-a/platzstatus', statusForm([{ label: 'Loch 1 – 9', state: 'open', text: 'Geöffnet' }]));
  assert.equal(r.status, 500);
  assert.match(r.text_, /Veröffentlichen fehlgeschlagen/);
  assert.equal(fs.readFileSync(env.paths.a, 'utf8'), 'window.GCRR = { kaputt: ');
  assert.equal(env.store.listVersions(env.siteA.id, ['status']).length, versionsBefore, 'keine Version angelegt (Transaktion zurückgerollt)');
});

test('JSON-Format schreibt ein JSON-Objekt und erhält Fremdfelder', async () => {
  const s = env.store.getSiteBySlug('club-a');
  const jsonFile = path.join(env.config.sitesRoot, 'club-a', 'data', 'cockpit.json');
  fs.mkdirSync(path.dirname(jsonFile), { recursive: true });
  fs.writeFileSync(jsonFile, JSON.stringify({ holes: [{ n: 1 }] }));
  const site = env.store.updateSite(s.id, { ...s, output_file: 'data/cockpit.json', format: 'json', global_name: '' });
  env.store.republish(site);
  const data = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
  assert.deepEqual(data.holes, [{ n: 1 }]);
  assert.ok(Array.isArray(data.status.items));
  env.store.updateSite(s.id, s); // zurück
});

test('writeAtomic ersetzt die Datei vollständig', () => {
  const f = path.join(env.dir, 'atomic.txt');
  fs.writeFileSync(f, 'alt');
  writeAtomic(f, 'neu');
  assert.equal(fs.readFileSync(f, 'utf8'), 'neu');
  assert.deepEqual(fs.readdirSync(env.dir).filter((x) => x.includes('atomic') && x.endsWith('.tmp')), []);
});
