'use strict';
/*
 * Oberflächen-Check mit Playwright gegen die laufende Demo (npm run demo).
 *   node tools/screenshots.js [http://127.0.0.1:3018]
 * Screenshots (Desktop 1440 px und iPhone 13) nach docs/screenshots/ und
 * Prüfungen, u. a. dass die Demo-Website nach einer Änderung den neuen
 * Platzstatus zeigt.
 */
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require('playwright');

const BASE = process.argv[2] || 'http://127.0.0.1:3018';
const OUT = path.join(__dirname, '..', 'docs', 'screenshots');
const FOTO = path.join(__dirname, '..', 'demo-site', 'sites', 'golf-duderstadt-v1', 'assets', 'img', 'panorama.webp');
fs.mkdirSync(OUT, { recursive: true });

const checks = [];
function check(ok, msg) { checks.push({ ok, msg }); console.log(`${ok ? '✓' : '✗'} ${msg}`); }
const shot = async (page, name, opts = {}) => { await page.waitForTimeout(250); await page.screenshot({ path: path.join(OUT, name), ...opts }); console.log('  Screenshot ' + name); };

async function login(page, email, password) {
  await page.goto(BASE + '/login');
  await page.fill('input[name=email]', email);
  await page.fill('input[name=password]', password);
  await Promise.all([page.waitForNavigation(), page.click('button[type=submit]')]);
}

function watchErrors(page, errors) {
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
}

