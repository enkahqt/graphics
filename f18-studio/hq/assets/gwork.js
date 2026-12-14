/* F18 HQ – Arbeitsplatz: Posteingang (Gmail), Kalender (Google Kalender), Dateien (Drive, Docs, Tabellen, Präsentationen).
   Dockt über window.HQX an app.html an. Alles läuft über das unter Einstellungen verbundene Google-Konto. */
(()=>{
'use strict';
const X=window.HQX;if(!X)return;
const {html,I,P,api,S,U,notify,useStore,toast,showErr,go,openPane,newTask,logEv,upd,clubs,short,clubName,initials,hashC,fD,fDY,fRel,today,addDays,pad,iso,Modal,PEOPLE,ME,IS_ADMIN,LS}=X;
const {useState,useEffect,useRef,useMemo,useCallback}=React;

/* ---------- Icons und Stil ---------- */
Object.assign(P,{
  archive:'<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/>',
  reply:'<path d="M9 17 4 12l5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
  replyall:'<path d="M7 17 2 12l5-5"/><path d="M12 17 7 12l5-5"/><path d="M22 18v-2a4 4 0 0 0-4-4H7"/>',
  clip:'<path d="m21 11-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.8-7.8"/>',
  refresh:'<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  upload:'<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  ext:'<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>',
  unread:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/><circle cx="19" cy="5" r="3" fill="currentColor"/>',
  video:'<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3v10l-6-3"/>'
});
const css=document.createElement('style');css.textContent=`
.gw-full{display:flex;flex-direction:column;height:calc(100dvh - 130px);min-height:420px}
.gw-split{display:grid;grid-template-columns:minmax(300px,420px) 1fr;gap:16px;flex:1;min-height:0}
.gw-col{background:var(--surface);border:1px solid var(--border);border-radius:var(--r);box-shadow:var(--shadow);display:flex;flex-direction:column;min-height:0;overflow:hidden}
.gw-scroll{overflow:auto;flex:1;min-height:0}
.gw-bar{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--border2);flex-wrap:wrap}
.gw-bar .inp{flex:1;min-width:140px}
.gw-th{display:flex;gap:10px;padding:10px 14px;border-top:1px solid var(--border2);cursor:pointer;align-items:flex-start}
.gw-th:first-child{border-top:0}.gw-th:hover{background:var(--subtle)}.gw-th.on{background:var(--sel)}
.gw-th .who{font-weight:500;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gw-th.unread .who,.gw-th.unread .sub{font-weight:700}
.gw-th .sub{font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gw-th .sn{font-size:12px;color:var(--text3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gw-th .dt{font-size:12px;color:var(--text3);white-space:nowrap}
.gw-dot{width:8px;height:8px;border-radius:50%;background:var(--blue);flex:0 0 8px;margin-top:6px}
.gw-av{width:32px;height:32px;flex:0 0 32px;border-radius:50%;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700}
.gw-chip{display:inline-flex;align-items:center;gap:4px;height:20px;padding:0 8px;border-radius:10px;background:var(--primary-soft);color:var(--link);font-size:11px;font-weight:600;white-space:nowrap;max-width:180px;overflow:hidden;text-overflow:ellipsis}
.gw-msg{border:1px solid var(--border2);border-radius:8px;margin:0 16px 12px;background:var(--surface)}
.gw-msg .mh{display:flex;gap:10px;align-items:center;padding:10px 12px;cursor:pointer}
.gw-msg .mb{padding:0 12px 12px}
.gw-msg pre{white-space:pre-wrap;word-wrap:break-word;font:inherit;margin:0}
.gw-frame{width:100%;border:0;border-radius:6px;background:#fff;display:block;min-height:60px}
.gw-att{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--border);border-radius:6px;padding:4px 8px;font-size:12px;margin:6px 6px 0 0;background:var(--subtle)}
.gw-att a{color:var(--link);font-weight:500}
.gw-compose{border-top:1px solid var(--border2);padding:12px 16px;display:flex;flex-direction:column;gap:8px;background:var(--subtle)}
.gw-compose .row{display:flex;gap:8px;align-items:center}.gw-compose .row label{width:52px;font-size:12px;color:var(--text3)}
.gw-compose .inp{flex:1}
.gw-files .fr{display:grid;grid-template-columns:28px 1fr 160px 140px 80px 32px;gap:10px;align-items:center;padding:8px 14px;border-top:1px solid var(--border2);cursor:pointer}
.gw-files .fr:hover{background:var(--subtle)}.gw-files .fr.hd{cursor:default;background:none;font-size:12px;color:var(--text3);font-weight:600;border-top:0}
.gw-files .fr .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}
.gw-files .fr .m{font-size:12px;color:var(--text3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gw-drop{outline:2px dashed var(--blue);outline-offset:-6px;background:var(--colover)}
.gw-crumb{display:flex;align-items:center;gap:4px;flex-wrap:wrap;font-size:13px}
.gw-crumb a{color:var(--text2);padding:2px 6px;border-radius:4px}.gw-crumb a:hover{background:var(--hover);color:var(--text)}
.gw-crumb b{padding:2px 6px}
.gw-viewer{flex:1;min-height:0;border:1px solid var(--border);border-radius:var(--r);overflow:hidden;background:#fff}
.gw-viewer iframe{width:100%;height:100%;border:0;display:block}
.gw-day{padding:10px 16px 4px;font-size:12px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;border-top:1px solid var(--border2)}
.gw-day.today{color:var(--link)}
.gw-ev{display:flex;gap:12px;padding:8px 16px;align-items:flex-start}
.gw-ev .tm{width:92px;flex:0 0 92px;font-size:13px;color:var(--text2)}
.gw-ev .bar{width:4px;align-self:stretch;border-radius:2px;flex:0 0 4px}
.gw-ban{background:var(--ban-bg);border:1px solid var(--ban-bd);color:var(--ban-tx);border-radius:8px;padding:12px 14px;margin-bottom:14px;font-size:13px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.gw-kbd{font-size:11px;color:var(--text3)}.gw-kbd kbd{border:1px solid var(--border);border-bottom-width:2px;border-radius:4px;padding:0 4px;font:inherit;margin:0 2px}
@media (max-width:900px){.gw-split{grid-template-columns:1fr}.gw-split.open .gw-list{display:none}.gw-split:not(.open) .gw-read{display:none}
  .gw-files .fr{grid-template-columns:28px 1fr 32px}.gw-files .fr .m{display:none}.gw-full{height:calc(100dvh - 110px)}}
`;document.head.appendChild(css);

/* ---------- Helfer ---------- */
const qs=o=>Object.entries(o).filter(([,v])=>v!==undefined&&v!==null&&v!=='').map(([k,v])=>'&'+encodeURIComponent(k)+'='+encodeURIComponent(v)).join('');
const gget=(a,o={})=>api(a+qs(o));
const gpost=(a,b)=>api(a,b);
const g=()=>S.google||{};
const clubById=id=>{const c=id&&S.clubs.get(id);return c?{...c,id}:null};
const missing=k=>(g().missing||[]).includes(k);
const GENERIC=new Set('gmail.com googlemail.com web.de gmx.de gmx.net gmx.at t-online.de outlook.com outlook.de hotmail.com hotmail.de live.de live.com yahoo.com yahoo.de icloud.com me.com aol.com aol.de freenet.de arcor.de online.de posteo.de mail.de email.de kabelmail.de vodafone.de'.split(' '));
const host=u=>{try{return new URL(/^https?:/.test(u)?u:'https://'+u).hostname.replace(/^www\./,'').toLowerCase()}catch(e){return ''}};
const dom=m=>String(m||'').toLowerCase().split('@')[1]||'';
const timeOf=ts=>{const d=new Date(ts*1000);return iso(d)===today()?pad(d.getHours())+':'+pad(d.getMinutes()):fRel(iso(d))};
const fullTime=ts=>{const d=new Date(ts*1000);return fDY(iso(d))+', '+pad(d.getHours())+':'+pad(d.getMinutes())};
const fSize=n=>n==null?'':n<1024?n+' B':n<1048576?Math.round(n/1024)+' KB':(n/1048576).toFixed(1).replace('.',',')+' MB';
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const typing=e=>{const t=e.target;return t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))};
const isReconnect=m=>/neu verbinden|neu verbunden|nicht verbunden/i.test(String(m||''));

/** Zuordnung E-Mail-Adresse → Club (Adressen am Club, sonst Domain der Website oder der Club-Adresse) */
let MATCH={v:-1,mail:new Map(),dom:new Map()};
function matcher(){
  const cs=clubs();const key=cs.length+':'+cs.reduce((n,c)=>n+String(c.email||'').length+String(c.website||'').length+(c.mailAdressen||[]).length,0);
  if(MATCH.v===key)return MATCH;
  const mail=new Map(),dm=new Map();
  for(const c of cs){
    for(const m of [c.email,c.rechnungEmail,...(c.mailAdressen||[])]){const x=String(m||'').toLowerCase().trim();if(!x.includes('@'))continue;mail.set(x,c.id);const d=dom(x);if(d&&!GENERIC.has(d)&&!dm.has(d))dm.set(d,c.id)}
    const h=host(c.website||'');if(h&&!GENERIC.has(h)&&!dm.has(h))dm.set(h,c.id);
  }
  MATCH={v:key,mail,dom:dm};return MATCH;
}
function clubOf(email){const m=matcher();const e=String(email||'').toLowerCase();if(m.mail.has(e))return m.mail.get(e);const d=dom(e);if(!d)return null;if(m.dom.has(d))return m.dom.get(d);const p=d.split('.');if(p.length>2){const d2=p.slice(-2).join('.');if(m.dom.has(d2))return m.dom.get(d2)}return null}
function clubOfThread(t){for(const e of [...Object.keys(t.from||{}),...Object.keys(t.to||{})]){const c=clubOf(e);if(c&&S.clubs.get(c))return c}return null}
function clubQuery(c){const xs=new Set();for(const m of [c.email,c.rechnungEmail,...(c.mailAdressen||[])]){const x=String(m||'').toLowerCase().trim();if(!x.includes('@'))continue;const d=dom(x);xs.add(GENERIC.has(d)?x:d)}const h=host(c.website||'');if(h)xs.add(h);
  return xs.size?'{'+[...xs].map(x=>'from:'+x+' to:'+x).join(' ')+'}':''}

