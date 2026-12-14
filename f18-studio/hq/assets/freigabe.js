/* F18 HQ – Kunden-Freigaben: Entwürfe als Punkte mit Link/Bild, geheimer Link für den Club (freigabe.php),
   Rückmeldungen landen hier, im Verlauf des Clubs und als Aufgaben. Sammlung „freigaben“. */
(()=>{
'use strict';
const X=window.HQX;if(!X)return;
const {html,I,P,S,U,notify,useStore,toast,go,put,upd,del,clubs,projs,short,clubName,uid,usePop,Choice,ME,Av,fD,ago,openSplit}=X;
const {useState}=React;

Object.assign(P,{approve:'<path d="M9 12l2 2 4-4"/><path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z"/>',copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',up:'<path d="m6 15 6-6 6 6"/>',down:'<path d="m6 9 6 6 6-6"/>'});
const css=document.createElement('style');css.textContent=`
.fgp{max-width:1100px;margin:0 auto}.fggrid{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:20px;align-items:start}
.fgpt{border-top:1px solid var(--border2);padding:14px 16px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 12px}.fgpt:first-child{border-top:0}
.fgpt input.t{font-weight:600;font-size:15px;border:0;background:none;padding:2px 0;width:100%;color:var(--text)}.fgpt input.t:focus{outline:none;box-shadow:inset 0 -1.5px 0 var(--text)}
.fgpt .f{display:grid;grid-template-columns:70px minmax(0,1fr);gap:6px 10px;align-items:center;grid-column:1/-1;font-size:13px;color:var(--text3)}
.fgpt .f input,.fgpt .f textarea{height:30px;font-size:13px}.fgpt .f textarea{height:auto;min-height:56px}
.fgpt .fgside{display:flex;gap:2px;align-items:flex-start}.fgpt .fb{grid-column:1/-1;border-left:2px solid var(--s-amber,#B86E00);padding:4px 10px;font-size:13px;color:var(--text2);white-space:pre-wrap}
.fgpt img{max-height:90px;max-width:160px;border-radius:6px;border:1px solid var(--border);grid-column:1/-1}
.fgst{display:inline-flex;height:22px;align-items:center;padding:0 9px;border-radius:999px;font-size:12px;font-weight:600;background:var(--hover);color:var(--text2);white-space:nowrap}.fgst.wait{background:var(--s-blue,#3B6FD4);color:#fff}.fgst.ok{background:var(--s-green,#2E8B57);color:#fff}.fgst.ae{background:var(--s-amber,#B86E00);color:#fff}.fgst.zu{background:var(--s-dark,#52525B);color:#fff}
.fglink{display:flex;gap:6px;padding:4px 16px 14px}.fglink input{flex:1;font-size:12.5px;color:var(--text2)}
.fgrow{display:grid;grid-template-columns:minmax(0,1fr) 160px 130px 90px;gap:12px;align-items:center;padding:11px 16px;border-top:1px solid var(--border2);cursor:pointer}.fgrow:first-child{border-top:0}.fgrow:hover{background:var(--hover2)}
.fgdot{width:7px;height:7px;border-radius:50%;background:var(--text);display:inline-block;margin-right:7px;vertical-align:middle}
.fghist{padding:4px 16px 12px;font-size:12.5px;color:var(--text2)}.fghist>div{padding:8px 0;border-top:1px solid var(--border2)}.fghist>div:first-child{border-top:0}
@media (max-width:1000px){.fggrid{grid-template-columns:minmax(0,1fr)}}@container sp (max-width:900px){.fggrid{grid-template-columns:minmax(0,1fr)}}
@media (max-width:860px){.fgrow{grid-template-columns:minmax(0,1fr) 110px}.fgrow .hm{display:none}}
`;document.head.appendChild(css);

const ST={entwurf:'Entwurf',offen:'Wartet auf Club',aenderungen:'Änderungen gewünscht',freigegeben:'Freigegeben',geschlossen:'Abgeschlossen'};
const stCls=s=>s==='freigegeben'?'fgst ok':s==='aenderungen'?'fgst ae':s==='offen'?'fgst wait':s==='geschlossen'?'fgst zu':'fgst';
const PST={offen:'Offen',ok:'Freigegeben',aenderung:'Änderung gewünscht'};
const list=()=>[...(S.freigaben||new Map()).entries()].map(([id,x])=>({id,...x}));
const tok=()=>[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');
const link=f=>location.origin+location.pathname.replace(/[^/]*$/,'')+'freigabe.php?t='+f.token;
const unread=()=>list().filter(f=>f.gelesen===false).length;
X.fgUnread=unread;

function newFreigabe(ctx={}){const id='f-'+uid();const c=ctx.clubId&&S.clubs.get(ctx.clubId);
  const p=ctx.projektId?S.projects.get(ctx.projektId):null;
  put('freigaben',id,{titel:ctx.titel||'Entwürfe zur Freigabe',clubId:ctx.clubId||(p&&p.clubId)||null,projektId:ctx.projektId||null,token:tok(),status:'entwurf',runde:1,
    nachricht:'Hallo'+(c?' zusammen':'')+',\n\nhier sind unsere Entwürfe. Bitte schauen Sie sich jeden Punkt an und geben Sie ihn frei oder schreiben Sie, was geändert werden soll.\n\nViele Grüße\nF18 Studio',
    punkte:[{id:uid(),titel:'Startseite',text:'',url:'',bild:'',status:'offen'}],verlauf:[],von:ME,angelegt:new Date().toISOString()});
  go('#freigabe-'+id);return id}
function pick(pre={}){const cs=clubs().sort((a,b)=>String(a.name).localeCompare(String(b.name),'de'));
  U.modal={title:'Neue Freigabe',fields:[{k:'titel',l:'Titel',v:pre.titel||'Entwürfe Website',req:true},{k:'clubId',l:'Club',type:'select',v:pre.clubId||'',options:[['','– bitte wählen –'],...cs.map(c=>[c.id,c.name])]},{k:'projektId',l:'Projekt (optional)',type:'select',v:pre.projektId||'',options:[['','–'],...projs().map(p=>[p.id,p.name])]}],
    ok:'Anlegen',onOk:o=>{if(!o.clubId&&!o.projektId){toast('Bitte einen Club wählen');return false}newFreigabe({titel:o.titel,clubId:o.clubId||null,projektId:o.projektId||null})}};notify()}

function Punkt({f,p,i,n}){const u=o=>upd('freigaben',f.id,{punkte:(f.punkte||[]).map(x=>x.id===p.id?{...x,...o}:x)});
  const mv=d=>{const a=[...(f.punkte||[])];const j=i+d;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];upd('freigaben',f.id,{punkte:a})};
  const rm=()=>{const old=f.punkte;upd('freigaben',f.id,{punkte:old.filter(x=>x.id!==p.id)});toast('Punkt entfernt',{l:'Rückgängig',f:()=>upd('freigaben',f.id,{punkte:old})})};
  const inp=(k,ph)=>html`<input className="inp" defaultValue=${p[k]||''} key=${p.id+k+(p[k]||'')} placeholder=${ph} onBlur=${e=>{const v=e.target.value.trim();if(v!==(p[k]||''))u({[k]:v})}}/>`;
  const bad=v=>v&&!/^https:\/\//i.test(v);
  return html`<div className="fgpt">
    <input className="t" defaultValue=${p.titel||''} key=${p.id+'t'+(p.titel||'')} placeholder="Titel, z. B. Startseite" aria-label="Titel des Punkts" onBlur=${e=>{const v=e.target.value.trim();if(v!==(p.titel||''))u({titel:v})}}/>
    <div className="fgside"><span className=${p.status==='ok'?'fgst ok':p.status==='aenderung'?'fgst ae':'fgst'}>${PST[p.status||'offen']}</span>
      <button type="button" className="ib" aria-label="Nach oben" disabled=${i===0} onClick=${()=>mv(-1)}><${I} n="up" s=${15}/></button><button type="button" className="ib" aria-label="Nach unten" disabled=${i===n-1} onClick=${()=>mv(1)}><${I} n="down" s=${15}/></button><button type="button" className="ib" aria-label="Punkt entfernen" onClick=${rm}><${I} n="trash" s=${15}/></button></div>
    <div className="f"><span>Text</span><textarea className="area" defaultValue=${p.text||''} key=${p.id+'x'} placeholder="Was soll der Club sich anschauen? (optional)" onBlur=${e=>{const v=e.target.value.trim();if(v!==(p.text||''))u({text:v})}}></textarea>
      <span>Link</span>${inp('url','https://… Vorschau, Figma oder Drive-Ordner')}
      <span>Bild</span>${inp('bild','https://… direkter Bildlink (optional)')}</div>
    ${(bad(p.url)||bad(p.bild))&&html`<div className="xs" style=${{gridColumn:'1/-1',color:'var(--danger,#B42318)'}}>Links müssen mit https:// beginnen, sonst zeigt die Freigabeseite sie nicht an.</div>`}
    ${p.bild&&!bad(p.bild)&&html`<img src=${p.bild} alt="" loading="lazy"/>`}
    ${p.status&&p.status!=='offen'&&html`<div className="fb">${p.status==='ok'?'Freigegeben':'Änderung gewünscht'} von ${p.von||'Club'}${p.am?' · '+ago(p.am):''}${p.kommentar?'\n„'+p.kommentar+'“':''}</div>`}
  </div>`}

function Freigabe({r}){useStore();const f0=S.freigaben&&S.freigaben.get(r.id);
  React.useEffect(()=>{if(f0&&f0.gelesen===false)upd('freigaben',r.id,{gelesen:true})},[r.id,f0&&f0.antwortAm]);
  const [a,open,close]=usePop();
  if(!f0)return html`<div className="empty">Diese Freigabe gibt es nicht (mehr). <a className="linkb" href="#freigaben">Zu den Freigaben</a></div>`;
  const f={id:r.id,...f0};const c=f.clubId&&S.clubs.get(f.clubId);const p=f.projektId&&S.projects.get(f.projektId);const u=o=>upd('freigaben',f.id,o);
  const pts=f.punkte||[];const ok=pts.filter(x=>x.status==='ok').length;const L=link(f);
  const copy=async()=>{try{await navigator.clipboard.writeText(L);toast('Link kopiert')}catch(e){prompt('Link kopieren:',L)}if(f.status==='entwurf')u({status:'offen',gesendetAm:new Date().toISOString()})};
  const mail=()=>{const to=(c&&(c.email||''))||'';window.HQX_compose({to,clubId:f.clubId||undefined,subject:f.titel+(c?' · '+short(c.name):''),text:'Hallo,\n\nunsere Entwürfe sind fertig. Über diesen Link können Sie jeden Punkt ansehen und freigeben oder Änderungen wünschen:\n\n'+L+'\n\nViele Grüße\n'});if(f.status==='entwurf')u({status:'offen',gesendetAm:new Date().toISOString()})};
  const menu=[{v:()=>{const n=(f.runde||1)+1;u({runde:n,status:'offen',punkte:pts.map(x=>x.status==='aenderung'?{...x,status:'offen',vorher:x.kommentar}:x)});toast('Runde '+n+' gestartet: geänderte Punkte sind wieder offen')},l:'Neue Runde starten (nach Änderungen)'},
    {v:()=>u({token:tok()}),l:'Neuen Link erzeugen (alter wird ungültig)'},
    {v:()=>u({status:f.status==='geschlossen'?(ok===pts.length&&pts.length?'freigegeben':'offen'):'geschlossen'}),l:f.status==='geschlossen'?'Wieder öffnen':'Abschließen (Club kann nichts mehr ändern)'},
    {v:()=>{U.modal={title:'Freigabe löschen?',info:'Der Link funktioniert danach nicht mehr. Die Aufgaben aus Änderungswünschen bleiben.',ok:'Löschen',onOk:()=>{const k={...f0};del('freigaben',f.id);go('#freigaben');toast('Freigabe gelöscht',{l:'Rückgängig',f:()=>put('freigaben',f.id,k)})}};notify()},l:'Löschen'}];
  const vl=[...(f.verlauf||[])].reverse();
  return html`<div className="fgp">
    <div className="crumbs"><a href="#freigaben">Freigaben</a><span>/</span><span>${c?short(c.name):'Ohne Club'}</span><span style=${{marginLeft:'auto'}}><button type="button" className="btn sm" onClick=${open} aria-label="Weitere Aktionen"><${I} n="more" s=${16}/></button>${a&&html`<${Choice} anchor=${a} onClose=${close} onPick=${x=>x()} items=${menu}/>`}</span></div>
    <div className="chead"><span className="bigav" style=${{background:'var(--text)'}}><${I} n="approve" s=${24}/></span><div style=${{flex:1,minWidth:0}}>
      <${X.EditText} className="ptitle" value=${f.titel} onSave=${v=>v&&u({titel:v})} ariaLabel="Titel"/>
      <div className="sub">${c?html`<a href=${'#club-'+encodeURIComponent(f.clubId)} onClick=${e=>{e.preventDefault();openSplit('club-'+f.clubId)}}>${c.name}</a>`:'Ohne Club'}${p?html` · <a href=${'#projekt-'+encodeURIComponent(p.id)}>${p.name}</a>`:''} · ${ok} von ${pts.length} freigegeben${(f.runde||1)>1?' · Runde '+f.runde:''}</div></div>
      <span className=${stCls(f.status)}>${ST[f.status]||'Entwurf'}</span></div>
    <div className="fggrid"><div className="cstack">
      <div className="card"><div className="ch"><h3>Punkte</h3><span className="xs faint">Jeder Punkt wird einzeln freigegeben</span></div>
        ${pts.map((x,i)=>html`<${Punkt} key=${x.id} f=${f} p=${x} i=${i} n=${pts.length}/>`)}
        <div style=${{padding:'10px 16px 14px'}}><button type="button" className="btn sm" onClick=${()=>u({punkte:[...pts,{id:uid(),titel:'',text:'',url:'',bild:'',status:'offen'}]})}><${I} n="plus" s=${15}/>Punkt hinzufügen</button></div></div>
      <div className="card"><div className="ch"><h3>Nachricht an den Club</h3></div><div style=${{padding:'0 16px 14px'}}><textarea className="area" style=${{minHeight:120}} defaultValue=${f.nachricht||''} key=${'n'+f.id} onBlur=${e=>e.target.value!==(f.nachricht||'')&&u({nachricht:e.target.value})}></textarea></div></div>
    </div>
    <aside className="cstack">
      <div className="card"><div className="ch"><h3>Link für den Club</h3></div>
        <div className="fglink"><input className="inp" readOnly value=${L} onFocus=${e=>e.target.select()} aria-label="Freigabe-Link"/></div>
        <div style=${{display:'flex',gap:8,padding:'0 16px 16px',flexWrap:'wrap'}}><button type="button" className="btn p sm" onClick=${copy}><${I} n="copy" s=${15}/>Link kopieren</button>${window.HQX_compose&&html`<button type="button" className="btn sm" onClick=${mail}><${I} n="mail" s=${15}/>Per E-Mail</button>`}<a className="btn g sm" href=${L} target="_blank" rel="noopener">Vorschau</a></div>
        <div className="xs faint" style=${{padding:'0 16px 14px'}}>Wer den Link hat, kann freigeben. Änderungswünsche werden automatisch Aufgaben für ${X.PEOPLE[f.von]?X.PEOPLE[f.von].n.split(' ')[0]:'dich'}.</div></div>
      <div className="card"><div className="ch"><h3>Rückmeldungen</h3><span className="xs faint">${vl.length||''}</span></div>
        ${vl.length?html`<div className="fghist">${vl.slice(0,40).map((v,i)=>html`<div key=${i}><b>${v.name}</b> · ${v.titel}: ${v.status==='ok'?'freigegeben':v.status==='aenderung'?'Änderung gewünscht':'Anmerkung'}${v.kommentar?html`<div style=${{color:'var(--text)',whiteSpace:'pre-wrap',margin:'3px 0'}}>„${v.kommentar}“</div>`:''}<div className="faint">${ago(v.am)}${v.runde>1?' · Runde '+v.runde:''}</div></div>`)}</div>`:html`<div className="empty" style=${{padding:16}}>Noch keine Rückmeldung.</div>`}</div>
    </aside></div></div>`}

function Row({f}){const c=f.clubId&&S.clubs.get(f.clubId);const pts=f.punkte||[];const ok=pts.filter(x=>x.status==='ok').length;
  return html`<div className="fgrow" tabIndex="0" role="link" onClick=${()=>go('#freigabe-'+f.id)} onKeyDown=${e=>{if(e.key==='Enter')go('#freigabe-'+f.id)}}>
    <div style=${{minWidth:0}}><div style=${{fontWeight:550}}>${f.gelesen===false?html`<span className="fgdot" aria-label="Neue Rückmeldung"></span>`:''}${f.titel}</div><div className="xs faint">${c?c.name:'Ohne Club'}</div></div>
    <span><span className=${stCls(f.status)}>${ST[f.status]||'Entwurf'}</span></span><span className="xs faint hm">${ok}/${pts.length} freigegeben</span><span className="xs faint hm">${f.antwortAm?ago(f.antwortAm):f.angelegt?ago(f.angelegt):''}</span></div>`}
function Freigaben(){useStore();const all=list().sort((a,b)=>String(b.antwortAm||b.angelegt||'').localeCompare(String(a.antwortAm||a.angelegt||'')));
  const act=all.filter(f=>!['freigegeben','geschlossen'].includes(f.status));const done=all.filter(f=>!act.includes(f));
  return html`<div style=${{maxWidth:1000}}>
    <div className="ph"><div><h1>Freigaben</h1><div className="muted sm" style=${{marginTop:2}}>Entwürfe vom Club freigeben lassen, per Link ohne Login</div></div><div className="r"><button className="btn p" type="button" onClick=${()=>pick()}><${I} n="plus" s=${16}/>Neue Freigabe</button></div></div>
    <div className="card">${act.length?act.map(f=>html`<${Row} key=${f.id} f=${f}/>`):html`<div className="empty">Keine offene Freigabe.</div>`}</div>
    ${done.length?html`<div className="month" style=${{margin:'18px 4px 8px'}}>Freigegeben und abgeschlossen</div><div className="card">${done.map(f=>html`<${Row} key=${f.id} f=${f}/>`)}</div>`:''}</div>`}

function ClubFg({id}){useStore();const xs=list().filter(f=>f.clubId===id).sort((a,b)=>String(b.angelegt||'').localeCompare(String(a.angelegt||'')));const c=S.clubs.get(id);
  if(!xs.length&&!(c&&c.phase==='auftrag'))return null;
  return html`<div className="card"><div className="ch"><h3>Freigaben</h3><div className="act"><button className="btn g sm" type="button" onClick=${()=>pick({clubId:id})}>+ Neu</button></div></div>
    ${xs.length?xs.slice(0,4).map(f=>html`<a key=${f.id} className="lrow" href=${'#freigabe-'+f.id}><${I} n="approve" s=${16}/><span className="t sm">${f.gelesen===false?html`<span className="fgdot"></span>`:''}${f.titel}</span><span className=${stCls(f.status)}>${ST[f.status]||'Entwurf'}</span></a>`):html`<div className="empty" style=${{padding:16}}>Noch keine Freigabe.</div>`}</div>`}
function ProjFg({p}){useStore();const xs=list().filter(f=>f.projektId===p.id);
  return html`<div style=${{maxWidth:900}}><div className="ph" style=${{marginTop:4}}><div></div><div className="r"><button className="btn p sm" type="button" onClick=${()=>pick({projektId:p.id,clubId:p.clubId,titel:'Entwürfe '+p.name})}><${I} n="plus" s=${15}/>Neue Freigabe</button></div></div>
    <div className="card">${xs.length?xs.map(f=>html`<${Row} key=${f.id} f=${f}/>`):html`<div className="empty">Noch keine Freigabe für dieses Projekt.</div>`}</div></div>`}

window.HQX_VIEWS=Object.assign(window.HQX_VIEWS||{},{freigaben:Freigaben,freigabe:Freigabe});
window.HQX_CLUBOV=(window.HQX_CLUBOV||[]).concat([ClubFg]);
window.HQX_PROJTABS=(window.HQX_PROJTABS||[]).concat([{k:'freigaben',l:'Freigaben',i:'approve',C:ProjFg}]);
const prevPal=window.HQX_PAL;window.HQX_PAL=(add,ql)=>{prevPal&&prevPal(add,ql);
  if(!ql||'neue freigabe kunde entwurf abnahme'.includes(ql)||ql.includes('freig'))add('Anlegen','Neue Freigabe','',()=>pick(),'approve');
  if(ql&&ql.length>1)list().filter(f=>(f.titel+' '+(f.clubId?clubName(f.clubId):'')+' freigabe').toLowerCase().includes(ql)).slice(0,4).forEach(f=>add('Freigaben',f.titel+(f.clubId?' · '+short(clubName(f.clubId)):''),ST[f.status]||'',()=>go('#freigabe-'+f.id),'approve'))};
notify();
})();
