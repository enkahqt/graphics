const { chromium } = require('playwright');
const D='file:///tmp/claude-0/-home-user-graphics/2449ed24-006c-544d-b5a1-0c8d7cb776a9/scratchpad/F18%20Cockpit%20Demo/';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();
const errs=[];p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});p.on('pageerror',e=>errs.push(e.message));
await p.goto(D+'login.html');await p.click('button[type=submit]');await p.waitForURL(/index.html/);
await p.screenshot({path:'demo-1-start.png'});
await p.goto(D+'platzstatus.html');
// Loch 1-9 auf geschlossen
await p.locator('input[name=state_0][value=closed]').evaluate(el=>{el.click();});
await p.waitForTimeout(400);
await p.screenshot({path:'demo-2-dirty.png'});
await p.locator('#status-form').evaluate(f=>f.requestSubmit());
await p.waitForURL(/platzstatus.html/);await p.waitForTimeout(800);
await p.screenshot({path:'demo-3-toast.png'});
const checked=await p.locator('input[name=state_0]:checked').getAttribute('value');
await p.goto(D+'website/index.html');await p.waitForTimeout(1200);
const txt=await p.evaluate(()=>document.body.innerText);
console.log('state after reload:',checked,'| website zeigt Loch 1–9 geschlossen:', /Loch 1\s*–\s*9[\s\S]{0,40}Geschlossen/.test(txt));
await p.screenshot({path:'demo-4-website.png'});
for (const pg of ['news.html','turniere.html','oeffnungszeiten.html','mehr.html']) { await p.goto(D+pg); }
const m=await b.newContext({...require('playwright').devices['iPhone 13']});const mp=await m.newPage();await mp.goto(D+'platzstatus.html');await mp.waitForTimeout(500);await mp.screenshot({path:'demo-5-iphone.png'});
console.log('Fehler:',errs.slice(0,8));await b.close();})();
