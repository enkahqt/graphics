// Rendert aus club.json den Turnierkalender als PNG (Online-Demo) und PDF (Druck A4).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const TAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function dataUrl(file) {
  const ext = path.extname(file).slice(1).toLowerCase();
  const mime = { svg: 'image/svg+xml', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' }[ext] || 'application/octet-stream';
  return `data:${mime};base64,${fs.readFileSync(file).toString('base64')}`;
}
const fontFace = (dir) => [
  ['Fraunces', 400, 'Fraunces-Regular.ttf'], ['Fraunces', 700, 'Fraunces-Bold.ttf'],
  ['Inter Tight', 500, 'InterTight-Medium.ttf'], ['Inter Tight', 600, 'InterTight-SemiBold.ttf'],
].map(([f, w, file]) => `@font-face{font-family:'${f}';font-weight:${w};src:url(${dataUrl(path.join(dir, file))})}`).join('');

function mix(hex, other, t) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const a = p(hex), b = p(other);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const fmt = d => `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.`;

function html(club, clubDir, turniere) {
  const F = club.farben;
  const head = club.serif === false ? "'Inter Tight'" : "'Fraunces'";
  const hero = club.bilder?.[0] ? dataUrl(path.join(clubDir, club.bilder[0])) : null;
  const logo = club.logo ? dataUrl(path.join(clubDir, club.logo)) : null;
  const bg = mix(F.primaer, '#ffffff', 0.94);

  // nach Monaten gruppieren
  const byMonth = {};
  for (const t of turniere) {
    const d = new Date(t.datum + 'T12:00:00');
    (byMonth[d.getMonth()] ||= []).push({ ...t, d, d2: t.datum_bis ? new Date(t.datum_bis + 'T12:00:00') : null });
  }
  const months = Object.keys(byMonth).map(Number).sort((a, b) => a - b);
  const half = Math.ceil(turniere.length / 2);
  const cols = [[], []]; let n = 0;
  for (const m of months) { (n < half ? cols[0] : cols[1]).push(m); n += byMonth[m].length; }

  const monthBlock = m => `
    <section class="month"><h3>${MONATE[m]}</h3>
    ${byMonth[m].map(t => `
      <div class="ev${t.highlight ? ' hl' : ''}">
        <div class="date"><span class="wd">${TAGE[t.d.getDay()]}${t.d2 ? '–' + TAGE[t.d2.getDay()] : ''}</span><span class="dm">${t.d2 ? (t.d2.getMonth() === t.d.getMonth() ? String(t.d.getDate()).padStart(2, '0') + '.–' + fmt(t.d2) : fmt(t.d) + '–' + fmt(t.d2)) : fmt(t.d)}</span></div>
        <div class="txt"><div class="nm">${esc(t.name)}</div><div class="fm">${esc(t.format || '')}</div></div>
      </div>`).join('')}
    </section>`;

  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>
  ${fontFace(path.join(__dirname, 'fonts'))}
  @page{size:210mm 297mm;margin:0}
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{width:794px;height:1123px}
  body{font-family:'Inter Tight',sans-serif;color:${F.tinte};background:${bg};position:relative;overflow:hidden;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .hero{height:372px;position:relative;background:${F.primaer} ${hero ? `url(${hero}) center/cover` : ''};}
  .hero::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,${F.primaer}33 0%,${F.primaer}55 45%,${F.primaer}f2 100%)}
  .hero .t{position:absolute;left:56px;right:56px;bottom:62px;z-index:2;color:#fff}
  .kicker{font:600 12px 'Inter Tight';letter-spacing:.28em;text-transform:uppercase;opacity:.9;margin-bottom:10px}
  h1{font-family:${head};font-weight:700;font-size:68px;line-height:.98;letter-spacing:-.01em}
  h1 span{display:block;color:${mix(F.akzent, '#ffffff', 0.15)}}
  .logo{position:absolute;right:56px;top:300px;z-index:3;width:124px;height:124px;border-radius:50%;background:${club.logo_hell ? F.primaer : '#fff'};display:flex;align-items:center;justify-content:center;box-shadow:0 10px 30px rgba(0,0,0,.18);padding:20px}
  .logo img{max-width:100%;max-height:100%;object-fit:contain}
  .body{display:grid;grid-template-columns:1fr 1fr;gap:0 40px;padding:40px 56px 0}
  .month{margin-bottom:14px}
  .month h3{font-family:${head};font-weight:700;font-size:19px;color:${F.primaer};border-bottom:1.5px solid ${mix(F.primaer, '#ffffff', 0.7)};padding-bottom:5px;margin-bottom:6px}
  .ev{display:flex;gap:12px;padding:4px 0;align-items:flex-start}
  .date{flex:0 0 74px;display:flex;flex-direction:column;line-height:1.15}
  .wd{font:600 9.5px 'Inter Tight';letter-spacing:.14em;text-transform:uppercase;color:${F.akzent}}
  .dm{font:600 13px 'Inter Tight';font-variant-numeric:tabular-nums}
  .nm{font:600 13.5px/1.2 'Inter Tight'}
  .fm{font:500 10.5px 'Inter Tight';opacity:.62;margin-top:2px}
  .ev.hl{background:${F.primaer};color:#fff;margin:4px -10px;padding:8px 10px;border-radius:6px}
  .ev.hl .wd{color:${mix(F.akzent, '#ffffff', 0.35)}}
  .foot{position:absolute;left:0;right:0;bottom:0;height:64px;background:${F.primaer};color:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 56px;font:500 12px 'Inter Tight'}
  .foot b{font-family:${head};font-weight:700;font-size:16px}
  .foot .r{text-align:right;opacity:.85;line-height:1.4}
  .demo{position:absolute;bottom:72px;right:56px;font:500 8.5px 'Inter Tight';letter-spacing:.12em;text-transform:uppercase;opacity:.45}
  </style></head><body>
  <div class="hero"><div class="t"><div class="kicker">${esc(club.name)}</div><h1>Turnierkalender<span>${club.saison || 2027}</span></h1></div></div>
  ${logo ? `<div class="logo"><img src="${logo}" alt=""></div>` : ''}
  <div class="body"><div>${cols[0].map(monthBlock).join('')}</div><div>${cols[1].map(monthBlock).join('')}</div></div>
  <div class="demo">Entwurf · f/18 Studio</div>
  <div class="foot"><b>${esc(club.name)}</b><div class="r">${esc(club.website || '')}<br>${turniere.length} Turniere · Saison ${club.saison || 2027}</div></div>
  </body></html>`;
}

async function render(clubDir) {
  const club = JSON.parse(fs.readFileSync(path.join(clubDir, 'club.json'), 'utf8'));
  const turniere = club.turniere || JSON.parse(fs.readFileSync(path.join(__dirname, 'turniere-2027.json'), 'utf8')).turniere;
  for (const t of turniere) if (isNaN(new Date(t.datum))) throw new Error(`Ungültiges Datum: ${t.datum}`);
  const page_html = html(club, clubDir, turniere);
  fs.writeFileSync(path.join(clubDir, 'kalender.html'), page_html);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 2 });
  await page.setContent(page_html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  // passt alles auf die Seite?
  const overflow = await page.evaluate(() => { const b = document.querySelector('.body'); return Math.max(...[...b.querySelectorAll('.ev')].map(e => e.getBoundingClientRect().bottom)) > 1123 - 84; });
  if (overflow) console.warn('Warnung: Kalender ist zu lang für eine Seite – Turniere kürzen oder Layout anpassen.');
  await page.screenshot({ path: path.join(clubDir, 'kalender.png') });
  await page.pdf({ path: path.join(clubDir, 'kalender.pdf'), width: '210mm', height: '297mm', printBackground: true });
  await browser.close();
  return { png: path.join(clubDir, 'kalender.png'), pdf: path.join(clubDir, 'kalender.pdf'), overflow };
}

module.exports = { render };
if (require.main === module) render(process.argv[2]).then(r => console.log(r));
