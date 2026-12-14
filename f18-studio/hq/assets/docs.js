/* F18 HQ – Docs: Block-Editor (TipTap) mit / für Blöcke, @ für Verknüpfungen, # für Tags,
   Checkboxen als echte Aufgaben, Gliederung, Vorlagen, Versionen, PDF mit Ablage im Drive.
   Dockt über window.HQX an app.html an. Der Editor (assets/editor.js) wird erst geladen, wenn ein Doc offen ist. */
(()=>{
'use strict';
const X=window.HQX;if(!X)return;
const {html,I,P,api,S,U,UI,setUI,notify,useStore,toast,showErr,go,openPane,newTask,put,del,clubs,projs,short,fRel,fDT,ago,today,uid,usePop,Choice,PEOPLE,ME,Av,openSplit,setTStat,tStat,routes,LS,safeUrl}=X;
const {useState,useEffect,useRef,useMemo}=React;

Object.assign(P,{
  h1:'<path d="M4 6v12M12 6v12M4 12h8"/><path d="m17 10 3-2v10"/>',h2:'<path d="M4 6v12M12 6v12M4 12h8"/><path d="M16 10a2 2 0 1 1 4 0c0 1.5-4 3.5-4 8h4"/>',h3:'<path d="M4 6v12M12 6v12M4 12h8"/><path d="M16.5 8H20l-2 3.5a2.2 2.2 0 1 1-1.8 3.8"/>',
  list:'<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  olist:'<path d="M10 6h10M10 12h10M10 18h10"/><path d="M4 4.5 5.5 4v4M4 11.5a1.2 1.2 0 1 1 2 .9L4 14h2.5M4 17h2l-1 1.4a1.1 1.1 0 1 1-1 1.6"/>',
  quote:'<path d="M5 17c-1-1-1.5-2.3-1.5-3.8C3.5 10 6 7.5 9 7v2c-1.6.5-2.6 1.6-2.8 3H9v5H5zM15 17c-1-1-1.5-2.3-1.5-3.8C13.5 10 16 7.5 19 7v2c-1.6.5-2.6 1.6-2.8 3H19v5h-4z"/>',
  code:'<path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/>',hr:'<path d="M4 12h16"/>',grid:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M10 4v16"/>',
  text:'<path d="M5 6h14M12 6v13"/>',at:'<circle cx="12" cy="12" r="4"/><path d="M16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1"/>',hash:'<path d="M5 9h14M5 15h14M10 4 8 20M16 4l-2 16"/>',
  hist:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',dl:'<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>',copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>'
});

const css=document.createElement('style');css.textContent=`
.dl-list{border:1px solid var(--border);border-radius:12px;background:var(--surface);overflow:hidden}
.dl-row{display:grid;grid-template-columns:minmax(0,1fr) 180px 110px 34px;gap:12px;align-items:center;padding:10px 14px;border-top:1px solid var(--border2);cursor:pointer}
.dl-row:first-child{border-top:0}.dl-row:hover{background:var(--hover2)}
.dl-row .t{font-weight:550;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dl-row .s{font-size:12.5px;color:var(--text3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dl-tags{display:flex;gap:4px;flex-wrap:wrap;margin-top:3px}
.pilltag{display:inline-flex;align-items:center;gap:4px;height:20px;padding:0 8px;border-radius:999px;background:var(--hover);color:var(--text2);font-size:12px;white-space:nowrap}
.doc-wrap{max-width:820px;margin:0 auto;position:relative}
.doc-bar{display:flex;align-items:center;gap:6px;margin-bottom:22px;color:var(--text3);font-size:12.5px;min-height:32px}
.doc-bar .crumb{display:flex;gap:6px;align-items:center;min-width:0;flex:1}.doc-bar a:hover{color:var(--text)}
.doc-title{width:100%;border:0;outline:0;background:none;font:600 32px/1.2 var(--ui);letter-spacing:-.025em;color:var(--text);padding:0;resize:none;overflow:hidden}
.doc-title::placeholder{color:var(--text3);opacity:.6}
.doc-props{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 18px;padding-bottom:16px;border-bottom:1px solid var(--border2)}
.doc-prop{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border:1px solid var(--border);border-radius:999px;background:var(--surface);font-size:12.5px;color:var(--text2);cursor:pointer}
.doc-prop:hover{border-color:var(--border-h);color:var(--text)}.doc-prop.set{color:var(--text)}
.doc-prop svg{width:14px;height:14px}
.doc-ed{min-height:50vh}
.doc-out{position:absolute;right:calc(100% + 24px);top:120px;width:180px;font-size:12.5px;display:flex;flex-direction:column;gap:2px}
.doc-out button{border:0;background:none;text-align:left;color:var(--text3);padding:3px 6px;border-radius:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.doc-out button:hover{color:var(--text);background:var(--hover)}.doc-out .l2{padding-left:16px}.doc-out .l3{padding-left:26px}
@media (max-width:1300px){.doc-out{display:none}}
.has2 .doc-out{display:none}
.doc-note{display:flex;align-items:center;gap:10px;background:var(--hover);border-radius:10px;padding:8px 12px;margin-bottom:14px;font-size:13px}
.ProseMirror{outline:0;font-size:15px;line-height:1.65;color:var(--text);padding-bottom:30vh}
.ProseMirror>*:first-child{margin-top:0}
.ProseMirror p{margin:.35em 0}
.ProseMirror h1{font-size:26px;font-weight:650;letter-spacing:-.02em;margin:1.3em 0 .35em}
.ProseMirror h2{font-size:20px;font-weight:650;letter-spacing:-.015em;margin:1.2em 0 .3em}
.ProseMirror h3{font-size:16.5px;font-weight:650;margin:1.1em 0 .25em}
.ProseMirror ul,.ProseMirror ol{padding-left:1.4em;margin:.3em 0}.ProseMirror li p{margin:.1em 0}
.ProseMirror blockquote{border-left:3px solid var(--border-h);margin:.6em 0;padding:.1em 0 .1em 1em;color:var(--text2)}
.ProseMirror pre{background:var(--hover);border-radius:10px;padding:12px 14px;font:13px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace;overflow-x:auto}
.ProseMirror code{background:var(--hover);border-radius:5px;padding:1px 5px;font:.88em ui-monospace,SFMono-Regular,Menlo,monospace}
.ProseMirror pre code{background:none;padding:0}
.ProseMirror hr{border:0;border-top:1px solid var(--border);margin:1.4em 0}
.ProseMirror mark{background:#FEF08A;color:inherit;border-radius:3px;padding:0 2px}
.ProseMirror a{text-decoration:underline;text-underline-offset:2px;text-decoration-color:var(--border-h)}
.ProseMirror ul[data-type=taskList]{list-style:none;padding-left:.2em}
.ProseMirror ul[data-type=taskList] li{display:flex;gap:9px;align-items:flex-start}
.ProseMirror ul[data-type=taskList] li>label{flex:none;margin-top:.32em;user-select:none}
.ProseMirror ul[data-type=taskList] li>label input{width:16px;height:16px;margin:0;accent-color:var(--text);cursor:pointer}
.ProseMirror ul[data-type=taskList] li>div{flex:1;min-width:0}
.ProseMirror ul[data-type=taskList] li[data-checked=true]>div{color:var(--text3);text-decoration:line-through}
.ProseMirror li[data-task-id]>div>p:first-child::after{content:"Aufgabe";font-size:10.5px;color:var(--text3);border:1px solid var(--border);border-radius:999px;padding:0 6px;margin-left:8px;vertical-align:2px;text-decoration:none;display:inline-block}
.ProseMirror table{border-collapse:collapse;width:100%;margin:.8em 0;table-layout:fixed}
.ProseMirror td,.ProseMirror th{border:1px solid var(--border);padding:6px 9px;vertical-align:top}.ProseMirror th{background:var(--hover2);font-weight:600;text-align:left}
.ProseMirror .selectedCell{background:var(--sel)}
.ProseMirror p.is-empty:first-child::before,.ProseMirror .is-empty.is-editor-empty::before{content:attr(data-placeholder);color:var(--text3);opacity:.7;float:left;height:0;pointer-events:none}
.ProseMirror p.is-empty:not(:first-child):focus-within::before{content:attr(data-placeholder);color:var(--text3);opacity:.5;float:left;height:0;pointer-events:none}
.mn{display:inline-flex;align-items:center;gap:3px;background:var(--hover);border:1px solid var(--border);border-radius:6px;padding:0 6px;font-size:.9em;cursor:pointer;white-space:nowrap;line-height:1.5}
.mn:hover{border-color:var(--border-h)}.mn::before{content:attr(data-ic);opacity:.55;font-size:.85em}
.tg{display:inline-block;background:var(--hover);border-radius:999px;padding:0 8px;font-size:.88em;color:var(--text2)}
.ttpop{position:fixed;z-index:120;background:var(--surface);border-radius:12px;box-shadow:var(--shadow-lg);padding:6px;min-width:260px;max-width:340px;max-height:340px;overflow-y:auto;font-size:13.5px}
.ttpop .h{font-size:11.5px;color:var(--text3);padding:6px 8px 3px}
.ttpop .o{display:flex;align-items:center;gap:10px;padding:6px 8px;border-radius:8px;cursor:pointer}
.ttpop .o.on{background:var(--hover)}.ttpop .o .ic{width:28px;height:28px;border:1px solid var(--border);border-radius:7px;display:flex;align-items:center;justify-content:center;flex:none;background:var(--surface);color:var(--text2)}
.ttpop .o .ic svg{width:15px;height:15px}.ttpop .o .s{font-size:12px;color:var(--text3)}
.ttpop .none{color:var(--text3);padding:8px}
.tpl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px}
.tpl{border:1px solid var(--border);border-radius:12px;padding:12px 14px;background:var(--surface);cursor:pointer;text-align:left}
.tpl:hover{border-color:var(--border-h);background:var(--hover2)}.tpl b{display:block;margin-bottom:3px}.tpl span{font-size:12.5px;color:var(--text3)}
.dver{display:flex;align-items:center;gap:10px;padding:8px 4px;border-top:1px solid var(--border2)}.dver:first-child{border-top:0}
@media (max-width:860px){.dl-row{grid-template-columns:minmax(0,1fr) 80px}.dl-row .hm{display:none}.doc-title{font-size:26px}}
`;document.head.appendChild(css);

/* ---------- Daten ---------- */
const docsAll=()=>[...(S.docs||new Map()).entries()].map(([id,d])=>({id,...d}));
const docTitle=d=>(d&&String(d.titel||'').trim())||'Ohne Titel';
const fmtDate=d=>{const x=new Date();return x.getDate()+'.'+(x.getMonth()+1)+'.'+x.getFullYear()};
const TPL=[
  {k:'leer',l:'Leeres Doc',d:'Einfach losschreiben',t:'',h:''},
  {k:'gespraech',l:'Gesprächsnotiz',d:'Telefonat oder Termin mit einem Club',t:'Gespräch',h:()=>`<p><strong>Datum:</strong> ${fmtDate()} · <strong>Mit:</strong> </p><h2>Worum ging es</h2><p></p><h2>Was wir erfahren haben</h2><ul><li><p></p></li></ul><h2>Vereinbart</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p></p></li></ul><h2>Nächster Kontakt</h2><p></p>`},
  {k:'pitch',l:'Pitch-Vorbereitung',d:'Vor dem Termin beim Club',t:'Pitch',h:`<h2>Club in Kürze</h2><p>Anlage, Mitglieder, Betreiber, Entscheider.</p><h2>Was ihnen fehlt</h2><ul><li><p>Website: </p></li><li><p>Bilder: </p></li><li><p>Buchung und Platzstatus: </p></li></ul><h2>Unser Vorschlag</h2><p>Paket, Preis, Zeitplan.</p><h2>Mögliche Einwände</h2><ul><li><p></p></li></ul><h2>Mitbringen</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>Demo-Startseite auf dem Laptop</p></li><li data-type="taskItem" data-checked="false"><p>Scorekarte und Website-Check ausgedruckt</p></li></ul>`},
  {k:'shooting',l:'Shooting-Briefing',d:'Ablauf, Motive, Drohne',t:'Shooting-Briefing',h:`<p><strong>Termin:</strong> · <strong>Treffpunkt:</strong> · <strong>Ansprechpartner vor Ort:</strong> </p><h2>Ziel</h2><p>Wofür werden die Bilder gebraucht?</p><h2>Motivliste</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>Clubhaus außen, Morgenlicht</p></li><li data-type="taskItem" data-checked="false"><p>Signature-Bahn</p></li><li data-type="taskItem" data-checked="false"><p>Menschen auf der Runde</p></li></ul><h2>Drohne</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>Zustimmung des Betreibers</p></li><li data-type="taskItem" data-checked="false"><p>Wetter und Wind geprüft</p></li><li data-type="taskItem" data-checked="false"><p>Keine Flüge über Spielern</p></li></ul><h2>Ablauf</h2><table><tbody><tr><th><p>Zeit</p></th><th><p>Was</p></th><th><p>Wo</p></th></tr><tr><td><p></p></td><td><p></p></td><td><p></p></td></tr></tbody></table>`},
  {k:'briefing',l:'Website-Briefing',d:'Inhalte und Wünsche des Kunden',t:'Website-Briefing',h:`<h2>Ziele</h2><ul><li><p>Mehr Greenfee-Gäste</p></li><li><p>Mehr Mitglieder</p></li></ul><h2>Zielgruppen</h2><p></p><h2>Seiten</h2><table><tbody><tr><th><p>Seite</p></th><th><p>Inhalt</p></th><th><p>liefert</p></th></tr><tr><td><p>Start</p></td><td><p></p></td><td><p></p></td></tr><tr><td><p>Platz</p></td><td><p></p></td><td><p></p></td></tr><tr><td><p>Greenfee</p></td><td><p></p></td><td><p></p></td></tr><tr><td><p>Mitgliedschaft</p></td><td><p></p></td><td><p></p></td></tr></tbody></table><h2>Was der Club liefert</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>Logo in hoher Auflösung</p></li><li data-type="taskItem" data-checked="false"><p>Preise und Mitgliedschaften</p></li><li data-type="taskItem" data-checked="false"><p>Zugang zu Buchungssystem und Domain</p></li></ul>`},
  {k:'abnahme',l:'Abnahmeprotokoll',d:'Übergabe der Website',t:'Abnahme',h:()=>`<p><strong>Datum:</strong> ${fmtDate()} · <strong>Anwesend:</strong> </p><h2>Geprüft</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>Alle Seiten auf Handy, Tablet und Computer</p></li><li data-type="taskItem" data-checked="false"><p>Buchung und Platzstatus</p></li><li data-type="taskItem" data-checked="false"><p>Impressum und Datenschutz</p></li><li data-type="taskItem" data-checked="false"><p>Weiterleitungen alter Adressen</p></li></ul><h2>Offene Punkte</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p></p></li></ul><h2>Abnahme</h2><p>Die Website wurde am ${fmtDate()} abgenommen.</p>`},
];
function newDoc(ctx={},vorlage='leer'){const t=TPL.find(x=>x.k===vorlage)||TPL[0];const id='d-'+uid();const c=ctx.clubId&&S.clubs.get(ctx.clubId);
  put('docs',id,{vorlage:t.k,titel:t.t?(t.t+(c?' · '+short(c.name):'')):'',inhalt:null,start:typeof t.h==='function'?t.h():t.h,clubId:ctx.clubId||null,projektId:ctx.projektId||null,tags:[],refs:ctx.clubId?[ctx.clubId]:[],von:ME,angelegt:new Date().toISOString(),geaendert:new Date().toISOString(),geaendertVon:ME});
  const h='doc-'+id;if(ctx.split)openSplit(h);else go('#'+h);return id}
function TplModal(){useStore();if(!U.tplOpen)return null;const ctx=U.tplOpen;const close=()=>{U.tplOpen=null;notify()};
  return html`<div className="ov" onMouseDown=${e=>{if(e.target===e.currentTarget)close()}}><div className="modal" role="dialog" aria-modal="true" aria-label="Neues Doc" style=${{width:'min(680px,100%)',padding:20}}>
    <div style=${{display:'flex',alignItems:'center',marginBottom:14}}><h3 style=${{margin:0,fontSize:17}}>Neues Doc${ctx.clubId&&S.clubs.get(ctx.clubId)?' · '+short(S.clubs.get(ctx.clubId).name):''}</h3><button type="button" className="ib" style=${{marginLeft:'auto'}} onClick=${close} aria-label="Schließen"><${I} n="x"/></button></div>
    <div className="tpl-grid">${TPL.map(t=>html`<button type="button" key=${t.k} className="tpl" onClick=${()=>{close();newDoc(ctx,t.k)}}><b>${t.l}</b><span>${t.d}</span></button>`)}</div></div></div>`}
const openTpl=(ctx={})=>{U.tplOpen=ctx;notify()};

/* ---------- Editor laden ---------- */
let edP=null;
const loadEditor=()=>edP||(edP=new Promise((res,rej)=>{if(window.TT)return res(window.TT);const s=document.createElement('script');s.src='assets/editor.js?v=1';s.onload=()=>res(window.TT);s.onerror=()=>{edP=null;rej(new Error('Editor konnte nicht geladen werden.'))};document.head.appendChild(s)}));

/* ---------- Auswahlmenü für / @ # ---------- */
function popupRender(){let el=null,items=[],sel=0,props=null;
  const draw=()=>{if(!el)return;el.innerHTML='';let last='';
    if(!items.length){const n=document.createElement('div');n.className='none';n.textContent='Nichts gefunden';el.appendChild(n);return}
    items.forEach((it,i)=>{if(it.g&&it.g!==last){const h=document.createElement('div');h.className='h';h.textContent=it.g;el.appendChild(h);last=it.g}
      const o=document.createElement('div');o.className='o'+(i===sel?' on':'');o.innerHTML=`<span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[it.ic]||P.note||''}</svg></span><span style="min-width:0;flex:1"><div></div><div class="s"></div></span>`;
      o.querySelector('span>div').textContent=it.title;o.querySelector('.s').textContent=it.sub||'';
      o.onmousedown=e=>{e.preventDefault();pick(i)};o.onmouseenter=()=>{sel=i;draw()};el.appendChild(o)});
    const on=el.querySelector('.o.on');on&&on.scrollIntoView({block:'nearest'})};
  const place=()=>{if(!el||!props||!props.clientRect)return;const r=props.clientRect();if(!r)return;const h=el.offsetHeight||300;let top=r.bottom+6;if(top+h>innerHeight-8)top=Math.max(8,r.top-h-6);el.style.top=top+'px';el.style.left=Math.min(r.left,innerWidth-350)+'px'};
  const pick=i=>{const it=items[i];if(it)props.command(it)};
  return {onStart:p=>{props=p;items=p.items;sel=0;el=document.createElement('div');el.className='ttpop';document.body.appendChild(el);draw();place()},
    onUpdate:p=>{props=p;items=p.items;sel=0;draw();place()},
    onKeyDown:({event:e})=>{if(e.key==='ArrowDown'){sel=(sel+1)%Math.max(1,items.length);draw();return true}if(e.key==='ArrowUp'){sel=(sel-1+items.length)%Math.max(1,items.length);draw();return true}if(e.key==='Enter'||e.key==='Tab'){if(items.length){pick(sel);return true}return false}if(e.key==='Escape'){el&&el.remove();el=null;return true}return false},
    onExit:()=>{el&&el.remove();el=null}}}

const KIND={club:{ic:'⚑',h:id=>'club-'+id},doc:{ic:'▤',h:id=>'doc-'+id},task:{ic:'☐',h:null},projekt:{ic:'▦',h:id=>'projekt-'+id},person:{ic:'@',h:null}};
function mentionItems(q,selfId){q=q.toLowerCase().trim();const out=[];const m=s=>!q||String(s||'').toLowerCase().includes(q);
  clubs().filter(c=>m(c.name)||m(c.ort)).sort((a,b)=>(b.letzte||'').localeCompare(a.letzte||'')).slice(0,q?6:4).forEach(c=>out.push({g:'Clubs',kind:'club',id:c.id,label:short(c.name),title:c.name,sub:c.ort||'',ic:'clubs'}));
  docsAll().filter(d=>d.id!==selfId&&m(d.titel)).sort((a,b)=>(b.geaendert||'').localeCompare(a.geaendert||'')).slice(0,q?5:3).forEach(d=>out.push({g:'Docs',kind:'doc',id:d.id,label:docTitle(d),title:docTitle(d),sub:ago(d.geaendert),ic:'doc'}));
  [...S.tasks.entries()].map(([id,t])=>({id,...t})).filter(t=>tStat(t)!=='erledigt'&&m(t.titel)).slice(0,q?5:3).forEach(t=>out.push({g:'Aufgaben',kind:'task',id:t.id,label:t.titel||'Aufgabe',title:t.titel||'Ohne Titel',sub:t.faellig?fRel(t.faellig):'',ic:'tasks'}));
  projs().filter(p=>m(p.name)).slice(0,3).forEach(p=>out.push({g:'Projekte',kind:'projekt',id:p.id,label:p.name,title:p.name,sub:p.status||'',ic:'proj'}));
  Object.entries(PEOPLE).filter(([k,p])=>p.active&&m(p.n)).forEach(([k,p])=>out.push({g:'Personen',kind:'person',id:k,label:p.n,title:p.n,sub:'',ic:'user'}));
  return out.slice(0,14)}
function allTags(){const s=new Set();docsAll().forEach(d=>(d.tags||[]).forEach(t=>s.add(t)));return [...s].sort((a,b)=>a.localeCompare(b,'de'))}

function slashItems(q){q=q.toLowerCase();const B=[
  ['Text','Normaler Absatz','text',(e,r)=>e.chain().focus().deleteRange(r).setParagraph().run(),'text absatz'],
  ['Überschrift 1','Große Überschrift','h1',(e,r)=>e.chain().focus().deleteRange(r).setHeading({level:1}).run(),'h1 titel'],
  ['Überschrift 2','Mittlere Überschrift','h2',(e,r)=>e.chain().focus().deleteRange(r).setHeading({level:2}).run(),'h2'],
  ['Überschrift 3','Kleine Überschrift','h3',(e,r)=>e.chain().focus().deleteRange(r).setHeading({level:3}).run(),'h3'],
  ['Checkliste','Jeder Punkt wird eine Aufgabe im HQ','tasks',(e,r)=>e.chain().focus().deleteRange(r).toggleTaskList().run(),'todo aufgabe task check'],
  ['Aufzählung','Liste mit Punkten','list',(e,r)=>e.chain().focus().deleteRange(r).toggleBulletList().run(),'liste bullet'],
  ['Nummerierung','Liste mit Zahlen','olist',(e,r)=>e.chain().focus().deleteRange(r).toggleOrderedList().run(),'nummer ordered'],
  ['Zitat','Hervorgehobener Text','quote',(e,r)=>e.chain().focus().deleteRange(r).toggleBlockquote().run(),'quote'],
  ['Code','Codeblock','code',(e,r)=>e.chain().focus().deleteRange(r).toggleCodeBlock().run(),'code'],
  ['Tabelle','3 × 3','grid',(e,r)=>e.chain().focus().deleteRange(r).insertTable({rows:3,cols:3,withHeaderRow:true}).run(),'table tabelle'],
  ['Trennlinie','Abschnitt trennen','hr',(e,r)=>e.chain().focus().deleteRange(r).setHorizontalRule().run(),'linie divider'],
  ['Verknüpfung','Club, Doc, Aufgabe, Person','at',(e,r)=>e.chain().focus().deleteRange(r).insertContent('@').run(),'mention link club'],
  ['Datum heute',fRel(today()),'cal',(e,r)=>e.chain().focus().deleteRange(r).insertContent(new Date().toLocaleDateString('de-DE',{day:'numeric',month:'long',year:'numeric'})+' ').run(),'datum heute'],
];return B.filter(b=>!q||(b[0]+' '+b[4]).toLowerCase().includes(q)).map(b=>({g:'Blöcke',title:b[0],sub:b[1],ic:b[2],run:b[3]}))}

/* ---------- Editor bauen ---------- */
function buildEditor(T,el,{content,docId,onUpdate,onClickMention}){
  const TaskItemX=T.TaskItem.extend({addAttributes(){return {...this.parent?.(),taskId:{default:null,keepOnSplit:false,parseHTML:e=>e.getAttribute('data-task-id'),renderHTML:a=>a.taskId?{'data-task-id':a.taskId}:{}}}}});
  const MentionX=T.Mention.extend({addAttributes(){return {...this.parent?.(),kind:{default:'club',parseHTML:e=>e.getAttribute('data-kind'),renderHTML:a=>({'data-kind':a.kind,'data-ic':(KIND[a.kind]||KIND.club).ic})}}}}).configure({
    HTMLAttributes:{class:'mn'},renderHTML:({options,node})=>['span',T.mergeAttributes({class:'mn'},{'data-kind':node.attrs.kind,'data-id':node.attrs.id,'data-ic':(KIND[node.attrs.kind]||KIND.club).ic}),node.attrs.label||node.attrs.id],
    renderText:({node})=>'@'+(node.attrs.label||''),
    suggestion:{char:'@',pluginKey:new T.PluginKey('at'),items:({query})=>mentionItems(query,docId),render:popupRender,
      command:({editor,range,props})=>{editor.chain().focus().insertContentAt(range,[{type:'mention',attrs:{id:props.id,label:props.label,kind:props.kind}},{type:'text',text:' '}]).run()}}});
  const TagX=T.Mention.extend({name:'tag'}).configure({renderHTML:({node})=>['span',{class:'tg','data-tag':node.attrs.id},'#'+(node.attrs.label||node.attrs.id)],renderText:({node})=>'#'+(node.attrs.label||''),
    suggestion:{char:'#',pluginKey:new T.PluginKey('tag'),allowSpaces:false,
      items:({query})=>{const q=query.toLowerCase().replace(/[^\wäöüß-]/g,'');const ex=allTags().filter(t=>t.toLowerCase().includes(q)).slice(0,8).map(t=>({g:'Tags',id:t,label:t,title:'#'+t,ic:'hash'}));if(q&&!ex.some(x=>x.id.toLowerCase()===q))ex.push({g:'Neu',id:q,label:q,title:'#'+q,sub:'Neuer Tag',ic:'plus'});return ex},
      render:popupRender,command:({editor,range,props})=>{editor.chain().focus().insertContentAt(range,[{type:'tag',attrs:{id:props.id,label:props.label}},{type:'text',text:' '}]).run()}}});
  const Slash=T.Extension.create({name:'slash',addProseMirrorPlugins(){return [T.Suggestion({editor:this.editor,char:'/',pluginKey:new T.PluginKey('slash'),startOfLine:false,
    allow:({state,range})=>{const $f=state.doc.resolve(range.from);return $f.parent.type.name!=='codeBlock'},
    items:({query})=>slashItems(query),render:popupRender,command:({editor,range,props})=>props.run(editor,range)})]}});
  const ed=new T.Editor({element:el,content,
    extensions:[T.StarterKit.configure({heading:{levels:[1,2,3]}}),T.Underline,T.Highlight,T.Typography.configure({openDoubleQuote:'„',closeDoubleQuote:'“',openSingleQuote:'‚',closeSingleQuote:'‘'}),
      T.Link.configure({openOnClick:false,autolink:true,HTMLAttributes:{rel:'noopener',target:'_blank'},protocols:['https','mailto']}),
      T.Placeholder.configure({placeholder:({node})=>node.type.name==='heading'?'Überschrift':'Schreiben … „/“ für Blöcke, „@“ für Verknüpfungen, „#“ für Tags',includeChildren:false}),
      T.TaskList,TaskItemX.configure({nested:true}),T.Table.configure({resizable:false}),T.TableRow,T.TableHeader,T.TableCell,MentionX,TagX,Slash],
    editorProps:{attributes:{class:'pm','aria-label':'Inhalt'},
      handleClickOn:(view,pos,node,nodePos,e)=>{const m=e.target.closest&&e.target.closest('.mn');if(m){onClickMention(m.getAttribute('data-kind'),m.getAttribute('data-id'),e);return true}
        const a=e.target.closest&&e.target.closest('a[href]');if(a&&(e.metaKey||e.ctrlKey)){window.open(a.href,'_blank','noopener');return true}return false}},
    onUpdate:({editor})=>onUpdate(editor)});
  return ed}

/* ---------- Hilfen: Text, Bezüge, Markdown ---------- */
function walk(n,f){f(n);(n.content||[]).forEach(c=>walk(c,f))}
function infoOf(json){const refs=new Set(),tags=new Set(),heads=[];let text='';
  walk(json||{},n=>{if(n.type==='mention'&&n.attrs&&n.attrs.id)refs.add(n.attrs.id);if(n.type==='tag'&&n.attrs&&n.attrs.id)tags.add(n.attrs.id);if(n.type==='text')text+=n.text;if(['paragraph','heading','listItem','taskItem','tableCell'].includes(n.type))text+=' '});
  return {refs:[...refs],tags:[...tags],text:text.replace(/\s+/g,' ').trim().slice(0,20000)}}
function toMd(json){const inl=n=>(n.content||[]).map(c=>{if(c.type==='text'){let t=c.text;(c.marks||[]).forEach(m=>{if(m.type==='bold')t='**'+t+'**';else if(m.type==='italic')t='*'+t+'*';else if(m.type==='code')t='`'+t+'`';else if(m.type==='strike')t='~~'+t+'~~';else if(m.type==='link')t='['+t+']('+m.attrs.href+')'});return t}
    if(c.type==='mention')return '[['+(c.attrs.label||'')+']]';if(c.type==='tag')return '#'+c.attrs.id;if(c.type==='hardBreak')return '  \n';return ''}).join('');
  const blk=(n,ind='')=>{switch(n.type){case 'heading':return '#'.repeat(n.attrs.level)+' '+inl(n);case 'paragraph':return ind+inl(n);case 'blockquote':return (n.content||[]).map(c=>'> '+blk(c)).join('\n');
    case 'codeBlock':return '```\n'+inl(n)+'\n```';case 'horizontalRule':return '---';
    case 'bulletList':case 'orderedList':case 'taskList':return (n.content||[]).map((li,i)=>{const pre=n.type==='orderedList'?(i+1)+'. ':n.type==='taskList'?'- ['+(li.attrs&&li.attrs.checked?'x':' ')+'] ':'- ';return (li.content||[]).map((c,j)=>j===0?ind+pre+blk(c).trim():blk(c,ind+'  ')).join('\n')}).join('\n');
    case 'table':{const rows=(n.content||[]).map(r=>'| '+(r.content||[]).map(c=>(c.content||[]).map(p=>inl(p)).join(' ')).join(' | ')+' |');if(rows.length){const k=((n.content[0].content)||[]).length;rows.splice(1,0,'|'+' --- |'.repeat(k))}return rows.join('\n')}
    default:return (n.content||[]).map(c=>blk(c,ind)).join('\n')}};
  return (json&&json.content||[]).map(b=>blk(b)).join('\n\n')+'\n'}
function dlB64(b64,name,mime){const bin=atob(b64);const a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);const u=URL.createObjectURL(new Blob([a],{type:mime}));const l=document.createElement('a');l.href=u;l.download=name;document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}

/* ---------- Liste ---------- */
function DocsHome(){useStore();const [q,setQ]=useState('');const f=UI.docsF||'alle';
  const ql=q.trim().toLowerCase();
  const rows=docsAll().filter(d=>f==='alle'||(f==='meine'?d.von===ME:f==='clubs'?!!d.clubId:true)).filter(d=>!UI.docTag||(d.tags||[]).includes(UI.docTag)).filter(d=>!ql||(docTitle(d)+' '+(d.text||'')+' '+(d.tags||[]).join(' ')).toLowerCase().includes(ql)).sort((a,b)=>(b.geaendert||'').localeCompare(a.geaendert||''));
  return html`<div style=${{maxWidth:1000}}>
    <div className="ph"><div><h1>${UI.docTag?'#'+UI.docTag:{meine:'Meine Docs',clubs:'Docs zu Clubs'}[f]||'Docs'}</h1><div className="muted sm" style=${{marginTop:2}}>${rows.length} ${rows.length===1?'Doc':'Docs'}${UI.docTag?html` · <button type="button" className="linkb" onClick=${()=>setUI('docTag',null)}>Filter aufheben</button>`:''}</div></div>
      <div className="r"><button className="btn p" type="button" onClick=${()=>openTpl({})}><${I} n="plus" s=${16}/>Neues Doc</button></div></div>
    <div style=${{display:'flex',gap:8,marginBottom:12,alignItems:'center',flexWrap:'wrap'}}><input className="inp" style=${{flex:'1 1 260px'}} placeholder="Docs durchsuchen …" value=${q} onInput=${e=>setQ(e.target.value)}/>
      <div className="seg dup">${[['alle','Alle'],['meine','Meine'],['clubs','Zu Clubs']].map(([k,l])=>html`<button key=${k} type="button" className=${f===k?'on':''} onClick=${()=>setUI('docsF',k,true)}>${l}</button>`)}</div></div>
    ${!rows.length?html`<div className="dl-list"><div className="empty">${docsAll().length?'Keine Docs gefunden.':html`Noch keine Docs. <button type="button" className="linkb" onClick=${()=>openTpl({})}>Erstes Doc anlegen</button>`}</div></div>`
    :html`<div className="dl-list">${rows.map(d=>{const c=d.clubId&&S.clubs.get(d.clubId);return html`<div key=${d.id} className="dl-row" tabIndex="0" role="link" onClick=${()=>go('#doc-'+d.id)}>
      <div style=${{minWidth:0}}><div className="t">${docTitle(d)}</div><div className="s">${(d.text||'').slice(0,140)||'Leer'}</div>${(d.tags||[]).length?html`<div className="dl-tags">${d.tags.slice(0,5).map(t=>html`<span key=${t} className="pilltag">#${t}</span>`)}</div>`:''}</div>
      <div className="hm s">${c?html`<span className="pilltag">⚑ ${short(c.name)}</span>`:''}</div>
      <div className="s" style=${{textAlign:'right'}}>${ago(d.geaendert)}</div><div className="hm"><${Av} who=${d.geaendertVon||d.von} size=${24}/></div></div>`})}</div>`}
  </div>`}

/* ---------- Doc-Seite ---------- */
function DocPage({r}){useStore();const id=r.id;const d=S.docs&&S.docs.get(id);
  const host=useRef(null),edRef=useRef(null),saveT=useRef(null),lastSaved=useRef(''),lastEdit=useRef(0),snapAt=useRef(0),dirtySnap=useRef(false);
  const [ready,setReady]=useState(false);const [err,setErr]=useState('');const [heads,setHeads]=useState([]);const [remote,setRemote]=useState(null);const [saving,setSaving]=useState('');
  const [titel,setTitel]=useState(d?d.titel||'':'');const titleT=useRef(null);const titleRef=useRef(null);
  const save=(ed)=>{clearTimeout(saveT.current);setSaving('…');saveT.current=setTimeout(()=>{const cur=S.docs.get(id);if(!cur||!ed||ed.isDestroyed)return;const json=ed.getJSON();const s=JSON.stringify(json);if(s===lastSaved.current){setSaving('');return}
    lastSaved.current=s;const inf=infoOf(json);const now=new Date().toISOString();dirtySnap.current=true;
    const autoClub=!cur.clubId&&inf.refs.find(x=>S.clubs.has(x));
    put('docs',id,{...cur,...(autoClub?{clubId:autoClub}:{}),inhalt:json,start:null,text:inf.text,refs:[...new Set([...(cur.clubId?[cur.clubId]:[]),...inf.refs])],tags:inf.tags,geaendert:now,geaendertVon:ME});setSaving('Gespeichert');driveDirty.current=true;
    if(Date.now()-snapAt.current>10*60e3)snap()},900)};
  const driveDirty=useRef(!(d&&d.driveFile)),driveT=useRef(0);const [dstat,setDstat]=useState('');
  const driveSync=(final,force)=>{const ed=edRef.current;const cur=S.docs.get(id);if(!ed||ed.isDestroyed||!cur||!cur.clubId||DRIVE_OFF)return;if(!force&&!driveDirty.current)return;
    driveDirty.current=false;driveT.current=Date.now();const h=ed.getHTML();setDstat('…');
    api('doc_drive',{id,html:h,final:!!final}).then(j=>{if(j.skip==='google'){DRIVE_OFF=true;setDstat('aus')}else setDstat(j.pdf?'pdf':'ok');if(force)toast(j.skip?'Google ist nicht verbunden':j.pdf?'Im Drive aktualisiert, Abnahme-PDF abgelegt':'Im Drive aktualisiert')},e=>{driveDirty.current=true;setDstat('err');if(force)showErr(e)})};
  useEffect(()=>{const t=setInterval(()=>{if(Date.now()-driveT.current>3*60e3)driveSync(false)},30e3);return()=>clearInterval(t)},[id]);
  const snap=()=>{if(!dirtySnap.current)return;dirtySnap.current=false;snapAt.current=Date.now();api('doc_snap',{id}).catch(()=>{})};
  const outline=ed=>{const h=[];ed.state.doc.descendants((n,pos)=>{if(n.type.name==='heading')h.push({l:n.attrs.level,t:n.textContent,pos});return n.type.name!=='heading'});setHeads(h.length>=3?h:[])};
  const syncTasks=(ed,fromUser)=>{const cur=S.docs.get(id)||{};const tr=ed.state.tr;let changed=false;const {from}=ed.state.selection;
    ed.state.doc.descendants((n,pos)=>{if(n.type.name!=='taskItem')return true;const text=(n.firstChild?n.firstChild.textContent:'').trim();const inside=from>pos&&from<pos+n.nodeSize;const tid=n.attrs.taskId;
      if(!tid){if(text.length>=3&&!inside){const nid=newTask({titel:text,clubId:cur.clubId||undefined,projektId:cur.projektId||undefined,faellig:null,docId:id,status:n.attrs.checked?'erledigt':'offen',erledigt:!!n.attrs.checked},false);tr.setNodeMarkup(pos,undefined,{...n.attrs,taskId:nid});changed=true}}
      else{const t=S.tasks.get(tid);if(t){const done=tStat(t)==='erledigt';
        if(fromUser){if(!!n.attrs.checked!==done)setTStat(tid,n.attrs.checked?'erledigt':'offen');if(text&&!inside&&text!==t.titel)X.upd('tasks',tid,{titel:text})}
        else if(!!n.attrs.checked!==done){tr.setNodeMarkup(pos,undefined,{...n.attrs,checked:done});changed=true}}}
      return true});
    if(changed){tr.setMeta('addToHistory',false);tr.setMeta('hqSync',true);ed.view.dispatch(tr)}};
  // Editor anlegen
  useEffect(()=>{let ed=null,dead=false;if(!d)return;
    loadEditor().then(T=>{if(dead||!host.current)return;const cur=S.docs.get(id)||{};
      ed=buildEditor(T,host.current,{content:cur.inhalt||cur.start||'',docId:id,
        onUpdate:e=>{if(e.view.state&&e.__sync){return}lastEdit.current=Date.now();outline(e);syncTasks(e,true);save(e)},
        onClickMention:(kind,mid,e)=>{if(kind==='task'){openPane('task',mid);return}if(kind==='person')return;const k=KIND[kind];if(!k||!k.h)return;if(e.metaKey||e.ctrlKey)go('#'+k.h(mid));else openSplit(k.h(mid))}});
      edRef.current=ed;lastSaved.current=JSON.stringify(ed.getJSON());outline(ed);setReady(true);if(driveDirty.current)setTimeout(()=>driveSync(false),1500);
      if(!cur.inhalt&&cur.start){save(ed)}
      if(!String(cur.titel||'').trim()&&titleRef.current)titleRef.current.focus();else ed.commands.focus('start');
    },e=>setErr(e.message));
    return()=>{dead=true;clearTimeout(saveT.current);if(ed&&!ed.isDestroyed){const s=JSON.stringify(ed.getJSON());if(s!==lastSaved.current){const cur=S.docs.get(id);if(cur){const inf=infoOf(ed.getJSON());put('docs',id,{...cur,inhalt:ed.getJSON(),start:null,text:inf.text,refs:[...new Set([...(cur.clubId?[cur.clubId]:[]),...inf.refs])],tags:inf.tags,geaendert:new Date().toISOString(),geaendertVon:ME});dirtySnap.current=true}}snap();driveSync(true,false);ed.destroy()}edRef.current=null}},[id,!!d]);
  // Änderungen von außen (andere Person, Aufgabenstatus)
  useEffect(()=>{const ed=edRef.current;if(!ed||!d)return;
    if(d.inhalt){const s=JSON.stringify(d.inhalt);if(s!==lastSaved.current&&d.geaendertVon&&(d.geaendertVon!==ME||Date.now()-lastEdit.current>5000)&&Date.now()-lastEdit.current>2500){
      if(ed.isFocused&&Date.now()-lastEdit.current<15000)setRemote(d.geaendertVon);else{lastSaved.current=s;ed.commands.setContent(d.inhalt,false);outline(ed);setRemote(null)}}}
    if(Date.now()-lastEdit.current>2000)syncTasks(ed,false);
    if(document.activeElement!==titleRef.current&&(d.titel||'')!==titel)setTitel(d.titel||'')});
  useEffect(()=>{const el=titleRef.current;if(el){el.style.height='auto';el.style.height=el.scrollHeight+'px'}},[titel,ready]);
  if(!d)return html`<div className="empty">Dieses Doc gibt es nicht (mehr). <a className="linkb" href="#docs">Zu den Docs</a></div>`;
  const c=d.clubId&&S.clubs.get(d.clubId);const p=d.projektId&&S.projects.get(d.projektId);
  const setTitle=v=>{setTitel(v);clearTimeout(titleT.current);titleT.current=setTimeout(()=>{const cur=S.docs.get(id);if(cur)put('docs',id,{...cur,titel:v,geaendert:new Date().toISOString(),geaendertVon:ME})},600)};
  const setProp=o=>{const cur=S.docs.get(id);if(!cur)return;const n={...cur,...o};if('clubId' in o){const refs=new Set(n.refs||[]);if(cur.clubId)refs.delete(cur.clubId);if(o.clubId)refs.add(o.clubId);n.refs=[...refs]}put('docs',id,n);if('clubId' in o||'driveSub' in o){driveDirty.current=true;setTimeout(()=>driveSync(false,true),400)}};
  const pdf=async(drive)=>{const ed=edRef.current;if(!ed)return;setSaving('PDF wird erstellt …');try{const j=await api('doc_pdf',{id,html:ed.getHTML(),drive:false});dlB64(j.pdf,j.name,'application/pdf');toast('PDF erstellt')}catch(e){showErr(e)}setSaving('')};
  return html`<div className="doc-wrap">
    <div className="doc-bar"><div className="crumb"><a href="#docs">Docs</a>${c?html`<span>/</span><a href=${'#club-'+encodeURIComponent(d.clubId)} onClick=${e=>{e.preventDefault();openSplit('club-'+d.clubId)}}>${short(c.name)}</a>`:''}<span>·</span><span>${saving||('Bearbeitet '+ago(d.geaendert)+(d.geaendertVon&&PEOPLE[d.geaendertVon]?' von '+PEOPLE[d.geaendertVon].n.split(' ')[0]:''))}</span></div>
      <button type="button" className="btn g sm" onClick=${()=>pdf(false)} title="PDF herunterladen"><${I} n="dl" s=${15}/>PDF</button>
      <${DocMenu} id=${id} d=${d} ed=${edRef} pdf=${pdf}/></div>
    ${heads.length?html`<nav className="doc-out" aria-label="Gliederung">${heads.map((h,i)=>html`<button key=${i} type="button" className=${'l'+h.l} onClick=${()=>{const ed=edRef.current;if(!ed)return;ed.commands.setTextSelection(h.pos+1);const dom=ed.view.nodeDOM(h.pos);dom&&dom.scrollIntoView&&dom.scrollIntoView({behavior:'smooth',block:'start'})}}>${h.t||'…'}</button>`)}</nav>`:''}
    <textarea ref=${titleRef} className="doc-title" rows="1" placeholder="Ohne Titel" value=${titel} onInput=${e=>setTitle(e.target.value)} onKeyDown=${e=>{if(e.key==='Enter'||(e.key==='ArrowDown')){e.preventDefault();edRef.current&&edRef.current.commands.focus('start')}}} aria-label="Titel"></textarea>
    <div className="doc-props">
      <${PropPick} icon="clubs" label=${c?short(c.name):'Club'} set=${!!c} items=${[{v:'',l:'– kein Club –'},...clubs().sort((a,b)=>String(a.name).localeCompare(String(b.name),'de')).map(x=>({v:x.id,l:x.name}))]} value=${d.clubId||''} onPick=${v=>setProp({clubId:v||null})} search=${true}/>
      <${PropPick} icon="proj" label=${p?p.name:'Projekt'} set=${!!p} items=${[{v:'',l:'– kein Projekt –'},...projs().map(x=>({v:x.id,l:x.name}))]} value=${d.projektId||''} onPick=${v=>setProp({projektId:v||null})}/>
      ${c&&html`<${DrivePill} d=${d} c=${c} st=${dstat} sync=${()=>driveSync(false,true)} setSub=${v=>setProp({driveSub:v})}/>`}
      ${(d.tags||[]).map(t=>html`<button key=${t} type="button" className="doc-prop set" onClick=${()=>{setUI('docTag',t);go('#docs')}}>#${t}</button>`)}
      <span className="doc-prop" style=${{cursor:'default',border:0,background:'none',paddingLeft:4}}><${Av} who=${d.von} size=${18}/>${PEOPLE[d.von]?PEOPLE[d.von].n.split(' ')[0]:''} · ${d.angelegt?fDT(d.angelegt):''}</span>
    </div>
    ${remote&&html`<div className="doc-note">${PEOPLE[remote]?PEOPLE[remote].n.split(' ')[0]:'Jemand'} hat das Doc gerade geändert.<button type="button" className="btn sm" onClick=${()=>{const ed=edRef.current;const cur=S.docs.get(id);if(ed&&cur&&cur.inhalt){lastSaved.current=JSON.stringify(cur.inhalt);ed.commands.setContent(cur.inhalt,false);outline(ed)}setRemote(null)}}>Neu laden</button><button type="button" className="btn g sm" onClick=${()=>setRemote(null)}>Meine Fassung behalten</button></div>`}
    ${err?html`<div className="banner">${err}</div>`:!ready?html`<div className="faint sm">Editor wird geladen …</div>`:''}
    <div className="doc-ed" ref=${host}></div>
  </div>`}
let DRIVE_OFF=false;
const DSUBS=['01 Angebot & Vertrag','02 Inhalte vom Kunden','03 Design & Entwürfe','04 Fotos','05 Abnahme & Übergabe'];
const isKunde=c=>['angebot','auftrag'].includes(c.phase)||!!c.kunde;
function DrivePill({d,c,st,sync,setSub}){const [a,open,close]=usePop();
  const off=DRIVE_OFF||st==='aus';const lab=off?'Drive nicht verbunden':st==='…'?'Drive: wird abgelegt …':st==='err'?'Drive: Fehler, erneut versuchen':d.driveFile?('Drive · '+(d.driveOrdner||short(c.name))):'Drive: wird gleich abgelegt';
  const items=[...(d.driveLink?[{v:'open',l:'Im Drive öffnen'}]:[]),{v:'sync',l:'Jetzt aktualisieren'},...(isKunde(c)?DSUBS.map(x=>({v:'sub:'+x,l:'Ablegen in „'+x+'“'+((d.driveOrdner||'')===x?' ✓':'')})):[])];
  const pick=v=>{close();if(v==='open')window.open(safeUrl(d.driveLink),'_blank','noopener');else if(v==='sync')sync();else if(v.startsWith('sub:'))setSub(v.slice(4))};
  return html`<button type="button" className=${'doc-prop'+(d.driveFile&&!off?' set':'')} onClick=${open} title=${off?'Google ist im HQ nicht verbunden (Einstellungen).':'Kopie als Google Doc im Club-Ordner. Bearbeitet wird im HQ.'}><${I} n="folder"/>${lab}</button>${a&&html`<${Choice} anchor=${a} onClose=${close} items=${items} onPick=${pick}/>`}`}
function PropPick({icon,label,set,items,value,onPick,search}){const [a,open,close]=usePop();
  return html`<button type="button" className=${'doc-prop'+(set?' set':'')} onClick=${open}><${I} n=${icon}/>${label}</button>${a&&html`<${Choice} anchor=${a} onClose=${close} items=${items} value=${value} onPick=${v=>{onPick(v);close()}} search=${search} placeholder="Suchen …"/>`}`}
function DocMenu({id,d,ed,pdf}){const [a,open,close]=usePop();
  const items=[{v:'vers',l:'Versionen'},{v:'md',l:'Als Markdown kopieren'},{v:'mdd',l:'Als Markdown herunterladen'},{v:'dup',l:'Duplizieren'},{v:'del',l:'Löschen'}];
  const run=v=>{const e=ed.current;close();
    if(v==='md'||v==='mdd'){if(!e)return;const md='# '+docTitle(d)+'\n\n'+toMd(e.getJSON());if(v==='md'){try{navigator.clipboard.writeText(md).then(()=>toast('Markdown kopiert'),()=>toast('Kopieren nicht möglich'))}catch(x){}}else{const u=URL.createObjectURL(new Blob([md],{type:'text/markdown'}));const l=document.createElement('a');l.href=u;l.download=docTitle(d).replace(/[\\/:*?"<>|]/g,'')+'.md';l.click();setTimeout(()=>URL.revokeObjectURL(u),3000)}}
    else if(v==='pdf')pdf(false);
    else if(v==='dup'){const nid='d-'+uid();put('docs',nid,{...d,titel:docTitle(d)+' (Kopie)',inhalt:e?e.getJSON():d.inhalt,von:ME,angelegt:new Date().toISOString(),geaendert:new Date().toISOString(),geaendertVon:ME});go('#doc-'+nid)}
    else if(v==='del'){U.modal={title:'Doc löschen?',info:'„'+docTitle(d)+'“ wird gelöscht. Verknüpfte Aufgaben bleiben erhalten. Gesicherte Versionen bleiben auf dem Server.',ok:'Löschen',onOk:()=>{const copy={...d};del('docs',id);go('#docs');toast('Doc gelöscht',{l:'Rückgängig',f:()=>put('docs',id,copy)})}};notify()}
    else if(v==='vers'){U.verDoc={id,ed};notify()}};
  return html`<button type="button" className="ib" onClick=${open} aria-label="Weitere Aktionen"><${I} n="more"/></button>${a&&html`<${Choice} anchor=${a} onClose=${close} items=${items} onPick=${run}/>`}`}
function VersModal(){useStore();const v=U.verDoc;const [list,setList]=useState(null);const [err,setErr]=useState('');
  useEffect(()=>{if(!v)return;setList(null);setErr('');api('doc_snap',{id:v.id}).catch(()=>{}).then(()=>api('doc_vers&id='+encodeURIComponent(v.id))).then(j=>setList(j.versions||[]),e=>setErr(e.message))},[v&&v.id]);
  if(!v)return null;const close=()=>{U.verDoc=null;notify()};
  const restore=async x=>{try{const j=await api('doc_ver&id='+encodeURIComponent(v.id)+'&v='+encodeURIComponent(x.v));const e=v.ed.current;if(e&&j.inhalt){e.commands.setContent(j.inhalt,true)}close();toast('Version vom '+fDT(j.t)+' wiederhergestellt')}catch(e){showErr(e)}};
  return html`<div className="ov" onMouseDown=${e=>{if(e.target===e.currentTarget)close()}}><div className="modal" role="dialog" aria-modal="true" aria-label="Versionen" style=${{width:'min(520px,100%)',padding:20}}>
    <div style=${{display:'flex',alignItems:'center',marginBottom:10}}><h3 style=${{margin:0,fontSize:17}}>Versionen</h3><button type="button" className="ib" style=${{marginLeft:'auto'}} onClick=${close} aria-label="Schließen"><${I} n="x"/></button></div>
    <div className="sm muted" style=${{marginBottom:10}}>Gesichert beim Schließen und alle 10 Minuten während der Arbeit.</div>
    <div style=${{maxHeight:'50vh',overflowY:'auto'}}>${err?html`<div className="banner">${err}</div>`:list===null?html`<div className="empty">Lädt …</div>`:!list.length?html`<div className="empty">Noch keine Versionen.</div>`:list.map((x,i)=>html`<div key=${x.v} className="dver"><${Av} who=${x.who} size=${22}/><div style=${{flex:1}}><div>${fDT(x.t)}${i===0?' · aktuell':''}</div><div className="xs faint">${x.titel||'Ohne Titel'}</div></div>${i>0&&html`<button type="button" className="btn sm" onClick=${()=>restore(x)}>Wiederherstellen</button>`}</div>`)}</div></div></div>`}

/* ---------- Club-Seite: Docs ---------- */
function ClubDocsCard({id}){useStore();const ds=docsAll().filter(d=>d.clubId===id||(d.refs||[]).includes(id)).sort((a,b)=>(b.geaendert||'').localeCompare(a.geaendert||''));
  return html`<div className="card"><div className="ch"><h3>Docs</h3><span className="faint sm">${ds.length||''}</span><div className="act"><button type="button" className="btn g sm" onClick=${()=>openTpl({clubId:id})}>+ Doc</button></div></div>
    ${ds.length?html`<div>${ds.slice(0,8).map(d=>html`<a key=${d.id} className="lrow" href=${'#doc-'+d.id} onClick=${e=>{e.preventDefault();openSplit('doc-'+d.id)}}><${I} n="doc" s=${16}/><span className="t sm">${docTitle(d)}</span><span className="xs faint">${ago(d.geaendert)}</span></a>`)}</div>`:html`<div className="cb sm muted">Noch keine Docs. Gesprächsnotiz, Pitch-Vorbereitung oder Briefing anlegen.</div>`}</div>`}

/* ---------- Andocken ---------- */
window.HQX_VIEWS=Object.assign(window.HQX_VIEWS||{},{docs:DocsHome,doc:DocPage});
window.HQX_CLUBDOCS=ClubDocsCard;
const prevPal=window.HQX_PAL;window.HQX_PAL=(add,ql)=>{prevPal&&prevPal(add,ql);
  if(!ql||'neues doc notiz anlegen'.includes(ql))add('Anlegen','Neues Doc','',()=>openTpl({}),'doc');
  if(ql)docsAll().filter(d=>(docTitle(d)+' '+(d.text||'')).toLowerCase().includes(ql)).sort((a,b)=>(b.geaendert||'').localeCompare(a.geaendert||'')).slice(0,6).forEach(d=>add('Docs',docTitle(d),ago(d.geaendert),()=>go('#doc-'+d.id),'doc'))};
window.HQX_newDoc=(ctx)=>openTpl(ctx||{});
/* ---------- Markdown-Dateien aus Drive im selben Editor ---------- */
function mdToHtml(md){
  const esc=t=>t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const inl=t=>{const codes=[];t=t.replace(/`([^`\n]+)`/g,(_,c)=>{codes.push(c);return '\u0000'+(codes.length-1)+'\u0000'});t=esc(t);
    t=t.replace(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g,(_,a,u)=>/^https:\/\//.test(u)?'<a href="'+u+'">'+(a||'Bild')+'</a>':a);
    t=t.replace(/\[([^\]]+)\]\(((?:https?:|mailto:)[^)\s]+)\)/g,'<a href="$2">$1</a>');
    t=t.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/__([^_]+)__/g,'<strong>$1</strong>');
    t=t.replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\*)/g,'$1<em>$2</em>').replace(/(^|[^\w])_([^_\s][^_]*?)_(?=[^\w]|$)/g,'$1<em>$2</em>');
    t=t.replace(/~~([^~]+)~~/g,'<s>$1</s>');
    return t.replace(/\u0000(\d+)\u0000/g,(_,i)=>'<code>'+esc(codes[i])+'</code>')};
  const L=String(md||'').replace(/\r\n?/g,'\n').split('\n');const out=[];let i=0;
  const isList=l=>/^\s*([-*+]|\d+[.)])\s+/.test(l);
  const isStart=l=>/^\s*(```|~~~|#{1,6}\s|>|\|)/.test(l)||isList(l)||/^\s*(\*\s*\*\s*\*|-\s*-\s*-|_\s*_\s*_)[\s*_-]*$/.test(l);
  while(i<L.length){const l=L[i];
    if(!l.trim()){i++;continue}
    let m;
    if((m=l.match(/^\s*(```|~~~)/))){const f=m[1];const buf=[];i++;while(i<L.length&&!L[i].trim().startsWith(f)){buf.push(L[i]);i++}i++;out.push('<pre><code>'+esc(buf.join('\n'))+'</code></pre>');continue}
    if((m=l.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/))){const n=Math.min(3,m[1].length);out.push('<h'+n+'>'+inl(m[2])+'</h'+n+'>');i++;continue}
    if(/^\s*(\*\s*\*\s*\*|-\s*-\s*-|_\s*_\s*_)[\s*_-]*$/.test(l)){out.push('<hr>');i++;continue}
    if(/^\s*>/.test(l)){const buf=[];while(i<L.length&&/^\s*>/.test(L[i])){buf.push(L[i].replace(/^\s*>\s?/,''));i++}out.push('<blockquote>'+mdToHtml(buf.join('\n'))+'</blockquote>');continue}
    if(/^\s*\|/.test(l)&&i+1<L.length&&/^\s*\|?\s*:?-{2,}/.test(L[i+1])){const cells=r=>r.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(c=>c.trim());
      const head=cells(l);i+=2;const rows=[];while(i<L.length&&/^\s*\|/.test(L[i])){rows.push(cells(L[i]));i++}
      out.push('<table><tr>'+head.map(c=>'<th><p>'+inl(c)+'</p></th>').join('')+'</tr>'+rows.map(r=>'<tr>'+head.map((_,k)=>'<td><p>'+inl(r[k]||'')+'</p></td>').join('')+'</tr>').join('')+'</table>');continue}
    if(isList(l)){const buf=[];while(i<L.length&&(isList(L[i])||(L[i].trim()&&/^\s{2,}/.test(L[i]))||(!L[i].trim()&&i+1<L.length&&(/^\s{2,}\S/.test(L[i+1])||isList(L[i+1]))))){buf.push(L[i]);i++}
      out.push(listHtml(buf,inl));continue}
    const buf=[];while(i<L.length&&L[i].trim()&&!(buf.length&&isStart(L[i]))){buf.push(L[i]);i++}
    out.push('<p>'+buf.map((x,k)=>inl(x.trim())+(k<buf.length-1?(/\s{2,}$/.test(x)?'<br>':' '):'')).join('')+'</p>')}
  return out.join('')}