function GBanner({err,what}){
  if(!err&&!(what&&missing(what))&&g().connected!==false)return null;
  const notConn=g().connected===false||/nicht verbunden/i.test(err||'');
  const recon=!notConn&&(isReconnect(err)||(what&&missing(what)));
  if(!notConn&&!recon)return err?html`<div className="gw-ban">${err}</div>`:null;
  return html`<div className="gw-ban"><span style=${{flex:1}}>${notConn?'Google ist noch nicht verbunden.':'Für '+(what==='kalender'?'den Kalender':what==='mail'?'den Posteingang':'diese Funktion')+' braucht das HQ einmalig weitere Google-Berechtigungen.'} ${IS_ADMIN?'':'Bitte einen Admin, Google unter Einstellungen neu zu verbinden.'}</span>
    ${IS_ADMIN&&html`<a className="btn sm p" href="google.php">${notConn?'Mit Google verbinden':'Google neu verbinden'}</a>`}</div>`}

/* ---------- Dateien ---------- */
const KIND={'application/vnd.google-apps.document':['doc','Dokument','#4285F4','document'],'application/vnd.google-apps.spreadsheet':['sheet','Tabelle','#0F9D58','spreadsheets'],
  'application/vnd.google-apps.presentation':['slide','Präsentation','#F4B400','presentation'],'application/vnd.google-apps.form':['form','Formular','#7248B9','forms'],
  'application/vnd.google-apps.drawing':['draw','Zeichnung','#DB4437','drawings'],'application/vnd.google-apps.folder':['folder','Ordner','#8B9592',''],'application/pdf':['pdf','PDF','#D93025','']};
const kindOf=m=>KIND[m]||(String(m).startsWith('image/')?['img','Bild','#A25DDC','']:String(m).startsWith('video/')?['vid','Video','#E2445C','']:['file','Datei','#6B747C','']);
const RAWOK=m=>/^(application\/pdf|image\/(png|jpeg|gif|webp|heic|avif|svg\+xml|bmp)|video\/(mp4|quicktime|webm)|audio\/(mpeg|mp4|wav|x-wav|aac|ogg))$/.test(String(m));
const OFFICE=/^application\/(vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet|presentationml\.presentation)|msword|vnd\.ms-excel|vnd\.ms-powerpoint|vnd\.oasis\.opendocument\.(text|spreadsheet|presentation)|rtf)$|^text\/rtf$/;
const TEXTEXT=/\.(md|markdown|mdx|txt|text|csv|tsv|json|jsonl|ya?ml|xml|html?|css|scss|js|mjs|cjs|ts|tsx|jsx|php|py|rb|sh|bash|zsh|ini|conf|cfg|log|env|sql|toml|vtt|srt|tex|bib|gitignore|htaccess)$/i;
const isText=f=>!OFFICE.test(f.mime)&&!String(f.mime).startsWith('application/vnd.google-apps.')&&(String(f.mime).startsWith('text/')||/^application\/(json|xml|javascript|x-javascript|x-yaml|yaml|x-sh|sql|x-httpd-php|toml|ld\+json)$/.test(f.mime)||TEXTEXT.test(f.name||''));
const isMd=f=>/\.(md|markdown|mdx)$/i.test(f.name||'')||f.mime==='text/markdown'||f.mime==='text/x-markdown';
const rawUrl=f=>'api.php?a=gw_raw&id='+encodeURIComponent(f.id);
const embedUrl=f=>{const k=kindOf(f.mime);return k[3]?'https://docs.google.com/'+k[3]+'/d/'+encodeURIComponent(f.id)+'/edit':'https://drive.google.com/file/d/'+encodeURIComponent(f.id)+'/preview'};
const NEWT=[['doc','Google Dokument','Unbenanntes Dokument'],['sheet','Google Tabelle','Unbenannte Tabelle'],['slide','Google Präsentation','Unbenannte Präsentation'],['form','Google Formular','Unbenanntes Formular'],['folder','Ordner','Neuer Ordner']];
function FIcon({f,s=20}){if(f.icon)return html`<img src=${f.icon} alt="" width=${s} height=${s} style=${{display:'block'}}/>`;const k=kindOf(f.mime);return html`<span style=${{color:k[2],display:'flex'}}><${I} n=${k[0]==='folder'?'folder':'note'} s=${s}/></span>`}
const clubOfFolder=fid=>fid?clubs().find(c=>String(c.driveFolder||'').includes(fid)):null;

function newFile(folder,_anchor,done,preset){
  U.modal={title:'Neu in Google Drive',fields:[{k:'type',l:'Art',type:'select',v:preset||'doc',options:NEWT.map(x=>[x[0],x[1]])},{k:'name',l:'Name (optional)'}],ok:'Anlegen',
    onOk:async o=>{try{const f=await gpost('gw_create',{type:o.type,name:o.name,folder});toast((NEWT.find(x=>x[0]===o.type)||[])[1]+' angelegt');done&&done(f);if(!f.folder)go('#datei-'+encodeURIComponent(f.id))}catch(e){showErr(e)}}};notify()}
window.HQX_newFile=newFile;

async function uploadFiles(files,folder,onDone){
  for(const file of files){
    try{
      const {url}=await gpost('gw_upload',{folder,name:file.name,mime:file.type||'application/octet-stream',size:file.size});
      toast('Lädt hoch: '+file.name+' …');
      await new Promise((res,rej)=>{const x=new XMLHttpRequest();x.open('PUT',url);x.setRequestHeader('Content-Type',file.type||'application/octet-stream');
        x.onload=()=>x.status<300?res():rej(new Error('Hochladen fehlgeschlagen ('+x.status+')'));x.onerror=()=>rej(new Error('Hochladen fehlgeschlagen (Verbindung)'));x.send(file)});
      toast('Hochgeladen: '+file.name);
    }catch(e){showErr(e)}
  }
  onDone&&onDone();
}

