// Automatischer Website-Check für Golfanlagen: node check.js clubs.json ergebnisse.json [shots-dir]
// clubs.json: [{id, name, website}]  – prüft die Startseite wie ein Gast am Handy.
const { chromium, devices } = require('playwright');
const fs = require('fs'); const path = require('path');
const [IN, OUT, SHOTS = 'shots'] = process.argv.slice(2);
fs.mkdirSync(SHOTS, { recursive: true });
const clubs = JSON.parse(fs.readFileSync(IN, 'utf8'));
const prev = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};

async function checkOne(browser, c) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'de-DE' });
  const page = await ctx.newPage();
  let bytes = 0, files = 0; const hosts = new Set();
  page.on('requestfinished', async (rq) => {
    files++;
    try { hosts.add(new URL(rq.url()).hostname); const s = await rq.sizes(); bytes += s.responseBodySize + s.responseHeadersSize; } catch (e) {}
  });
  const r = { id: c.id, url: c.website, checked: new Date().toISOString().slice(0, 10) };
  try {
    const t0 = Date.now();
    const resp = await page.goto(c.website, { waitUntil: 'load', timeout: 45000 });
    r.loadMs = Date.now() - t0;
    try { await page.waitForLoadState('networkidle', { timeout: 15000 }); } catch (e) {}
    await page.waitForTimeout(1500);
    r.status = resp ? resp.status() : null;
    r.finalUrl = page.url();
    r.https = r.finalUrl.startsWith('https://');
    const info = await page.evaluate(() => {
      const html = document.documentElement.outerHTML;
      const gen = (document.querySelector('meta[name="generator" i]') || {}).content || '';
      let cms = '';
      if (/wp-content|wp-includes/i.test(html) || /wordpress/i.test(gen)) cms = 'WordPress';
      else if (/typo3/i.test(html + gen)) cms = 'TYPO3';
      else if (/joomla/i.test(html + gen)) cms = 'Joomla';
      else if (/jimdo/i.test(html)) cms = 'Jimdo';
      else if (/wix\.com|wixstatic/i.test(html)) cms = 'Wix';
      else if (/squarespace/i.test(html)) cms = 'Squarespace';
      else if (/webflow/i.test(html)) cms = 'Webflow';
      else if (gen) cms = gen.split(' ')[0];
      const vw = window.innerWidth;
      const els = [...document.querySelectorAll('a[href], button, input, select')].filter(e => {
        const b = e.getBoundingClientRect(); const st = getComputedStyle(e);
        return b.width > 0 && b.height > 0 && st.visibility !== 'hidden' && st.display !== 'none';
      });
      const small = els.filter(e => { const b = e.getBoundingClientRect(); return b.height < 32 || b.width < 32; }).length;
      const txt = document.body ? document.body.innerText : '';
      const years = [...txt.matchAll(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?(20\d\d)/gi)].map(m => +m[1]);
      const tel = !!document.querySelector('a[href^="tel:"]');
      const imp = [...document.querySelectorAll('a')].find(a => /impressum/i.test(a.textContent + a.href));
      const title = document.title;
      const h = document.documentElement;
      return { cms, gen, tapTargets: els.length, smallTargets: small, viewport: !!document.querySelector('meta[name="viewport"]'),
        overflow: h.scrollWidth > vw + 4, year: years.length ? Math.max(...years) : null, tel, impressum: imp ? imp.href : null, title,
        googleFonts: /fonts\.googleapis\.com|fonts\.gstatic\.com/.test(html), pageHeight: h.scrollHeight };
    });
    Object.assign(r, info);
    r.mb = Math.round(bytes / 1e5) / 10; r.files = files;
    const own = new URL(r.finalUrl).hostname.replace(/^www\./, '');
    r.thirdParty = [...hosts].filter(h => !h.endsWith(own)).length;
    r.googleFonts = r.googleFonts || [...hosts].some(h => /fonts\.(googleapis|gstatic)\.com/.test(h));
    await page.screenshot({ path: path.join(SHOTS, c.id + '-mobil.jpg'), type: 'jpeg', quality: 80 });
    // Impressum: Kontaktdaten grob einsammeln (manuell prüfen!)
    if (r.impressum) {
      try {
        await page.goto(r.impressum, { waitUntil: 'domcontentloaded', timeout: 25000 });
        const t = await page.evaluate(() => document.body.innerText);
        const mail = (t.match(/[\w.+-]+@[\w-]+\.[\w.-]+/) || [])[0];
        const tel = (t.match(/(?:Tel(?:efon)?\.?:?\s*)(\+?[\d][\d\s\/()-]{6,})/i) || [])[1];
        const rep = (t.match(/(?:Vertreten durch|vertretungsberechtigt\w*|Geschäftsführ\w*|Vorsitzende\w*|Präsident\w*)[:\s]*([^\n]{3,80})/i) || [])[1];
        const form = (t.match(/\b(e\.\s?V\.|GmbH\s*&\s*Co\.\s*KG|GmbH|KG|AG|GbR|UG)\b/) || [])[1];
        Object.assign(r, { email: mail || null, phone: tel ? tel.trim() : null, vertreten: rep ? rep.trim() : null, rechtsform: form || null });
      } catch (e) { r.impressumError = String(e).slice(0, 80); }
    }
  } catch (e) { r.error = String(e).split('\n')[0].slice(0, 120); }
  await ctx.close();
  return r;
}

(async () => {
  const browser = await chromium.launch();
  const out = { ...prev };
  const todo = clubs.filter(c => c.website && !(out[c.id] && !out[c.id].error));
  let i = 0;
  const worker = async () => { while (i < todo.length) { const c = todo[i++]; out[c.id] = await checkOne(browser, c);
    console.log(c.id, c.name, out[c.id].error ? 'FEHLER ' + out[c.id].error : `${out[c.id].mb} MB, ${out[c.id].files} Dateien, ${out[c.id].cms}`);
    fs.writeFileSync(OUT, JSON.stringify(out, null, 1)); } };
  await Promise.all([worker(), worker(), worker()]);
  await browser.close();
})();
