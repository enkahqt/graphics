'use strict';
/*
 * Oberflächen-Check mit Playwright gegen die laufende Demo (npm run demo).
 *   node tools/screenshots.js [http://127.0.0.1:3018]
 * Macht Screenshots nach docs/screenshots/ und prüft, dass die Demo-Website
 * nach einer Änderung im Cockpit den neuen Platzstatus zeigt.
 */
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require('playwright');

const BASE = process.argv[2] || 'http://127.0.0.1:3018';
const OUT = path.join(__dirname, '..', 'docs', 'screenshots');
fs.mkdirSync(OUT, { recursive: true });
const shot = (page, name, opts = {}) => page.screenshot({ path: path.join(OUT, name), ...opts }).then(() => console.log('  Screenshot ' + name));

const checks = [];
function check(ok, msg) { checks.push({ ok, msg }); console.log(`${ok ? '✓' : '✗'} ${msg}`); }

async function login(page, email, password) {
  await page.goto(BASE + '/login');
  await page.fill('input[name=email]', email);
  await page.fill('input[name=password]', password);
  await Promise.all([page.waitForNavigation(), page.click('button[type=submit]')]);
}

(async () => {
  const browser = await chromium.launch();
  try {
    /* ---------- Desktop, Admin ---------- */
    const desk = await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: 'de-DE' });
    const p = await desk.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

    await p.goto(BASE + '/login');
    await shot(p, '01-login-desktop.png');
    await login(p, 'admin@demo.f18', 'demo-admin-2026');
    check((await p.textContent('h1')).includes('Alle Websites'), 'Admin-Dashboard erreichbar');
    await shot(p, '02-dashboard-admin.png', { fullPage: true });

    await p.goto(BASE + '/s/duderstadt');
    await shot(p, '03-website-uebersicht.png', { fullPage: true });

    await p.goto(BASE + '/s/duderstadt/platzstatus');
    check(await p.locator('.status-item').count() >= 8, 'Platzstatus zeigt die importierten Einträge');
    await shot(p, '04-platzstatus-desktop.png', { fullPage: true });

    await p.goto(BASE + '/s/duderstadt/news');
    await shot(p, '05-news-liste.png', { fullPage: true });
    await p.goto(BASE + '/s/duderstadt/news/neu');
    await p.fill('input[name=title]', 'Glühweinturnier am 3. Advent');
    await p.fill('input[name=cat]', 'Turnier');
    await p.fill('textarea[name=text]', 'Neun Loch, Texas Scramble, danach Glühwein am Kamin. Anmeldung im Sekretariat.');
    const foto = path.join(__dirname, '..', 'demo-site', 'sites', 'golf-duderstadt-v1', 'assets', 'img', 'panorama.webp');
    if (fs.existsSync(foto)) await p.setInputFiles('input[name=bild]', foto);
    await shot(p, '06-news-formular.png', { fullPage: true });
    await Promise.all([p.waitForNavigation(), p.click('button:has-text("Speichern")')]);
    check((await p.textContent('.flash')).includes('veröffentlicht'), 'News gespeichert mit Erfolgsmeldung');
    const inhalte = await (await p.request.get(BASE + '/vorschau/duderstadt/inhalte.js')).text();
    check(inhalte.includes('Glühweinturnier am 3. Advent'), 'News in inhalte.js der Demo-Website geschrieben');
    const img = (inhalte.match(/"image": "([^"]+)"/) || [])[1];
    check(!!img && /^uploads\/news-.*\.webp$/.test(img), `Bild als WebP im Upload-Ordner der Website (${img})`);
    if (img) check((await p.request.get(BASE + '/vorschau/duderstadt/' + img)).ok(), 'Bild über die Website erreichbar');
    await shot(p, '05b-news-liste-mit-bild.png', { fullPage: true });

    await p.goto(BASE + '/s/duderstadt/turniere');
    await shot(p, '07-turniere.png', { fullPage: true });
    await p.goto(BASE + '/s/duderstadt/oeffnungszeiten');
    await shot(p, '08-oeffnungszeiten.png', { fullPage: true });
    await p.goto(BASE + '/admin/nutzer');
    await shot(p, '09-nutzerverwaltung.png', { fullPage: true });

    /* ---------- iPhone, Club-Zugang: Platzstatus ändern ---------- */
    const phone = await browser.newContext({ ...devices['iPhone 13'], locale: 'de-DE' });
    const m = await phone.newPage();
    m.on('pageerror', (e) => errors.push(e.message));
    await m.goto(BASE + '/login');
    await shot(m, '10-login-iphone.png');
    await login(m, 'sekretariat@demo.f18', 'demo-club-2026');
    check(m.url().endsWith('/s/duderstadt'), 'Club-Nutzer landet direkt auf seiner Website');
    await m.goto(BASE + '/s/duderstadt/platzstatus');
    await shot(m, '11-platzstatus-iphone.png');
    await shot(m, '12-platzstatus-iphone-ganz.png', { fullPage: true });

    // Club-Nutzer darf fremde Website nicht öffnen
    const forbidden = await m.goto(BASE + '/s/duderstadt-v1/platzstatus');
    check(forbidden.status() === 403, 'Club-Nutzer erhält 403 für fremde Website');
    await m.goto(BASE + '/s/duderstadt/platzstatus');

    // „Loch 10 – 18“ auf Offen schalten (großer Schalter), Wetter ändern, speichern
    const item = m.locator('.status-item', { has: m.locator('input[value="Loch 10 – 18"]') });
    await item.locator('.toggle__opt--open').tap();
    check(await item.locator('input[data-text]').inputValue() === 'Geöffnet', 'Anzeigetext folgt dem Schalter (Geschlossen → Geöffnet)');
    await m.fill('input[name=wtext_0]', 'Sonnig');
    await m.fill('input[name=wtemp_0]', '9°');
    await Promise.all([m.waitForNavigation(), m.tap('.savebar button')]);
    const flash = await m.textContent('.flash');
    check(flash.includes('Platzstatus gespeichert und veröffentlicht'), 'Erfolgsmeldung nach dem Speichern');
    check(await m.locator('.flash a:has-text("Website ansehen")').count() === 1, 'Erfolgsmeldung enthält „Website ansehen“');
    await shot(m, '13-gespeichert-iphone.png');

    // Demo-Website (Kopie von golf-duderstadt-v2) prüfen
    await m.goto(BASE + '/vorschau/duderstadt/');
    await m.waitForSelector('#holes .hole');
    const holeTexts = await m.locator('#holes .hole').allTextContents();
    check(holeTexts.some((t) => /Loch 10–18\s*Geöffnet/.test(t)), 'Demo-Website zeigt „Loch 10–18 Geöffnet“');
    const sb = await m.textContent('#sb-text');
    check(sb.trim() === 'Platz geöffnet', `Statusleiste der Website: „${sb.trim()}“`);
    const stamp = await m.textContent('#status-stamp');
    check(/Stand: \d{1,2}\. \w+ \d{4}/.test(stamp), `Website zeigt neues Datum („${stamp.trim()}“)`);
    const weather = await m.textContent('#weather');
    check(weather.includes('Sonnig') && weather.includes('9°'), 'Website zeigt geändertes Wetter');
    await m.locator('#holes').scrollIntoViewIfNeeded();
    await m.evaluate(() => window.scrollBy(0, -120));
    await shot(m, '14-demo-website-platzstatus-iphone.png');

    /* ---------- Testmandant v1 (golf-duderstadt-Kopie) ---------- */
    await p.goto(BASE + '/s/duderstadt-v1/platzstatus');
    const v1item = p.locator('.status-item', { has: p.locator('input[value="Proshop"]') });
    await v1item.locator('.toggle__opt--open').click();
    await Promise.all([p.waitForNavigation(), p.click('.savebar button')]);
    await p.goto(BASE + '/vorschau/duderstadt-v1/index.html');
    await p.waitForSelector('[data-status] li');
    const v1rows = await p.locator('[data-status] li').allTextContents();
    check(v1rows.some((t) => /Proshop\s*Geöffnet/.test(t)), 'v1-Demo zeigt „Proshop Geöffnet“');
    await p.goto(BASE + '/vorschau/duderstadt-v1/golfplatz.html');
    check(await p.locator('#hole-explorer .hole-tabs button').count() === 18, 'v1-Demo: Bahnübersicht (holes) weiterhin vollständig');

    await p.goto(BASE + '/s/duderstadt/versionen');
    await shot(p, '15-verlauf.png', { fullPage: true });

    const ownErrors = errors.filter((e) => !/golf-duderstadt\.de|ERR_|Failed to load resource/.test(e));
    check(ownErrors.length === 0, 'keine JavaScript-Fehler im Cockpit' + (ownErrors.length ? ': ' + ownErrors.join(' | ') : ''));
  } finally {
    await browser.close();
  }
  const failed = checks.filter((c) => !c.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} Prüfungen bestanden.`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
