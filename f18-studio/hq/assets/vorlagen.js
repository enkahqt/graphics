/* F18 HQ – E-Mail-Vorlagen: frei anlegbar und bearbeitbar, mit Platzhaltern. Belegmails (Angebot, Rechnung, Storno,
   Zahlungserinnerung) lassen sich hier ebenfalls anpassen. Gespeichert in settings/mailvorlagen. */
(()=>{
'use strict';
const X=window.HQX;if(!X)return;
const {html,I,S,U,UI,setUI,notify,useStore,toast,go,put,uid,short,ME,PEOPLE,fDY,today}=X;
const {useState,useRef}=React;

const css=document.createElement('style');css.textContent=`
.vlg{display:grid;grid-template-columns:280px minmax(0,1fr);gap:20px;align-items:start;max-width:1150px}
.vll .it{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:8px;cursor:pointer;font-size:13.5px;color:var(--text2);border:0;background:none;width:100%;text-align:left}
.vll .it:hover{background:var(--hover2)}.vll .it.on{background:var(--hover);color:var(--text);font-weight:600}
.vll .g{font-size:11.5px;color:var(--text3);font-weight:600;padding:14px 12px 4px;text-transform:uppercase;letter-spacing:.04em}
.vle{padding:18px 20px}.vle .inp,.vle .area{width:100%;max-width:none}.vle .lb{font-size:12px;color:var(--text3);margin:12px 0 4px;display:block}
.vle textarea{min-height:300px;font-family:inherit;line-height:1.55}
.vph{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.vph button{border:1px solid var(--border);background:var(--surface);border-radius:999px;padding:2px 10px;font-size:12px;color:var(--text2);cursor:pointer}.vph button:hover{border-color:var(--text);color:var(--text)}
@media (max-width:860px){.vlg{grid-template-columns:minmax(0,1fr)}}
`;document.head.appendChild(css);

const DEF=[
  {id:'v-termin',name:'Nach dem Termin',betreff:'Unser Gespräch – {club}',text:'{anrede},\n\nvielen Dank für das gute Gespräch und die Zeit, die Sie sich genommen haben.\n\nWie besprochen melde ich mich mit einem konkreten Vorschlag für Ihren neuen Auftritt. Wenn Ihnen in der Zwischenzeit noch etwas einfällt, schreiben Sie mir gern.'},
  {id:'v-inhalte',name:'Inhalte anfordern',betreff:'Inhalte für die neue Website – {club}',text:'{anrede},\n\ndamit wir mit der Umsetzung starten können, bräuchten wir noch ein paar Dinge von Ihnen:\n\n– Logo als Vektordatei (SVG, PDF oder EPS)\n– Texte oder Stichpunkte zum Club und zur Anlage\n– Greenfee-Preise, Mitgliedschaften, Öffnungszeiten\n– Ansprechpartner mit Foto, falls gewünscht\n– vorhandene Fotos, die wir verwenden dürfen\n\nAm einfachsten laden Sie alles in den Ordner, den wir Ihnen freigegeben haben. Wenn etwas fehlt, ist das kein Problem, wir können auch mit Platzhaltern beginnen.'},
  {id:'v-shooting',name:'Shooting-Termin bestätigen',betreff:'Shooting-Termin – {club}',text:'{anrede},\n\nhiermit bestätigen wir den Termin für das Foto- und Drohnen-Shooting auf Ihrer Anlage.\n\nDatum: \nTreffpunkt: Clubhaus\nErsatztermin bei schlechtem Wetter: \n\nFür die Drohnenaufnahmen bräuchten wir Ihre Zustimmung als Betreiber. Wenn während des Shootings gespielt wird, stimmen wir die Flüge vor Ort mit Ihnen ab, damit niemand gestört wird.'},
  {id:'v-nichterreicht',name:'Nicht erreicht',betreff:'Kurze Rückfrage – {club}',text:'{anrede},\n\nich habe heute versucht, Sie telefonisch zu erreichen. Wann passt es Ihnen für ein kurzes Telefonat? Sie erreichen mich auch direkt unter {telefon}.'},
  {id:'v-online',name:'Website ist online',betreff:'Ihre neue Website ist online',text:'{anrede},\n\nIhre neue Website ist jetzt online. Vielen Dank für die gute Zusammenarbeit!\n\nWenn Ihnen in den nächsten Wochen etwas auffällt, melden Sie sich einfach. Über eine kurze Bewertung oder Empfehlung an andere Clubs würden wir uns sehr freuen.'}];
const BELEG=[['angebot','Angebot'],['rechnung','Rechnung'],['storno','Stornorechnung'],['mahnung','Zahlungserinnerung']];
const PH_MAIL=[['anrede','Guten Tag Name'],['ansprechpartner','Name'],['club','Club kurz'],['clubname','Club voll'],['ich','Mein Name'],['telefon','Telefon F18'],['web','Website F18'],['datum','Heute']];
const PH_BELEG=[['nr','Nummer'],['titel','Titel'],['titelsatz','„für …“'],['betrag','Betrag'],['faellig','Fällig am'],['gueltig','Gültig bis'],['ref','Bezug'],['kontakt','Kontakt'],['telefon','Telefon'],['web','Website']];

const cfg=()=>S.mailvorlagen||{};
const frei=()=>Array.isArray(cfg().frei)?cfg().frei:DEF;
const belegOf=k=>(cfg().beleg||{})[k]||null;
const save=o=>put('settings','mailvorlagen',{...cfg(),...o});
const firma=()=>S.firma||{};
function vars(ctx={}){const c=ctx.clubId&&S.clubs.get(ctx.clubId);const ps=c?(Array.isArray(c.personen)&&c.personen.length?c.personen:[]):[];
  const main=ps.find(p=>p.haupt)||ps[0];let name=main?main.name:(c&&c.kontakt?String(c.kontakt).replace(/\s*[–-]\s*[^–-]*$/,'').trim():'');
  if(ctx.to&&ps.length){const p=ps.find(p=>String(p.mail||'').toLowerCase()===String(ctx.to).toLowerCase());if(p)name=p.name}
  return {anrede:name?'Guten Tag '+name:'Guten Tag',ansprechpartner:name||'',club:c?short(c.name):'',clubname:c?c.name:'',ich:(PEOPLE[ME]||{n:''}).n,telefon:firma().telefon||'',web:firma().web||'',datum:fDY(today())}}
const fillS=(s,v)=>String(s||'').replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m);
function fill(id,ctx){const t=frei().find(x=>x.id===id);if(!t)return null;const v=vars(ctx);return {subject:fillS(t.betreff,v),text:fillS(t.text,v)}}

function Editor({k}){useStore();const isB=k.startsWith('b:');const bk=k.slice(2);const def=isB?(window.HQX_MAILTPL_DEF||{})[bk]:null;
  const t=isB?(belegOf(bk)||def||{b:'',t:''}):frei().find(x=>x.id===k);const ta=useRef(null);const [d,setD]=useState(null);
  React.useEffect(()=>setD(null),[k]);
  if(!t)return html`<div className="card"><div className="empty">Vorlage auswählen.</div></div>`;
  const cur=d||(isB?{name:(BELEG.find(x=>x[0]===bk)||[])[1],betreff:t.b,text:t.t}:{name:t.name,betreff:t.betreff,text:t.text});
  const dirty=!!d;const set=(f,v)=>setD({...cur,[f]:v});
  const store=()=>{if(isB)save({beleg:{...(cfg().beleg||{}),[bk]:{b:cur.betreff,t:cur.text}}});else save({frei:frei().map(x=>x.id===k?{...x,name:cur.name.trim()||'Ohne Namen',betreff:cur.betreff,text:cur.text}:x)});setD(null);toast('Vorlage gespeichert')};
  const ins=p=>{const el=ta.current;const s='{'+p+'}';if(!el){set('text',cur.text+s);return}const a=el.selectionStart,b=el.selectionEnd;const nt=cur.text.slice(0,a)+s+cur.text.slice(b);set('text',nt);requestAnimationFrame(()=>{el.focus();el.selectionStart=el.selectionEnd=a+s.length})};
  const reset=()=>{const b={...(cfg().beleg||{})};delete b[bk];save({beleg:b});setD(null);toast('Standardtext wiederhergestellt')};
  const rm=()=>{U.modal={title:'Vorlage löschen?',info:'„'+cur.name+'“ wird gelöscht.',ok:'Löschen',onOk:()=>{const old=frei();save({frei:old.filter(x=>x.id!==k)});setUI('vlSel',null);toast('Vorlage gelöscht',{l:'Rückgängig',f:()=>save({frei:old})})}};notify()};
  return html`<div className="card vle">
    ${isB?html`<h3 style=${{margin:0}}>${cur.name}</h3><div className="xs faint" style=${{marginTop:4}}>Wird beim Senden ${bk==='angebot'?'eines Angebots':bk==='mahnung'?'einer Zahlungserinnerung':bk==='storno'?'einer Stornorechnung':'einer Rechnung'} vorgeschlagen. Der Beleg hängt automatisch als PDF an.</div>`
      :html`<label className="lb" style=${{marginTop:0}}>Name</label><input className="inp" value=${cur.name} onInput=${e=>set('name',e.target.value)}/>`}
    <label className="lb">Betreff</label><input className="inp" value=${cur.betreff} onInput=${e=>set('betreff',e.target.value)}/>
    <label className="lb">Text${isB?'':' (deine Signatur wird beim Schreiben automatisch angehängt)'}</label><textarea ref=${ta} className="area" value=${cur.text} onInput=${e=>set('text',e.target.value)}></textarea>
    <div className="vph"><span className="xs faint" style=${{alignSelf:'center',marginRight:4}}>Platzhalter einfügen:</span>${(isB?PH_BELEG:PH_MAIL).map(([p,l])=>html`<button type="button" key=${p} title=${'{'+p+'}'} onClick=${()=>ins(p)}>${l}</button>`)}</div>
    <div style=${{display:'flex',gap:8,marginTop:18,flexWrap:'wrap'}}><button type="button" className="btn p" disabled=${!dirty} onClick=${store}>Speichern</button>${dirty&&html`<button type="button" className="btn" onClick=${()=>setD(null)}>Verwerfen</button>`}
      <span style=${{marginLeft:'auto'}}></span>${isB?(belegOf(bk)&&html`<button type="button" className="btn g" onClick=${reset}>Standardtext wiederherstellen</button>`):html`<button type="button" className="btn g" onClick=${rm}><${I} n="trash" s=${15}/>Löschen</button>`}</div></div>`}

function Vorlagen(){useStore();const fs=frei();const sel=UI.vlSel||(fs[0]?fs[0].id:'b:angebot');
  const add=()=>{const id='v-'+uid();save({frei:[...fs,{id,name:'Neue Vorlage',betreff:'',text:'{anrede},\n\n'}]});setUI('vlSel',id)};
  const it=(k,l,ic)=>html`<button type="button" key=${k} className=${'it'+(sel===k?' on':'')} onClick=${()=>setUI('vlSel',k)}><${I} n=${ic} s=${15}/>${l}</button>`;
  return html`<div>
    <div className="ph"><div><h1>E-Mail-Vorlagen</h1><div className="muted sm" style=${{marginTop:2}}>Im Mail-Fenster unter „Vorlage“ auswählbar. Platzhalter werden mit den Daten des Clubs gefüllt.</div></div><div className="r"><button className="btn p" type="button" onClick=${add}><${I} n="plus" s=${16}/>Neue Vorlage</button></div></div>
    <div className="vlg"><div className="card vll" style=${{padding:6}}><div className="g">E-Mails</div>${fs.map(t=>it(t.id,t.name,'mail'))}<div className="g">Belege</div>${BELEG.map(([k,l])=>it('b:'+k,l,'euro'))}</div>
      <${Editor} k=${sel}/></div></div>`}

window.HQX_VIEWS=Object.assign(window.HQX_VIEWS||{},{vorlagen:Vorlagen});
window.HQX_tpl={list:()=>frei().map(t=>({id:t.id,name:t.name})),fill};
const prevPal=window.HQX_PAL;window.HQX_PAL=(add,ql)=>{prevPal&&prevPal(add,ql);if(!ql||'e-mail-vorlagen vorlagen textbausteine'.includes(ql)||ql.includes('vorlag'))add('Navigation','E-Mail-Vorlagen','',()=>go('#vorlagen'),'mail')};
notify();
})();
