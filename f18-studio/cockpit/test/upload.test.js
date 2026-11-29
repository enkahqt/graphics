'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const { setup, readGlobal } = require('./helpers');

let env;
before(async () => { env = await setup({ uploadMaxMb: 2 }); });
after(() => env.close());

test('Bild wird auf max. 1600 px Breite als WebP im Ausgabeordner der Website abgelegt', async () => {
  const png = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: '#B8975A' } }).png().toBuffer();
  const c = await env.login('clubA');
  const r = await c.postMultipart('/s/club-a/news', { date: '2026-11-29', cat: 'Platz', title: 'Mit Bild', text: '', published: '1' }, { buffer: png, type: 'image/png', name: 'foto.png' });
  assert.equal(r.status, 303, r.text_.slice(0, 300));
  const item = readGlobal(env.paths.a, 'GCRR').news.find((n) => n.title === 'Mit Bild');
  assert.match(item.image, /^assets\/uploads\/news-\d{4}-\d{2}-\d{2}-[a-f0-9]{10}\.webp$/);
  const file = path.join(env.config.sitesRoot, 'club-a', item.image);
  const meta = await sharp(file).metadata();
  assert.equal(meta.format, 'webp');
  assert.equal(meta.width, 1600);
  assert.equal(meta.height, 800);
  // Vorschau im Cockpit nur für Berechtigte
  const name = path.basename(item.image);
  assert.equal((await c.get(`/s/club-a/bild/${name}`)).status, 200);
  const b = await env.login('clubB');
  assert.equal((await b.get(`/s/club-a/bild/${name}`)).status, 403);
});

test('Kleine Bilder werden nicht vergrößert', async () => {
  const jpg = await sharp({ create: { width: 800, height: 600, channels: 3, background: '#152621' } }).jpeg().toBuffer();
  const c = await env.login('clubA');
  await c.postMultipart('/s/club-a/news', { date: '2026-11-29', title: 'Klein', published: '1' }, { buffer: jpg, type: 'image/jpeg', name: 'klein.jpg' });
  const item = readGlobal(env.paths.a, 'GCRR').news.find((n) => n.title === 'Klein');
  assert.equal((await sharp(path.join(env.config.sitesRoot, 'club-a', item.image)).metadata()).width, 800);
});

test('Keine Bilddatei (falscher Typ oder getarnt) wird abgewiesen', async () => {
  const c = await env.login('clubA');
  const before = env.store.getContent(env.siteA.id, 'news').length;
  let r = await c.postMultipart('/s/club-a/news', { date: '2026-11-29', title: 'PDF', published: '1' }, { buffer: Buffer.from('%PDF-1.4'), type: 'application/pdf', name: 'x.pdf' });
  assert.equal(r.status, 422);
  assert.match(r.text_, /nur Bilder/);
  r = await c.postMultipart('/s/club-a/news', { date: '2026-11-29', title: 'Getarnt', published: '1' }, { buffer: Buffer.from('<?php echo 1; ?>'), type: 'image/png', name: 'x.png' });
  assert.equal(r.status, 422);
  assert.match(r.text_, /kein gültiges Bild/);
  r = await c.postMultipart('/s/club-a/news', { date: '2026-11-29', title: 'SVG', published: '1' }, { buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), type: 'image/svg+xml', name: 'x.svg' });
  assert.equal(r.status, 422);
  assert.equal(env.store.getContent(env.siteA.id, 'news').length, before);
});

test('Zu große Dateien werden abgewiesen', async () => {
  const c = await env.login('clubA');
  const big = Buffer.alloc(3 * 1024 * 1024, 1);
  const r = await c.postMultipart('/s/club-a/news', { date: '2026-11-29', title: 'Riesig', published: '1' }, { buffer: big, type: 'image/jpeg', name: 'gross.jpg' });
  assert.equal(r.status, 422);
  assert.match(r.text_, /zu groß/);
  const files = fs.existsSync(path.join(env.config.sitesRoot, 'club-a', 'assets', 'uploads')) ? fs.readdirSync(path.join(env.config.sitesRoot, 'club-a', 'assets', 'uploads')) : [];
  assert.ok(files.every((f) => f.endsWith('.webp')));
});
