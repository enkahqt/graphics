#!/usr/bin/env node
// Aufruf:  node generate.js <club-url> [--name "Clubname"] [--primary "#123456"] [--accent "#abcdef"] [--out ordner]
// Danach ggf. club.json im Ausgabeordner anpassen und mit  node render.js <ordner>  neu rendern.
const path = require('path');
const { extract } = require('./extract');
const { render } = require('./render');

const args = process.argv.slice(2);
const url = args.find(a => /^https?:\/\//.test(a));
const opt = k => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : undefined; };
if (!url) { console.log('Aufruf: node generate.js <club-url> [--name ...] [--primary #hex] [--accent #hex] [--out ordner]'); process.exit(1); }

const slug = new URL(url).hostname.replace(/^www\./, '').replace(/[^a-z0-9]+/gi, '-');
const out = path.resolve(opt('out') || path.join(__dirname, 'demos', slug));

(async () => {
  console.log(`Lese ${url} …`);
  const club = await extract(url, out, { name: opt('name'), primary: opt('primary'), accent: opt('accent') });
  console.log(`  Name:   ${club.name}\n  Logo:   ${club.logo || '— nicht gefunden'}\n  Farben: ${club.farben.primaer} / ${club.farben.akzent} / ${club.farben.tinte}\n  Bilder: ${club.bilder.length}`);
  const r = await render(out);
  console.log(`Fertig:\n  ${r.png}\n  ${r.pdf}`);
})().catch(e => { console.error('Fehler:', e.message); process.exit(1); });
