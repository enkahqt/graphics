/* F18 HQ – Zeiterfassung: Stoppuhr (geräteübergreifend), Zeiten an Aufgaben und Projekten, Wochenübersicht, CSV.
   Sammlung „zeiten“: z-… = Eintrag {datum, minuten, wer, text, projektId, clubId, taskId, angelegt}; run-<person> = laufende Stoppuhr. */
(()=>{
'use strict';
const X=window.HQX;if(!X)return;
const {html,I,P,S,U,UI,setUI,notify,useStore,toast,go,put,upd,del,projs,short,clubName,today,addDays,iso,pad,uid,usePop,Choice,PEOPLE,ME,Av,fRel,fD}=X;
const {useState,useEffect}=React;

Object.assign(P,{play:'<path d="M7 5v14l12-7z"/>',stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>',dl:P.dl||'<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>'});
const css=document.createElement('style');css.textContent=`
.ztimer{display:inline-flex;align-items:center;gap:7px;height:30px;padding:0 12px 0 10px;border-radius:999px;border:0;background:var(--text);color:var(--bg);font-size:12.5px;font-weight:600;font-variant-numeric:tabular-nums;max-width:260px}
.ztimer i{width:7px;height:7px;border-radius:50%;background:#EF4444;animation:zp 1.6s infinite;flex:none}.ztimer span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500;opacity:.75}
@keyframes zp{50%{opacity:.35}}
.zbox{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:14px 0 4px}
.zbox .zsum{font-size:13px;color:var(--text2);margin-right:auto}
.zkpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:14px}
.zkpi{border:1px solid var(--border);border-radius:12px;padding:12px 14px;background:var(--surface)}.zkpi label{font-size:12px;color:var(--text3);display:flex;align-items:center;gap:6px}.zkpi b{display:block;font-size:20px;font-weight:650;margin-top:2px;font-variant-numeric:tabular-nums}.zkpi small{font-size:12px;color:var(--text3)}
.zrow{display:grid;grid-template-columns:28px minmax(0,1fr) minmax(0,.8fr) 64px;gap:10px;align-items:center;padding:8px 16px;border-top:1px solid var(--border2);cursor:pointer;font-size:13.5px}
.zrow:hover{background:var(--hover2)}.zrow .d{font-variant-numeric:tabular-nums;text-align:right;font-weight:600}.zrow .m{color:var(--text3);font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.zday{display:flex;justify-content:space-between;padding:12px 16px 4px;font-size:12px;font-weight:600;color:var(--text3)}
.zbars{display:flex;flex-direction:column;gap:6px;padding:12px 16px}.zbar{display:grid;grid-template-columns:140px minmax(0,1fr) 56px;gap:10px;align-items:center;font-size:13px}.zbar .t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.zbar .b{height:8px;border-radius:4px;background:var(--hover)}.zbar .b i{display:block;height:100%;border-radius:4px;background:var(--text)}.zbar .v{text-align:right;font-variant-numeric:tabular-nums}
@media (max-width:860px){.zkpis{grid-template-columns:1fr 1fr}.zrow{grid-template-columns:28px minmax(0,1fr) 56px}.zrow .m{display:none}.ztimer span{display:none}}
`;document.head.appendChild(css);

/* ---------- Daten ---------- */
const entries=()=>[...(S.zeiten||new Map()).entries()].filter(([id])=>!id.startsWith('run-')).map(([id,z])=>({id,...z}));
const runDoc=()=>S.zeiten&&S.zeiten.get('run-'+ME);
const fH=m=>{m=Math.round(Number(m)||0);return Math.floor(m/60)+':'+pad(m%60)};
const fHd=m=>(Math.round((Number(m)||0)/6)/10).toLocaleString('de-DE')+' Std.';
function parseDur(s){s=String(s||'').trim().toLowerCase().replace(/\s+/g,'');if(!s)return 0;
  let m=s.match(/^(\d+):(\d{1,2})$/);if(m)return +m[1]*60+ +m[2];
  m=s.match(/^(\d+(?:[.,]\d+)?)h(?:(\d+)m?)?$/);if(m)return Math.round(parseFloat(m[1].replace(',','.'))*60)+(+m[2]||0);
  m=s.match(/^(\d+)m(in)?$/);if(m)return +m[1];
  m=s.match(/^\d+(?:[.,]\d+)?$/);if(m)return Math.round(parseFloat(s.replace(',','.'))*60);return 0}
const monday=d=>{const x=new Date(d+'T12:00');const wd=(x.getDay()+6)%7;x.setDate(x.getDate()-wd);return iso(x)};
const ctxLabel=z=>{const p=z.projektId&&S.projects.get(z.projektId);const t=z.taskId&&S.tasks.get(z.taskId);return [p&&p.name,!p&&z.clubId&&short(clubName(z.clubId)),t&&t.titel].filter(Boolean).join(' · ')};

/* ---------- Stoppuhr ---------- */
function startTimer(ctx={}){const r=runDoc();const go2=()=>{put('zeiten','run-'+ME,{lauf:true,start:new Date().toISOString(),wer:ME,projektId:ctx.projektId||null,clubId:ctx.clubId||null,taskId:ctx.taskId||null,text:ctx.text||''});toast('Zeit läuft'+(ctx.text?': '+ctx.text:''))};
  if(r){stopTimer(go2)}else go2()}
function stopTimer(after){const r=runDoc();if(!r)return;const min=Math.max(1,Math.round((Date.now()-new Date(r.start))/6e4));
  editEntry(null,{datum:String(r.start).slice(0,10)<=today()?iso(new Date(r.start)):today(),minuten:min,wer:ME,projektId:r.projektId,clubId:r.clubId,taskId:r.taskId,text:r.text||((r.taskId&&S.tasks.get(r.taskId))||{}).titel||''},()=>{del('zeiten','run-'+ME);after&&after()},'Zeit speichern',()=>{del('zeiten','run-'+ME);toast('Stoppuhr verworfen');after&&after()})}
function TopTimer(){useStore();const r=runDoc();const [,tick]=useState(0);const [a,open,close]=usePop();
  useEffect(()=>{if(!r)return;const t=setInterval(()=>tick(x=>x+1),20e3);return()=>clearInterval(t)},[!!r]);
  if(!r)return null;const min=Math.max(0,Math.floor((Date.now()-new Date(r.start))/6e4));const lab=ctxLabel(r)||r.text||'';
  return html`<button type="button" className="ztimer" onClick=${open} title="Stoppuhr läuft"><i></i>${fH(min)}${lab&&html`<span>${lab}</span>`}</button>${a&&html`<${Choice} anchor=${a} onClose=${close} onPick=${v=>v()} items=${[{v:()=>stopTimer(),l:'Stoppen und speichern'},{v:()=>go('#zeiten'),l:'Zeiten ansehen'},{v:()=>{del('zeiten','run-'+ME);toast('Stoppuhr verworfen')},l:'Verwerfen'}]}/>`}`}

/* ---------- Eintrag anlegen/bearbeiten ---------- */
function editEntry(id,pre,onSaved,okLabel,onDiscard){const z=id?{...S.zeiten.get(id)}:{datum:today(),minuten:60,wer:ME,...(pre||{})};
  const people=Object.entries(PEOPLE).filter(([k,p])=>p.active||k===z.wer).map(([k,p])=>[k,p.n]);
  const pr=[['','– kein Projekt –'],...projs().map(p=>[p.id,p.name])];
  U.modal={title:id?'Zeit bearbeiten':pre&&pre.minuten&&okLabel?'Stoppuhr anhalten':'Zeit nachtragen',
    fields:[{k:'text',l:'Was hast du gemacht?',v:z.text||''},{k:'dauer',l:'Dauer (z. B. 1:30, 1,5 oder 45m)',v:fH(z.minuten)},{k:'datum',l:'Datum',type:'date',v:z.datum},{k:'projektId',l:'Projekt',type:'select',v:z.projektId||'',options:pr},{k:'wer',l:'Person',type:'select',v:z.wer||ME,options:people}],
    ok:okLabel||'Speichern',
    onOk:o=>{const m=parseDur(o.dauer);if(!m){toast('Dauer nicht erkannt, z. B. 1:30 oder 1,5');return false}
      const p=o.projektId&&S.projects.get(o.projektId);const d={...z,text:(o.text||'').trim(),minuten:m,datum:o.datum||today(),wer:o.wer||ME,projektId:o.projektId||null,clubId:(p&&p.clubId)||z.clubId||null,geaendert:new Date().toISOString()};
      if(!id)d.angelegt=new Date().toISOString();put('zeiten',id||'z-'+uid(),d);toast(fH(m)+' Std. erfasst');onSaved&&onSaved()},
    danger:id?'Löschen':onDiscard?'Verwerfen':null,onDanger:id?()=>{const k={...z};del('zeiten',id);toast('Zeit gelöscht',{l:'Rückgängig',f:()=>put('zeiten',id,k)})}:onDiscard};notify()}

function csv(list,name){const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const rows=[['Datum','Person','Projekt','Club','Aufgabe','Tätigkeit','Minuten','Stunden'],...list.sort((a,b)=>a.datum.localeCompare(b.datum)).map(z=>[z.datum,(PEOPLE[z.wer]||{}).n||z.wer,(S.projects.get(z.projektId)||{}).name||'',z.clubId?clubName(z.clubId):'',((z.taskId&&S.tasks.get(z.taskId))||{}).titel||'',z.text||'',z.minuten,(z.minuten/60).toFixed(2).replace('.',',')])];
  const b=new Blob(['﻿'+rows.map(r=>r.map(q).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),3000)}

function Rows({list,showCtx=true}){const days={};list.sort((a,b)=>b.datum.localeCompare(a.datum)||String(b.angelegt||'').localeCompare(String(a.angelegt||''))).forEach(z=>(days[z.datum]=days[z.datum]||[]).push(z));
  return Object.entries(days).map(([d,zs])=>html`<div key=${d}><div className="zday"><span>${fRel(d)}${fRel(d)!==fD(d)?' · '+fD(d):''}</span><span>${fH(zs.reduce((s,z)=>s+z.minuten,0))}</span></div>
    ${zs.map(z=>html`<div key=${z.id} className="zrow" tabIndex="0" role="button" onClick=${()=>editEntry(z.id)} onKeyDown=${e=>{if(e.key==='Enter')editEntry(z.id)}}><${Av} who=${z.wer} size=${24}/><span style=${{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>${z.text||html`<span className="faint">ohne Beschreibung</span>`}</span><span className="m">${showCtx?ctxLabel(z):((z.taskId&&S.tasks.get(z.taskId))||{}).titel||''}</span><span className="d">${fH(z.minuten)}</span></div>`)}</div>`)}

/* ---------- Aufgabe ---------- */
function TaskTime({id,t}){useStore();const r=runDoc();const mine=r&&r.taskId===id;const sum=entries().filter(z=>z.taskId===id).reduce((s,z)=>s+z.minuten,0);
  const ctx={taskId:id,projektId:t.projektId||null,clubId:t.clubId||null,text:t.titel||''};
  return html`<div className="zbox"><span className="zsum"><${I} n="clock" s=${14}/> ${sum?fH(sum)+' Std. erfasst':'Noch keine Zeit erfasst'}</span>
    ${mine?html`<button type="button" className="btn sm p" onClick=${()=>stopTimer()}><${I} n="stop" s=${13}/>Stoppen</button>`:html`<button type="button" className="btn sm" onClick=${()=>startTimer(ctx)}><${I} n="play" s=${13}/>Zeit starten</button>`}
    <button type="button" className="btn g sm" onClick=${()=>editEntry(null,{...ctx,minuten:30})}>Nachtragen</button></div>`}

/* ---------- Projekt ---------- */
function ProjZeit({p}){useStore();const list=entries().filter(z=>z.projektId===p.id);const sum=list.reduce((s,z)=>s+z.minuten,0);
  const w0=monday(today());const week=list.filter(z=>z.datum>=w0).reduce((s,z)=>s+z.minuten,0);
  const bud=Number(p.stundenBudget)||0;const wert=Number(p.wert)||0;const r=runDoc();const mine=r&&r.projektId===p.id;
  const byP={};list.forEach(z=>byP[z.wer]=(byP[z.wer]||0)+z.minuten);const mx=Math.max(1,...Object.values(byP));
  const setBud=()=>{U.modal={title:'Stundenbudget',fields:[{k:'h',l:'Geplante Stunden für dieses Projekt',type:'number',v:bud||''}],onOk:o=>upd('projects',p.id,{stundenBudget:Number(o.h)||null})};notify()};
  return html`<div>
    <div className="zkpis">
      <div className="zkpi"><label>Erfasst</label><b>${fHd(sum)}</b><small>${list.length} Einträge</small></div>
      <div className="zkpi"><label>Diese Woche</label><b>${fHd(week)}</b></div>
      <div className="zkpi"><label>Budget<button type="button" className="linkb xs" style=${{marginLeft:'auto'}} onClick=${setBud}>${bud?'ändern':'festlegen'}</button></label><b>${bud?Math.round(sum/60/bud*100)+' %':'–'}</b><small>${bud?fHd(Math.max(0,bud*60-sum))+' übrig':'kein Budget'}</small></div>
      <div className="zkpi"><label>Stundensatz effektiv</label><b>${wert&&sum?Math.round(wert/(sum/60)).toLocaleString('de-DE')+' €':'–'}</b><small>${wert?'bei '+wert.toLocaleString('de-DE')+' € Projektwert':'Projektwert fehlt'}</small></div>
    </div>
    <div className="card"><div className="ch"><h3>Zeiten</h3><div className="act">
      ${mine?html`<button type="button" className="btn sm p" onClick=${()=>stopTimer()}><${I} n="stop" s=${13}/>Stoppen</button>`:html`<button type="button" className="btn sm" onClick=${()=>startTimer({projektId:p.id,clubId:p.clubId||null})}><${I} n="play" s=${13}/>Zeit starten</button>`}
      <button type="button" className="btn g sm" onClick=${()=>editEntry(null,{projektId:p.id,clubId:p.clubId||null})}>+ Nachtragen</button>
      ${list.length?html`<button type="button" className="btn g sm" onClick=${()=>csv(list,'Zeiten '+p.name.replace(/[\\/:*?"<>|]/g,'')+'.csv')}>CSV</button>`:''}</div></div>
      ${Object.keys(byP).length>1?html`<div className="zbars">${Object.entries(byP).sort((a,b)=>b[1]-a[1]).map(([w,m])=>html`<div className="zbar" key=${w}><span className="t">${(PEOPLE[w]||{}).n||w}</span><span className="b"><i style=${{width:m/mx*100+'%'}}></i></span><span className="v">${fH(m)}</span></div>`)}</div>`:''}
      ${list.length?html`<${Rows} list=${list} showCtx=${false}/>`:html`<div className="empty">Noch keine Zeiten. Starte die Stoppuhr hier oder an einer Aufgabe.</div>`}</div></div>`}

/* ---------- Übersicht ---------- */
function Zeiten(){useStore();const [w,setW]=useState(()=>monday(today()));const [who,setWho]=useState(UI.zeitWer||'alle');
  const w1=addDays(w,7);const all=entries();const list=all.filter(z=>z.datum>=w&&z.datum<w1&&(who==='alle'||z.wer===who));const sum=list.reduce((s,z)=>s+z.minuten,0);
  const byProj={};list.forEach(z=>{const k=(S.projects.get(z.projektId)||{}).name||(z.clubId?short(clubName(z.clubId)):'Ohne Projekt');byProj[k]=(byProj[k]||0)+z.minuten});const mx=Math.max(1,...Object.values(byProj));
  const days=[0,1,2,3,4,5,6].map(i=>{const d=addDays(w,i);return {d,m:list.filter(z=>z.datum===d).reduce((s,z)=>s+z.minuten,0)}});const dmx=Math.max(60,...days.map(x=>x.m));
  const month=w.slice(0,7);const r=runDoc();
  return html`<div style=${{maxWidth:1000}}>
    <div className="ph"><div><h1>Zeiten</h1><div className="muted sm" style=${{marginTop:2}}>KW ${kwOf(w)} · ${fD(w)} – ${fD(addDays(w,6))}</div></div>
      <div className="r">${r?'':html`<button className="btn" type="button" onClick=${()=>startTimer({})}><${I} n="play" s=${14}/>Stoppuhr</button>`}<button className="btn p" type="button" onClick=${()=>editEntry(null,{})}><${I} n="plus" s=${16}/>Zeit nachtragen</button></div></div>
    <div style=${{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',marginBottom:14}}>
      <button type="button" className="btn sm" onClick=${()=>setW(addDays(w,-7))} aria-label="Vorige Woche"><${I} n="left" s=${15}/></button><button type="button" className="btn sm" onClick=${()=>setW(monday(today()))}>Diese Woche</button><button type="button" className="btn sm" onClick=${()=>setW(addDays(w,7))} aria-label="Nächste Woche"><${I} n="right" s=${15}/></button>
      <div className="seg" style=${{marginLeft:8}}>${[['alle','Alle'],...Object.entries(PEOPLE).filter(([k,p])=>p.active).map(([k,p])=>[k,p.n.split(' ')[0]])].map(([k,l])=>html`<button key=${k} type="button" className=${who===k?'on':''} onClick=${()=>{setWho(k);UI.zeitWer=k}}>${l}</button>`)}</div>
      <button type="button" className="btn g sm" style=${{marginLeft:'auto'}} onClick=${()=>csv(all.filter(z=>z.datum.startsWith(month)&&(who==='alle'||z.wer===who)),'Zeiten '+month+'.csv')}><${I} n="dl" s=${14}/>CSV ${MONTHS[+month.slice(5,7)-1]}</button></div>
    <div className="zkpis"><div className="zkpi"><label>Woche gesamt</label><b>${fHd(sum)}</b><small>${list.length} Einträge</small></div>
      <div className="zkpi" style=${{gridColumn:'span 3'}}><label>Pro Tag</label><div style=${{display:'flex',gap:8,alignItems:'flex-end',height:44,marginTop:6}}>${days.map(x=>html`<div key=${x.d} style=${{flex:1,display:'flex',flexDirection:'column',alignItems:'center',gap:3}} title=${fH(x.m)}><i style=${{display:'block',width:'100%',maxWidth:34,height:Math.max(2,x.m/dmx*32),background:x.d===today()?'var(--text)':'var(--border-h)',borderRadius:3}}></i><span className="xs faint">${['Mo','Di','Mi','Do','Fr','Sa','So'][days.indexOf(x)]}</span></div>`)}</div></div></div>
    ${Object.keys(byProj).length?html`<div className="card" style=${{marginBottom:14}}><div className="ch"><h3>Nach Projekt</h3></div><div className="zbars">${Object.entries(byProj).sort((a,b)=>b[1]-a[1]).map(([k,m])=>html`<div className="zbar" key=${k}><span className="t">${k}</span><span className="b"><i style=${{width:m/mx*100+'%'}}></i></span><span className="v">${fH(m)}</span></div>`)}</div></div>`:''}
    <div className="card">${list.length?html`<${Rows} list=${list}/>`:html`<div className="empty">In dieser Woche ist nichts erfasst.</div>`}</div></div>`}
const MONTHS=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const kwOf=s=>{const d=new Date(s+'T12:00');const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));const day=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-day);const y=new Date(Date.UTC(t.getUTCFullYear(),0,1));return Math.ceil(((t-y)/864e5+1)/7)};

/* ---------- Andocken ---------- */
window.HQX_TOP=(window.HQX_TOP||[]).concat([TopTimer]);
window.HQX_TASK=TaskTime;window.HQX_PROJZEIT=ProjZeit;
window.HQX_VIEWS=Object.assign(window.HQX_VIEWS||{},{zeiten:Zeiten});
const prevPal=window.HQX_PAL;window.HQX_PAL=(add,ql)=>{prevPal&&prevPal(add,ql);const m=s=>!ql||s.toLowerCase().includes(ql)||(ql.length>2&&'zeit stoppuhr timer stunden erfassen'.includes(ql));
  if(runDoc()){if(m('Stoppuhr anhalten'))add('Zeit','Stoppuhr anhalten und speichern','',()=>stopTimer(),'stop')}else if(m('Stoppuhr starten'))add('Zeit','Stoppuhr starten','',()=>startTimer({}),'play');
  if(ql&&m('Zeit nachtragen'))add('Zeit','Zeit nachtragen','',()=>editEntry(null,{}),'clock');if(ql&&m('Zeiten'))add('Gehe zu','Zeiten','',()=>go('#zeiten'),'clock')};
window.HQX_startTimer=startTimer;window.HQX_stopTimer=()=>stopTimer();
notify();
})();
