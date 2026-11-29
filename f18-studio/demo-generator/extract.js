// Liest eine Club-Website aus: Name, Logo, Farben, Bilder.
// Ergebnis: <out>/club.json plus logo.* und bild-*.* im selben Ordner.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

async function extract(url, outDir, opts = {}) {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'de-DE',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36',
  });
  const page = await ctx.newPage();
  // Bilder direkt aus dem Netzwerkverkehr mitschneiden (page.request läuft nicht überall durch den Proxy)
  const cache = new Map();
  page.on('response', res => {
    if (res.request().resourceType() !== 'image' || !res.ok()) return;
    cache.set(res.url(), res.body().then(b => ({ body: b, type: res.headers()['content-type'] || '' })).catch(() => null));
  });
  const fetchImg = async (u) => {
    if (cache.has(u)) { const r = await cache.get(u); if (r) return r; }
    const res = await page.request.get(u).catch(() => null);
    if (res && res.ok()) return { body: await res.body(), type: res.headers()['content-type'] || '' };
    // Fallback: im Seitenkontext laden
    const b64 = await page.evaluate(async (u) => { try { const r = await fetch(u); if (!r.ok) return null; const buf = new Uint8Array(await r.arrayBuffer()); let s = ''; for (const x of buf) s += String.fromCharCode(x); return [btoa(s), r.headers.get('content-type') || '']; } catch { return null; } }, u);
    return b64 ? { body: Buffer.from(b64[0], 'base64'), type: b64[1] } : null;
  };
  const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
  if (resp && resp.status() >= 400) { await browser.close(); throw new Error(`Website antwortet mit HTTP ${resp.status()} – später erneut versuchen`); }
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});

  // Cookie-Banner wegklicken (best effort)
  const dismissConsent = async () => {
  const consent = [/alles? akzeptieren/i, /alle cookies akzeptieren/i, /alle zulassen/i, /alle auswählen/i, /^akzeptieren$/i, /zustimmen/i, /einverstanden/i, /accept all/i, /^ok$/i];
  outer: for (const frame of page.frames()) {
    for (const re of consent) {
      for (const loc of [frame.getByRole('button', { name: re }), frame.getByRole('link', { name: re }), frame.getByText(re)]) {
        const b = loc.first();
        if (await b.isVisible().catch(() => false)) { await b.click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(600); break outer; }
      }
    }
  }
  };
  await dismissConsent();
  // Lazy-Load-Bilder anstoßen
  await page.evaluate(async () => {
    for (let y = 0; y < Math.min(document.body.scrollHeight, 6000); y += 700) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(800);
  await dismissConsent();

  const info = await page.evaluate(() => {
    const abs = u => { try { return new URL(u, location.href).href; } catch { return null; } };
    const meta = n => document.querySelector(`meta[property="${n}"],meta[name="${n}"]`)?.content || '';

    // ---- Name
    const title = document.title || '';
    const parts = title.split(/\s[|–—\-·:]\s/).map(s => s.trim()).filter(Boolean);
    const core = location.hostname.replace(/^www\./, '').split('.')[0].split('-').filter(w => w.length > 3 && !/^(golf|club|gc|de)$/i.test(w));
    const scoreName = p => (core.some(w => p.toLowerCase().replace(/[^a-zäöüß]/g, '').includes(w.toLowerCase().replace(/[^a-z]/g, ''))) ? 4 : 0) + (/golf/i.test(p) ? 1 : 0) - (p.length > 45 ? 3 : 0) - (/[⛳!]|hotel sylt|sterne/i.test(p) ? 2 : 0);
    const best = [...parts].sort((a, b) => scoreName(b) - scoreName(a))[0];
    const name = meta('og:site_name') || best || location.hostname;

    // ---- Logo
    const cands = [...document.querySelectorAll('img, svg')].filter(el => {
      const r = el.getBoundingClientRect();
      return r.width >= 30 && r.height >= 20 && r.width <= 600 && r.top < 400 && getComputedStyle(el).visibility !== 'hidden';
    }).map(el => {
      const r = el.getBoundingClientRect();
      const txt = [el.getAttribute('src'), el.getAttribute('alt'), el.className?.baseVal ?? el.className, el.id,
        el.parentElement?.className, el.closest('a')?.className, el.closest('a')?.getAttribute('href')].join(' ').toLowerCase();
      let s = 0;
      if (/logo|brand|wappen/.test(txt)) s += 6;
      if (el.closest('header, nav, [class*=header], [id*=header]')) s += 3;
      if (r.left < 500) s += 1;
      if (r.top < 150) s += 2;
      const href = el.closest('a')?.getAttribute('href');
      if (href && (href === '/' || abs(href) === location.origin + '/')) s += 3;
      if (el.tagName === 'svg' && r.width < 40) s -= 4; // Icons
      return { el, s, r };
    }).sort((a, b) => b.s - a.s);
    let logo = null;
    if (cands[0] && cands[0].s >= 4) {
      const { el, r } = cands[0];
      el.setAttribute('data-f18-logo', '1');
      logo = el.tagName === 'IMG'
        ? { type: 'img', src: abs(el.currentSrc || el.src), w: r.width, h: r.height }
        : { type: 'svg', w: r.width, h: r.height };
    }
    const icon = abs(document.querySelector('link[rel="apple-touch-icon"]')?.href || '') || null;

    // ---- Farben
    const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(/[ ,\/]+/).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
    const tally = {};
    const add = (c, w) => { const p = parse(c); if (!p || p.a < 0.6 || w <= 0) return; const k = `${p.r},${p.g},${p.b}`; tally[k] = (tally[k] || 0) + w; };
    const maxY = innerHeight * 3;
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.top > maxY) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.5) continue;
      const area = Math.min(r.width * r.height, innerWidth * 300);
      add(cs.backgroundColor, area);
      const isAction = el.matches('a, button, [class*=btn], [class*=button]');
      if (isAction) { add(cs.backgroundColor, 20000); add(cs.color, 6000); }
      if (el.childNodes.length && [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) {
        const len = [...el.childNodes].filter(n => n.nodeType === 3).reduce((a, n) => a + n.textContent.trim().length, 0);
        add(cs.color, len * parseFloat(cs.fontSize) * 4 * (/^H[1-3]$/.test(el.tagName) ? 3 : 1));
      }
      add(cs.borderTopColor, cs.borderTopWidth !== '0px' ? r.width * 2 : 0);
    }
    const theme = meta('theme-color');

    // ---- Schrift der Überschriften
    const h = document.querySelector('h1, h2');
    const headFont = h ? getComputedStyle(h).fontFamily : '';

    // ---- Bilder
    const imgs = [];
    for (const el of document.querySelectorAll('img')) {
      if (el.hasAttribute('data-f18-logo')) continue;
      const w = el.naturalWidth, hh = el.naturalHeight;
      if (w >= 700 && hh >= 400) imgs.push({ src: abs(el.currentSrc || el.src), w, h: hh, area: w * hh, top: el.getBoundingClientRect().top + scrollY });
    }
    for (const el of document.querySelectorAll('body *')) {
      const bg = getComputedStyle(el).backgroundImage;
      const m = bg && bg.match(/url\(["']?([^"')]+)["']?\)/);
      if (!m) continue;
      const r = el.getBoundingClientRect();
      if (r.width * r.height < 250000) continue;
      imgs.push({ src: abs(m[1]), w: r.width, h: r.height, area: r.width * r.height * 1.2, top: r.top + scrollY });
    }
    const seen = new Set();
    const bilder = imgs.filter(i => i.src && !/\.svg(\?|$)/i.test(i.src) && !seen.has(i.src) && seen.add(i.src))
      .map(i => {
        const f = decodeURIComponent(i.src).toLowerCase();
        let sc = Math.min(i.area, 2.5e6) / 1e6;            // Größe
        sc -= Math.min(i.top, 4000) / 1500;                  // weiter oben ist besser
        const ar = i.w / i.h; if (ar < 1.15 || ar > 3.2) sc -= 1.5;
        if (/golf|platz|fairway|green|grün|luftbild|drohne|drone|loch|hole|course|bahn|abschlag|panorama/.test(f)) sc += 1.5;
        if (/logo|award|badge|siegel|icon|partner|sponsor|grafik|auszeichnung|button|banner|plakette|flyer|plakat|webcam/.test(f)) sc -= 4;
        return { ...i, sc };
      }).sort((a, b) => b.sc - a.sc).slice(0, 4);

    return { name, url: location.href, host: location.hostname.replace(/^www\./, ''), logo, icon, colors: tally, theme, headFont, bilder };
  });

  // ---- Logo speichern
  let logoFile = null, logoScreenshot = false;
  if (info.logo?.type === 'img') {
    const res = await fetchImg(info.logo.src);
    if (res) {
      const ext = res.type.includes('svg') ? 'svg' : res.type.includes('webp') ? 'webp' : res.type.includes('jpeg') ? 'jpg' : (path.extname(new URL(info.logo.src).pathname).slice(1) || 'png');
      logoFile = `logo.${ext}`;
      fs.writeFileSync(path.join(outDir, logoFile), res.body);
    }
  }
  if (!logoFile && info.logo) {
    const el = page.locator('[data-f18-logo]').first();
    logoFile = 'logo.png';
    await el.screenshot({ path: path.join(outDir, logoFile), omitBackground: true }).catch(() => { logoFile = null; });
    logoScreenshot = true;
  }

  let logoHell = false;
  // Farben aus dem Logo dazunehmen (Logos tragen die Markenfarben)
  if (logoFile) {
    const data = fs.readFileSync(path.join(outDir, logoFile)).toString('base64');
    const mime = { svg: 'image/svg+xml', webp: 'image/webp', jpg: 'image/jpeg' }[logoFile.split('.').pop()] || 'image/png';
    const logoColors = await page.evaluate(async ({ data, mime }) => {
      const img = new Image(); img.src = `data:${mime};base64,${data}`;
      await img.decode().catch(() => {});
      const c = document.createElement('canvas'); const s = 120;
      c.width = s; c.height = Math.max(1, Math.round(s * (img.naturalHeight || 1) / (img.naturalWidth || 1)));
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
      let px; try { px = x.getImageData(0, 0, c.width, c.height).data; } catch { return {}; }
      // Ränder abschneiden (nur bei Transparenz)
      let trimmed = null;
      if (mime !== 'image/svg+xml' && img.naturalWidth) {
        const W = img.naturalWidth, H = img.naturalHeight, cc = document.createElement('canvas'); cc.width = W; cc.height = H;
        const cx = cc.getContext('2d'); cx.drawImage(img, 0, 0);
        try {
          const d = cx.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1, transp = 0;
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = d[(y * W + x) * 4 + 3]; if (a < 10) { transp++; continue; } if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          if (transp > W * H * 0.05 && x1 > x0 && ((x1 - x0) * (y1 - y0)) < W * H * 0.8) {
            const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
            o.getContext('2d').drawImage(cc, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
            trimmed = o.toDataURL('image/png').split(',')[1];
          }
        } catch {}
      }
      const t = {}; let lum = 0, n = 0;
      for (let i = 0; i < px.length; i += 4) { if (px[i + 3] < 200) continue; lum += (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255; n++; const k = `${px[i] & 0xf8},${px[i + 1] & 0xf8},${px[i + 2] & 0xf8}`; t[k] = (t[k] || 0) + 1; }
      return { t, lum: n ? lum / n : 0, trimmed };
    }, { data, mime }).then(r => {
      logoHell = !logoScreenshot && r.lum > 0.8;
      if (r.trimmed) { const f = 'logo-zugeschnitten.png'; fs.writeFileSync(path.join(outDir, f), Buffer.from(r.trimmed, 'base64')); logoFile = f; }
      return r.t || {};
    });
    const total = Object.values(logoColors).reduce((a, b) => a + b, 0) || 1;
    for (const [k, v] of Object.entries(logoColors)) info.colors[k] = (info.colors[k] || 0) + (v / total) * 2.5e6;
  }

  // ---- Bilder speichern
  const bilder = [];
  for (const [i, b] of info.bilder.entries()) {
    const res = await fetchImg(b.src);
    if (!res || res.body.length < 15000) continue;
    const ct = res.type;
    const ext = ct.includes('webp') ? 'webp' : ct.includes('png') ? 'png' : 'jpg';
    const f = `bild-${i + 1}.${ext}`;
    fs.writeFileSync(path.join(outDir, f), res.body);
    bilder.push(f);
  }
  // Hero-Video? Dann ein Standbild davon als erstes Bild nehmen
  const vid = page.locator('video').first();
  const vbox = await vid.boundingBox().catch(() => null);
  if (vbox && vbox.y < 300 && vbox.width > 900 && vbox.height > 350) {
    await page.waitForTimeout(1500);
    const f = 'bild-video.png';
    // alles außer dem Video (und seinen Eltern) ausblenden, damit keine Texte/Buttons im Standbild landen
    await page.evaluate(() => {
      const v = document.querySelector('video');
      for (const e of document.querySelectorAll('body *')) if (e !== v && !e.contains(v)) { e.dataset.f18vis = e.style.visibility; e.style.visibility = 'hidden'; }
      v.style.visibility = 'visible';
    }).catch(() => {});
    const ok = await vid.screenshot({ path: path.join(outDir, f) }).then(() => true).catch(() => false);
    await page.evaluate(() => document.querySelectorAll('[data-f18vis]').forEach(e => { e.style.visibility = e.dataset.f18vis; delete e.dataset.f18vis; })).catch(() => {});
    // Video nur nach vorn, wenn kein eindeutiges Golf-Foto gefunden wurde
    const golfFoto = info.bilder[0] && /golf|platz|fairway|green|luftbild|course|loch|hole/i.test(decodeURIComponent(info.bilder[0].src));
    if (ok) golfFoto ? bilder.splice(1, 0, f) : bilder.unshift(f);
  }
  await page.screenshot({ path: path.join(outDir, '_website.png') });
  await browser.close();

  const palette = pickPalette(info.colors, info.theme);
  const club = {
    name: opts.name || info.name,
    website: info.host,
    quelle: info.url,
    logo: logoFile,
    logo_hell: logoHell,
    bilder,
    farben: { ...palette, ...(opts.primary ? { primaer: opts.primary } : {}), ...(opts.accent ? { akzent: opts.accent } : {}) },
    serif: /serif/i.test(info.headFont) && !/sans/i.test(info.headFont) || /fraunces|playfair|garamond|georgia|times|lora|merriweather|baskerville|cormorant|libre caslon|bodoni|didot/i.test(info.headFont),
    schrift_website: info.headFont,
    saison: 2027,
  };
  fs.writeFileSync(path.join(outDir, 'club.json'), JSON.stringify(club, null, 2));
  return club;
}

// ---- Farblogik
function hsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}
const hex = ({ r, g, b }) => '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const fromHex = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) }; };
const hueDist = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

