/* F18 HQ – Shooting-Planung: Termin mit Ersatztermin, Sonnenzeiten am Platz, Drohnen-Check, Motivliste, Ausrüstung,
   Vorbereitungs-Aufgaben, Briefing-Doc und Kalendertermin. Sammlung „shootings“. */
(()=>{
'use strict';
const X=window.HQX;if(!X)return;
const {html,I,P,S,U,UI,setUI,notify,useStore,toast,go,put,upd,del,clubs,projs,short,clubName,today,addDays,pad,uid,usePop,Choice,PEOPLE,ME,Av,fRel,fD,fDY,newTask,openSplit,DateCell,phO}=X;
const {useState}=React;

Object.assign(P,{camera:'<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',sun:P.sun||'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',drone:'<circle cx="5" cy="5" r="2.5"/><circle cx="19" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M7 7l3 3M17 7l-3 3M7 17l3-3M17 17l-3-3"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/>'});
const css=document.createElement('style');css.textContent=`
.shp{max-width:1100px;margin:0 auto}
.shgrid{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:20px;align-items:start}
.shsun{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px}
.shsun div{border:1px solid var(--border);border-radius:12px;padding:10px 12px;background:var(--surface)}.shsun label{font-size:11.5px;color:var(--text3)}.shsun b{display:block;font-size:17px;font-weight:650;font-variant-numeric:tabular-nums}
.chkl{padding:4px 8px 10px}.chkl .it{display:flex;align-items:center;gap:10px;padding:6px 8px;border-radius:8px}.chkl .it:hover{background:var(--hover2)}
.chkl .it input[type=checkbox]{width:16px;height:16px;accent-color:var(--text);flex:none}.chkl .it .tx{flex:1;min-width:0;font-size:13.5px}.chkl .it.done .tx{color:var(--text3);text-decoration:line-through}
.chkl .it .x{opacity:0;border:0;background:none;color:var(--text3);padding:2px}.chkl .it:hover .x{opacity:1}
.chkl .add{display:flex;gap:6px;padding:6px 8px}.chkl .add input{flex:1}
.shrow{display:grid;grid-template-columns:72px minmax(0,1fr) 120px 110px;gap:12px;align-items:center;padding:11px 16px;border-top:1px solid var(--border2);cursor:pointer}.shrow:hover{background:var(--hover2)}.shrow:first-child{border-top:0}
.shdate{font-weight:650;font-variant-numeric:tabular-nums}.shdate small{display:block;font-weight:500;color:var(--text3);font-size:11.5px}
.shst{display:inline-flex;height:22px;align-items:center;padding:0 9px;border-radius:999px;font-size:12px;font-weight:600;background:var(--s-blue,#3B6FD4);color:#fff}.shst.ok{background:var(--s-green,#2E8B57)}.shst.done{background:var(--s-dark,#52525B)}.shst.off{background:var(--hover);color:var(--text3);font-weight:500}
@media (max-width:1000px){.shgrid{grid-template-columns:minmax(0,1fr)}}
@container sp (max-width:900px){.shgrid{grid-template-columns:minmax(0,1fr)}}
@media (max-width:860px){.shp .chead{flex-wrap:wrap}.shp .chead .seg{order:3;width:100%;overflow-x:auto}.shp .chead .bigav{width:44px;height:44px}.shsun{grid-template-columns:1fr 1fr}.shrow{grid-template-columns:64px minmax(0,1fr) 90px}.shrow .hm{display:none}}
`;document.head.appendChild(css);

/* ---------- Sonnenstand (nach dem bekannten Verfahren aus suncalc, vereinfacht) ---------- */
const rad=Math.PI/180,J1970=2440588,J2000=2451545,e=rad*23.4397;
const toJ=d=>d.valueOf()/864e5-0.5+J1970,fromJ=j=>new Date((j+0.5-J1970)*864e5),toDays=d=>toJ(d)-J2000;
const decl=(l,b)=>Math.asin(Math.sin(b)*Math.cos(e)+Math.cos(b)*Math.sin(e)*Math.sin(l));
const solarMean=d=>rad*(357.5291+0.98560028*d);
const eclLon=M=>{const C=rad*(1.9148*Math.sin(M)+0.02*Math.sin(2*M)+0.0003*Math.sin(3*M));return M+C+rad*102.9372+Math.PI};
function sunTimes(date,lat,lng){const lw=rad*-lng,phi=rad*lat;const d=toDays(new Date(date+'T12:00:00'));const n=Math.round(d-0.0009-lw/(2*Math.PI));
  const ds=0.0009+lw/(2*Math.PI)+n;const M=solarMean(ds),L=eclLon(M),dec=decl(L,0);const Jnoon=J2000+ds+0.0053*Math.sin(M)-0.0069*Math.sin(2*L);
  const t=h=>{const w=Math.acos((Math.sin(h*rad)-Math.sin(phi)*Math.sin(dec))/(Math.cos(phi)*Math.cos(dec)));const a=0.0009+(w+lw)/(2*Math.PI)+n;const Jset=J2000+a+0.0053*Math.sin(M)-0.0069*Math.sin(2*L);return [fromJ(Jnoon-(Jset-Jnoon)),fromJ(Jset)]};
  const [rise,set]=t(-0.833),[gEnd,gStart]=t(6);return {rise,set,goldMorning:gEnd,goldEvening:gStart}}
const hm=d=>d&&!isNaN(d)?d.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Berlin'}):'–';
function coordsOf(sh,c){const s=String(sh.koord||'').match(/(-?\d+(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d+(?:[.,]\d+)?)/);if(s)return {lat:+s[1].replace(',','.'),lng:+s[2].replace(',','.'),genau:true};
  const b=c&&c.platz&&c.platz.bbox;if(Array.isArray(b)&&b.length===4)return {lat:(b[1]+b[3])/2,lng:(b[0]+b[2])/2,genau:true};
  return {lat:51.5,lng:10.2,genau:false}}

/* ---------- Daten ---------- */
const MOTIVE=['Clubhaus außen im Morgenlicht','Signature-Bahn aus der Luft','Erstes Tee mit Blick aufs Fairway','Grün mit Fahne im Gegenlicht','Driving Range und Übungsanlage','Gastronomie und Terrasse','Menschen auf der Runde (mit Einwilligung)','Details: Fahne, Ball, Schläger, Scorekarte'];
const DROHNE=['Zustimmung des Betreibers liegt vor','Flugzone geprüft (DIPUL-Karte)','Versicherung und Registrierung gültig','Wind und Wetter geprüft','Spielbetrieb abgesprochen, keine Flüge über Spielern'];
const KIT=['Kamera + 2 Objektive','Drohne + 3 Akkus','Speicherkarten leer','Akkus geladen','Stativ','ND-Filter','Laptop für Sicherung'];
const ST=[['geplant','Geplant'],['bestaetigt','Bestätigt'],['erledigt','Erledigt'],['abgesagt','Abgesagt']];
const inD=d=>{if(!d)return '';const n=Math.round((new Date(d+'T12:00:00')-new Date(today()+'T12:00:00'))/864e5);return n===0?'heute':n===1?'morgen':n===-1?'gestern':n>0?'in '+n+' Tagen':'vor '+(-n)+' Tagen'};
const list=()=>[...(S.shootings||new Map()).entries()].map(([id,x])=>({id,...x}));
const mk=arr=>arr.map(t=>({id:uid(),t,ok:false}));
function newShooting(ctx={}){const id='s-'+uid();const c=ctx.clubId&&S.clubs.get(ctx.clubId);const p=ctx.projektId?S.projects.get(ctx.projektId):projs().find(x=>ctx.clubId&&x.clubId===ctx.clubId);
  put('shootings',id,{clubId:ctx.clubId||null,projektId:ctx.projektId||(p&&p.id)||null,datum:ctx.datum||addDays(today(),14),ersatz:null,zeit:'',treffpunkt:'Clubhaus',status:'geplant',team:[ME],motive:mk(MOTIVE),drohne:mk(DROHNE),kit:mk(KIT),notiz:'',koord:'',angelegt:new Date().toISOString(),von:ME});
  go('#shooting-'+id);return id}
function pickClub(then){U.modal={title:'Neues Shooting',fields:[{k:'clubId',l:'Für welchen Club?',type:'select',v:'',options:[['','– bitte wählen –'],...clubs().sort((a,b)=>String(a.name).localeCompare(String(b.name),'de')).map(c=>[c.id,c.name])]},{k:'datum',l:'Datum',type:'date',v:addDays(today(),14)}],ok:'Anlegen',onOk:o=>{if(!o.clubId){toast('Bitte einen Club wählen');return false}then({clubId:o.clubId,datum:o.datum})}};notify()}

/* ---------- Checkliste ---------- */
function Checklist({id,k,items,ph}){const [q,setQ]=useState('');const set=n=>upd('shootings',id,{[k]:n});
  return html`<div className="chkl">${items.map((x,i)=>html`<label key=${x.id} className=${'it'+(x.ok?' done':'')}><input type="checkbox" checked=${!!x.ok} onChange=${()=>set(items.map(y=>y.id===x.id?{...y,ok:!y.ok}:y))}/><span className="tx">${x.t}</span><button type="button" className="x" aria-label="Entfernen" onClick=${e=>{e.preventDefault();set(items.filter(y=>y.id!==x.id))}}><${I} n="x" s=${14}/></button></label>`)}
    <div className="add"><input className="inp" placeholder=${ph} value=${q} onInput=${e=>setQ(e.target.value)} onKeyDown=${e=>{if(e.key==='Enter'&&q.trim()){set([...items,{id:uid(),t:q.trim(),ok:false}]);setQ('')}}}/></div></div>`}
const prog=a=>(a||[]).length?(a.filter(x=>x.ok).length+'/'+a.length):'';

/* ---------- Seite ---------- */
function Shooting({r}){useStore();const id=r.id;const sh=S.shootings.get(id);
  if(!sh)return html`<div className="empty">Dieses Shooting gibt es nicht (mehr). <a className="linkb" href="#shootings">Zu den Shootings</a></div>`;
  const c=sh.clubId&&S.clubs.get(sh.clubId);const p=sh.projektId&&S.projects.get(sh.projektId);const u=o=>upd('shootings',id,o);
  const co=coordsOf(sh,c);const st=sh.datum?sunTimes(sh.datum,co.lat,co.lng):null;
  const [a,open,close]=usePop();
  const menu=[{v:()=>{const t0=sh.datum;if(!t0)return;[['Drohnenflug beim Club anfragen',-14],['Flugzone prüfen und Wetter beobachten',-3],['Ausrüstung laden und packen',-1],['Bilder sichern und sichten',1]].forEach(([t,d])=>newTask({titel:t+(c?' · '+short(c.name):''),faellig:addDays(t0,d),clubId:sh.clubId||undefined,projektId:sh.projektId||undefined},false));toast('4 Vorbereitungs-Aufgaben angelegt')},l:'Vorbereitungs-Aufgaben anlegen'},
    {v:()=>{if(window.HQX_createDoc){const did=window.HQX_createDoc({clubId:sh.clubId},'shooting');u({docId:did})}},l:'Briefing-Doc erstellen'},
    ...(window.HQX_newEvent?[{v:()=>window.HQX_newEvent({clubId:sh.clubId,title:'Shooting '+(c?short(c.name):''),date:sh.datum,time:sh.zeit||(st?hm(new Date(st.goldMorning.getTime()-30*6e4)):'07:00'),location:sh.treffpunkt||''}),l:'Im Google Kalender eintragen'}]:[]),
    {v:()=>{U.modal={title:'Shooting löschen?',info:'Das Shooting wird gelöscht. Aufgaben und Docs bleiben erhalten.',ok:'Löschen',onOk:()=>{const k={...sh};del('shootings',id);go('#shootings');toast('Shooting gelöscht',{l:'Rückgängig',f:()=>put('shootings',id,k)})}};notify()},l:'Löschen'}];
  const doc=sh.docId&&S.docs&&S.docs.get(sh.docId);
  return html`<div className="shp">
    <div className="crumbs"><a href="#shootings">Shootings</a><span>/</span><span>${c?short(c.name):'Ohne Club'}</span><span style=${{marginLeft:'auto'}}><button type="button" className="btn sm" onClick=${open} aria-label="Weitere Aktionen"><${I} n="more" s=${16}/></button>${a&&html`<${Choice} anchor=${a} onClose=${close} onPick=${f=>f()} items=${menu}/>`}</span></div>
    <div className="chead"><span className="bigav" style=${{background:'var(--text)'}}><${I} n="camera" s=${24}/></span><div style=${{flex:1,minWidth:0}}><h1>Shooting ${c?short(c.name):''}</h1><div className="sub">${sh.datum?fDY(sh.datum)+' · '+inD(sh.datum):'Ohne Datum'}${c?html` · <a href=${'#club-'+encodeURIComponent(sh.clubId)} onClick=${e=>{e.preventDefault();openSplit('club-'+sh.clubId)}}>${c.name}</a>`:''}${p?html` · <a href=${'#projekt-'+encodeURIComponent(p.id)}>${p.name}</a>`:''}</div></div>
      <div className="seg">${ST.map(([k,l])=>html`<button key=${k} type="button" className=${(sh.status||'geplant')===k?'on':''} onClick=${()=>u({status:k})}>${l}</button>`)}</div></div>
    ${st&&html`<div className="shsun"><div><label>Sonnenaufgang</label><b>${hm(st.rise)}</b></div><div><label>Gutes Licht morgens bis</label><b>${hm(st.goldMorning)}</b></div><div><label>Gutes Licht abends ab</label><b>${hm(st.goldEvening)}</b></div><div><label>Sonnenuntergang</label><b>${hm(st.set)}</b></div></div>`}
    ${!co.genau&&html`<div className="sm muted" style=${{margin:'-6px 0 14px'}}>Zeiten ungefähr für die Mitte Deutschlands. Für genaue Zeiten rechts Koordinaten eintragen (aus Google Maps: Rechtsklick auf den Platz).</div>`}
    <div className="shgrid"><div className="cstack">
      <div className="card"><div className="ch"><h3>Motive</h3><span className="xs faint">${prog(sh.motive)}</span></div><${Checklist} id=${id} k="motive" items=${sh.motive||[]} ph="Motiv hinzufügen, z. B. Loch 7 vom Abschlag – Enter"/></div>
      <div className="card"><div className="ch"><h3>Drohne</h3><span className="xs faint">${prog(sh.drohne)}</span><div className="act"><a className="btn g sm" href="https://maptool-dipul.dfs.de/" target="_blank" rel="noopener">DIPUL-Karte</a></div></div><${Checklist} id=${id} k="drohne" items=${sh.drohne||[]} ph="Punkt hinzufügen – Enter"/></div>
      <div className="card"><div className="ch"><h3>Ausrüstung</h3><span className="xs faint">${prog(sh.kit)}</span></div><${Checklist} id=${id} k="kit" items=${sh.kit||[]} ph="Ausrüstung hinzufügen – Enter"/></div>
    </div>
    <aside className="cprops card" style=${{paddingTop:8}}>
      <div className="pgrp"><div className="pg">Termin</div>
        <div className="prop row"><label>Datum</label><${DateCell} value=${sh.datum} onChange=${v=>u({datum:v})}/></div>
        <div className="prop row"><label>Ersatztermin</label><${DateCell} value=${sh.ersatz} onChange=${v=>u({ersatz:v})}/></div>
        <div className="prop row"><label>Treffen um</label><input type="time" className="inp" style=${{height:30}} value=${sh.zeit||''} onChange=${e=>u({zeit:e.target.value})}/></div>
        <div className="prop row"><label>Treffpunkt</label><input className="inp" style=${{height:30}} value=${sh.treffpunkt||''} onChange=${e=>u({treffpunkt:e.target.value})}/></div>
        <div className="prop row"><label>Koordinaten</label><input className="inp" style=${{height:30}} placeholder="51.56, 10.37" value=${sh.koord||''} onChange=${e=>u({koord:e.target.value})}/></div></div>
      <div className="pgrp"><div className="pg">Team</div><div style=${{display:'flex',gap:6,flexWrap:'wrap',padding:'2px 16px 8px'}}>${Object.entries(PEOPLE).filter(([k,x])=>x.active).map(([k,x])=>{const on=(sh.team||[]).includes(k);return html`<button key=${k} type="button" className=${'doc-prop'+(on?' set':'')} style=${{opacity:on?1:.55}} onClick=${()=>u({team:on?(sh.team||[]).filter(y=>y!==k):[...(sh.team||[]),k]})}><${Av} who=${k} size=${18}/>${x.n.split(' ')[0]}</button>`})}</div></div>
      <div className="pgrp"><div className="pg">Zuordnung</div>
        <div className="prop row"><label>Club</label><select className="inp" style=${{height:30}} value=${sh.clubId||''} onChange=${e=>u({clubId:e.target.value||null})}><option value="">–</option>${clubs().sort((x,y)=>String(x.name).localeCompare(String(y.name),'de')).map(x=>html`<option key=${x.id} value=${x.id}>${short(x.name)}</option>`)}</select></div>
        <div className="prop row"><label>Projekt</label><select className="inp" style=${{height:30}} value=${sh.projektId||''} onChange=${e=>u({projektId:e.target.value||null})}><option value="">–</option>${projs().map(x=>html`<option key=${x.id} value=${x.id}>${x.name}</option>`)}</select></div>
        <div className="prop row"><label>Briefing</label>${doc?html`<a className="linkb sm" href=${'#doc-'+sh.docId}>${String(doc.titel||'').trim()||'Briefing'}</a>`:html`<button type="button" className="linkb sm" style=${{textAlign:'left'}} onClick=${()=>{if(window.HQX_createDoc){const did=window.HQX_createDoc({clubId:sh.clubId},'shooting');u({docId:did})}}}>+ Briefing-Doc</button>`}</div></div>
      <div className="pgrp"><div className="pg">Notizen</div><div style=${{padding:'0 12px 8px'}}><textarea className="area" style=${{minHeight:90}} placeholder="Ansprechpartner vor Ort, Schlüssel, Parken, Wünsche …" defaultValue=${sh.notiz||''} onBlur=${e=>e.target.value!==(sh.notiz||'')&&u({notiz:e.target.value})}></textarea></div></div>
    </aside></div></div>`}

function Shootings(){useStore();const t0=today();const all=list().sort((a,b)=>String(a.datum||'9').localeCompare(String(b.datum||'9')));
  const up=all.filter(x=>(x.datum||'9')>=t0&&x.status!=='abgesagt'&&x.status!=='erledigt');const past=all.filter(x=>!up.includes(x)).reverse();
  const Row=({x})=>{const c=x.clubId&&S.clubs.get(x.clubId);const done=[...(x.motive||[]),...(x.drohne||[]),...(x.kit||[])];return html`<div className="shrow" tabIndex="0" role="link" onClick=${()=>go('#shooting-'+x.id)} onKeyDown=${e=>{if(e.key==='Enter')go('#shooting-'+x.id)}}>
    <div className="shdate">${x.datum?fD(x.datum):'–'}<small>${x.datum?inD(x.datum):''}</small></div><div style=${{minWidth:0}}><div style=${{fontWeight:550}}>${c?c.name:'Ohne Club'}</div><div className="xs faint">${x.treffpunkt||''}${x.zeit?' · '+x.zeit+' Uhr':''}</div></div>
    <span className="xs faint hm">${done.length?'Vorbereitet '+done.filter(y=>y.ok).length+'/'+done.length:''}</span><span><span className=${'shst'+(x.status==='bestaetigt'?' ok':x.status==='erledigt'?' done':x.status==='abgesagt'?' off':'')}>${(ST.find(s=>s[0]===(x.status||'geplant'))||ST[0])[1]}</span></span></div>`};
  return html`<div style=${{maxWidth:1000}}>
    <div className="ph"><div><h1>Shootings</h1><div className="muted sm" style=${{marginTop:2}}>${up.length} geplant</div></div><div className="r"><button className="btn p" type="button" onClick=${()=>pickClub(newShooting)}><${I} n="plus" s=${16}/>Neues Shooting</button></div></div>
    <div className="card">${up.length?up.map(x=>html`<${Row} key=${x.id} x=${x}/>`):html`<div className="empty">Kein Shooting geplant.</div>`}</div>
    ${past.length?html`<div className="month" style=${{margin:'18px 4px 8px'}}>Vergangen und abgesagt</div><div className="card">${past.map(x=>html`<${Row} key=${x.id} x=${x}/>`)}</div>`:''}</div>`}

/* Club-Überblick: nächstes Shooting */
function ClubShoot({id}){useStore();const t0=today();const n=list().filter(x=>x.clubId===id&&(x.datum||'')>=t0&&x.status!=='abgesagt').sort((a,b)=>a.datum.localeCompare(b.datum))[0];
  const c=S.clubs.get(id);if(!n&&!(c&&['auftrag'].includes(c.phase)))return null;
  return html`<div className="card"><div className="ch"><h3>Shooting</h3><div className="act">${n?'':html`<button className="btn g sm" type="button" onClick=${()=>newShooting({clubId:id})}>+ Planen</button>`}</div></div>
    ${n?html`<a className="lrow" href=${'#shooting-'+n.id}><${I} n="camera" s=${16}/><span className="t sm">${fDY(n.datum)}${n.zeit?', '+n.zeit+' Uhr':''} · ${(ST.find(s=>s[0]===(n.status||'geplant'))||ST[0])[1]}</span><span className="xs faint">${inD(n.datum)}</span></a>`:html`<div className="empty" style=${{padding:16}}>Noch kein Shooting geplant.</div>`}</div>`}

/* ---------- Andocken ---------- */
window.HQX_VIEWS=Object.assign(window.HQX_VIEWS||{},{shootings:Shootings,shooting:Shooting});
window.HQX_CLUBOV=(window.HQX_CLUBOV||[]).concat([ClubShoot]);
const prevPal=window.HQX_PAL;window.HQX_PAL=(add,ql)=>{prevPal&&prevPal(add,ql);
  if(!ql||'neues shooting planen fotos drohne'.includes(ql)||ql.includes('shoot'))add('Anlegen','Neues Shooting','',()=>pickClub(newShooting),'camera');
  if(ql&&ql.length>1)list().filter(x=>((x.clubId?clubName(x.clubId):'')+' shooting '+(x.treffpunkt||'')).toLowerCase().includes(ql)).slice(0,4).forEach(x=>add('Shootings',(x.clubId?short(clubName(x.clubId)):'Shooting')+' · '+(x.datum?fD(x.datum):''),'',()=>go('#shooting-'+x.id),'camera'))};
window.HQX_newShooting=c=>c&&c.clubId?newShooting(c):pickClub(newShooting);
notify();
})();
