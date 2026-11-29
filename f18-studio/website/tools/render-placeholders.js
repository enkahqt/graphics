/* Rendert Platzhalter-Illustrationen (bis echte Fotos da sind) nach tools/out/*.png.
   Danach: python3 tools/placeholders.py  (WebP in mehreren Breiten + Beschriftung)
   Aufruf: node tools/render-placeholders.js   (braucht Playwright) */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const scape = fs.readFileSync(path.join(root, 'src/_landscape.html'), 'utf8');
const aerial = fs.readFileSync(path.join(__dirname, 'aerial.svg'), 'utf8');
const ball = fs.readFileSync(path.join(__dirname, 'ball.svg'), 'utf8');
const css = fs.readFileSync(path.join(root, 'assets/css/style.css'), 'utf8');

const P = {
  gold: '',
  morning: '--sky-0:#2c3f3a;--sky-1:#6d8579;--sky-2:#b9c2ad;--sky-3:#e8e2c8;--sky-4:#f7f1df;--haze:#c3c6b0;--far:#8a967f;--mid:#46604f;--near:#5b8060;--mow-a:#73a06d;--mow-b:#689463;--green-c:#8cb97f;',
  blue: '--sky-0:#0c1622;--sky-1:#1d3245;--sky-2:#4a5a6e;--sky-3:#c48c5e;--sky-4:#ebb57c;--haze:#66697a;--far:#3d4b4f;--mid:#1d2f28;--near:#2a4134;--mow-a:#36523f;--mow-b:#304a39;--green-c:#4b6b52;',
};
// name: [b, h, art, palette, scale, originX, originY, extra]
const M = {
  unterschied: [960, 1200, 'scape', 'gold', 1.9, '84%', '70%'],
  fotografie:  [1200, 900, 'scape', 'morning', 1.25, '30%', '85%'],
  drohne:      [1200, 900, 'aerial', '', 1, '50%', '50%'],
  film:        [1200, 900, 'scape', 'blue', 1.3, '75%', '80%'],
  'galerie-1': [1200, 800, 'scape', 'morning', 1.7, '82%', '72%'],
  'galerie-2': [960, 1200, 'scape', 'blue', 1.6, '88%', '80%'],
  'galerie-3': [960, 1200, 'aerial', '', 1.35, '70%', '40%', 'rotate(90deg)'],
  'galerie-4': [1200, 800, 'scape', 'gold', 1, '50%', '100%'],
  'galerie-5': [1200, 800, 'ball', '', 1, '50%', '50%'],
  'galerie-6': [1200, 800, 'scape', 'blue', 1.1, '50%', '100%'],
  nico:        [960, 1200, 'scape', 'gold', 2.1, '86%', '80%'],
  og:          [1200, 630, 'scape', 'gold', 1, '50%', '100%'],
};

(async () => {
  const out = path.join(__dirname, 'out');
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  for (const [name, [w, h, art, pal, s, ox, oy, extra]] of Object.entries(M)) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    const inner = art === 'scape' ? scape : art === 'aerial' ? aerial : ball;
    await p.setContent(`<!doctype html><style>${css}
      html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:#152621}
      body::after{opacity:.09}
      .stage{position:absolute;inset:0;${P[pal] || ''};transform:scale(${s}) ${extra || ''};transform-origin:${ox} ${oy}}
      .stage > svg{width:100%;height:100%}
      .scape__rays,.scape__sun,.scape__flag path{animation:none!important}
    </style><div class="stage">${inner}</div>`);
    await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(out, name + '.png') });
    await p.close();
    console.log('  ' + name);
  }
  await b.close();
})();
