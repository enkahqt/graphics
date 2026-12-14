/* F18 HQ – Mac-App: nur aktiv, wenn das HQ in der Mac-App läuft (f18-studio/hq-mac).
   Setzt Dock-Zahl und Menüleisten-Stoppuhr, schickt Mitteilungen, öffnet fremde Links im Standardbrowser
   und HQ-Seiten in eigenen Fenstern. Im Browser und auf dem iPhone passiert hier nichts. */
(()=>{
'use strict';
const T=window.__TAURI_INTERNALS__;const X=window.HQX;if(!T||!X)return;
const {S,U,ME,notify,toast,newTask,today,tStat}=X;
const inv=(cmd,args)=>{try{return T.invoke(cmd,args||{}).catch(()=>{})}catch(e){return Promise.resolve()}};
document.documentElement.classList.add('desk');

const css=document.createElement('style');css.textContent=`
.desk .topnav{padding-left:86px!important;-webkit-user-select:none;user-select:none}
.desk .topnav .burger{display:none}
`;document.head.appendChild(css);

/* Fenster an der Kopfleiste verschieben */
document.addEventListener('mousedown',e=>{const n=e.target;if(e.button!==0||!n||!n.classList||!(n.classList.contains('topnav')||n.classList.contains('mods')))return;
  if(e.detail===2)return;inv('plugin:window|start_dragging',{label:'main'})},true);

/* Links: HQ-Seiten mit target=_blank in eigenem Fenster, fremde Seiten im Standardbrowser */
const ORIGIN=location.origin;
function route(href,title){let u;try{u=new URL(href,location.href)}catch(e){return false}
  if(u.protocol==='mailto:'||u.protocol==='tel:'){inv('open_external',{url:u.href});return true}
  if(u.origin===ORIGIN){inv('open_window',{url:u.href,title:title||'F18 HQ'});return true}
  if(u.protocol==='https:'||u.protocol==='http:'){inv('open_external',{url:u.href});return true}
  return false}
document.addEventListener('click',e=>{if(e.defaultPrevented||e.button!==0)return;const a=e.target.closest&&e.target.closest('a[href]');if(!a)return;
  const href=a.getAttribute('href')||'';if(!href||href.startsWith('#')||href.startsWith('javascript:'))return;
  let u;try{u=new URL(a.href)}catch(x){return}
  const external=u.origin!==ORIGIN;const blank=a.target==='_blank'||e.metaKey;
  if(a.hasAttribute('download')&&!external)return; // Downloads laufen über die App in „Downloads“
  if(u.protocol==='mailto:'||u.protocol==='tel:'||external||blank){e.preventDefault();route(u.href,(a.textContent||'').trim().slice(0,60))}},true);
const _open=window.open;
window.open=function(url,target){
  // Ein „leeres“ Fenster, dem später eine Adresse zugewiesen wird (z. B. Zahlungserinnerung)
  const pending={closed:false,close(){this.closed=true},focus(){}};
  const go=v=>{if(!pending.closed&&v&&v!=='about:blank')route(String(v))};
  Object.defineProperty(pending,'location',{get(){return {set href(v){go(v)},assign:go,replace:go}},set(v){go(v)}});
  if(url&&url!=='about:blank')route(String(url));
  return pending};

/* ⌘R neu laden */
document.addEventListener('keydown',e=>{if(e.metaKey&&!e.shiftKey&&!e.altKey&&(e.key==='r'||e.key==='R')){e.preventDefault();location.reload()}});

/* Aktionen aus Menüleiste und Kürzel */
function quick(){U.modal={title:'Neue Aufgabe',fields:[{k:'titel',l:'Was ist zu tun?',v:'',req:true},{k:'faellig',l:'Fällig',type:'date',v:today()}],ok:'Anlegen',
  onOk:o=>{if(!String(o.titel||'').trim())return false;newTask({titel:o.titel.trim(),faellig:o.faellig||null},false);toast('Aufgabe angelegt')}};notify();
  setTimeout(()=>{const i=document.querySelector('.modal input');if(i)i.focus()},60)}
// Google-Datei im eigenen App-Fenster; ältere App-Versionen ohne diesen Befehl öffnen den Browser
window.HQX_openGoogle=(url,title,o)=>{o=o||{};try{return T.invoke('open_google',{url,title:title||null,ua:o.ua||null,script:o.script||null}).catch(()=>inv('open_external',{url}))}catch(e){return inv('open_external',{url})}};
// Welche App-Version läuft? (einmal pro Start ins Server-Log; ältere Versionen kennen den Befehl nicht)
setTimeout(()=>{let done=false;try{T.invoke('app_info',{}).then(v=>{done=true;window.HQX_APP=v;X.api('desk_diag',{data:'start '+JSON.stringify(v)}).catch(()=>{})},()=>{X.api('desk_diag',{data:'start alt (ohne app_info)'}).catch(()=>{})})}catch(e){}},3000);
window.HQX_desktop=(a,d)=>{if(a==='diag'){X.api('desk_diag',{data:String(d||'')}).catch(()=>{});return}if(a==='google-closed'){dispatchEvent(new Event('hq-google-closed'));return}if(a==='quick')quick();else if(a==='stop'){if(window.HQX_stopTimer)window.HQX_stopTimer();else location.hash='zeiten'}};

/* Menüleiste: laufende Stoppuhr */
let lastTray='';
function tray(){const r=S.zeiten&&S.zeiten.get('run-'+ME);let title='';
  if(r&&r.start){const m=Math.max(0,Math.floor((Date.now()-new Date(r.start))/6e4));title=Math.floor(m/60)+':'+String(m%60).padStart(2,'0')}
  const k=title+'|'+!!r;if(k!==lastTray){lastTray=k;inv('set_tray',{title,running:!!r})}}

/* Dock-Zahl: ungelesene Mails + neue Rückmeldungen auf Freigaben */
let lastBadge=-1;
function badge(){let n=Number(S.mailUnread||0);if(S.freigaben)S.freigaben.forEach(f=>{if(f.gelesen===false)n++});if(n!==lastBadge){lastBadge=n;inv('set_badge',{count:n})}}

/* Mitteilungen: nur, was seit dem letzten Mal neu ist */
const KEY='f18desk-seen';
const load=()=>{try{return JSON.parse(localStorage.getItem(KEY))||null}catch(e){return null}};
const save=v=>{try{localStorage.setItem(KEY,JSON.stringify(v))}catch(e){}};
let seen=null,lastMail=null;
const say=(title,body)=>inv('notify',{title,body});
const clubN=id=>{const c=id&&S.clubs.get(id);return c?c.name:''};
function check(){if(!S.loaded)return;const now=new Date().toISOString();
  if(!seen){seen=load()||{t:now,day:''};if(!seen.t)seen.t=now}
  const since=seen.t;
  // Rückmeldungen auf Freigaben
  if(S.freigaben)S.freigaben.forEach((f,id)=>{const neu=(f.verlauf||[]).filter(v=>v.am&&v.am>since);if(!neu.length)return;
    const ok=neu.filter(v=>v.status==='ok').length,ae=neu.filter(v=>v.status!=='ok').length;
    say((clubN(f.clubId)||'Club')+' hat geantwortet',(neu[0].name||'Der Club')+' zu „'+(f.titel||'Freigabe')+'“: '+[ok?ok+' freigegeben':'',ae?ae+(ae===1?' Änderungswunsch':' Änderungswünsche'):''].filter(Boolean).join(', '))});
  // Aufgaben, die jemand anderes mir zugewiesen hat (Wünsche aus Freigaben sind oben schon gemeldet)
  const mine=[...S.tasks.values()].filter(t=>t.zustaendig===ME&&t.von&&t.von!==ME&&!t.freigabeId&&t.angelegt&&t.angelegt>since);
  if(mine.length===1)say('Neue Aufgabe für dich',mine[0].titel||'Ohne Titel');else if(mine.length>1)say(mine.length+' neue Aufgaben für dich',mine.slice(0,3).map(t=>t.titel).join(' · '));
  // Neue E-Mails
  const mu=Number(S.mailUnread||0);if(lastMail!==null&&mu>lastMail)say(mu-lastMail===1?'Neue E-Mail':(mu-lastMail)+' neue E-Mails','Im Posteingang des HQ');lastMail=mu;
  // Einmal am Tag: was heute fällig ist
  const d=today();if(seen.day!==d&&new Date().getHours()>=7){const due=[...S.tasks.values()].filter(t=>t.zustaendig===ME&&t.faellig&&t.faellig<=d&&tStat(t)!=='erledigt');
    if(due.length)say('Heute '+(due.length===1?'1 Aufgabe':due.length+' Aufgaben')+' fällig',due.slice(0,3).map(t=>t.titel).join(' · '));seen.day=d}
  seen.t=now;save(seen)}

setInterval(()=>{tray();badge()},5000);setInterval(check,15000);
setTimeout(()=>{tray();badge();check()},3000);
})();
