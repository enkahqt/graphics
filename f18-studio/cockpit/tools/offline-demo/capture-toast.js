const { chromium } = require('playwright'); const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:900}});
await p.goto('http://127.0.0.1:3018/login');await p.fill('input[name=email]','sekretariat@demo.f18');await p.fill('input[name=password]','demo-club-2026');
await Promise.all([p.waitForNavigation(),p.click('button[type=submit]')]);
await p.goto('http://127.0.0.1:3018/s/duderstadt/platzstatus');
await Promise.all([p.waitForNavigation(),p.evaluate(()=>document.getElementById('status-form').requestSubmit())]);
fs.writeFileSync(process.argv[2],await p.content());await b.close();})();