function Dateien({r}){
  useStore();
  const folder=r.v==='dateien'&&r.id?r.id:'';
  const [mode,setMode]=useState(folder?'ordner':(LS.get('gwFileMode','ordner')));
  const [q,setQ]=useState('');const [qq,setQq]=useState('');
  const [data,setData]=useState(null);const [err,setErr]=useState('');const [drop,setDrop]=useState(false);const [busy,setBusy]=useState(false);
  const fin=useRef();
  const load=useCallback(()=>{setErr('');setBusy(true);
    const p=qq?gget('gw_files',{q:qq}):mode==='zuletzt'&&!folder?gget('gw_files',{recent:1}):gget('gw_files',{folder});
    p.then(j=>{setData(j);setBusy(false)},e=>{setErr(e.message);setBusy(false)})},[folder,mode,qq]);
  useEffect(()=>{setData(null);if(g().connected)load()},[load,g().connected]);
  useEffect(()=>{const t=setTimeout(()=>setQq(q.trim()),350);return()=>clearTimeout(t)},[q]);
  const curFolder=data&&data.folder?data.folder.id:(folder||g().root);
  const club=clubOfFolder(curFolder);
  const open=f=>f.folder?go('#dateien-'+encodeURIComponent(f.id)):go('#datei-'+encodeURIComponent(f.id));
  const act=(f,e)=>{e.stopPropagation();U.modal={title:f.name,fields:[{k:'name',l:'Name',v:f.name}],ok:'Umbenennen',danger:'In den Papierkorb',
    onDanger:()=>{U.modal={title:'„'+f.name+'“ in den Papierkorb legen?',info:'Die Datei landet im Papierkorb von Google Drive und kann dort 30 Tage lang wiederhergestellt werden.',ok:'In den Papierkorb',onOk:async()=>{try{await gpost('gw_trash',{id:f.id});toast('In den Papierkorb gelegt');load()}catch(e){showErr(e)}}};notify()},
    onOk:async o=>{if(!o.name||o.name===f.name)return;try{await gpost('gw_rename',{id:f.id,name:o.name});toast('Umbenannt');load()}catch(e){showErr(e)}}};notify()};
  const files=data?data.files:[];
  return html`<div className="gw-full">
    <div className="ph" style=${{marginBottom:12}}><div><h1>Dateien</h1><div className="muted sm" style=${{marginTop:2}}>Google Drive, Docs, Tabellen und Präsentationen${club?html` · Ordner von <a style=${{color:'var(--link)',fontWeight:600}} href=${'#club-'+encodeURIComponent(club.id)}>${short(club.name)}</a>`:''}</div></div>
      <div className="r">
        <button className="btn" type="button" disabled=${!g().connected} onClick=${()=>fin.current&&fin.current.click()}><${I} n="upload" s=${16}/>Hochladen</button>
        <button className="btn p" type="button" disabled=${!g().connected} onClick=${()=>newFile(curFolder,null,f=>{if(f.folder)load()})}><${I} n="plus" s=${16}/>Neu</button>
        <input type="file" multiple ref=${fin} style=${{display:'none'}} onChange=${e=>{const fs=[...e.target.files];e.target.value='';uploadFiles(fs,curFolder,load)}}/></div></div>
    <${GBanner} err=${err}/>
    <div className="gw-col gw-files" style=${{flex:1}}>
      <div className="gw-bar">
        ${!folder&&html`<div className="seg">${[['ordner','Ordner'],['zuletzt','Zuletzt bearbeitet']].map(([k,l])=>html`<button key=${k} type="button" className=${mode===k&&!qq?'on':''} onClick=${()=>{setQ('');setMode(k);LS.set('gwFileMode',k)}}>${l}</button>`)}</div>`}
        <input className="inp" placeholder="In Drive suchen (Name und Inhalt) …" value=${q} onInput=${e=>setQ(e.target.value)}/>
        <button className="btn g sm" type="button" title="Neu laden" onClick=${load}><${I} n="refresh" s=${15}/></button>
        <a className="btn g sm" href=${data&&data.folder&&data.folder.link?data.folder.link:'https://drive.google.com'} target="_blank" rel="noopener" title="In Google Drive öffnen"><${I} n="ext" s=${15}/></a>
      </div>
      ${data&&data.path&&!qq&&html`<div className="gw-bar" style=${{paddingTop:6,paddingBottom:6}}><div className="gw-crumb">${data.path.map((p,i)=>i===data.path.length-1?html`<b key=${p.id}>${p.name}</b>`:html`<span key=${p.id} style=${{display:'contents'}}><a href=${p.id===data.root?'#dateien':'#dateien-'+encodeURIComponent(p.id)}>${p.name}</a><span className="faint">›</span></span>`)}</div></div>`}
      <div className=${'gw-scroll'+(drop?' gw-drop':'')} onDragOver=${e=>{if(!g().connected)return;e.preventDefault();setDrop(true)}} onDragLeave=${()=>setDrop(false)} onDrop=${e=>{e.preventDefault();setDrop(false);const fs=[...(e.dataTransfer.files||[])];if(fs.length)uploadFiles(fs,curFolder,load)}}>
        <div className="fr hd"><span></span><span>Name</span><span className="m">Geändert</span><span className="m">Von</span><span className="m">Größe</span><span></span></div>
        ${!data&&!err&&html`<div className="empty">${g().connected?'Lädt …':'Bitte zuerst Google verbinden.'}</div>`}
        ${data&&!files.length&&html`<div className="empty">${qq?'Nichts gefunden.':'Der Ordner ist leer. Dateien hierher ziehen oder „Neu“ wählen.'}</div>`}
        ${files.map(f=>html`<div key=${f.id} className="fr" tabIndex="0" onClick=${()=>open(f)} onKeyDown=${e=>{if(e.key==='Enter')open(f)}}>
          <${FIcon} f=${f}/><span className="nm" title=${f.name}>${f.name}</span><span className="m">${f.modified?fRel(f.modified.slice(0,10))+', '+f.modified.slice(11,16):''}</span><span className="m">${f.by||''}</span><span className="m">${f.folder?'':fSize(f.size)}</span>
          <button className="ib" type="button" aria-label="Mehr" onClick=${e=>act(f,e)}><${I} n="more" s=${16}/></button></div>`)}
        ${busy&&data&&html`<div className="empty">Aktualisiert …</div>`}
      </div>
      <div className="gw-bar" style=${{borderTop:'1px solid var(--border2)',borderBottom:0}}><span className="xs faint">Dateien in die Liste ziehen zum Hochladen. Google-Dateien öffnen sich direkt hier im HQ.</span></div>
    </div></div>`}

/* Google-Fenster der Mac-App: Browser-Kennung und Anpassungen kommen von hier, damit sich Darstellungsfehler ohne neue App-Version beheben lassen.
   DIAG misst nach dem Laden, wie das Dokument gezeichnet wird, und schickt das Ergebnis ins Server-Log (keine Inhalte, nur Maße und Stile). */
