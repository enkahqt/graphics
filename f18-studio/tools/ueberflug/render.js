const { chromium } = require('playwright');const fs=require('fs');const path=require('path');
const D=__dirname, OUT=path.join(D,'frames'); fs.mkdirSync(OUT,{recursive:true});
const only=process.argv[2]; // e.g. "0,150,300,420" for test stills
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1920,height:1080}});
p.on('console',m=>{if(m.type()==='error')console.log('ERR',m.text())});
await p.goto('file://'+D+'/index.html');
await p.waitForFunction(()=>window.map&&map.loaded(),null,{timeout:120000});
const idle=()=>p.evaluate(()=>new Promise(r=>{if(map.areTilesLoaded()&&!map.isMoving()){setTimeout(r,60);return}map.once('idle',()=>r());setTimeout(r,20000)}));
const N=await p.evaluate(()=>N); const list=only?only.split(',').map(Number):[...Array(N).keys()];
for(const i of list){await p.evaluate(i=>frame(i),i);await idle();await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 await p.screenshot({path:path.join(OUT,String(i).padStart(4,'0')+'.jpg'),type:'jpeg',quality:92});
 if(i%30==0)console.log('frame',i);}
await b.close();})();