const row = (page, label) => page.locator('[data-row]', { has: page.locator(`input[data-label][value="${label}"]`) });

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  try {
    /* ================= Desktop 1440, Admin ================= */
    const desk = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'de-DE', colorScheme: 'light' });
    const p = await desk.newPage();
    watchErrors(p, errors);
    await p.goto(BASE + '/login');
    await shot(p, 'desktop-01-login.png');
    await login(p, 'admin@demo.f18', 'demo-admin-2026');
    check((await p.textContent('.greeting__title')).startsWith('Guten'), 'Dashboard mit Begrüßung');
    check(await p.locator('.site').count() === 2, 'Dashboard zeigt beide Websites');
    check(await p.locator('.feed li').count() > 0, 'Aktivitäts-Feed gefüllt');
    await shot(p, 'desktop-02-dashboard.png');

    // Platzstatus: umschalten, Wetter ändern, Reihenfolge ziehen → ungespeichert + Live-Vorschau
    await p.goto(BASE + '/s/duderstadt/platzstatus');
    check(!(await p.locator('[data-savebar]').evaluate((el) => el.classList.contains('is-dirty'))), 'Speichern-Leiste ohne Änderungen ausgeblendet');
    await row(p, 'Loch 10 – 18').locator('.seg__opt--open').click();
    check(await row(p, 'Loch 10 – 18').getAttribute('data-state') === 'open', 'Segmented Control schaltet auf „Offen“');
    check((await p.locator('[data-preview] .pv__hole').nth(1).textContent()).includes('Geöffnet'), 'Live-Vorschau aktualisiert sich ohne Speichern');
    await p.fill('input[name=wtext_0]', 'Sonnig');
    await p.fill('input[name=wtemp_0]', '9°');
    // Ziehen: „Restaurant“ (letzte Zeile) vor „Proshop“
    const handle = row(p, 'Restaurant').locator('[data-handle]');
    const target = row(p, 'Proshop');
    await target.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await p.evaluate(() => window.scrollBy(0, -120));
    const hb = await handle.boundingBox(); const tb = await target.boundingBox();
    await p.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
    await p.mouse.down();
    await p.mouse.move(hb.x + hb.width / 2, tb.y + 5, { steps: 12 });
    await p.mouse.up();
    const order = await p.locator('input[data-label]').evaluateAll((els) => els.map((e) => e.value));
    check(order.indexOf('Restaurant') === order.indexOf('Proshop') - 1, 'Ziehen sortiert „Restaurant“ vor „Proshop“');
    const dirtyText = await p.textContent('[data-dirty-count]');
    check(/\d+ Änderungen/.test(dirtyText), `Speichern-Leiste zeigt „${dirtyText}“`);
    const sumText = await p.textContent('[data-summary]');
    check(sumText.startsWith('3 von 8'), `Live-Zusammenfassung „${sumText}“`);
    await p.evaluate(() => window.scrollTo(0, 0));
    await shot(p, 'desktop-03-platzstatus-aenderungen.png');

    p.on('dialog', (d) => d.accept());
    await Promise.all([p.waitForNavigation(), p.click('[data-savebar] button[value=save]')]);
    check(await p.locator('[data-toast]').count() === 1, 'Toast nach dem Veröffentlichen');
    check(await p.locator('[data-toast] a:has-text("Website ansehen")').count() === 1, 'Toast enthält „Website ansehen“');
    await shot(p, 'desktop-04-toast-veroeffentlicht.png');
    const saved = await p.locator('input[data-label]').evaluateAll((els) => els.map((e) => e.value));
    check(saved.indexOf('Restaurant') === saved.indexOf('Proshop') - 1, 'Neue Reihenfolge gespeichert');

    // Demo-Website (Kopie golf-duderstadt-v2)
    await p.goto(BASE + '/vorschau/duderstadt/');
    await p.waitForSelector('#holes .hole');
    const holes = await p.locator('#holes .hole').allTextContents();
    check(holes.some((t) => /Loch 10–18\s*Geöffnet/.test(t)), 'Demo-Website zeigt „Loch 10–18 Geöffnet“');
    check((await p.textContent('#sb-text')).trim() === 'Platz geöffnet', 'Statusleiste der Website: „Platz geöffnet“');
    check(/Stand: \d{1,2}\. \S+ \d{4}/.test(await p.textContent('#status-stamp')), 'Website zeigt neues Stand-Datum');
    check((await p.textContent('#weather')).includes('Sonnig'), 'Website zeigt geändertes Wetter');
    const services = await p.locator('#status-list li').allTextContents();
    check(services.findIndex((t) => t.includes('Restaurant')) < services.findIndex((t) => t.includes('Proshop')), 'Website übernimmt neue Reihenfolge');

    // News
    await p.goto(BASE + '/s/duderstadt/news');
    await shot(p, 'desktop-05-news-liste.png');
    await p.fill('[data-filter-input]', 'marathon');
    check(await p.locator('[data-filter-row]:visible').count() === 1, 'Listen-Suche filtert live');
    await p.goto(BASE + '/s/duderstadt/news/neu');
    await p.fill('input[name=title]', 'Glühweinturnier am 3. Advent');
    await p.fill('input[name=cat]', 'Turnier');
    await p.fill('textarea[name=text]', 'Neun Loch, Texas Scramble, danach Glühwein am Kamin. Anmeldung im Sekretariat.');
    if (fs.existsSync(FOTO)) await p.setInputFiles('input[name=bild]', FOTO);
    await p.waitForSelector('.dropzone__preview');
    check(true, 'Drop-Zone zeigt Bildvorschau');
    await shot(p, 'desktop-06-news-formular.png');
    await Promise.all([p.waitForNavigation(), p.click('button:has-text("Speichern")')]);
    check((await p.textContent('[data-toast]')).includes('veröffentlicht'), 'News gespeichert (Toast)');
    const inhalte = await (await p.request.get(BASE + '/vorschau/duderstadt/inhalte.js')).text();
    const img = (inhalte.match(/"image": "([^"]+)"/) || [])[1];
    check(inhalte.includes('Glühweinturnier am 3. Advent') && /^uploads\/news-.*\.webp$/.test(img || ''), `News + Bild in inhalte.js (${img})`);

    // ⌘K
    await p.keyboard.press('Control+k');
    await p.fill('[data-cmdk-input]', 'Turn');
    check(await p.locator('[data-cmdk-list] a').count() >= 1, 'Schnellsuche (⌘K) findet „Turniere“');
    await p.keyboard.press('Escape');

    // v1-Testmandant: holes bleiben
    await p.goto(BASE + '/s/duderstadt-v1/platzstatus');
    await row(p, 'Proshop').locator('.seg__opt--open').click();
    await Promise.all([p.waitForNavigation(), p.click('[data-savebar] button[value=save]')]);
    await p.goto(BASE + '/vorschau/duderstadt-v1/index.html');
    await p.waitForSelector('[data-status] li');
    check((await p.locator('[data-status] li').allTextContents()).some((t) => /Proshop\s*Geöffnet/.test(t)), 'v1-Demo zeigt „Proshop Geöffnet“');
    await p.goto(BASE + '/vorschau/duderstadt-v1/golfplatz.html');
    check(await p.locator('#hole-explorer .hole-tabs button').count() === 18, 'v1-Demo: 18 Bahnen (holes) erhalten');

    /* ================= iPhone 13 ================= */
    const phoneOpts = { ...devices['iPhone 13'], locale: 'de-DE', colorScheme: 'light' };
    const adm = await (await browser.newContext(phoneOpts)).newPage();
    watchErrors(adm, errors);
    await login(adm, 'admin@demo.f18', 'demo-admin-2026');
    await shot(adm, 'iphone-02-dashboard.png');

    const m = await (await browser.newContext(phoneOpts)).newPage();
    watchErrors(m, errors);
    m.on('dialog', (d) => d.accept());
    await m.goto(BASE + '/login');
    await shot(m, 'iphone-01-login.png');
    await login(m, 'sekretariat@demo.f18', 'demo-club-2026');
    check(m.url().endsWith('/s/duderstadt'), 'Club-Nutzer landet auf seiner Website');
    await shot(m, 'iphone-02b-website-uebersicht.png');
    check((await m.goto(BASE + '/s/duderstadt-v1/platzstatus')).status() === 403, 'Club-Nutzer: 403 für fremde Website');

    await m.goto(BASE + '/s/duderstadt/platzstatus');
    await row(m, 'Golf Carts').locator('.seg__opt--open').tap();
    await row(m, 'Büro').locator('.seg__opt--open').tap();
    check(await row(m, 'Golf Carts').locator('[data-text-value]').textContent() === 'Geöffnet', 'Anzeigetext folgt dem Schalter („Keine verfügbar“ → „Geöffnet“)');
    check(await m.locator('[data-savebar].is-dirty').isVisible(), 'Speichern-Leiste erscheint auf dem iPhone');
    await m.evaluate(() => window.scrollTo(0, 0));
    await shot(m, 'iphone-03-platzstatus-aenderungen.png');
    await m.locator('.preview-card').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await m.evaluate(() => window.scrollBy(0, -78));
    await shot(m, 'iphone-03b-live-vorschau.png');
    await Promise.all([m.waitForNavigation(), m.tap('[data-savebar] button[value=save]')]);
    await shot(m, 'iphone-04-toast-veroeffentlicht.png');
    check(await m.locator('[data-toast]').isVisible(), 'Toast auf dem iPhone');

    await m.goto(BASE + '/vorschau/duderstadt/');
    await m.waitForSelector('#status-list li');
    check((await m.locator('#status-list li').allTextContents()).some((t) => /Golf Carts\s*Geöffnet/.test(t)), 'Website zeigt „Golf Carts Geöffnet“');

    await m.goto(BASE + '/s/duderstadt/news');
    await shot(m, 'iphone-05-news-liste.png');
    await m.goto(BASE + '/s/duderstadt/news/neu');
    await m.fill('input[name=title]', 'Neue Grüns sind gestanzt');
    if (fs.existsSync(FOTO)) await m.setInputFiles('input[name=bild]', FOTO);
    await m.waitForSelector('.dropzone__preview');
    await shot(m, 'iphone-06-news-formular.png');

    // Überlauf-Prüfung auf allen Hauptseiten (keine horizontale Scrollleiste)
    for (const url of ['/s/duderstadt', '/s/duderstadt/platzstatus', '/s/duderstadt/news', '/s/duderstadt/turniere', '/s/duderstadt/oeffnungszeiten', '/s/duderstadt/versionen', '/mehr?s=duderstadt', '/konto']) {
      await m.goto(BASE + url);
      const over = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(over <= 0, `kein horizontaler Überlauf auf ${url}${over > 0 ? ` (${over}px)` : ''}`);
    }
    for (const url of ['/', '/admin/websites', '/admin/nutzer', '/admin/websites/1', '/admin/nutzer/2']) {
      await adm.goto(BASE + url);
      const over = await adm.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(over <= 0, `kein horizontaler Überlauf (Admin) auf ${url}${over > 0 ? ` (${over}px)` : ''}`);
    }

    // Dashboard nach den Änderungen erneut (Aktivitäts-Feed mit echten Einträgen)
    await p.goto(BASE + '/');
    await shot(p, 'desktop-02-dashboard.png');
    await adm.goto(BASE + '/');
    await shot(adm, 'iphone-02-dashboard.png');

    const own = errors.filter((e) => !/golf-duderstadt\.de|ERR_|Failed to load resource/.test(e));
    check(own.length === 0, 'keine JavaScript-/CSP-Fehler' + (own.length ? ': ' + own.join(' | ') : ''));
  } finally {
    await browser.close();
  }
  const failed = checks.filter((c) => !c.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} Prüfungen bestanden.`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