function pickPalette(tally, theme) {
  const cols = Object.entries(tally).map(([k, w]) => { const [r, g, b] = k.split(',').map(Number); const c = { r, g, b }; return { c, w, ...hsl(c) }; });
  const chroma = cols.filter(c => c.s > 0.22 && c.l > 0.12 && c.l < 0.82);
  // nach Farbton bündeln
  const groups = [];
  for (const c of chroma.sort((a, b) => b.w - a.w)) {
    const g = groups.find(g => hueDist(g.h, c.h) < 18 && Math.abs(g.l - c.l) < 0.25);
    if (g) { g.w += c.w; g.items.push(c); } else groups.push({ h: c.h, l: c.l, w: c.w, items: [c], top: c });
  }
  groups.sort((a, b) => b.w - a.w);
  if (theme && /^#/.test(theme)) { const t = hsl(fromHex(theme)); if (t.s > 0.22 && t.l > 0.1 && t.l < 0.85) groups.unshift({ h: t.h, l: t.l, w: Infinity, top: { c: fromHex(theme) } }); }
  let primaer = groups[0]?.top.c || { r: 31, g: 77, b: 58 };
  // Primärfarbe muss als Fläche hinter weißer Schrift taugen -> ggf. abdunkeln
  const p = hsl(primaer);
  if (p.l > 0.45) primaer = shade(primaer, 0.45 / p.l);
  const accG = groups.slice(1).find(g => hueDist(g.h, hsl(primaer).h) > 30);
  const akzent = accG ? accG.top.c : shade(primaer, 1.6);
  const darks = cols.filter(c => c.l < 0.25).sort((a, b) => b.w - a.w);
  const tinte = darks[0] ? darks[0].c : { r: 29, g: 33, b: 31 };
  return { primaer: hex(primaer), akzent: hex(akzent), tinte: hex(tinte) };
}
function shade(c, f) { return { r: Math.min(255, c.r * f), g: Math.min(255, c.g * f), b: Math.min(255, c.b * f) }; }

module.exports = { extract };