const GWIN_DIAG=`(function(){if(window.top!==window)return;function run(tag){try{var r={tag:tag,ua:navigator.userAgent,dpr:window.devicePixelRatio,vv:window.visualViewport&&visualViewport.scale,iw:innerWidth,ow:outerWidth,zoom:getComputedStyle(document.documentElement).zoom,
canvas:[].slice.call(document.querySelectorAll('canvas')).slice(0,6).map(function(c){var s=getComputedStyle(c);return {cls:String(c.className).slice(0,60),w:c.width,h:c.height,cw:c.clientWidth,ch:c.clientHeight,f:s.filter,t:s.transform,ir:s.imageRendering}}),
blur:[],scaled:[],img:[].slice.call(document.querySelectorAll('.kix-page img,.kix-canvas-tile-content img')).slice(0,4).map(function(i){return {src:String(i.src).slice(0,60),nw:i.naturalWidth,cw:i.clientWidth}})};
var all=document.querySelectorAll('body *');for(var i=0;i<all.length&&i<20000;i++){var e=all[i],s=getComputedStyle(e);if(s.filter&&s.filter!=='none'&&r.blur.length<8)r.blur.push({n:e.tagName+'.'+String(e.className).slice(0,50),f:s.filter});if((s.backdropFilter&&s.backdropFilter!=='none')&&r.blur.length<8)r.blur.push({n:e.tagName+'.'+String(e.className).slice(0,50),bf:s.backdropFilter});
if(s.transform&&/matrix\\((0\\.|[2-9])/.test(s.transform)&&r.scaled.length<8&&e.querySelector&&e.querySelector('canvas'))r.scaled.push({n:e.tagName+'.'+String(e.className).slice(0,50),t:s.transform})}
send(JSON.stringify(r))}catch(err){send(JSON.stringify({tag:tag,err:String(err)}))}}
function send(j){try{var f=document.createElement('iframe');f.style.display='none';f.src='https://f18diag.invalid/?d='+encodeURIComponent(j);(document.body||document.documentElement).appendChild(f);setTimeout(function(){f.remove()},2000)}catch(e){}try{var old=document.title;document.title='F18DIAG:'+j;setTimeout(function(){document.title=old},300)}catch(e){}}
setTimeout(function(){send(JSON.stringify({tag:'init',ua:navigator.userAgent,dpr:window.devicePixelRatio}))},1500);
setTimeout(function(){run('8s')},8000);setTimeout(function(){run('25s')},25000)})();`;
const GWIN={ua:'safari',script:GWIN_DIAG};
function GoogleFile({f}){const LSK='f18hq-gview';const desk=!!window.__TAURI_INTERNALS__;let init='pdf';try{init=desk?'pdf':(localStorage.getItem(LSK)||'pdf')}catch(e){}
  const [m,setM]=useState(init);const [rev,setRev]=useState(0);const [hint,setHint]=useState(false);
  const pick=k=>{setM(k);try{localStorage.setItem(LSK,k)}catch(e){}};
  useEffect(()=>{const h=()=>setRev(r=>r+1);addEventListener('hq-google-closed',h);return()=>removeEventListener('hq-google-closed',h)},[]);
  useEffect(()=>{if(m!=='edit')return;setHint(false);const t=setTimeout(()=>setHint(true),5000);return()=>clearTimeout(t)},[m]);
  const what=kindOf(f.mime)[1];
  return html`<div style=${{display:'flex',flexDirection:'column',flex:1,minHeight:0}}>
    <div style=${{display:'flex',alignItems:'center',gap:10,marginBottom:8,flexWrap:'wrap'}}>
      ${desk?html`<button className="btn p sm" type="button" onClick=${()=>window.HQX_openGoogle?window.HQX_openGoogle(embedUrl(f),f.name,GWIN):window.open(f.link||embedUrl(f),'_blank')}><${I} n="ext" s=${15}/>Bearbeiten</button><button className="btn g sm" type="button" onClick=${()=>window.open(f.link||embedUrl(f),'_blank')}>Im Browser</button><span className="xs muted">beim Schließen des Fensters wird die Ansicht aktualisiert</span><button className="btn g sm" type="button" onClick=${()=>setRev(rev+1)}>Aktualisieren</button>`:html`<div className="seg">${[['pdf','Ansicht'],['edit','Google-Editor']].map(([k,l])=>html`<button key=${k} type="button" className=${m===k?'on':''} onClick=${()=>pick(k)}>${l}</button>`)}</div>
      ${m==='pdf'?html`<span className="xs muted">${what} als Ansicht · zum Bearbeiten „In Google öffnen“</span><button className="btn g sm" type="button" onClick=${()=>setRev(rev+1)}>Aktualisieren</button>`
        :html`<span className="xs muted">Bearbeiten direkt hier – klappt nur, wenn dieser Browser Google-Einbettungen erlaubt</span>`}`}</div>
    <div className="gw-viewer">${m==='pdf'?html`<iframe key=${'p'+rev} src=${'api.php?a=gw_export&id='+encodeURIComponent(f.id)+'&r='+rev} title=${f.name}></iframe>`
      :html`<iframe key="e" src=${embedUrl(f)} title=${f.name} allow="clipboard-read; clipboard-write; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>`}</div>
    ${m==='edit'&&hint&&html`<div className="xs faint" style=${{marginTop:6}}>Fehler 400, leere Fläche oder Google-Anmeldung? Dann blockiert dieser Browser bzw. die Mac-App eingebettete Google-Seiten. Nimm „Ansicht“ oder „In Google öffnen“.</div>`}
  </div>`}

function FileCard({f}){const [th,setTh]=useState(true);
  return html`<div className="gw-viewer" style=${{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:14,padding:24,background:'var(--surface)'}}>
    ${th?html`<img src=${'api.php?a=gw_thumb&id='+encodeURIComponent(f.id)} alt="" onError=${()=>setTh(false)} style=${{maxWidth:'min(100%,900px)',maxHeight:'70%',objectFit:'contain',borderRadius:8,boxShadow:'0 1px 3px rgba(0,0,0,.12)'}}/>`:html`<${FIcon} f=${f} s=${56}/>`}
    <div style=${{textAlign:'center'}}><div style=${{fontWeight:600}}>${f.name}</div><div className="xs muted">${[fSize(f.size),f.mime].filter(Boolean).join(' · ')}</div></div>
    <div style=${{display:'flex',gap:8}}>${!kindOf(f.mime)[3]&&html`<a className="btn p sm" href=${rawUrl(f)+'&download=1'} download><${I} n="note" s=${15}/>Herunterladen</a>`}${f.link&&html`<a className="btn sm" href=${f.link} target="_blank" rel="noopener"><${I} n="ext" s=${15}/>In Google öffnen</a>`}</div>
    ${!th&&!kindOf(f.mime)[3]&&html`<div className="xs faint">Für dieses Format gibt es keine Vorschau. Herunterladen öffnet die Datei mit dem passenden Programm.</div>`}
  </div>`}

function TextFile({f}){const md=isMd(f);
  const [doc,setDoc]=useState(null);const [err,setErr]=useState('');const [mode,setMode]=useState(md?'rich':'raw');const [st,setSt]=useState('');const [konf,setKonf]=useState(false);
  const txt=useRef('');const base=useRef('');const t=useRef(null);const host=useRef(null);const edRef=useRef(null);const busy=useRef(false);const again=useRef(false);const dirty=useRef(false);const meta=useRef({});
  const load=()=>{setErr('');setDoc(null);gget('gw_text',{id:f.id}).then(d=>{txt.current=d.content;base.current=d.modified;meta.current=d;dirty.current=false;setDoc(d);setKonf(false);setSt('')},e=>setErr(e.message))};
  useEffect(load,[f.id]);
  const save=async(force)=>{clearTimeout(t.current);if(busy.current){again.current=true;return}busy.current=true;setSt('Speichert …');dirty.current=false;
    try{const r=await gpost('gw_text_save',{id:f.id,content:txt.current,base:base.current,force:force?1:0,bom:meta.current.bom?1:0,enc:meta.current.enc});base.current=r.modified||base.current;setSt('Gespeichert');setKonf(false)}
    catch(e){if(/inzwischen/.test(e.message)){setKonf(true);setSt('Nicht gespeichert')}else{setSt('Fehler beim Speichern');showErr(e)}dirty.current=true}
    busy.current=false;if(again.current){again.current=false;save()}};
  const changed=v=>{txt.current=v;dirty.current=true;setSt('Ungespeichert');clearTimeout(t.current);t.current=setTimeout(()=>save(),1200)};
  useEffect(()=>()=>{if(dirty.current)save()},[]);
  useEffect(()=>{if(!doc||mode!=='rich'||!host.current||!window.HQX_mdEditor)return;let ed=null,dead=false;
    window.HQX_mdEditor(host.current,txt.current,changed).then(e=>{if(dead){e.destroy();return}ed=e;edRef.current=e},e=>setErr(e.message));
    return()=>{dead=true;ed&&ed.destroy();edRef.current=null}},[doc,mode]);
  useEffect(()=>{const k=e=>{if((e.metaKey||e.ctrlKey)&&e.key==='s'){e.preventDefault();save()}};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[doc]);
  if(err)return html`<div className="empty">${err}</div>`;
  if(!doc)return html`<div className="empty">Lädt …</div>`;
  return html`<div style=${{display:'flex',flexDirection:'column',flex:1,minHeight:0}}>
    <div style=${{display:'flex',alignItems:'center',gap:10,marginBottom:8}}>
      ${md&&html`<div className="seg">${[['rich','Editor'],['raw','Markdown']].map(([k,l])=>html`<button key=${k} type="button" className=${mode===k?'on':''} onClick=${()=>setMode(k)}>${l}</button>`)}</div>`}
      <span className="xs muted">${st||'Änderungen werden automatisch in Drive gespeichert'}</span></div>
    ${konf&&html`<div className="doc-note" style=${{display:'flex',alignItems:'center',gap:10,background:'var(--hover)',borderRadius:10,padding:'8px 12px',marginBottom:10,fontSize:13}}>Die Datei wurde inzwischen woanders geändert.
      <button className="btn sm" type="button" onClick=${load}>Neu laden</button><button className="btn sm" type="button" onClick=${()=>save(true)}>Meine Fassung speichern</button></div>`}
    ${mode==='rich'?html`<div className="gw-viewer" style=${{overflow:'auto',background:'var(--surface)',padding:'28px 32px'}}><div style=${{maxWidth:820,margin:'0 auto'}} ref=${host}></div></div>`
      :html`<textarea className="gw-viewer" spellCheck=${md} defaultValue=${txt.current} onInput=${e=>changed(e.target.value)} style=${{resize:'none',padding:'18px 20px',font:'13px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace',color:'var(--text)',background:'var(--surface)',outline:0,width:'100%'}}></textarea>`}
  </div>`}

function Datei({r}){
  useStore();const id=r.id;const [f,setF]=useState(null);const [err,setErr]=useState('');const [hint,setHint]=useState(false);
  useEffect(()=>{setF(null);setErr('');setHint(false);if(!id)return;gget('gw_file',{id}).then(setF,e=>setErr(e.message));const t=setTimeout(()=>setHint(true),6000);return()=>clearTimeout(t)},[id]);
  const parent=f&&f.parents&&f.parents[0];const club=parent?clubOfFolder(parent):null;
  return html`<div className="gw-full">
    <div className="ph" style=${{marginBottom:10}}>
      <button className="btn g sm" type="button" onClick=${()=>history.length>1?history.back():go('#dateien')}><${I} n="left" s=${16}/>Zurück</button>
      ${f&&html`<${FIcon} f=${f} s=${22}/><h1 style=${{fontSize:18,margin:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',maxWidth:'50vw'}} title=${f.name}>${f.name}</h1>`}
      ${club&&html`<a className="gw-chip" href=${'#club-'+encodeURIComponent(club.id)}>${short(club.name)}</a>`}
      <div className="r">${parent&&html`<a className="btn g sm" href=${'#dateien-'+encodeURIComponent(parent)}><${I} n="folder" s=${15}/>Ordner</a>`}
        ${f&&!kindOf(f.mime)[3]&&!f.folder&&html`<a className="btn g sm" href=${rawUrl(f)+'&download=1'} download><${I} n="note" s=${15}/>Herunterladen</a>`}
        ${f&&html`<a className="btn sm" href=${f.link||embedUrl(f)} target="_blank" rel="noopener"><${I} n="ext" s=${15}/>In Google öffnen</a>`}</div></div>
    <${GBanner} err=${err}/>
    ${f&&isText(f)&&html`<${TextFile} key=${f.id} f=${f}/>`}
    ${f&&!isText(f)&&OFFICE.test(f.mime)&&html`<div className="gw-viewer"><iframe key=${f.id} src=${'api.php?a=gw_office&id='+encodeURIComponent(f.id)} title=${f.name}></iframe></div>
      <div className="xs faint" style=${{marginTop:6}}>Vorschau als PDF (wird beim ersten Öffnen kurz umgewandelt). Bearbeiten: „In Google öffnen“ oder herunterladen.</div>`}
    ${f&&!isText(f)&&!OFFICE.test(f.mime)&&!RAWOK(f.mime)&&!kindOf(f.mime)[3]&&html`<${FileCard} key=${f.id} f=${f}/>`}
    ${f&&RAWOK(f.mime)&&html`<div className="gw-viewer">${String(f.mime).startsWith('image/')?html`<div style=${{width:'100%',height:'100%',display:'flex',alignItems:'center',justifyContent:'center',overflow:'auto',background:'var(--bg2,#f4f4f5)'}}><img src=${rawUrl(f)} alt=${f.name} style=${{maxWidth:'100%',maxHeight:'100%',objectFit:'contain'}}/></div>`:String(f.mime).startsWith('video/')?html`<video src=${rawUrl(f)} controls style=${{width:'100%',height:'100%',background:'#000'}}></video>`:String(f.mime).startsWith('audio/')?html`<div style=${{padding:40}}><audio src=${rawUrl(f)} controls style=${{width:'100%'}}></audio></div>`:html`<iframe key=${f.id} src=${rawUrl(f)} title=${f.name}></iframe>`}</div>`}
    ${f&&kindOf(f.mime)[3]&&kindOf(f.mime)[0]!=='form'&&html`<${GoogleFile} key=${f.id} f=${f}/>`}
    ${f&&kindOf(f.mime)[0]==='form'&&html`<${FileCard} key=${f.id} f=${f}/>`}
    ${!f&&!err&&html`<div className="empty">Lädt …</div>`}
  </div>`}

/* ---------- Posteingang ---------- */
const BOX=[['inbox','Posteingang','in:inbox'],['unread','Ungelesen','in:inbox is:unread'],['clubs','Clubs','in:inbox'],['sent','Gesendet','in:sent'],['all','Alle','-in:spam -in:trash']];
const MS={box:'inbox',search:'',sel:null,cache:{}};
const sig=()=>{const p=PEOPLE[ME]||{n:''};return '\n\nViele Grüße\n'+p.n+'\nF18 Studio'};
function quoteOf(m){const t=m.text||String(m.html||'').replace(/<style[\s\S]*?<\/style>/gi,'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/(p|div|tr|li|h\d)>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/\n{3,}/g,'\n\n');
  return '\n\nAm '+fullTime(m.date)+' schrieb '+(m.from.name||m.from.email)+':\n'+t.trim().split('\n').map(l=>'> '+l).join('\n')}

function MailHtml({m,images}){
  const ref=useRef();const [h,setH]=useState(80);
  const doc=useMemo(()=>{let b=String(m.html||'').replace(/<script[\s\S]*?<\/script>/gi,'').replace(/<(iframe|object|embed|form)[\s\S]*?<\/\1>/gi,'').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,'');
    const img=images?'img-src data: https: http:;':'img-src data:;';
    return '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; '+img+' style-src \'unsafe-inline\'; font-src data:"><base target="_blank"><style>body{margin:0;padding:8px;font:14px/1.5 -apple-system,system-ui,sans-serif;color:#1D2724;word-wrap:break-word}img{max-width:100%;height:auto}table{max-width:100%!important}blockquote{margin:0 0 0 8px;padding-left:8px;border-left:2px solid #ddd;color:#555}'+(images?'':'img:not([src^="data:"]){display:none!important}')+'</style></head><body>'+b+'</body></html>'},[m.html,images]);
  useEffect(()=>{const fr=ref.current;if(!fr)return;let ro;const fit=()=>{try{const d=fr.contentDocument;if(d&&d.body){setH(Math.min(6000,Math.max(60,d.documentElement.scrollHeight)));if(!ro&&window.ResizeObserver){ro=new ResizeObserver(()=>setH(Math.min(6000,Math.max(60,d.documentElement.scrollHeight))));ro.observe(d.body)}}}catch(e){}};
    fr.addEventListener('load',fit);return()=>{fr.removeEventListener('load',fit);ro&&ro.disconnect()}},[doc]);
  return html`<iframe ref=${ref} className="gw-frame" style=${{height:h}} sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" srcDoc=${doc} title="E-Mail"></iframe>`}
function linkify(t){const parts=String(t||'').split(/(https?:\/\/[^\s<>()]+)/g);return parts.map((p,i)=>i%2?html`<a key=${i} href=${p} target="_blank" rel="noopener noreferrer" style=${{color:'var(--link)'}}>${p}</a>`:p)}

function Compose({init,onClose,onSent}){
  const [v,setV]=useState(()=>({to:'',cc:'',subject:'',text:sig(),...init}));const [busy,setBusy]=useState(false);const [cc,setCc]=useState(!!(init&&init.cc));
  const set=(k,x)=>setV(o=>({...o,[k]:x}));
  const send=async()=>{setBusy(true);try{const r=await gpost('gw_mail_send',{to:v.to,cc:v.cc,subject:v.subject,text:v.text+(v.quote||''),threadId:v.threadId,inReplyTo:v.inReplyTo,references:v.references});
    toast('E-Mail gesendet');const c=v.clubId||clubOf(String(v.to).split(/[,;\s]+/)[0]);if(c&&S.clubs.get(c))logEv(c,'mail',(v.threadId?'Antwort: ':'E-Mail: ')+(v.subject||'(ohne Betreff)'));onSent&&onSent(r)}catch(e){showErr(e)}setBusy(false)};
  return html`<div className="gw-compose" onKeyDown=${e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();if(!busy)send()}}}>
    <div className="row"><label>An</label><input className="inp" value=${v.to} onInput=${e=>set('to',e.target.value)} placeholder="name@club.de, …" list="gw-mails" autoFocus=${!v.to}/>${!cc&&html`<button type="button" className="btn g sm" onClick=${()=>setCc(true)}>Cc</button>`}</div>
    ${cc&&html`<div className="row"><label>Cc</label><input className="inp" value=${v.cc} onInput=${e=>set('cc',e.target.value)}/></div>`}
    ${window.HQX_tpl&&window.HQX_tpl.list().length>0&&html`<div className="row"><label>Vorlage</label><select className="inp" value="" aria-label="Vorlage einfügen" onChange=${e=>{const id=e.target.value;if(!id)return;const to=String(v.to).split(/[,;\s]+/)[0];const r=window.HQX_tpl.fill(id,{clubId:v.clubId||clubOf(to),to});if(r)setV(o=>({...o,subject:o.threadId?o.subject:r.subject,text:r.text+sig()}));e.target.value=''}}><option value="">Vorlage einfügen …</option>${window.HQX_tpl.list().map(t=>html`<option key=${t.id} value=${t.id}>${t.name}</option>`)}</select></div>`}
    <div className="row"><label>Betreff</label><input className="inp" value=${v.subject} onInput=${e=>set('subject',e.target.value)}/></div>
    <textarea className="area" style=${{minHeight:160}} value=${v.text} onInput=${e=>set('text',e.target.value)} autoFocus=${!!v.to}></textarea>
    ${v.quote&&html`<div className="xs faint">Die ursprüngliche Nachricht wird als Zitat angehängt.</div>`}
    <div className="row" style=${{justifyContent:'flex-end'}}><span className="gw-kbd" style=${{marginRight:'auto'}}><kbd>⌘</kbd>+<kbd>Enter</kbd> senden</span><button type="button" className="btn" onClick=${onClose}>Verwerfen</button><button type="button" className="btn p" disabled=${busy||!v.to.trim()} onClick=${send}><${I} n="send" s=${15}/>${busy?'Sendet …':'Senden'}</button></div>
    <datalist id="gw-mails">${clubs().filter(c=>c.email).slice(0,400).map(c=>html`<option key=${c.id} value=${c.email}>${short(c.name)}</option>`)}</datalist>
  </div>`}

function composeModal(init){U.gwCompose=init||{};notify()}
function ComposeOverlay(){useStore();if(!U.gwCompose)return null;const close=()=>{U.gwCompose=null;notify()};
  return html`<div className="ov" onMouseDown=${e=>{if(e.target===e.currentTarget)close()}}><div className="modal" style=${{width:'min(720px,96vw)',padding:0,overflow:'hidden'}} role="dialog" aria-modal="true" aria-label="Neue E-Mail">
    <h3 style=${{padding:'14px 16px 0',margin:0}}>Neue E-Mail</h3><${Compose} init=${U.gwCompose} onClose=${close} onSent=${()=>{close();MS.cache={};notify()}}/></div></div>`}

function assignClub(t,email){
  const items=clubs().slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),'de')).map(c=>[c.id,c.name]);
  U.modal={title:'E-Mail einem Club zuordnen',info:'Die Adresse '+email+' wird beim Club gespeichert. Künftige Mails von dort erscheinen automatisch beim Club.',fields:[{k:'club',l:'Club',type:'select',v:'',options:[['','– bitte wählen –'],...items]}],ok:'Zuordnen',
    onOk:o=>{if(!o.club)return;const c=clubById(o.club);const list=[...new Set([...(c.mailAdressen||[]),email.toLowerCase()])];upd('clubs',o.club,{mailAdressen:list});logEv(o.club,'mail','E-Mail zugeordnet: '+(t.subject||''));toast('Zugeordnet: '+short(c.name))}};notify()}

