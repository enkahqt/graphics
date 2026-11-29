'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, PASSWORDS } = require('./helpers');

let env;
before(async () => { env = await setup(); });
after(() => env.close());

test('Login mit richtigem Passwort setzt sicheres Session-Cookie und leitet weiter', async () => {
  const c = env.client();
  const t = await c.csrf('/login');
  const r = await c.request('POST', '/login', { form: { _csrf: t, email: 'admin@test.de', password: PASSWORDS.admin } });
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), '/');
  const sid = r.headers.getSetCookie().find((h) => h.startsWith('f18c_sid='));
  assert.ok(sid, 'Session-Cookie gesetzt');
  assert.match(sid, /HttpOnly/i);
  assert.match(sid, /SameSite=Lax/i);
  const dash = await c.get('/');
  assert.equal(dash.status, 200);
  assert.match(dash.text_, /Alle Websites/);
});

test('Login mit falschem Passwort oder unbekannter E-Mail schlägt fehl', async () => {
  const c = env.client();
  let r = await c.loginAs('admin@test.de', 'falsch-falsch-falsch');
  assert.equal(r.status, 401);
  assert.match(r.text_, /E-Mail-Adresse oder Passwort ist falsch/);
  r = await c.loginAs('gibtsnicht@test.de', 'egal-egal-egal');
  assert.equal(r.status, 401);
  assert.ok(!c.cookies.f18c_sid);
});

test('Ohne Login werden geschützte Seiten zur Anmeldung umgeleitet', async () => {
  const c = env.client();
  for (const url of ['/', '/s/club-a', '/s/club-a/platzstatus', '/admin/nutzer']) {
    const r = await c.get(url);
    assert.equal(r.status, 303, url);
    assert.match(r.headers.get('location'), /^\/login/);
  }
});

test('Session-Cookie ist in Produktion secure', async () => {
  const prod = await setup({ cookieSecure: true });
  try {
    const c = prod.client();
    const t = await c.csrf('/login');
    const r = await c.request('POST', '/login', { form: { _csrf: t, email: 'admin@test.de', password: PASSWORDS.admin } });
    assert.match(r.headers.getSetCookie().find((h) => h.startsWith('f18c_sid=')), /Secure/);
  } finally { await prod.close(); }
});

test('Abmelden beendet die Session serverseitig', async () => {
  const c = await env.login('admin');
  const oldSid = c.cookies.f18c_sid;
  const r = await c.post('/logout', {});
  assert.equal(r.status, 303);
  // altes Cookie erneut verwenden → nicht mehr gültig
  c.cookies.f18c_sid = oldSid;
  const again = await c.get('/');
  assert.equal(again.status, 303);
});

test('Login-Rate-Limit sperrt nach zu vielen Fehlversuchen', async () => {
  const limited = await setup({ loginMaxAttempts: 3 });
  try {
    const c = limited.client();
    for (let i = 0; i < 3; i++) assert.equal((await c.loginAs('admin@test.de', 'falsch-' + i + '-xxxxx')).status, 401);
    const r = await c.loginAs('admin@test.de', PASSWORDS.admin); // auch richtiges Passwort wird abgewiesen
    assert.equal(r.status, 429);
    assert.match(r.text_, /Zu viele Anmeldeversuche/);
  } finally { await limited.close(); }
});

test('Weiterleitung nach Login nur auf interne Pfade (kein Open Redirect)', async () => {
  const c = env.client();
  const t = await c.csrf('/login');
  const r = await c.request('POST', '/login', { form: { _csrf: t, email: 'admin@test.de', password: PASSWORDS.admin, weiter: '//evil.example/' } });
  assert.equal(r.headers.get('location'), '/');
});
