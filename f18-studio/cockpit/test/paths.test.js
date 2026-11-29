'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { setup } = require('./helpers');
const { safeJoin, safeJoinReal, PathError } = require('../src/paths');

let env;
before(async () => { env = await setup(); });
after(() => env.close());

test('safeJoin verhindert Path-Traversal', () => {
  const base = '/srv/sites';
  assert.equal(safeJoin(base, 'club/assets/js/data.js'), '/srv/sites/club/assets/js/data.js');
  for (const bad of ['../etc/passwd', 'club/../../x', '/etc/passwd', 'club/.git/config', 'a\\..\\b', 'a\0b', '']) {
    assert.throws(() => safeJoin(base, bad), PathError, bad);
  }
});

test('Symlinks aus dem Website-Ordner heraus werden erkannt', () => {
  const root = path.join(env.config.sitesRoot, 'club-a');
  const link = path.join(root, 'raus');
  fs.symlinkSync(env.dir, link);
  assert.throws(() => safeJoinReal(root, 'raus/test.db'), PathError);
  fs.unlinkSync(link);
});

test('Admin kann keine Website mit Pfaden außerhalb von SITES_ROOT anlegen', async () => {
  const c = await env.login('admin');
  const base = { name: 'Böse', slug: 'boese', domain: '', public_url: '', format: 'js-global', global_name: 'GCRR', upload_dir: 'assets/uploads', modules: 'status' };
  let r = await c.post('/admin/websites', { ...base, root_dir: '../', output_file: 'data.js' });
  assert.equal(r.status, 422);
  r = await c.post('/admin/websites', { ...base, root_dir: 'club-a', output_file: '../../test.db' });
  assert.equal(r.status, 422);
  assert.match(r.text_, /„\.\.“/);
  r = await c.post('/admin/websites', { ...base, root_dir: 'club-a', output_file: 'x.js', upload_dir: '/tmp' });
  assert.equal(r.status, 422);
  assert.equal(env.store.getSiteBySlug('boese'), undefined);
});

test('Bild-Route akzeptiert keine Pfadangaben', async () => {
  const c = await env.login('admin');
  for (const p of ['..%2F..%2Ftest.db', '..%2Fjs%2Fdata.js', 'x.js']) {
    const r = await c.get('/s/club-a/bild/' + p);
    assert.equal(r.status, 404, p);
  }
});
