// Rendert die Cockpit-Seiten als Sekretariat und speichert HTML + Assets für eine Offline-Demo
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const BASE = 'http://127.0.0.1:3018';
const OUT = process.argv[2];
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(BASE + '/login');
  fs.writeFileSync(path.join(OUT, '_raw_login.html'), await p.content());
  await p.fill('input[name=email]', 'sekretariat@demo.f18');
  await p.fill('input[name=password]', 'demo-club-2026');
  await Promise.all([p.waitForNavigation(), p.click('button[type=submit]')]);
  const landing = new URL(p.url()).pathname;
  console.log('landing', landing);
  const slug = (landing.match(/\/s\/([^/]+)/) || [])[1] || (await p.evaluate(() => { const a = [...document.querySelectorAll('a[href^="/s/"]')][0]; return a && a.getAttribute('href').split('/')[2]; }));
  console.log('slug', slug);
  const pages = { start: `/s/${slug}`, platzstatus: `/s/${slug}/platzstatus`, news: `/s/${slug}/news`, 'news-neu': `/s/${slug}/news/neu`, turniere: `/s/${slug}/turniere`, oeffnungszeiten: `/s/${slug}/oeffnungszeiten`, mehr: '/mehr', konto: '/konto', versionen: `/s/${slug}/versionen` };
  const assets = new Set();
  for (const [name, url] of Object.entries(pages)) {
    const r = await p.goto(BASE + url);
    if (!r || r.status() >= 400) { console.log('skip', name, r && r.status()); continue; }
    const html = await p.content();
    fs.writeFileSync(path.join(OUT, `_raw_${name}.html`), html);
    for (const m of html.matchAll(/(?:src|href)="(\/(?:static|s\/[^"]*\/bild)\/[^"]+)"/g)) assets.add(m[1]);
  }
  // CSS-Referenzen (Fonts, Bilder) einsammeln
  const cssUrls = [...assets].filter(a => a.endsWith('.css'));
  for (const c of cssUrls) {
    const txt = await (await p.request.get(BASE + c)).text();
    for (const m of txt.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
      const u = m[1].startsWith('/') ? m[1] : path.posix.join(path.posix.dirname(c), m[1]);
      if (!u.startsWith('data:')) assets.add(u);
    }
  }
  for (const a of assets) {
    const res = await p.request.get(BASE + a);
    if (!res.ok()) { console.log('asset fail', a, res.status()); continue; }
    const local = path.join(OUT, 'assets', a.replace(/^\//, '').replace(/\?.*$/, ''));
    fs.mkdirSync(path.dirname(local), { recursive: true });
    fs.writeFileSync(local, await res.body());
  }
  fs.writeFileSync(path.join(OUT, '_meta.json'), JSON.stringify({ slug, pages, assets: [...assets] }, null, 1));
  await b.close();
})();