function listHtml(lines,inl){const ind=l=>l.match(/^\s*/)[0].replace(/\t/g,'    ').length;
  const first=lines.find(l=>l.trim());const base=ind(first);const ord=/^\s*\d+[.)]\s/.test(first);
  const items=[];lines.forEach(l=>{if(l.trim()&&ind(l)<=base+1&&/^\s*([-*+]|\d+[.)])\s+/.test(l))items.push({head:l.replace(/^\s*([-*+]|\d+[.)])\s+/,''),rest:[]});else if(items.length)items[items.length-1].rest.push(l)});
  const task=items.length&&items.every(it=>/^\[[ xX]\]\s/.test(it.head));
  const body=items.map(it=>{let h=it.head,chk=false;if(task){chk=/^\[[xX]\]/.test(h);h=h.replace(/^\[[ xX]\]\s/,'')}
    const sub=it.rest.length?mdToHtml(it.rest.map(x=>x.replace(new RegExp('^\\s{0,'+(base+4)+'}'),'')).join('\n')):'';
    return task?'<li data-type="taskItem" data-checked="'+chk+'"><p>'+inl(h)+'</p>'+sub+'</li>':'<li><p>'+inl(h)+'</p>'+sub+'</li>'}).join('');
  return task?'<ul data-type="taskList">'+body+'</ul>':ord?'<ol>'+body+'</ol>':'<ul>'+body+'</ul>'}
window.HQX_mdToHtml=mdToHtml;window.HQX_toMd=toMd;
window.HQX_mdEditor=async(el,md,onChange)=>{const T=await loadEditor();
  return buildEditor(T,el,{content:mdToHtml(md),docId:null,onUpdate:ed=>onChange(toMd(ed.getJSON())),onClickMention:()=>{}})};
window.HQX_createDoc=(ctx,v)=>newDoc(ctx||{},v||"leer");
window.HQX_docTitle=id=>docTitle(S.docs&&S.docs.get(id));
window.HQX_LAYER=(window.HQX_LAYER||[]).concat([TplModal,VersModal]);
if(location.hash.startsWith('#doc-'))loadEditor().catch(()=>{});
notify();
})();
