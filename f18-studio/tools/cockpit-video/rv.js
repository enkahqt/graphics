const { chromium } = require('playwright');const fs=require('fs');const path=require('path');
const D=__dirname,OUT=path.join(D,'frames');fs.mkdirSync(OUT,{recursive:true});const only=process.argv[2];
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1920,height:1080}});
await p.goto('file://'+D+'/video.html');await p.waitForTimeout(800);
const N=await p.evaluate(()=>N);const list=only?only.split(',').map(Number):[...Array(N).keys()];
for(const i of list){await p.evaluate(i=>frame(i),i);await p.screenshot({path:path.join(OUT,String(i).padStart(4,'0')+'.jpg'),type:'jpeg',quality:92});}
await b.close();})();