function Thread({id,onBack,onAction,listItem}){
  useStore();
  const [t,setT]=useState(MS.cache['t:'+id]||null);const [err,setErr]=useState('');const [open,setOpen]=useState({});const [images,setImages]=useState(false);const [reply,setReply]=useState(null);
  const load=()=>gget('gw_mail_thread',{id}).then(j=>{MS.cache['t:'+id]=j;setT(j)},e=>setErr(e.message));
  useEffect(()=>{setT(MS.cache['t:'+id]||null);setErr('');setOpen({});setImages(false);setReply(null);load()},[id]);
  useEffect(()=>{const k=e=>{if(typing(e)||U.modal||U.pal||U.gwCompose)return;if(e.key==='r'&&t){e.preventDefault();doReply(false)}else if(e.key==='a'&&t){e.preventDefault();doReply(true)}};document.addEventListener('keydown',k);return()=>document.removeEventListener('keydown',k)},[t]);
  if(err)return html`<div className="cb"><${GBanner} err=${err}/></div>`;
  if(!t)return html`<div className="empty">Lädt …</div>`;
  const msgs=t.messages||[];const last=msgs[msgs.length-1]||{};const me=t.me;
  const subject=(msgs[0]||{}).subject||'(kein Betreff)';
  const ext=[...new Set(msgs.flatMap(m=>[m.from.email,...m.to.map(x=>x.email),...m.cc.map(x=>x.email)]).filter(e=>e&&e!==me))];
  const cid=ext.map(clubOf).find(c=>c&&S.clubs.get(c));const club=clubById(cid);
  const lastIn=[...msgs].reverse().find(m=>m.from.email!==me)||last;
  function doReply(all){const m=lastIn;const to=(m.replyTo&&m.replyTo.length?m.replyTo:[m.from]).map(x=>x.email).filter(e=>e&&e!==me);
    const cc=all?[...m.to,...m.cc].map(x=>x.email).filter(e=>e&&e!==me&&!to.includes(e)):[];
    setReply({to:to.join(', '),cc:cc.join(', '),subject:/^(re|aw):/i.test(subject)?subject:'Re: '+subject,threadId:t.id,inReplyTo:m.msgid,references:m.refs,quote:quoteOf(m),clubId:cid||''})}
  const task=()=>{newTask({titel:'E-Mail: '+subject,clubId:cid||undefined,faellig:today(),beschreibung:'Aus E-Mail von '+(lastIn.from.name||lastIn.from.email)+': '+location.origin+location.pathname+'#mail-'+t.id+'\n\n'+(lastIn.snippet||'')})};
  const saveAtt=async(m,a)=>{const folder=club&&club.driveFolder?club.driveFolder:'';try{const f=await gpost('gw_mail_save',{msg:m.id,att:a.id,name:a.name,mime:a.mime,folder});toast('In Drive abgelegt'+(club&&folder?' (Ordner '+short(club.name)+')':''),{l:'Öffnen',f:()=>go('#datei-'+encodeURIComponent(f.id))})}catch(e){showErr(e)}};
  const attUrl=(m,a,view)=>'api.php?a=gw_mail_att'+qs({msg:m.id,att:a.id,name:a.name,mime:a.mime,view:view?1:''});
  return html`<div style=${{display:'flex',flexDirection:'column',minHeight:'100%'}}>
    <div className="gw-bar" style=${{position:'sticky',top:0,background:'var(--surface)',zIndex:2}}>
      <button className="btn g sm" type="button" onClick=${onBack} title="Zurück (u)"><${I} n="left" s=${16}/></button>
      <button className="btn g sm" type="button" title="Archivieren (e)" onClick=${()=>onAction('archive',t.id)}><${I} n="archive" s=${16}/></button>
      <button className="btn g sm" type="button" title="Ungelesen (Shift+U)" onClick=${()=>onAction('unread',t.id)}><${I} n="unread" s=${16}/></button>
      <button className="btn g sm" type="button" title="Papierkorb (#)" onClick=${()=>onAction('trash',t.id)}><${I} n="trash" s=${16}/></button>
      <span style=${{flex:1}}></span>
      <button className="btn sm" type="button" onClick=${task}><${I} n="tasks" s=${15}/>Aufgabe</button>
      ${club?html`<a className="gw-chip" href=${'#club-'+encodeURIComponent(club.id)} title="Zum Club">${short(club.name)}</a>`:ext[0]&&html`<button className="btn g sm" type="button" onClick=${()=>assignClub({subject},ext[0])}><${I} n="clubs" s=${15}/>Club zuordnen</button>`}
      ${club&&html`<button className="btn g sm" type="button" title="Im Verlauf des Clubs notieren" onClick=${()=>{logEv(club.id,'mail','E-Mail: '+subject);toast('Im Club-Verlauf notiert')}}><${I} n="note" s=${15}/></button>`}
      <a className="btn g sm" title="In Gmail öffnen" href=${'https://mail.google.com/mail/u/'+encodeURIComponent(me||0)+'/#all/'+t.id} target="_blank" rel="noopener"><${I} n="ext" s=${15}/></a>
    </div>
    <h2 style=${{fontSize:18,margin:'14px 16px 12px',lineHeight:1.3}}>${subject}</h2>
    ${msgs.map((m,i)=>{const isOpen=open[m.id]??(i===msgs.length-1||m.labels.includes('UNREAD'));const mine=m.from.email===me;
      return html`<div className="gw-msg" key=${m.id}>
        <div className="mh" onClick=${()=>setOpen({...open,[m.id]:!isOpen})}>
          <span className="gw-av" style=${{background:mine?(PEOPLE[ME]||{}).c||'#1E5E4B':hashC(m.from.email)}}>${initials(m.from.name||m.from.email)}</span>
          <div style=${{flex:1,minWidth:0}}><div style=${{fontWeight:600}}>${mine?'Ich':(m.from.name||m.from.email)} <span className="xs faint" style=${{fontWeight:400}}>${mine?'':'<'+m.from.email+'>'}</span></div>
            <div className="xs faint" style=${{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>${isOpen?'an '+m.to.map(x=>x.name||x.email).join(', ')+(m.cc.length?' · Cc '+m.cc.map(x=>x.name||x.email).join(', '):''):m.snippet}</div></div>
          <span className="xs faint" style=${{whiteSpace:'nowrap'}}>${fullTime(m.date)}</span>${m.att.length?html`<${I} n="clip" s=${14}/>`:''}</div>
        ${isOpen&&html`<div className="mb">
          ${m.html?html`${!images&&/<img[^>]+src=["']?https?:/i.test(m.html)&&html`<div className="xs" style=${{marginBottom:6}}><button type="button" className="linkb" style=${{color:'var(--link)'}} onClick=${()=>setImages(true)}>Bilder anzeigen</button> <span className="faint">(aus Datenschutzgründen zunächst blockiert)</span></div>`}<${MailHtml} m=${m} images=${images}/>`:html`<pre>${linkify(m.text)}</pre>`}
          ${m.att.length>0&&html`<div>${m.att.filter(a=>!a.inline||!a.cid).map(a=>html`<span className="gw-att" key=${a.id}><${I} n="clip" s=${13}/><a href=${attUrl(m,a,true)} target="_blank" rel="noopener">${a.name}</a><span className="faint">${fSize(a.size)}</span><button type="button" className="linkb" title=${club&&club.driveFolder?'In den Drive-Ordner von '+short(club.name)+' ablegen':'In Drive (Hauptordner) ablegen'} onClick=${()=>saveAtt(m,a)}>↥ Drive</button></span>`)}</div>`}
        </div>`}</div>`})}
    ${reply?html`<${Compose} init=${reply} onClose=${()=>setReply(null)} onSent=${()=>{setReply(null);load();onAction('sent',t.id)}}/>`
      :html`<div style=${{display:'flex',gap:8,padding:'4px 16px 18px'}}><button className="btn" type="button" onClick=${()=>doReply(false)}><${I} n="reply" s=${16}/>Antworten</button>${ext.length>1&&html`<button className="btn" type="button" onClick=${()=>doReply(true)}><${I} n="replyall" s=${16}/>Allen antworten</button>`}<span className="gw-kbd" style=${{alignSelf:'center'}}><kbd>r</kbd> antworten · <kbd>a</kbd> allen · <kbd>e</kbd> archivieren · <kbd>j</kbd>/<kbd>k</kbd> blättern</span></div>`}
  </div>`}

function Mail({r}){
  useStore();
  const sel=r.v==='mail'&&r.id?r.id:null;
  const [box,setBox]=useState(MS.box);const [q,setQ]=useState(MS.search);const [qq,setQq]=useState(MS.search);
  const [list,setList]=useState(MS.cache['l:'+box+':'+qq]||null);const [next,setNext]=useState(null);const [err,setErr]=useState('');const [busy,setBusy]=useState(false);const [cur,setCur]=useState(0);
  const query=qq?qq:(BOX.find(b=>b[0]===box)||BOX[0])[2];
  const load=useCallback((more)=>{setBusy(true);setErr('');gget('gw_mail_list',{q:query,page:more||''}).then(j=>{const l=more?[...(list||[]),...j.threads]:j.threads;MS.cache['l:'+box+':'+qq]=l;setList(l);setNext(j.next);setBusy(false)},e=>{setErr(e.message);setBusy(false)})},[query,list]);
  useEffect(()=>{MS.box=box;MS.search=qq;setList(MS.cache['l:'+box+':'+qq]||null);if(g().connected&&!missing('mail'))load()},[box,qq,g().connected]);
  useEffect(()=>{const t=setTimeout(()=>setQq(q.trim()),400);return()=>clearTimeout(t)},[q]);
  const shown=(list||[]).filter(t=>box!=='clubs'||clubOfThread(t));
  useEffect(()=>{if(sel){const i=shown.findIndex(t=>t.id===sel);if(i>=0)setCur(i);if(shown[i]&&shown[i].unread){setList(l=>(l||[]).map(t=>t.id===sel?{...t,unread:false}:t));setTimeout(refreshCount,1500)}}},[sel,list]);
  const action=async(kind,id)=>{
    const idx=shown.findIndex(t=>t.id===id);const nxt=shown[idx+1]||shown[idx-1];
    if(kind==='sent'){MS.cache={};return}
    const body=kind==='archive'?{id,remove:['INBOX']}:kind==='trash'?{id,add:['TRASH']}:kind==='unread'?{id,add:['UNREAD']}:kind==='read'?{id,remove:['UNREAD']}:null;if(!body)return;
    if(kind==='archive'||kind==='trash'){setList(l=>(l||[]).filter(t=>t.id!==id));delete MS.cache['t:'+id]}
    if(kind==='unread')setList(l=>(l||[]).map(t=>t.id===id?{...t,unread:true}:t));
    try{await gpost('gw_mail_modify',body);toast(kind==='archive'?'Archiviert':kind==='trash'?'In den Papierkorb gelegt':'Als ungelesen markiert',kind==='archive'?{l:'Rückgängig',f:async()=>{await gpost('gw_mail_modify',{id,add:['INBOX']});load()}}:null);refreshCount()}catch(e){showErr(e);load()}
    if(kind==='unread')go('#mail');else if(sel===id)go(nxt&&box!=='sent'?'#mail-'+nxt.id:'#mail');
  };
  useEffect(()=>{const k=e=>{if(typing(e)||U.modal||U.pal||U.gwCompose||e.metaKey||e.ctrlKey||e.altKey)return;const t=shown[cur];
    if(e.key==='j'||e.key==='ArrowDown'&&!sel){e.preventDefault();const n=Math.min(shown.length-1,cur+1);setCur(n);if(sel&&shown[n])go('#mail-'+shown[n].id)}
    else if(e.key==='k'||e.key==='ArrowUp'&&!sel){e.preventDefault();const n=Math.max(0,cur-1);setCur(n);if(sel&&shown[n])go('#mail-'+shown[n].id)}
    else if((e.key==='Enter'||e.key==='o')&&t&&!sel){e.preventDefault();go('#mail-'+t.id)}
    else if(e.key==='e'&&t){e.preventDefault();action('archive',sel||t.id)}
    else if(e.key==='#'&&t){e.preventDefault();action('trash',sel||t.id)}
    else if(e.key==='U'&&sel){e.preventDefault();action('unread',sel)}
    else if(e.key==='u'&&sel){e.preventDefault();go('#mail')}
    else if(e.key==='c'){e.preventDefault();composeModal({})}
    else if(e.key==='/'){e.preventDefault();const el=document.getElementById('gw-msearch');el&&el.focus()}};
    document.addEventListener('keydown',k);return()=>document.removeEventListener('keydown',k)},[shown,cur,sel]);
  useEffect(()=>{const el=document.querySelector('.gw-th.cur');el&&el.scrollIntoView({block:'nearest'})},[cur]);
  return html`<div className="gw-full">
    <div className="ph" style=${{marginBottom:12}}><div><h1>Posteingang</h1><div className="muted sm" style=${{marginTop:2}}>${g().email||'Gmail'} · Mails von Clubs werden automatisch zugeordnet</div></div>
      <div className="r"><button className="btn p" type="button" disabled=${!g().connected||missing('mail')} onClick=${()=>composeModal({})}><${I} n="plus" s=${16}/>Neue E-Mail</button></div></div>
    <${GBanner} err=${err} what="mail"/>
    <div className=${'gw-split'+(sel?' open':'')}>
      <div className="gw-col gw-list">
        <div className="gw-bar"><div className="seg" style=${{flexWrap:'wrap'}}>${BOX.map(([k,l])=>html`<button key=${k} type="button" className=${box===k&&!qq?'on':''} onClick=${()=>{setQ('');setQq('');setBox(k);setCur(0)}}>${l}</button>`)}</div></div>
        <div className="gw-bar"><input id="gw-msearch" className="inp" placeholder="Suchen (wie in Gmail, z. B. from:club.de) …" value=${q} onInput=${e=>setQ(e.target.value)} onKeyDown=${e=>{if(e.key==='Escape'){setQ('');e.target.blur()}}}/><button className="btn g sm" type="button" title="Neu laden" onClick=${()=>load()}><${I} n="refresh" s=${15}/></button></div>
        <div className="gw-scroll">
          ${!list&&!err&&html`<div className="empty">${g().connected&&!missing('mail')?'Lädt …':'—'}</div>`}
          ${list&&!shown.length&&html`<div className="empty">${box==='clubs'?'Keine Mails von Clubs auf dieser Seite.':qq?'Nichts gefunden.':'Alles erledigt. 🎉'.replace(' 🎉','')}</div>`}
          ${shown.map((t,i)=>{const c=clubById(clubOfThread(t));const who=box==='sent'?Object.values(t.to||{}):Object.values(t.from||{});const name=who.length?who.slice(0,3).join(', '):(box==='sent'?'(ohne Empfänger)':'Ich');
            return html`<div key=${t.id} className=${'gw-th'+(t.unread?' unread':'')+(t.id===sel?' on':'')+(i===cur?' cur':'')} style=${i===cur&&t.id!==sel?{boxShadow:'inset 3px 0 0 var(--blue)'}:null} onClick=${()=>{setCur(i);go('#mail-'+t.id)}}>
              <span className="gw-av" style=${{background:c?hashC(c.name):hashC(name)}}>${c?initials(c.name):initials(name)}</span>
              <div style=${{flex:1,minWidth:0}}>
                <div style=${{display:'flex',gap:6,alignItems:'center'}}><span className="who">${name}</span>${t.count>1&&html`<span className="xs faint">${t.count}</span>`}<span className="dt">${timeOf(t.date)}</span></div>
                <div className="sub">${t.subject}</div>
                <div style=${{display:'flex',gap:6,alignItems:'center'}}>${c&&html`<span className="gw-chip">${short(c.name)}</span>`}<span className="sn" style=${{flex:1}}>${t.snippet}</span></div></div>
              ${t.unread&&html`<span className="gw-dot"></span>`}</div>`})}
          ${next&&html`<div style=${{padding:12,textAlign:'center'}}><button className="btn sm" type="button" disabled=${busy} onClick=${()=>load(next)}>Mehr laden</button></div>`}
        </div>
        <div className="gw-bar" style=${{borderTop:'1px solid var(--border2)',borderBottom:0}}><span className="gw-kbd"><kbd>j</kbd><kbd>k</kbd> blättern · <kbd>Enter</kbd> öffnen · <kbd>e</kbd> archivieren · <kbd>c</kbd> neue Mail · <kbd>/</kbd> suchen</span></div>
      </div>
      <div className="gw-col gw-read"><div className="gw-scroll">${sel?html`<${Thread} key=${sel} id=${sel} onBack=${()=>go('#mail')} onAction=${action}/>`:html`<div className="empty" style=${{marginTop:'20vh'}}>Eine E-Mail auswählen.<br/><span className="gw-kbd">Tipp: mit <kbd>j</kbd> und <kbd>k</kbd> blättern, <kbd>Enter</kbd> öffnet.</span></div>`}</div></div>
    </div></div>`}

/* ungelesene Mails für die Seitenleiste */
let cntTimer=null;
function refreshCount(){if(!g().connected||missing('mail'))return;gget('gw_mail_count').then(j=>{if(S.mailUnread!==j.unread){S.mailUnread=j.unread;notify()}},()=>{})}
function startCount(){if(cntTimer)return;const tick=()=>{if(document.visibilityState==='visible')refreshCount()};cntTimer=setInterval(tick,90000);setTimeout(tick,1500)}

/* ---------- Kalender ---------- */
const WDS=['So','Mo','Di','Mi','Do','Fr','Sa'];
const evDate=e=>String(e.start).slice(0,10);
const evTime=e=>e.allDay?'ganztägig':String(e.start).slice(11,16)+'–'+String(e.end).slice(11,16);
function clubOfEvent(e){const m=/#club-([^\s"<]+)/.exec(e.desc||'');if(m){const id=decodeURIComponent(m[1]);if(S.clubs.get(id))return id}
  const t=' '+(e.title+' '+e.location).toLowerCase().replace(/[^a-z0-9äöüß]+/g,' ')+' ';for(const c of clubs()){const s=short(c.name).toLowerCase().replace(/[^a-z0-9äöüß]+/g,' ').trim();if(s.length>=4&&t.includes(' '+s+' '))return c.id}return null}

function newEvent(pre={}){
  const cs=clubs().slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),'de'));
  const c0=clubById(pre.clubId);
  U.modal={title:'Termin anlegen',fields:[{k:'title',l:'Titel',v:pre.title||(c0?'Termin '+short(c0.name):'')},{k:'date',l:'Datum',type:'date',v:pre.date||today()},{k:'time',l:'Uhrzeit (leer = ganztägig)',type:'time',v:pre.time??'10:00'},
    {k:'minutes',l:'Dauer',type:'select',v:'60',options:[['30','30 Minuten'],['60','1 Stunde'],['90','1,5 Stunden'],['120','2 Stunden'],['180','3 Stunden'],['240','4 Stunden'],['480','ganzer Tag (8 Std.)']]},
    {k:'clubId',l:'Club',type:'select',v:pre.clubId||'',options:[['','– kein Club –'],...cs.map(c=>[c.id,c.name])]},
    {k:'location',l:'Ort',v:pre.location||(c0?[c0.strasse,[c0.plz,c0.ort].filter(Boolean).join(' ')].filter(Boolean).join(', '):'')},
    {k:'guests',l:'Gäste einladen (E-Mail, optional)',v:''},{k:'desc',l:'Notiz',type:'textarea',v:''}],ok:'Anlegen',
    onOk:async o=>{const c=clubById(o.clubId);const desc=[o.desc,c?'HQ: '+location.origin+location.pathname+'#club-'+encodeURIComponent(c.id):''].filter(Boolean).join('\n\n');
      try{await gpost('gw_cal_create',{title:o.title,date:o.date,time:o.time,minutes:o.minutes,location:o.location||(c?c.ort:''),guests:o.guests,desc});toast('Termin angelegt'+(o.guests?' und Einladung verschickt':''));
        if(c)logEv(c.id,'termin','Termin: '+o.title+' am '+fDY(o.date)+(o.time?', '+o.time+' Uhr':''));U.gwCalVer=(U.gwCalVer||0)+1;notify()}catch(e){showErr(e)}}};notify()}

function EvRow({e,showDate}){const c=clubById(clubOfEvent(e));
  return html`<div className="gw-ev"><span className="tm">${showDate?fD(evDate(e))+' · ':''}${evTime(e)}</span><span className="bar" style=${{background:e.color}}></span>
    <div style=${{flex:1,minWidth:0}}><div style=${{fontWeight:600}}>${e.title}</div>
      <div className="xs faint" style=${{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',marginTop:2}}>${e.location&&html`<span><${I} n="pin" s=${12}/> ${e.location}</span>`}${e.attendees.length?html`<span>${e.attendees.length} Teilnehmende</span>`:''}<span>${e.calName}</span>${c&&html`<a className="gw-chip" href=${'#club-'+encodeURIComponent(c.id)}>${short(c.name)}</a>`}</div></div>
    ${e.meet&&html`<a className="btn sm" href=${e.meet} target="_blank" rel="noopener"><${I} n="video" s=${14}/>Meet</a>`}
    <a className="btn g sm" href=${e.link} target="_blank" rel="noopener" title="In Google Kalender öffnen"><${I} n="ext" s=${14}/></a></div>`}

function Kalender(){
  useStore();
  const [start,setStart]=useState(today);const [days,setDays]=useState(14);
  const [data,setData]=useState(null);const [err,setErr]=useState('');
  const end=addDays(start,days-1);
  useEffect(()=>{setErr('');if(!g().connected||missing('kalender'))return;gget('gw_cal_events',{from:start,to:end}).then(setData,e=>setErr(e.message))},[start,days,U.gwCalVer,g().connected]);
  const byDay={};(data?data.events:[]).forEach(e=>{const d=evDate(e);(byDay[d]=byDay[d]||[]).push(e)});
  const dayList=[];for(let i=0;i<days;i++)dayList.push(addDays(start,i));
  return html`<div style=${{maxWidth:980}}>
    <div className="ph"><div><h1>Kalender</h1><div className="muted sm" style=${{marginTop:2}}>${fDY(start)} bis ${fDY(end)}${data&&data.calendars?' · '+data.calendars.map(c=>c.name).join(', '):''}</div></div>
      <div className="r"><div className="seg"><button type="button" onClick=${()=>setStart(addDays(start,-days))} aria-label="Zurück"><${I} n="left" s=${15}/></button><button type="button" onClick=${()=>setStart(today())}>Heute</button><button type="button" onClick=${()=>setStart(addDays(start,days))} aria-label="Weiter"><${I} n="right" s=${15}/></button></div>
        <div className="seg">${[[7,'Woche'],[14,'2 Wochen'],[31,'Monat']].map(([n,l])=>html`<button key=${n} type="button" className=${days===n?'on':''} onClick=${()=>setDays(n)}>${l}</button>`)}</div>
        <a className="btn" href="https://calendar.google.com" target="_blank" rel="noopener"><${I} n="ext" s=${15}/>Google Kalender</a>
        <button className="btn p" type="button" disabled=${!g().connected||missing('kalender')} onClick=${()=>newEvent({})}><${I} n="plus" s=${16}/>Termin</button></div></div>
    <${GBanner} err=${err} what="kalender"/>
    <div className="card">
      ${!data&&!err&&g().connected&&!missing('kalender')&&html`<div className="empty">Lädt …</div>`}
      ${data&&dayList.map(d=>{const ev=byDay[d]||[];const dt=new Date(d+'T12:00');const isT=d===today();const we=dt.getDay()===0||dt.getDay()===6;
        if(!ev.length&&!isT&&days>7)return null;
        return html`<div key=${d}><div className=${'gw-day'+(isT?' today':'')} style=${we&&!isT?{color:'var(--text3)',opacity:.8}:null}>${WDS[dt.getDay()]}, ${fD(d)}${isT?' · Heute':''}<button type="button" className="linkb" style=${{float:'right',textTransform:'none',letterSpacing:0,fontWeight:500,color:'var(--link)'}} onClick=${()=>newEvent({date:d})}>+ Termin</button></div>
          ${ev.length?ev.map(e=>html`<${EvRow} key=${e.id+e.cal} e=${e}/>`):html`<div className="gw-ev"><span className="xs faint">Keine Termine</span></div>`}</div>`})}
      ${data&&!data.events.length&&days>7&&html`<div className="empty">Keine Termine in diesem Zeitraum.</div>`}
    </div></div>`}

/* ---------- Club-Seite: E-Mails und Termine ---------- */
function ClubGoogle({id,c}){
  useStore();const q=clubQuery(c);
  const [mails,setMails]=useState(null);const [ev,setEv]=useState(null);const [err,setErr]=useState('');
  const okMail=g().connected&&!missing('mail');const okCal=g().connected&&!missing('kalender');
  useEffect(()=>{setMails(null);setErr('');if(okMail&&q)gget('gw_mail_list',{q,n:8}).then(j=>setMails(j.threads),e=>setErr(e.message))},[id,q,okMail]);
  useEffect(()=>{setEv(null);if(okCal)gget('gw_cal_events',{from:addDays(today(),-30),to:addDays(today(),120),q:short(c.name)}).then(j=>setEv(j.events),()=>setEv([]))},[id,okCal,U.gwCalVer]);
  if(!g().connected)return null;
  const to=c.email||((c.mailAdressen||[])[0])||'';
  const up=(ev||[]).filter(e=>evDate(e)>=today());const past=(ev||[]).filter(e=>evDate(e)<today()).slice(-2);
  return html`<div className="card"><div className="ch"><h3>E-Mails</h3><div className="act">${q&&html`<button className="btn g sm" type="button" onClick=${()=>{MS.search=q;MS.box='all';go('#mail')}}>Alle</button>`}<button className="btn g sm" type="button" disabled=${!okMail} onClick=${()=>composeModal({to,clubId:id})}>+ Neu</button></div></div>
      ${!okMail?html`<div className="cb"><${GBanner} what="mail"/></div>`:!q?html`<div className="cb sm muted">Keine E-Mail-Adresse oder Website am Club hinterlegt. Mails lassen sich im Posteingang mit „Club zuordnen“ verknüpfen.</div>`
      :err?html`<div className="cb sm" style=${{color:'var(--red)'}}>${err}</div>`:mails===null?html`<div className="empty">Lädt …</div>`:!mails.length?html`<div className="empty">Noch keine E-Mails mit diesem Club.</div>`
      :html`<div>${mails.map(t=>html`<a className="lrow" key=${t.id} href=${'#mail-'+t.id}><span className="t sm" style=${{fontWeight:t.unread?700:400}}>${t.subject}<span className="faint"> · ${Object.values(t.from||{})[0]||'Ich'}</span></span><span className="xs faint">${timeOf(t.date)}</span></a>`)}</div>`}
    </div>
    <div className="card"><div className="ch"><h3>Termine</h3><div className="act"><button className="btn g sm" type="button" disabled=${!okCal} onClick=${()=>newEvent({clubId:id})}>+ Termin</button></div></div>
      ${!okCal?html`<div className="cb"><${GBanner} what="kalender"/></div>`:ev===null?html`<div className="empty">Lädt …</div>`:!up.length&&!past.length?html`<div className="empty">Keine Termine mit „${short(c.name)}“ im Kalender.</div>`
      :html`<div>${up.map(e=>html`<${EvRow} key=${e.id} e=${e} showDate=${true}/>`)}${past.length?html`<div className="gw-day">Zuletzt</div>${past.map(e=>html`<${EvRow} key=${e.id} e=${e} showDate=${true}/>`)}`:''}</div>`}
    </div>`}

/* ---------- Andocken ---------- */
window.HQX_VIEWS={dateien:Dateien,datei:Datei,mail:Mail,kalender:Kalender};
/* Termine von heute für Home */
function HomeEvents(){useStore();const ok=g().connected&&!missing('kalender');const [ev,setEv]=useState(null);
  useEffect(()=>{if(ok)gget('gw_cal_events',{from:today(),to:addDays(today(),1)}).then(j=>setEv((j.events||[]).filter(e=>evDate(e)===today())),()=>setEv([]))},[ok,U.gwCalVer]);
  if(!ok||!ev||!ev.length)return null;
  return html`<div className="card"><div className="ch"><h3>Termine heute</h3><div className="act"><a className="btn g sm" href="#kalender">Kalender</a></div></div><div className="cb" style=${{paddingTop:6}}>${ev.map(e=>html`<${EvRow} key=${e.id} e=${e}/>`)}</div></div>`}
window.HQX_HOMEEV=HomeEvents;
window.HQX_CLUB=ClubGoogle;
window.HQX_compose=composeModal;window.HQX_newEvent=newEvent;
window.HQX_PAL=(add,ql)=>{
  [['Posteingang','#mail','mail'],['Kalender','#kalender','cal'],['Dateien','#dateien','folder']].filter(x=>!ql||x[0].toLowerCase().includes(ql)||'mail email gmail drive docs google termine'.includes(ql)).forEach(x=>add('Arbeitsplatz',x[0],'',()=>go(x[1]),x[2]));
  if(ql)[['Neue E-Mail',()=>composeModal({}),'mail'],['Neues Google Dokument',()=>newFile('',null,null,'doc'),'note'],['Neue Google Tabelle',()=>newFile('',null,null,'sheet'),'table'],['Termin anlegen',()=>newEvent({}),'cal']]
    .filter(x=>x[0].toLowerCase().includes(ql)||(ql.length>2&&'neu email mail doc dokument tabelle sheet termin'.includes(ql))).forEach(x=>add('Anlegen',x[0],'',x[1],x[2]));
};
// Overlay für „Neue E-Mail“ an die App hängen
const mount=document.createElement("div");document.body.appendChild(mount);ReactDOM.createRoot(mount).render(html`<${ComposeOverlay}/>`);
// Anzahl ungelesener Mails, sobald der Google-Status da ist
const wait=setInterval(()=>{if(S.google){clearInterval(wait);startCount()}},500);
notify();
})();
