const { chromium, devices } = require('playwright'); const fs = require('fs');
const D = process.argv[2]; const OUT = __dirname;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 3 });
  const p = await ctx.newPage();
  const shot = n => p.screenshot({ path: `${OUT}/${n}.png` });
  const webStatus = async n => {
    await p.goto('file://' + D + '/website/index.html'); await p.waitForTimeout(1500);
    const el = p.getByText('Live vom Platz').first();
    await el.evaluate(e => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 140));
    await p.waitForTimeout(700); await shot(n);
  };
  await p.goto('file://' + D + '/platzstatus.html?zuruecksetzen=1'); await p.waitForTimeout(800);
  await webStatus('w-vorher');
  await p.goto('file://' + D + '/platzstatus.html'); await p.waitForTimeout(1000); await shot('c-1');
  const lab = (await p.locator('input[name="state_1"][value="open"]').evaluateHandle(e => e.closest('label') || e)).asElement();
  const bb = await lab.boundingBox(); fs.writeFileSync(OUT + '/tap.json', JSON.stringify(bb));
  await lab.click(); await p.waitForTimeout(700); await shot('c-2');
  const pubs = await p.locator('button:has-text("Veröffentlichen")').all();
  let pub = null; for (const x of pubs) { if (await x.isVisible()) pub = x; }
  if (!pub) { console.log('kein sichtbarer Button'); } else {
    fs.writeFileSync(OUT + '/pub.json', JSON.stringify(await pub.boundingBox()));
    await pub.click(); await p.waitForTimeout(1500); await shot('c-3'); }
  await webStatus('w-nachher');
  await b.close();
})();
