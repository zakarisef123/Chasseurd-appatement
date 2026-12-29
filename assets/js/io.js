/* Ismaïl Oujdi Immobilier — scripts du site (aucune dépendance ; Leaflet n'est chargé que sur les pages avec carte).
   Sommaire : interface · données · cartes de biens · recherche intelligente · page Acheter · cartes interactives ·
   fiche bien · prise de rendez-vous · parcours guidés · communes · formulaires · estimation · simulateurs. */
(function(){
'use strict';
const $=(s,c=document)=>c.querySelector(s),$$=(s,c=document)=>[...c.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>{const n=parseFloat(String(v??'').replace(/[^\d.,-]/g,'').replace(',','.'));return isFinite(n)?n:0};
const CONF=window.IO_CONF||{};
/* langue de la page : les textes s'écrivent T('français','English') ; U() donne l'adresse de la page dans la langue courante */
const EN=CONF.lang==='en'||document.documentElement.lang==='en',LOC=EN?'en-GB':'fr-FR';
const T=(f,e)=>EN?e:f;
const U=p=>{if(!EN)return p;const m=String(p).match(/^(\/[^?#]*)(.*)$/);if(!m)return p;const u=CONF.urls||{};if(u[m[1]])return u[m[1]]+m[2];const s=m[1].match(/^\/secteurs\/([\w-]+)\/$/);return s?'/en/areas/'+s[1]+'/'+m[2]:p};
const fr=n=>Math.round(n).toLocaleString(LOC);
const eur=n=>n?(EN?'€'+fr(n):fr(n)+' €'):T('Prix sur demande','Price on request');
const pm2=v=>EN?'€'+fr(v)+'/m²':fr(v)+' €/m²';
const pl=(n,one,many)=>n+' '+(n>1?many:one);
/* version anglaise : surfaces en pieds carrés et acres, prix indicatif en livres (taux réglé dans build.py) */
const GBP=+CONF.gbp||0;
const gbp=n=>EN&&GBP&&n>=1000?'£'+fr(Math.round(n*GBP/1000)*1000):'';
const sqft=m=>fr(m*10.7639)+' sq ft';
const acres=m=>{const a=m/4046.86;if(a<.1)return sqft(m);const v=a>=10?a.toFixed(1):a.toFixed(2);return v+(+v===1?' acre':' acres')};
const area=(m,land)=>EN?fr(m)+' m² ('+(land?acres(m):sqft(m))+')':fr(m)+' m²';
const pad=n=>String(n).padStart(2,'0');
const nk=s=>String(s??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const params=new URLSearchParams(location.search);
const REDUCE=matchMedia('(prefers-reduced-motion: reduce)').matches;
const P={apart:"<rect x=\"4\" y=\"2\" width=\"16\" height=\"20\" rx=\"2\"/><path d=\"M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01\"/>",area:"<path d=\"M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3\"/>",bed:"<path d=\"M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9\"/>",bell:"<path d=\"M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9\"/><path d=\"M10.3 21a1.94 1.94 0 0 0 3.4 0\"/>",build:"<path d=\"M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z\"/><path d=\"M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M10 6h4M10 10h4M10 14h4M10 18h4\"/>",cal:"<rect x=\"3\" y=\"4\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M16 2v4M8 2v4M3 10h18\"/>",camera:"<path d=\"M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z\"/><circle cx=\"12\" cy=\"13\" r=\"3\"/>",chat:"<path d=\"M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z\"/>",check:"<path d=\"M20 6 9 17l-5-5\"/>",clock:"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6l4 2\"/>",cube:"<path d=\"M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z\"/><path d=\"m3.3 7 8.7 5 8.7-5M12 22V12\"/>",door:"<path d=\"M13 4h3a2 2 0 0 1 2 2v14M2 20h3M13 20h9M10 12v.01\"/><path d=\"M13 4.56v16.18a1 1 0 0 1-1.24.97L5 20V5.56a2 2 0 0 1 1.51-1.94l4-1A2 2 0 0 1 13 4.56Z\"/>",euro:"<path d=\"M4 10h12M4 14h9\"/><path d=\"M19 6a7.7 7.7 0 0 0-5.2-2A7.9 7.9 0 0 0 6 12c0 4.4 3.5 8 7.8 8 2 0 3.8-.8 5.2-2\"/>",heart:"<path d=\"M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z\"/>",help:"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01\"/>",home:"<path d=\"m3 9.5 9-7 9 7V20a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/><path d=\"M9 22V12h6v10\"/>",key:"<circle cx=\"7.5\" cy=\"15.5\" r=\"5.5\"/><path d=\"m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3\"/>",leaf:"<path d=\"M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10Z\"/><path d=\"M2 21c0-3 1.9-5.4 5.1-6C9.5 14.5 12 13 13 12\"/>",left:"<path d=\"M19 12H5M11 18l-6-6 6-6\"/>",map:"<path d=\"M3 6v15l6-3 6 3 6-3V3l-6 3-6-3z\"/><path d=\"M9 3v15M15 6v15\"/>",phone:"<path d=\"M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z\"/>",pin:"<path d=\"M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z\"/><circle cx=\"12\" cy=\"10\" r=\"3\"/>",plane:"<path d=\"M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z\"/>",right:"<path d=\"M5 12h14M13 6l6 6-6 6\"/>",search:"<circle cx=\"11\" cy=\"11\" r=\"7.5\"/><path d=\"m20.5 20.5-4.2-4.2\"/>",share:"<path d=\"M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8\"/><path d=\"m16 6-4-4-4 4M12 2v13\"/>",shield:"<path d=\"M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z\"/><path d=\"m9 12 2 2 4-4\"/>",ship:"<path d=\"M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1s1.2 1 2.5 1c2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1\"/><path d=\"M19.4 20A11.6 11.6 0 0 0 21 14l-9-4-9 4c0 2.9.9 5.3 2.8 7.8\"/><path d=\"M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6M12 10v4M12 2v3\"/>",spark:"<path d=\"M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6z\"/><path d=\"M19 17v4M17 19h4\"/>",tag:"<path d=\"M12 2H2v10l9.29 9.29a1 1 0 0 0 1.41 0l8.59-8.59a1 1 0 0 0 0-1.41z\"/><circle cx=\"7\" cy=\"7\" r=\"1.5\"/>",town:"<path d=\"M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7M12 2l8 5H4z\"/>",train:"<rect x=\"4\" y=\"3\" width=\"16\" height=\"16\" rx=\"2\"/><path d=\"M4 11h16M12 3v8M8 19l-2 3M18 22l-2-3M8 15h.01M16 15h.01\"/>",trend:"<path d=\"m22 7-8.5 8.5-5-5L2 17\"/><path d=\"M16 7h6v6\"/>",video:"<path d=\"m22 8-6 4 6 4V8Z\"/><rect x=\"2\" y=\"6\" width=\"14\" height=\"12\" rx=\"2\"/>",waves:"<path d=\"M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1\"/>",x:"<path d=\"M18 6 6 18M6 6l12 12\"/>",zap:"<path d=\"M13 2 3 14h9l-1 8 10-12h-9l1-8z\"/>"};
const ico=(n,c='i')=>`<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${P[n]||''}</svg>`;

/* ================= interface commune ================= */
const hdr=$('.hdr');let wasC=false;
const onScroll=()=>{const c=scrollY>8;if(hdr&&c!==wasC){hdr.classList.toggle('compact',c);wasC=c}};
addEventListener('scroll',onScroll,{passive:true});onScroll();
const mnav=$('#mnav'),burger=$('.burger');
function setNav(open){
  if(!mnav)return;mnav.classList.toggle('open',open);mnav.inert=!open;document.body.classList.toggle('nav-open',open);
  if(burger)burger.setAttribute('aria-expanded',String(open));
  if(open)setTimeout(()=>$('.mnav-x',mnav).focus(),60);else if(burger&&burger.offsetParent)burger.focus();
}
if(burger)burger.addEventListener('click',()=>setNav(true));
if(mnav){$('.mnav-x',mnav).addEventListener('click',()=>setNav(false));$$('a',mnav).forEach(a=>a.addEventListener('click',()=>setNav(false)))}
addEventListener('keydown',e=>{if(e.key==='Escape'&&mnav&&mnav.classList.contains('open'))setNav(false)});

const io=('IntersectionObserver' in window)?new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.08,rootMargin:'0px 0px -30px 0px'}):null;
const observe=(root=document)=>$$('.reveal:not(.in)',root).forEach(el=>io?io.observe(el):el.classList.add('in'));
observe();
$$('[data-year]').forEach(e=>e.textContent=new Date().getFullYear());
$$('a[data-keep-query]').forEach(a=>{if(location.search||location.hash)a.href=a.getAttribute('href').split(/[?#]/)[0]+location.search+location.hash});
function toast(m){let t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';t.className='toast';t.setAttribute('role','status');document.body.append(t)}t.textContent=m;t.classList.add('on');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('on'),2800)}
function segs(root){$$('[data-group]',root).forEach(g=>{if(g._seg)return;g._seg=1;$$('button',g).forEach(b=>b.addEventListener('click',()=>{if(g.hasAttribute('data-multi'))b.classList.toggle('on');else $$('button',g).forEach(x=>x.classList.toggle('on',x===b));g.dispatchEvent(new Event('change'))}))})}
segs(document);

/* fenêtre modale accessible (parcours guidés, filtres) */
function modal(html,label){
  const m=document.createElement('div');m.className='modal';
  m.innerHTML=`<div class="modal-box" role="dialog" aria-modal="true" aria-label="${esc(label||T('Fenêtre','Dialog'))}"><button class="modal-x" type="button" aria-label="${T('Fermer','Close')}">${ico('x')}</button><div class="modal-c">${html}</div></div>`;
  const prev=document.activeElement;document.body.append(m);document.body.classList.add('nav-open');
  requestAnimationFrame(()=>m.classList.add('on'));
  const key=e=>{if(e.key==='Escape')close();else if(e.key==='Tab'){const f=$$('button,a[href],input,select,textarea',m).filter(x=>!x.disabled&&x.offsetParent);if(!f.length)return;const a=f[0],z=f[f.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}}};
  function close(){removeEventListener('keydown',key);m.classList.remove('on');document.body.classList.remove('nav-open');setTimeout(()=>m.remove(),260);if(prev&&prev.focus)prev.focus()}
  addEventListener('keydown',key);
  m.addEventListener('click',e=>{if(e.target===m||e.target.closest('.modal-x'))close()});
  m.close=close;m.body=$('.modal-c',m);m.focusFirst=()=>setTimeout(()=>{const f=$('.modal-c button,.modal-c input,.modal-c a[href]',m);if(f)f.focus()},80);m.focusFirst();
  return m;
}

/* ================= mesure d'audience anonyme du tunnel de conversion (sans cookie) =================
   Le serveur ne reçoit que de petits événements et n'en garde que des totaux par jour (netlify/stats.cjs) :
   aucune adresse IP, aucun identifiant. L'origine de la visite (Google, Facebook, accès direct…) reste dans le stockage
   de session de l'onglet pour être jointe aux demandes. Les appareils connectés au CRM ne sont pas comptés (io_nostat). */
const GROUP=(document.body.className.match(/\bp-([\w-]+)/)||[])[1]||'autre';
let NOSTAT=false;try{NOSTAT=localStorage.getItem('io_nostat')==='1'}catch(_){}
function srcOf(){
  const g=k=>(params.get(k)||'').toLowerCase().trim(),us=g('utm_source'),um=g('utm_medium');
  if(params.get('gclid')||params.get('gbraid')||params.get('wbraid')||(/google/.test(us)&&/cpc|ppc|paid|ads/.test(um)))return['Google Ads'];
  if(params.get('fbclid')||/^(facebook|fb|instagram|ig|meta)\b/.test(us))return['Facebook / Instagram'];
  if(us)return['Campagne : '+(us.replace(/_/g,'-').replace(/[^a-z0-9 .-]/g,' ').replace(/\s+/g,' ').trim().slice(0,30)||'sans nom')];
  let h='';try{h=document.referrer?new URL(document.referrer).hostname.toLowerCase().replace(/^www\./,''):''}catch(_){}
  if(!h)return['Direct'];
  const R=[[/(^|\.)(mail\.google\.com|outlook\.[a-z.]+|mail\.[a-z0-9.-]+|webmail\.[a-z0-9.-]+)$/,'E-mail'],[/(^|\.)(chatgpt\.com|chat\.openai\.com|perplexity\.ai|gemini\.google\.com|copilot\.microsoft\.com|claude\.ai|chat\.mistral\.ai)$/,'Assistants IA'],
    [/(^|\.)google\.[a-z.]+$/,'Google'],[/(^|\.)(bing\.com|duckduckgo\.com|qwant\.com|ecosia\.org|yahoo\.[a-z.]+|search\.brave\.com|startpage\.com|lilo\.org)$/,'Autres moteurs'],
    [/(^|\.)(facebook\.com|fb\.com|instagram\.com|messenger\.com|threads\.net)$/,'Facebook / Instagram'],[/(^|\.)lesportecles\.com$/,'Les Porteclés'],
    [/(^|\.)(leboncoin\.fr|seloger\.com|bienici\.com|logic-immo\.com|pap\.fr|figaro\.fr|meilleursagents\.com|green-acres\.[a-z.]+|ouestfrance-immo\.com|paruvendu\.fr)$/,'Portails immobiliers'],
    [/(^|\.)(linkedin\.com|lnkd\.in)$/,'LinkedIn'],[/(^|\.)(youtube\.com|youtu\.be)$/,'YouTube'],[/(^|\.)(t\.co|twitter\.com|x\.com)$/,'X (Twitter)'],[/(^|\.)(wa\.me|whatsapp\.com)$/,'WhatsApp']];
  for(const[re,l]of R)if(re.test(h))return[l];
  return['Autres sites',h];
}
let SESS=null,ENTRY=false;
try{const x=JSON.parse(sessionStorage.getItem('io_s')||'null');if(x&&typeof x.s==='string')SESS=x}catch(_){}
if(!SESS){
  let own=false;try{own=!!document.referrer&&new URL(document.referrer).host===location.host}catch(_){}
  const nt=((performance.getEntriesByType&&performance.getEntriesByType('navigation')[0])||{}).type,[s0,h0]=own?['Direct']:srcOf();
  SESS={s:s0,h:h0||''};ENTRY=!own&&nt!=='reload'&&nt!=='back_forward';
  try{sessionStorage.setItem('io_s',JSON.stringify(SESS))}catch(_){}
}
function track(t,o={}){
  if(NOSTAT)return;
  const body=JSON.stringify(Object.assign({t,g:GROUP,l:EN?'en':'fr',s:SESS.s},o));
  try{if(navigator.sendBeacon&&navigator.sendBeacon('/api/events',new Blob([body],{type:'application/json'})))return}catch(_){}
  try{fetch('/api/events',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true}).catch(()=>{})}catch(_){}
}
/* point d'accroche pour un futur Google Tag Manager (sans effet tant qu'aucun n'est installé) */
const DL=(event,x)=>{try{(window.dataLayer=window.dataLayer||[]).push(Object.assign({event},x))}catch(_){}};
const sendView=()=>track('view',ENTRY?{n:1,p:location.pathname.slice(0,100),r:SESS.h||undefined}:{});
if(document.prerendering)document.addEventListener('prerenderingchange',sendView,{once:true});else sendView();
/* contacts directs : Appeler, WhatsApp, e-mail */
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href]');if(!a)return;const h=a.getAttribute('href')||'';
  const t=/^tel:/i.test(h)?'tel':/^https:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(h)?'wa':/^mailto:/i.test(h)?'mail':'';
  if(t){track(t);DL('contact_click',{method:t})}},true);
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-next]');if(t)track('next',{k:t.dataset.next})});

/* ================= favoris ================= */
let favs=new Set();try{favs=new Set(JSON.parse(localStorage.getItem('io_favs')||'[]'))}catch(_){}
const favCount=()=>$$('[data-fav-count]').forEach(e=>{e.textContent=favs.size;e.hidden=!favs.size});favCount();
function toggleFav(id){id=String(id);favs.has(id)?favs.delete(id):favs.add(id);try{localStorage.setItem('io_favs',JSON.stringify([...favs]))}catch(_){}
  favCount();const on=favs.has(id);if(on)track('fav');$$(`[data-heart="${CSS.escape(id)}"]`).forEach(b=>{b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))});
  toast(on?T('Ajouté à vos favoris','Added to your favourites'):T('Retiré de vos favoris','Removed from your favourites'));document.dispatchEvent(new Event('favchange'));return on}
document.addEventListener('click',e=>{const b=e.target.closest('[data-heart]');if(!b)return;e.preventDefault();e.stopPropagation();toggleFav(b.dataset.heart)});

/* ================= données : annonces publiées par le CRM ================= */
let cache=null,pending=null;
function fetchAnnonces(){
  if(cache)return Promise.resolve(cache);
  return pending||(pending=(async()=>{
    for(const u of ['/api/annonces','/annonces.json']){
      try{const r=await fetch(u,{cache:'no-store'});if(r.ok&&(r.headers.get('content-type')||'').includes('json')){const d=await r.json();if(Array.isArray(d)&&(d.length||u==='/annonces.json'))return cache=d.map(norm)}}catch(_){}
    }
    return cache=[];
  })());
}
function norm(a){
  ['video','visite'].forEach(k=>{if(a[k]&&!/^https:\/\/[^\s"'<>]+$/i.test(String(a[k]).trim()))a[k]='';else if(a[k])a[k]=String(a[k]).trim()}); // liens https uniquement
  const txt=nk([a.titre,a.description,a.atouts].join(' ')),st=String(a.statut||'À vendre');
  const sold=/vendu|compromis|acte/i.test(st),soldLabel=/vendu/i.test(st)?T('Vendu','Sold'):T('Sous compromis','Sale agreed'),ex=/exclu/i.test(st)||a.exclusivite==='Oui';
  const tags=[];
  if(num(a.terrain)>0||/jardin/.test(txt))tags.push('jardin');
  if(/garage|stationnement|parking/.test(txt)||num(a.garages)>0)tags.push('garage');
  if(/\b(mer|plages?|littoral|bord de mer|front de mer)\b/.test(txt))tags.push('mer');
  if(/immeuble|rapport|invest|locati|loue/.test(txt)||a.type==='Immeuble')tags.push('invest');
  if(num(a.chambres)>=3)tags.push('3ch');
  if(/plain pied/.test(txt))tags.push('pp');
  const ph=(a.photos||[]).filter(Boolean);
  const lieu=a.quartier&&a.quartier!==a.commune?a.quartier+(a.cp?' ('+a.cp+')':''):(a.commune||'')+(a.cp&&a.commune==='Cherbourg-en-Cotentin'?' ('+a.cp+')':'');
  const o={...a,lieu,prix:num(a.prix),surface:num(a.surface),pieces:num(a.pieces),chambres:num(a.chambres),terrain:num(a.terrain),
    photos:ph.length?ph:['/assets/img/photos-a-venir.svg'],nophoto:!ph.length,sold,soldLabel,ex,tags,_txt:nk([a.titre,a.description,a.commune,a.quartier,a.ref,a.type].join(' ')),
    badge:sold?['sold',soldLabel]:ex?['ex',T('Exclusivité','Exclusive')]:/offre/i.test(st)?['off',T(st,'Offer received')]:/nouveau/i.test(st)?['new',T('Nouveauté','New')]:null};
  o.t=EN?enTitle(o,txt):String(a.titre||'');  // titre affiché : généré en anglais à partir des caractéristiques
  return o;
}
/* version anglaise : titre et résumé rédigés à partir des caractéristiques (la description d'origine reste en français) */
const TYPE_EN={Maison:'house',Appartement:'flat',Immeuble:'investment property',Terrain:'building plot'};
const TYPE_LBL={Maison:'House',Appartement:'Flat',Immeuble:'Whole building',Terrain:'Land'};
const typeLabel=t=>EN&&t&&TYPE_LBL[t]?TYPE_LBL[t]:t;
function enTitle(a,txt){
  const ty=TYPE_EN[a.type]||'property',house=a.type==='Maison',home=house||a.type==='Appartement';
  let t=(/renove|refait a neuf/.test(txt)&&home?'renovated ':'')+(a.tags.includes('pp')&&house?'single-storey ':'')+(home&&a.chambres?a.chambres+'-bedroom ':'')+(house&&/maison de ville/.test(txt)?'town house':ty);
  const w=[];if(a.tags.includes('jardin')&&a.type!=='Terrain')w.push('garden');if(a.tags.includes('garage'))w.push('garage');if(/\bcour\b/.test(txt)&&house)w.push('courtyard');
  if(w.length)t+=' with '+(w.length>1?w.slice(0,-1).join(', ')+' and '+w[w.length-1]:w[0]);
  if(/vue (sur la )?mer|vue mer/.test(txt))t+=(w.length?', ':' with ')+'sea views';else if(/vue panoramique|vue degagee/.test(txt))t+=(w.length?', ':' with ')+'panoramic views';
  else if(a.tags.includes('mer'))t+=' near the sea';
  if(a.terrain>=4046.86&&!w.length)t+=' on '+acres(a.terrain);
  return t[0].toUpperCase()+t.slice(1);
}
const ETAT_EN={'neuf':'new','excellent':'excellent','tres bon':'very good','bon':'good','correct':'fair','a rafraichir':'needs updating','a renover':'needs renovation','travaux a prevoir':'needs work'};
const VAL_EN={'electricite':'electric','electrique':'electric','gaz':'gas','bois':'wood','fioul':'oil','pompe a chaleur':'heat pump','chauffage collectif':'communal heating','collectif':'communal','individuel':'individual','granules':'pellets','solaire':'solar',
  'amenagee':'fitted','equipee':'equipped','super equipee':'fully equipped','americaine':'open-plan','independante':'separate','equipement de base':'basic equipment','ouverte':'open-plan','separee':'separate',
  'immediate':'immediately','de suite':'immediately','a convenir':'to be agreed','calme':'quiet','centre ville':'town centre','campagne':'countryside','residentiel':'residential','bord de mer':'seaside','proche commerces':'near shops','proche ecoles':'near schools'};
const enRange=v=>{const m=String(v).match(/(\d[\d\s\u202f\u00a0.]*(?:,\d+)?)\s*€?\s*(?:et|à|-|–)\s*(\d[\d\s\u202f\u00a0.]*(?:,\d+)?)/);return m?eur(num(m[1].replace(/[\s\u202f\u00a0.]/g,'')))+' to '+eur(num(m[2].replace(/[\s\u202f\u00a0.]/g,'')))+' a year':v};
const valEn=v=>EN?String(v).split(/\s*,\s*/).map(x=>{const k=nk(x);return ETAT_EN[k]||VAL_EN[k]||x}).join(', '):v;
function enSummary(a){
  const ty=TYPE_EN[a.type]||'property',parts=[];
  let s=`${/^[aeiou]/.test(ty)?'An':'A'} ${ty}`;
  if(a.surface)s+=` of ${area(a.surface)}`;
  if(a.chambres&&a.type!=='Terrain')s+=` with ${pl(a.chambres,'bedroom','bedrooms')}${a.pieces?` (${a.pieces} rooms in the French count, which includes living rooms)`:''}`;
  else if(a.pieces)s+=` with ${pl(a.pieces,'room','rooms')}`;
  s+=` in ${a.lieu}`;
  const d=km(basePoint(a),[49.6386,-1.6163]);if(d>=3)s+=`, about ${Math.round(d)} km (${Math.round(d*.621)} miles) from Cherbourg`;
  parts.push(s+'.');
  const f=[];if(a.terrain)f.push(`land of ${area(a.terrain,1)}`);else if(a.tags.includes('jardin'))f.push('a garden or outdoor space');
  if(a.garages||a.tags.includes('garage'))f.push('a garage or parking');if(a.tags.includes('mer'))f.push('the sea nearby');if(a.tags.includes('pp'))f.push('all living space on one level');
  if(f.length)parts.push('It has '+(f.length>1?f.slice(0,-1).join(', ')+' and '+f[f.length-1]:f[0])+'.');
  const g=[];if(a.etat)g.push(`condition: ${valEn(a.etat)}`);if(a.chauffage)g.push(`heating: ${valEn(a.chauffage)}`);if(a.dpe)g.push(`energy rating ${a.dpe}`);if(a.annee)g.push(`built in ${a.annee}`);
  if(g.length)parts.push(g.join(', ').replace(/^./,c=>c.toUpperCase())+'.');
  if(!a.sold&&a.prix)parts.push(`Asking price ${eur(a.prix)}${gbp(a.prix)?` (about ${gbp(a.prix)})`:''}, agency fees included.`);
  return parts.join(' ');
}
/* honoraires : phrase type des annonces traduite, sinon texte d'origine */
function feesText(h){
  if(!EN||!h)return h;const m=String(h).match(/Honoraires\s*:\s*([\d\s\u202f\u00a0]+)\s*€\s*TTC à la charge de l'acquéreur, soit ([\d,]+)\s*% du prix hors honoraires \(([\d\s\u202f\u00a0]+)\s*€\)/);
  if(!m)return h;const n=x=>+x.replace(/\D/g,'');return `Agency fees: ${eur(n(m[1]))} including VAT, paid by the buyer and included in the price, i.e. ${m[2].replace(',','.')}% of the price excluding fees (${eur(n(m[3]))}).`;
}
const SECT=CONF.secteurs||[];
/* communes réelles d'une sélection de lieux (un secteur devient la liste de ses communes) : c'est ce que le CRM compare aux biens */
const zoneList=ps=>[...new Set(ps.flatMap(p=>p.sect?p.sect.communes:[p.label]))];
function sectMatch(a,s){
  const q=nk(a.quartier),c=a.commune||'',qs=s.quartiers||[],cs=s.communes||[];
  if(qs.length){if(qs.some(x=>q.includes(nk(x))))return true;return cs.includes(c)&&!q}
  return cs.includes(c);
}

/* coordonnées approximatives (centre de commune ou de code postal) */
const COORDS={'cherbourg en cotentin':[49.6386,-1.6163],'cherbourg':[49.6386,-1.6163],'cherbourg octeville':[49.632,-1.635],'octeville':[49.626,-1.652],'tourlaville':[49.6355,-1.5745],'equeurdreville hainneville':[49.6465,-1.66],'equeurdreville':[49.6465,-1.66],'la glacerie':[49.606,-1.585],'querqueville':[49.665,-1.7],
'le vast':[49.617,-1.364],'montebourg':[49.4887,-1.3786],'le rozel':[49.48,-1.84],'valognes':[49.5085,-1.4703],'les pieux':[49.513,-1.806],'bricquebec en cotentin':[49.47,-1.633],'barfleur':[49.671,-1.264],'saint vaast la hougue':[49.588,-1.268],
'la hague':[49.662,-1.84],'beaumont hague':[49.664,-1.84],'saint pierre eglise':[49.668,-1.402],'quettehou':[49.594,-1.302],'reville':[49.618,-1.258],'flamanville':[49.53,-1.866],'bretteville':[49.653,-1.523],'martinvast':[49.598,-1.67],'tollevast':[49.583,-1.632],'sideville':[49.596,-1.695],'brix':[49.546,-1.58],'siouville hague':[49.56,-1.84],'saint sauveur le vicomte':[49.387,-1.531],'surtainville':[49.457,-1.817],'barneville carteret':[49.383,-1.76],'portbail':[49.335,-1.695],'fermanville':[49.684,-1.459],'gatteville le phare':[49.687,-1.289]};
const CP={'50100':[49.638,-1.619],'50130':[49.626,-1.652],'50120':[49.646,-1.666],'50110':[49.6355,-1.5745],'50470':[49.606,-1.585],'50460':[49.665,-1.7]};
SECT.forEach(s=>{const k=nk(s.nom);if(!COORDS[k])COORDS[k]=s.centre});
function basePoint(a){
  if(a.lat&&a.lng)return[+a.lat,+a.lng];
  const cp=String(a.cp||'').match(/50\d{3}/)||String((a.titre||'')+' '+(a.id||'')).match(/\b50\d{3}\b/);
  if(cp&&CP[cp[0]])return CP[cp[0]];
  const q=nk(a.quartier),k=nk(a.commune);
  if(q&&COORDS[q])return COORDS[q];if(COORDS[k])return COORDS[k];
  const f=Object.keys(COORDS).find(x=>k&&(k.includes(x)||x.includes(k)));
  return f?COORDS[f]:COORDS.cherbourg;
}
function coordsOf(a,i){
  if(a.lat&&a.lng)return[+a.lat,+a.lng];
  const c=basePoint(a),h=[...String(a.id||i)].reduce((s,ch)=>(s*31+ch.charCodeAt(0))>>>0,7),ang=(h%360)*Math.PI/180,r=.004+((h>>>9)%6)*.0016;
  return[c[0]+r*Math.sin(ang),c[1]+r*1.5*Math.cos(ang)];
}
function km(a,b){const R=6371,r=Math.PI/180,dl=(b[0]-a[0])*r,dg=(b[1]-a[1])*r,h=Math.sin(dl/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dg/2)**2;return 2*R*Math.asin(Math.sqrt(h))}

/* ================= cartes de biens ================= */
const DPE={A:'#009c6d',B:'#52b153',C:'#a5cc4f',D:'#e3c81c',E:'#f0b33b',F:'#eb8235',G:'#d7221f'};
const ficheUrl=a=>U('/annonce/')+'?id='+encodeURIComponent(a.id);
const m2Of=a=>a.prix&&a.surface&&!a.sold?pm2(a.prix/a.surface):'';
const TAGL_FR={dispo:'Disponibles',jardin:'Jardin',garage:'Garage',mer:'Proche mer',pp:'Plain-pied',invest:'Investissement','3ch':'3 ch. et +'};
const TAGL=EN?{dispo:'Available',jardin:'Garden',garage:'Garage',mer:'Near the sea',pp:'Single-storey',invest:'Investment','3ch':'3+ bedrooms'}:TAGL_FR;
const FAVL=T('Favoris','Favourites');
function card(a,i=0){
  const on=favs.has(String(a.id)),p2=!a.nophoto&&a.photos[1]?` data-p2="${esc(a.photos[1])}"`:'';
  const ft=EN?(a.surface?`<span title="${fr(a.surface)} m²">${ico('area')} ${sqft(a.surface)}</span>`:'')+(a.chambres?`<span>${ico('bed')} ${a.chambres} bed</span>`:a.pieces?`<span>${ico('door')} ${pl(a.pieces,'room','rooms')}</span>`:'')+(a.dpe?`<span style="margin-left:auto" title="Energy rating ${esc(a.dpe)}"><span class="dpe-m" style="background:${DPE[a.dpe]||'#999'}">${esc(a.dpe)}</span></span>`:'')
    :(a.surface?`<span>${ico('area')} ${fr(a.surface)} m²</span>`:'')+(a.pieces?`<span>${ico('door')} ${a.pieces} p.</span>`:'')+(a.chambres?`<span>${ico('bed')} ${a.chambres} ch.</span>`:'')+(a.dpe?`<span style="margin-left:auto" title="Classe énergie ${esc(a.dpe)}"><span class="dpe-m" style="background:${DPE[a.dpe]||'#999'}">${esc(a.dpe)}</span></span>`:'');
  return `<article class="pc reveal${a.sold?' is-sold':''}" data-id="${esc(a.id)}" style="--d:${(i%3)*.07}s">
<div class="im"${p2}><img src="${esc(a.photos[0])}" alt="" loading="lazy" decoding="async" width="640" height="480">${a.badge?`<span class="badge ${a.badge[0]}">${esc(a.badge[1])}</span>`:''}${!a.nophoto&&a.photos.length>1?`<span class="cnt">${a.photos.length} photos</span>`:''}</div>
<button class="heart${on?' on':''}" type="button" data-heart="${esc(a.id)}" aria-pressed="${on}" aria-label="${T('Favori','Favourite')} : ${esc(a.t)}">${ico('heart')}</button>
<div class="bd"><div class="pr">${a.sold?esc(a.soldLabel):eur(a.prix)}${!a.sold&&gbp(a.prix)?`<small class="gbp">≈ ${gbp(a.prix)}</small>`:m2Of(a)?`<small>${m2Of(a)}</small>`:''}</div><h3><a href="${ficheUrl(a)}">${esc(a.t)}</a></h3><div class="mt">${ico('pin')} ${esc(a.lieu)}</div><div class="ft">${ft}</div></div></article>`;
}
/* 2e photo au survol, chargée à la demande */
document.addEventListener('mouseover',e=>{const pc=e.target.closest&&e.target.closest('.pc');if(!pc)return;const im=$('.im[data-p2]',pc);if(!im||im._p2)return;im._p2=1;
  const i=new Image();i.className='p2';i.alt='';i.decoding='async';i.onload=()=>i.classList.add('ready');i.src=im.dataset.p2;im.insertBefore(i,im.children[1]||null)},{passive:true});

/* blocs d'annonces (accueil, communes, conseiller…) */
$$('[data-annonces]').forEach(async el=>{
  const mode=el.dataset.annonces,n=+el.dataset.limit||6,list=await fetchAnnonces();
  let l;
  if(mode==='commune'){const s={communes:(el.dataset.communes||'').split('|').filter(Boolean),quartiers:(el.dataset.quartiers||'').split('|').filter(Boolean)};l=list.filter(a=>sectMatch(a,s)).sort((a,b)=>a.sold-b.sold)}
  else l=mode==='vendus'?list.filter(a=>a.sold):mode==='invest'?list.filter(a=>a.tags.includes('invest')):mode==='dispo'?list.filter(a=>!a.sold):list;
  l=l.slice(0,n);
  if(!l.length){
    if(mode==='commune'){el.innerHTML=`<div class="empty"><b>${T('Aucun bien','No properties')} ${esc(el.dataset.lieu||T('dans ce secteur','in this area'))} ${T('en ce moment','right now')}.</b><br>${T("Les biens partent souvent avant d'être publiés : créez une alerte, je vous préviens en priorité.","Properties often sell before they are even advertised: set up an alert and you will hear first.")}<div class="acts"><button class="btn" type="button" data-wizard="acheter" data-ville="${esc(el.dataset.ville||'')}">${ico('bell')} ${T('Créer une alerte','Set up an alert')}</button><a class="btn ghost" href="${U('/recherche-sur-mesure/')}">${T('Recherche sur mesure','Property search service')}</a></div></div>`;return}
    const s=el.closest('[data-hide-empty]');if(s)s.hidden=true;else el.innerHTML=`<div class="empty">${T('Aucun bien pour le moment. Revenez bientôt ou créez une alerte.','No properties at the moment. Come back soon or set up an alert.')}</div>`;return}
  el.innerHTML=l.map(card).join('');observe(el);
});
/* nombre de biens par commune (cartes de communes) */
const towns=$$('.town[data-communes]');
if(towns.length)fetchAnnonces().then(list=>towns.forEach(t=>{const s={communes:t.dataset.communes.split('|').filter(Boolean),quartiers:(t.dataset.quartiers||'').split('|').filter(Boolean)};const n=list.filter(a=>!a.sold&&sectMatch(a,s)).length;const c=$('[data-town-count]',t);if(c)c.innerHTML=n?(EN?`<b>${n}</b> for sale`:`<b>${n}</b> bien${n>1?'s':''} en vente`):''}));
$$('[data-rail-prev],[data-rail-next]').forEach(b=>b.addEventListener('click',()=>{const r=$(b.dataset.railPrev||b.dataset.railNext);if(r)r.scrollBy({left:(b.dataset.railNext?1:-1)*Math.min(r.clientWidth*.85,760),behavior:REDUCE?'auto':'smooth'})}));

/* ================= recherche intelligente ================= */
let PLACES=null;
function places(list){
  if(PLACES)return PLACES;
  const m=new Map(),PM=CONF.prixM2||{};
  const add=(label,test,x={})=>{const k=nk(label);if(k.length<3||m.has(k))return;m.set(k,{label,k,test,...x})};
  const one=name=>{const k=nk(name);return a=>nk(a.commune)===k||nk(a.quartier).includes(k)};
  SECT.forEach(s=>{const t=a=>sectMatch(a,s),x={url:'/secteurs/'+s.slug+'/',prix:s.prix,sect:s};add(s.nom,t,x);if(!/ et /.test(s.court))add(s.court,t,x)});
  const sv=SECT.find(s=>s.slug==='saint-vaast-la-hougue');
  if(sv){const x={url:'/secteurs/'+sv.slug+'/',prix:sv.prix,sect:sv};['Val de Saire','Saint-Vaast','St Vaast'].forEach(l=>add(l,a=>sectMatch(a,sv),x));const st=m.get('st vaast');if(st)st.label='Saint-Vaast'}
  const bc=SECT.find(s=>s.slug==='barneville-carteret');if(bc)['Barneville','Carteret'].forEach(l=>add(l,a=>sectMatch(a,bc),{url:'/secteurs/'+bc.slug+'/',prix:bc.prix,sect:bc}));
  SECT.forEach(s=>s.communes.forEach(c=>add(c,one(c),{prix:PM[c]?c:s.prix,parent:s})));
  Object.keys(PM).forEach(c=>add(c,one(c),{prix:c}));
  list.forEach(a=>{if(a.commune)add(a.commune,one(a.commune));if(a.quartier)add(a.quartier,one(a.quartier))});
  [...m.values()].forEach(p=>{const s=p.k.replace(/^(la|le|les) /,'');if(s!==p.k&&s.length>=4&&!m.has(s))m.set(s,{...p,k:s})});
  return PLACES=[...m.values()].sort((a,b)=>b.k.length-a.k.length);
}
const STOP=new Set(('a au aux avec de des du d en et la le les l ou pour sur un une dans je j cherche recherche rechercher acheter achat vendre vente bien biens beau belle grand grande grands petit petite moins plus max maximum min minimum budget prix euros eur environ entre jusqu proche pres secteur commune ville quartier cotentin nord manche ma mon mes avec sans tres '
  +'an the with near for looking look want buy buying sale property properties around about close from and or my our we im need would like some any home homes in on at of to is are normandy france french uk england please which that this have has price prices euro gbp pound pounds less than more up under over below above between least cheap nice big small large lovely beautiful old new modern character area town village').split(' '));
function parseQuery(q,list){
  const c={type:'',max:0,min:0,surf:0,ch:0,pieces:0,tags:[],lieux:[],ref:'',cp:'',text:[]};
  const raw=String(q||'');
  const rm=raw.match(/\b(io[\s-]?\d{2,4}|[a-z]\d{5,6})\b/i);
  let s=' '+raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')+' ';
  if(rm){c.ref=rm[1].toUpperCase().replace(/^IO[\s-]?/,'IO-');s=s.replace(rm[1].toLowerCase(),' ')}
  s=s.replace(/m²/g,'m2').replace(/[’'"«»()]/g,' ').replace(/(\d)[\s\u202f\u00a0.,](?=\d{3}(?!\d))/g,'$1').replace(/£\s?(\d+(?:[.,]\d+)?)\s?(k|m)?/g,(m,n,k)=>' '+n+(k||'')+' gbp ').replace(/€/g,' eur ').replace(/-/g,' ').replace(/[;:!?/]+/g,' ').replace(/,(?!\d)/g,' ').replace(/\s+/g,' ');
  const take=(re,fn)=>{s=s.replace(re,(...m)=>{fn(...m);return ' '})};
  take(/\b(50\d{3})\b/g,(m,n)=>{c.cp=n});
  take(/\b(\d{3,5}) ?(?:sq ?ft|sqft|square f(?:ee|oo)t|ft2)\b/g,(m,n)=>{c.surf=Math.max(c.surf,Math.round(n/10.7639))});
  take(/\b(\d{2,4}) ?(?:m2|m|sq ?m|sqm|square met(?:re|er)s?|metres? carres?)\b/g,(m,n)=>{c.surf=Math.max(c.surf,+n)});
  take(/\b(\d{1,2}) ?(?:ch|chb|chbr|chambres?|beds?|bedrooms?|bedroomed|br|bdrms?)\b/g,(m,n)=>{c.ch=Math.max(c.ch,+n)});
  take(/\b[tf]([1-9])\b/g,(m,n)=>{c.pieces=Math.max(c.pieces,+n)});
  take(/\b(\d{1,2}) ?(?:p|pieces?|rooms?)\b/g,(m,n)=>{c.pieces=Math.max(c.pieces,+n)});
  const R=GBP||.85,GB=/gbp|pound/,MINP=/^(min|plus|a partir|des|>|over|above|more than|from|at least|starting)/;
  const money=(n,suf)=>{let v=parseFloat(n.replace(',','.'));suf=(suf||'').replace(/\s/g,'');if(/^k/.test(suf))v*=1000;else if(/^m/.test(suf))v*=1e6;else if(v<1000)v*=1000;return v};
  s=s.replace(/\b(?:entre|de|between|from)\s+(\d+(?:[.,]\d+)?)\s?(k|m|keur|meur)?\s?(eur\w*|gbp|pounds?)?\s+(?:et|a|and|to)\s+(\d+(?:[.,]\d+)?)\s?(k|m|keur|meur|millions?)?\s?(eur\w*|gbp|pounds?)?\b/g,(m,a,sa,ca,b2,sb,cb)=>{let x=money(a,sa||sb),y=money(b2,sb);const g=GB.test((ca||'')+(cb||''));if(g){x/=R;y/=R}if(x>=10000&&y>=x){c.min=Math.round(x);c.max=Math.round(y);if(g)c.cur='gbp';return ' '}return m});
  s=s.replace(/(\b(?:max(?:imum)?|moins de|jusqu a|budget|sous|min(?:imum)?|plus de|a partir de|des|under|below|less than|up to|no more than|cheaper than|over|above|more than|from|at least|starting at|starting from)\s+|[<>]\s*)?\b(\d+(?:[.,]\d+)?)\s?(k\s?eur|keur|k\s?gbp|k|m\s?eur|meur|m\s?gbp|millions?|m|eur|euros?|gbp|pounds?)?\b/g,(m,pre,n,suf)=>{
    let v=parseFloat(n.replace(',','.'));suf=(suf||'').replace(/\s/g,'');pre=(pre||'').trim();
    if(/^k/.test(suf))v*=1000;else if(/^m/.test(suf))v*=1e6;
    else if(!suf&&v<1000){if(pre&&v>=50&&!MINP.test(pre))v*=1000;else return m}
    if(GB.test(suf)){v/=R;c.cur='gbp'}
    if(v<10000)return m;
    if(MINP.test(pre))c.min=Math.round(v);else c.max=Math.round(v);
    return ' ';
  });
  if(/\bbungalows?\b/.test(s))c.tags.push('pp');
  const TY=[['Immeuble',/\b(immeubles?|blocks? of (?:flats|apartments)|apartment buildings?|investment buildings?|buildings?(?! (?:plots?|land)))\b/g],['Maison',/\b(maisons?|pavillons?|villas?|longeres?|proprietes?|fermettes?|corps de ferme|houses?|cottages?|farmhouses?|bungalows?|barns?|town ?houses?|chalets?)\b/g],['Appartement',/\b(appartements?|apparts?|studios?|duplex|lofts?|flats?|apartments?|penthouses?)\b/g],['Terrain',/\b(terrains?|parcelles?|building plots?|plots?|building land|land)\b/g]];
  const found=[];TY.forEach(([t,re])=>{if(re.test(s)){found.push(t);s=s.replace(re,' ')}});
  if(found.includes('Maison')&&found.includes('Terrain')){c.type='Maison';c.tags.push('jardin')}else c.type=found[0]||'';
  const TG=[['jardin',/\b(jardins?|exterieurs?|gardens?|outdoor space|yard|grounds)\b/g],['garage',/\b(garages?|parkings?|stationnements?|box|driveway|carport)\b/g],['mer',/\b(vue (sur (la )?)?mer|bord de mer|front de mer|mer|plages?|ocean|sea views?|seaside|by the sea|near the sea|close to the sea|beach(?:es)?|coast(?:al)?|sea)\b/g],['pp',/\b(plain ?pieds?|single storey|single story|one level)\b/g],['invest',/\b(invest\w*|rapport|locatifs?|rentab\w*|buy to let|rental|yield)\b/g],['dispo',/\b(disponibles?|dispo|available)\b/g]];
  TG.forEach(([t,re])=>{if(re.test(s)){if(!c.tags.includes(t))c.tags.push(t);s=s.replace(re,' ')}});
  s=' '+s.replace(/\s+/g,' ').trim()+' ';
  for(const p of places(list||[])){const k=' '+p.k+' ';if(s.includes(k)){if(!c.lieux.some(x=>x.label===p.label||(x.sect&&x.sect===p.sect)))c.lieux.push(p);s=s.replace(k,' ')}}
  c.text=s.split(' ').filter(w=>w.length>=3&&!STOP.has(w)&&!/^\d+$/.test(w));
  if(c.type||c.lieux.length||c.max||c.min||c.surf||c.ch||c.pieces||c.tags.length||c.ref||c.cp)c.text=[];
  return c;
}
function critChips(c,forceFr){  // forceFr : libellés français pour les messages envoyés au CRM
  const E=EN&&!forceFr,t=(f,e)=>E?e:f,nf=v=>Math.round(v).toLocaleString(E?'en-GB':'fr-FR'),m=v=>E?(c.cur==='gbp'&&GBP?'£'+nf(Math.round(v*GBP/1000)*1000):'€'+nf(v)):nf(v)+' €';
  const o=[];if(c.type)o.push(E?typeLabel(c.type):c.type);c.lieux.forEach(p=>o.push(p.label));if(c.cp)o.push(c.cp);
  if(c.min&&c.max)o.push(t(`${nf(c.min)} à ${nf(c.max)} €`,`${m(c.min)} to ${m(c.max)}`));else if(c.max)o.push(t(`Jusqu'à ${m(c.max)}`,`Up to ${m(c.max)}`));else if(c.min)o.push(t(`À partir de ${m(c.min)}`,`From ${m(c.min)}`));
  if(c.surf)o.push(t(`${c.surf} m² et +`,`${c.surf} m²+`));if(c.ch)o.push(t(`${c.ch} ch. et +`,`${c.ch}+ bed`));if(c.pieces)o.push(t(`${c.pieces} pièces et +`,`${c.pieces}+ rooms`));
  c.tags.forEach(x=>o.push((E?TAGL:TAGL_FR)[x]||x));if(c.ref)o.push(t('Réf. ','Ref. ')+c.ref);if(c.favs)o.push(t('Favoris','Favourites'));c.text.forEach(w=>o.push(E?'“'+w+'”':'« '+w+' »'));
  return o;
}
function matchA(a,c){
  if(c.ref&&![a.ref,a.refReseau,a.id].some(x=>String(x||'').toUpperCase()===c.ref))return false;
  if(c.type&&a.type!==c.type)return false;
  if(c.max&&a.prix&&a.prix>c.max)return false;
  if(c.min&&a.prix&&a.prix<c.min)return false;
  if(c.surf&&(!a.surface||a.surface<c.surf))return false;
  if(c.ch&&a.chambres<c.ch)return false;
  if(c.pieces&&a.pieces<c.pieces)return false;
  if(c.cp&&String(a.cp||'')!==c.cp)return false;
  if(c.lieux.length&&!c.lieux.some(p=>p.test(a)))return false;
  if(c.tags.some(t=>t==='dispo'?a.sold:!a.tags.includes(t)))return false;
  if(c.favs&&!favs.has(String(a.id)))return false;
  if(c.text.length&&!c.text.every(w=>a._txt.includes(w)))return false;
  return true;
}
const QUICK=EN?[['House with a garden near Cherbourg','house garden Cherbourg'],['Apartment in Cherbourg','apartment Cherbourg'],['Near the sea','house near the sea'],['Buy-to-let investment','investment'],['Single-storey house','single storey house'],['Under €200,000','under 200000']]
  :[['Maison avec jardin à Cherbourg','maison jardin Cherbourg'],['Appartement T2 ou T3 à Cherbourg','appartement Cherbourg'],['Proche de la mer','maison proche mer'],['Investissement locatif','investissement'],['Maison de plain-pied','maison plain-pied'],['Moins de 200 000 €','moins de 200 000']];
function smartSearch(form){
  const input=$('input[type=search]',form),box=$('.sug',form),clr=$('.x',form),btn=$('.qs-bar .btn',form),page=form.dataset.qs;
  if(!input||form._qs)return;form._qs=1;
  let mode=page==='acheter'?'acheter':(($('.qs-tabs .on',form)||{}).dataset||{}).mode||'vendre',items=[],idx=-1,list=[];
  const uid='sug'+Math.random().toString(36).slice(2,7);box.id=uid;
  input.setAttribute('role','combobox');input.setAttribute('aria-controls',uid);input.setAttribute('aria-expanded','false');
  fetchAnnonces().then(l=>{list=l;places(l)});
  const PH=EN?{vendre:'Town of your property, e.g. Tourlaville',acheter:'e.g. house with garden Tourlaville'}:{vendre:'Commune du bien, ex. Tourlaville',acheter:'Ex. maison jardin Tourlaville'};
  $$('.qs-tabs button',form).forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.mode;$$('.qs-tabs button',form).forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-selected',String(x===b))});
    input.placeholder=PH[mode];if(btn)btn.textContent=mode==='vendre'?T('Estimer','Value it'):T('Rechercher','Search');form.action=U(mode==='vendre'?'/estimation/':'/acheter/');
    $$('[data-help]',form).forEach(h=>h.hidden=h.dataset.help!==mode);chips();input.focus();build()}));
  const hl=(label,q)=>{const L=esc(label);if(!q)return L;const i=label.toLowerCase().indexOf(q.toLowerCase());return i<0?L:esc(label.slice(0,i))+'<mark>'+esc(label.slice(i,i+q.length))+'</mark>'+esc(label.slice(i+q.length))};
  const countOf=p=>list.filter(a=>!a.sold&&p.test(a)).length;
  function build(){
    const q=input.value.trim(),k=nk(q),P=places(list),g=[];
    if(clr)clr.hidden=!q;
    if(mode==='vendre'){
      const pm=CONF.prixM2||{};
      let ps=k?P.filter(p=>p.prix&&(p.k.startsWith(k)||p.k.includes(' '+k))):SECT.map(s=>P.find(p=>p.sect===s&&p.label===s.nom)).filter(Boolean);
      const seen=new Set();ps=ps.filter(p=>!seen.has(p.label)&&seen.add(p.label)).slice(0,8);
      g.push({t:k?T('Communes','Towns'):T('Communes fréquentes','Popular towns'),items:ps.map(p=>({icon:'pin',label:hl(p.label,q),sub:pm[p.prix]?T('Prix moyen indicatif : ','Average guide price: ')+pm2(pm[p.prix]):T('Estimation gratuite','Free valuation'),act:()=>goEstim(p)}))});
    }else{
      if(!k){g.push({t:T('Recherches rapides','Quick searches'),items:QUICK.map(([l,v])=>({icon:'search',label:esc(l),act:()=>{input.value=v;submit()}}))});
        g.push({t:T('Communes','Towns'),items:SECT.slice(0,6).map(s=>{const p=P.find(x=>x.sect===s&&x.label===s.nom);const n=p?countOf(p):0;return{icon:'pin',label:esc(s.nom),sub:n?T(`${n} bien${n>1?'s':''} en vente`,`${n} for sale`):T('Voir la commune','See the area'),act:()=>{input.value=s.court.includes(' et ')?s.nom:s.court;submit()}}})})}
      else{
        const c=parseQuery(q,list),r=list.filter(a=>matchA(a,c));
        g.push({t:T('Recherche','Search'),items:[{icon:'search',label:T(`Rechercher « ${esc(q)} »`,`Search “${esc(q)}”`),sub:r.length?T(`${r.length} bien${r.length>1?'s':''} correspond${r.length>1?'ent':''}`,`${pl(r.length,'property matches','properties match')}`):T('Aucun bien pour l\'instant : créez une alerte','No match yet: set up an alert'),act:submit}]});
        const words=q.split(/\s+/),tails=[3,2,1].map(n=>words.slice(-n).join(' ')).filter((t,i,a)=>t&&a.indexOf(t)===i);
        let comp=[];for(const t of tails){const tk=nk(t);if(tk.length<2)continue;comp=P.filter(p=>p.k.startsWith(tk)&&p.k!==tk);if(comp.length){const seen=new Set();comp=comp.filter(p=>!seen.has(p.label)&&seen.add(p.label)).slice(0,4).map(p=>({icon:'pin',label:hl(p.label,t),sub:(n=>n?T(`${n} bien${n>1?'s':''} en vente`,`${n} for sale`):T('Commune','Town'))(countOf(p)),act:()=>{input.value=(q.slice(0,q.length-t.length)+p.label).trim()+' ';input.focus();build()}}));break}}
        if(comp.length)g.push({t:T('Communes','Towns'),items:comp});
        const refs=r.slice(0,3);if(refs.length&&(c.ref||c.lieux.length||c.type))g.push({t:T('Biens','Properties'),items:refs.map(a=>({img:a.photos[0],label:esc(a.t),sub:`${a.sold?a.soldLabel:eur(a.prix)} · ${a.lieu}`,act:()=>{location.href=ficheUrl(a)}}))});
      }
    }
    items=[];let h='';
    g.forEach(x=>{if(!x.items.length)return;h+=`<h6>${x.t}</h6>`;x.items.forEach(it=>{const i=items.push(it)-1;h+=`<div role="option" id="${uid}-${i}" aria-selected="false" data-i="${i}"><span class="si"${it.img?` style="background-image:url('${esc(it.img)}')"`:''}>${it.img?'':ico(it.icon)}</span><span><b>${it.label}</b>${it.sub?`<small>${esc(it.sub)}</small>`:''}</span></div>`})});
    box.innerHTML=h;idx=-1;open(document.activeElement===input&&items.length>0);
  }
  function open(o){box.hidden=!o;input.setAttribute('aria-expanded',String(o));if(!o)input.removeAttribute('aria-activedescendant')}
  function sel(){$$('[role=option]',box).forEach((o,i)=>o.setAttribute('aria-selected',String(i===idx)));const o=$(`#${uid}-${idx}`);if(o){input.setAttribute('aria-activedescendant',o.id);o.scrollIntoView({block:'nearest'})}}
  function choose(i){const it=items[i];if(!it)return;open(false);it.act()}
  function goEstim(p){location.href=U('/estimation/')+'?ville='+encodeURIComponent(p?(p.prix||p.label):input.value.trim())}
  function chips(){const out=$('.qs-chips',form);if(!out)return;if(mode!=='acheter'||page==='acheter'){out.innerHTML='';return}const c=parseQuery(input.value,list);out.innerHTML=critChips(c).map(x=>`<span>${esc(x)}</span>`).join('')}
  function submit(){
    open(false);const q=input.value.trim();
    if(page==='acheter'){form.dispatchEvent(new CustomEvent('qs:apply'));if(matchMedia('(hover:none)').matches)input.blur();return}
    if(mode==='vendre'){const k=nk(q),P=places(list);goEstim(k?P.find(p=>p.prix&&p.k===k)||P.find(p=>p.prix&&p.k.startsWith(k)):null);return}
    location.href=U('/acheter/')+(q?'?q='+encodeURIComponent(q):'');
  }
  let t=null;
  input.addEventListener('input',()=>{chips();clearTimeout(t);t=setTimeout(()=>{build();if(page==='acheter')form.dispatchEvent(new CustomEvent('qs:input'))},120)});
  input.addEventListener('focus',build);
  input.addEventListener('blur',()=>setTimeout(()=>open(false),160));
  input.addEventListener('keydown',e=>{
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(box.hidden){build();return}e.preventDefault();idx=(idx+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;sel()}
    else if(e.key==='Enter'&&!box.hidden&&idx>=0){e.preventDefault();choose(idx)}
    else if(e.key==='Escape'&&!box.hidden){e.preventDefault();open(false)}
  });
  box.addEventListener('mousedown',e=>e.preventDefault());
  box.addEventListener('click',e=>{const o=e.target.closest('[role=option]');if(o)choose(+o.dataset.i);else open(false)});
  document.addEventListener('pointerdown',e=>{if(!box.hidden&&!form.contains(e.target))open(false)});
  if(clr)clr.addEventListener('click',()=>{input.value='';chips();input.focus();build();if(page==='acheter')form.dispatchEvent(new CustomEvent('qs:apply'))});
  form.addEventListener('submit',e=>{e.preventDefault();submit()});
  form.qs={parse:()=>parseQuery(input.value,list)};
}
$$('form[data-qs]').forEach(smartSearch);

/* ================= cartes Leaflet (fonds Esri, contours IGN) ================= */
const kPrice=a=>!a.prix?'—':EN?(a.prix>=1e6?'€'+(a.prix/1e6).toFixed(1)+'M':'€'+Math.round(a.prix/1000)+'k'):a.prix>=1e6?(a.prix/1e6).toFixed(1).replace('.',',')+' M€':Math.round(a.prix/1000)+' k€';
const ESRI=n=>`https://server.arcgisonline.com/ArcGIS/rest/services/${n}/MapServer/tile/{z}/{y}/{x}`;
const TILES={
  plan:()=>window.L.tileLayer(ESRI('World_Topo_Map'),{attribution:T('Fond','Map')+' © Esri, OpenStreetMap, IGN',maxZoom:19}),
  sat:()=>window.L.layerGroup([window.L.tileLayer(ESRI('World_Imagery'),{attribution:T('Imagerie','Imagery')+' © Esri, Maxar, IGN',maxZoom:19}),window.L.tileLayer(ESRI('Reference/World_Boundaries_and_Places'),{maxZoom:19})])
};
const ZONE_BOUNDS=[[49.30,-1.96],[49.73,-1.22]];
const GEO=()=>GEO.p||(GEO.p=fetch('/assets/data/cotentin-communes.geojson').then(r=>r.ok?r.json():null).catch(()=>null));
const PM=(()=>{const o={};Object.entries(CONF.prixM2||{}).forEach(([k,v])=>o[nk(k)]=v);return o})();
const pmVals=Object.values(PM),pmLo=Math.min(...pmVals),pmHi=Math.max(...pmVals);
function pmColor(v){const t=pmHi>pmLo?(v-pmLo)/(pmHi-pmLo):.5,a=[240,233,222],b=[122,78,52];return `rgb(${a.map((x,i)=>Math.round(x+(b[i]-x)*t)).join(',')})`}
function communesLayer(L,gj,o={}){
  const count={};(o.list||[]).forEach(a=>{const k=nk(a.commune);count[k]=(count[k]||0)+1});
  const st=f=>{const v=PM[nk(f.properties.nom)];return{color:'#9A694E',weight:o.mini?.6:.8,opacity:o.mini?.4:.5,fillColor:o.prix&&v?pmColor(v):'#9A694E',fillOpacity:o.prix&&v?.55:(count[nk(f.properties.nom)]?.10:.03)}};
  const lay=L.geoJSON(gj,{style:st,interactive:!o.mini,onEachFeature:(f,l)=>{if(o.mini)return;
    const n=f.properties.nom,v=PM[nk(n)],c=count[nk(n)]||0;
    l.bindTooltip(`<b>${esc(n)}</b>${v?`<span>${pm2(v)} (${T('indicatif','guide')})</span>`:''}${c?`<span>${EN?pl(c,'property','properties'):c+' bien'+(c>1?'s':'')}</span>`:''}`,{sticky:true,className:'com-tip',direction:'top',offset:[0,-8]});
    l.on('mouseover',()=>l.setStyle({weight:2.5,opacity:1,fillOpacity:Math.max(.18,st(f).fillOpacity)}));l.on('mouseout',()=>lay.resetStyle(l));
    l.on('click',e=>{if(e.originalEvent&&e.originalEvent.target.closest('.mpin'))return;l._map.fitBounds(l.getBounds(),{padding:[40,40],maxZoom:13})})}});
  lay.setPrix=on=>{o.prix=on;lay.setStyle(st)};
  return lay;
}
function pinHtml(a,id){const cls=a.sold?'s':a.ex?'x':'a';return `<span class="mpin ${cls}" data-pin="${esc(id)}">${a.sold?a.soldLabel:kPrice(a)}</span>`}
function popHtml(a){
  const ft=(EN?[a.surface?area(a.surface):'',a.chambres?a.chambres+' bed':'']:[a.surface?a.surface+' m²':'',a.pieces?a.pieces+' pièces':'',a.chambres?a.chambres+' ch.':'']).filter(Boolean).join(' · ');
  return `<div class="mpop"><div class="ph" style="background-image:url('${esc(a.photos[0]||'')}')">${a.badge?`<span class="badge ${a.badge[0]}">${esc(a.badge[1])}</span>`:''}</div>
  <div class="bd"><div class="pr">${a.sold?esc(a.soldLabel):eur(a.prix)}${!a.sold&&gbp(a.prix)?`<small>≈ ${gbp(a.prix)}</small>`:m2Of(a)?`<small>${m2Of(a)}</small>`:''}</div><b>${esc(a.t)}</b><div class="mt">${esc(a.lieu)}${ft?' · '+esc(ft):''}</div>
  <div class="ac"><a class="btn sm" href="${ficheUrl(a)}">${T('Voir le bien','View property')}</a>${a.sold?'':`<a class="btn ghost sm" href="${ficheUrl(a)}#visiter">${T('Visiter','Book a viewing')}</a>`}</div></div></div>`;
}
const clusterGroup=L=>L.markerClusterGroup?L.markerClusterGroup({showCoverageOnHover:false,maxClusterRadius:42,spiderfyOnMaxZoom:true,spiderfyDistanceMultiplier:1.6,
  iconCreateFunction:c=>L.divIcon({className:'',iconSize:[0,0],html:`<span class="mclu">${c.getChildCount()}<small>${T('biens','homes')}</small></span>`})}):L.layerGroup();
const pinIcon=(L,a,id)=>L.divIcon({className:'',iconSize:[0,0],html:pinHtml(a,id)});

/* ================= page Acheter : recherche + liste + carte ================= */
const app=$('#search-app');
if(app)(async()=>{
  if(params.get('bien')){location.replace(U('/annonce/')+'?id='+encodeURIComponent(params.get('bien')));return}
  const list=await fetchAnnonces();
  const el={form:$('form[data-qs]',app),q:$('#f-q'),type:$('#f-type'),max:$('#f-max'),sort:$('#f-sort'),chips:$('#f-chips'),favs:$('#f-favs'),more:$('#f-more'),count:$('#r-count'),title:$('#r-title'),grid:$('#r-grid'),maptg:$('#f-maptg'),results:$('.results',app),mapbox:$('.mapbox',app),toggle:$('#map-toggle'),alert:$('#alerte')};
  const panel={min:0,surf:0,ch:0};
  const setMax=v=>{v=num(v);if(v&&![...el.max.options].some(o=>+o.value===v))el.max.add(new Option(eur(v),v));el.max.value=v?String(v):''};
  if(params.get('q'))el.q.value=params.get('q');
  if(params.get('type'))el.type.value=params.get('type');
  if(params.get('max'))setMax(params.get('max'));
  panel.min=num(params.get('min'));panel.surf=num(params.get('surf'));panel.ch=num(params.get('ch'));
  if(params.get('favs'))el.favs.classList.add('on');
  (params.get('tags')||params.get('tag')||'').split(',').filter(Boolean).forEach(t=>{const b=$(`[data-tag="${CSS.escape(t)}"]`,el.chips);if(b)b.classList.add('on')});
  if(params.get('tri'))el.sort.value=params.get('tri');
  if(localStorage.getItem('io_nomap')==='1'){el.results.classList.add('nomap');el.maptg.setAttribute('aria-pressed','false')}
  let map=null,group=null,markers={};
  function crit(){
    const c=parseQuery(el.q.value,list);
    if(el.type.value)c.type=el.type.value;
    const mx=num(el.max.value);if(mx)c.max=c.max?Math.min(c.max,mx):mx;
    if(panel.min)c.min=Math.max(c.min,panel.min);if(panel.surf)c.surf=Math.max(c.surf,panel.surf);if(panel.ch)c.ch=Math.max(c.ch,panel.ch);
    $$('.on[data-tag]',el.chips).forEach(b=>{if(!c.tags.includes(b.dataset.tag))c.tags.push(b.dataset.tag)});
    c.favs=el.favs.classList.contains('on');
    if(c.type||c.lieux.length||c.max||c.min||c.surf||c.ch||c.pieces||c.tags.length||c.ref||c.cp||c.favs)c.text=[];
    return c;
  }
  function rows(c){
    const s=el.sort.value,r=list.filter(a=>matchA(a,c));
    r.sort((a,b)=>(a.sold-b.sold)||(s==='asc'?a.prix-b.prix:s==='desc'?b.prix-a.prix:s==='m2'?(a.prix/(a.surface||1))-(b.prix/(b.surface||1)):s==='surf'?b.surface-a.surface:String(b.datePublication||'').localeCompare(String(a.datePublication||''))));
    return r;
  }
  function hl(id,on){const c=$(`.pc[data-id="${CSS.escape(String(id))}"]`,el.grid);if(c)c.classList.toggle('hl',!!on);const p=$(`[data-pin="${CSS.escape(String(id))}"]`);if(p)p.classList.toggle('hl',!!on);const m=markers[id];if(m)m.setZIndexOffset(on?1000:0)}
  function draw(fit=true){
    const c=crit(),r=rows(c),ch=critChips(c);
    const nd=r.filter(a=>!a.sold).length,ns=r.length-nd;el.count.textContent=(r.length?(EN?`${nd} available${ns?`, ${ns} sold or sale agreed`:''}`:`${nd} disponible${nd>1?'s':''}${ns?`, ${ns} vendu${ns>1?'s':''} ou sous compromis`:''}`):T('0 bien','0 properties'))+(ch.length?' · '+ch.join(' · '):'');
    const lx=c.lieux.map(p=>p.label);el.title.textContent=lx.length?T('Biens à vendre : ','Properties for sale: ')+lx.join(', '):c.favs?T('Mes biens favoris','My favourite properties'):T('Biens à vendre dans le Cotentin','Properties for sale in the Cotentin');
    el.grid.innerHTML=r.length?r.map(card).join(''):`<div class="empty"><b>${T("Aucun bien ne correspond pour l'instant.",'No property matches yet.')}</b><br>${T("Élargissez vos critères, ou laissez-moi chercher pour vous : je vous préviens dès qu'un bien correspond, souvent avant sa mise en ligne.","Widen your criteria, or let me search for you: I will tell you as soon as a property matches, often before it goes online.")}<div class="acts"><button class="btn ghost" type="button" data-reset>${T('Effacer les filtres','Clear filters')}</button><a class="btn" href="#alerte">${ico('bell')} ${T('Créer une alerte','Set up an alert')}</a><a class="btn ghost" href="${U('/recherche-sur-mesure/')}">${T('Recherche sur mesure','Property search service')}</a></div></div>`;
    observe(el.grid);
    $$('.pc',el.grid).forEach(x=>{x.addEventListener('mouseenter',()=>hl(x.dataset.id,1));x.addEventListener('mouseleave',()=>hl(x.dataset.id,0))});
    const rs=$('[data-reset]',el.grid);if(rs)rs.addEventListener('click',reset);
    if(map){group.clearLayers();markers={};const pts=[];
      r.forEach((a,i)=>{const p=coordsOf(a,i);pts.push(p);const m=window.L.marker(p,{icon:pinIcon(window.L,a,a.id),riseOnHover:true,title:a.t}).addTo(group)
        .bindPopup(popHtml(a),{className:'mp-popup',maxWidth:280,minWidth:260,offset:[0,-34],autoPanPadding:[30,30]});
        m.on('mouseover',()=>hl(a.id,1));m.on('mouseout',()=>hl(a.id,0));markers[a.id]=m});
      if(fit)pts.length?map.fitBounds(pts,{padding:[50,50],maxZoom:12}):map.fitBounds(ZONE_BOUNDS)}
    const crit2=$('.crit',el.alert);if(crit2)crit2.innerHTML=ch.filter(x=>x!==FAVL).map(x=>`<span>${esc(x)}</span>`).join('');
    const n=(panel.min?1:0)+(panel.surf?1:0)+(panel.ch?1:0)+(el.type.value?1:0)+(el.max.value?1:0)+$$('.on[data-tag]',el.chips).length;const b=$('b',el.more);b.textContent=n;b.hidden=!n;
    const u=new URLSearchParams();if(el.q.value.trim())u.set('q',el.q.value.trim());if(el.type.value)u.set('type',el.type.value);if(el.max.value)u.set('max',el.max.value);
    if(panel.min)u.set('min',panel.min);if(panel.surf)u.set('surf',panel.surf);if(panel.ch)u.set('ch',panel.ch);
    const tg=$$('.on[data-tag]',el.chips).map(b=>b.dataset.tag);if(tg.length)u.set('tags',tg.join(','));if(c.favs)u.set('favs','1');if(el.sort.value!=='new')u.set('tri',el.sort.value);
    history.replaceState(null,'',location.pathname+(u.toString()?'?'+u:''));
    return r.length;
  }
  function reset(){el.q.value='';el.type.value='';el.max.value='';panel.min=panel.surf=panel.ch=0;$$('.on[data-tag]',el.chips).forEach(b=>b.classList.remove('on'));el.favs.classList.remove('on');draw()}
  el.form.addEventListener('qs:apply',()=>draw());el.form.addEventListener('qs:input',()=>draw());
  [el.type,el.max,el.sort].forEach(x=>x.addEventListener('change',()=>draw(x!==el.sort)));
  $$('[data-tag]',el.chips).forEach(b=>b.addEventListener('click',()=>{b.classList.toggle('on');draw()}));
  el.favs.addEventListener('click',()=>{el.favs.classList.toggle('on');draw()});
  document.addEventListener('favchange',()=>{if(el.favs.classList.contains('on'))draw(false)});
  if(window.L){
    map=window.L.map('map',{scrollWheelZoom:false,zoomControl:true}).setView([49.6,-1.6],10);
    TILES.plan().addTo(map);group=clusterGroup(window.L).addTo(map);
    GEO().then(gj=>{if(gj)communesLayer(window.L,gj,{list,mini:true}).addTo(map).bringToBack()});
  }else el.mapbox.innerHTML=`<div class="empty" style="margin:20px">${T('Carte indisponible hors connexion.','Map unavailable offline.')}</div>`;
  el.maptg.addEventListener('click',()=>{const off=el.results.classList.toggle('nomap');el.maptg.setAttribute('aria-pressed',String(!off));try{localStorage.setItem('io_nomap',off?'1':'0')}catch(_){}if(!off&&map)setTimeout(()=>{map.invalidateSize();draw()},60)});
  el.toggle.addEventListener('click',()=>{const o=el.mapbox.classList.toggle('open');$('span',el.toggle).textContent=o?T('Voir la liste','Show list'):T('Voir la carte','Show map');document.body.classList.toggle('map-open',o);if(o&&map)setTimeout(()=>{map.invalidateSize();draw()},60)});
  el.more.addEventListener('click',()=>{
    const st={type:el.type.value,min:panel.min,max:num(el.max.value),surf:panel.surf,ch:panel.ch,tags:new Set($$('.on[data-tag]',el.chips).map(b=>b.dataset.tag))};
    const row=(k,vals,lab)=>`<div class="row" data-fp="${k}">${vals.map(v=>`<button type="button" class="chip${String(st[k])===String(v)?' on':''}" data-v="${v}">${lab(v)}</button>`).join('')}</div>`;
    const m=modal(`<div class="fpanel"><h3>${T('Filtres','Filters')}</h3>
      <div><h4>${T('Type de bien','Property type')}</h4>${row('type',['','Maison','Appartement','Immeuble','Terrain'],v=>v?typeLabel(v):T('Tous','All'))}</div>
      <div><h4>Budget</h4><div class="two"><input type="number" inputmode="numeric" step="5000" min="0" placeholder="Minimum" data-in="min" value="${st.min||''}" aria-label="${T('Budget minimum en euros','Minimum budget in euros')}"><input type="number" inputmode="numeric" step="5000" min="0" placeholder="Maximum" data-in="max" value="${st.max||''}" aria-label="${T('Budget maximum en euros','Maximum budget in euros')}"></div></div>
      <div><h4>${T('Surface habitable minimum','Minimum living area')}</h4>${row('surf',[0,30,50,70,90,120,150],v=>v?(EN?v+' m² · '+sqft(v):v+' m²'):T('Toutes','Any'))}</div>
      <div><h4>${T('Chambres','Bedrooms')}</h4>${row('ch',[0,1,2,3,4],v=>v?v+T(' et +','+'):T('Toutes','Any'))}</div>
      <div><h4>${T('Atouts','Features')}</h4><div class="row" data-fp="tags">${['dispo','jardin','garage','mer','pp','invest'].map(t=>`<button type="button" class="chip${st.tags.has(t)?' on':''}" data-v="${t}">${TAGL[t]}</button>`).join('')}</div></div>
      <div class="fp-foot"><button type="button" class="btn link" data-fp-reset>${T('Tout effacer','Clear all')}</button><button type="button" class="btn" data-fp-go>${T('Voir les biens','Show properties')}</button></div></div>`,T('Filtres','Filters'));
    const go=$('[data-fp-go]',m);
    const preview=()=>{const c=crit();c.type=st.type||(el.type.value?'':c.type);if(st.type)c.type=st.type;c.max=st.max||0;c.min=st.min;c.surf=st.surf;c.ch=st.ch;c.tags=[...st.tags];const n=list.filter(a=>matchA(a,c)).length;go.textContent=n?T(`Voir les ${n} bien${n>1?'s':''}`,`Show ${pl(n,'property','properties')}`):T('Aucun bien : modifier','No match: adjust');};
    $$('[data-fp]',m).forEach(g=>g.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const k=g.dataset.fp;
      if(k==='tags'){b.classList.toggle('on');st.tags.has(b.dataset.v)?st.tags.delete(b.dataset.v):st.tags.add(b.dataset.v)}
      else{$$('button',g).forEach(x=>x.classList.toggle('on',x===b));st[k]=k==='type'?b.dataset.v:+b.dataset.v}preview()}));
    $$('[data-in]',m).forEach(i=>i.addEventListener('input',()=>{st[i.dataset.in]=num(i.value);preview()}));
    $('[data-fp-reset]',m).addEventListener('click',()=>{st.type='';st.min=st.max=st.surf=st.ch=0;st.tags.clear();$$('.chip',m).forEach(x=>x.classList.toggle('on',x.dataset.v===''||x.dataset.v==='0'));$$('[data-in]',m).forEach(i=>i.value='');preview()});
    go.addEventListener('click',()=>{el.type.value=st.type;setMax(st.max);panel.min=st.min;panel.surf=st.surf;panel.ch=st.ch;$$('[data-tag]',el.chips).forEach(b=>b.classList.toggle('on',st.tags.has(b.dataset.tag)));draw();m.close()});
    preview();
  });
  /* alerte e-mail : critères envoyés au CRM, qui propose les biens compatibles */
  const af=$('form[data-alert]',el.alert);
  af.addEventListener('submit',async e=>{e.preventDefault();const c=crit(),fd=new FormData(af);if(fd.get('bot-field'))return;
    const btn=$('button[type=submit]',af);btn.disabled=true;
    const crit3={type:c.type,communes:zoneList(c.lieux),zones:c.lieux.map(p=>p.label),budgetMin:c.min||0,budgetMax:c.max||0,surfaceMin:c.surf||0,chambresMin:c.ch||0,piecesMin:c.pieces||0,tags:c.tags.filter(t=>t!=='dispo'),texte:el.q.value.trim()};
    const r=await postLead({kind:'alerte',type:'acheteur',email:fd.get('email'),type_bien:c.type,budget:c.max?String(c.max):'',secteurs:crit3.zones.join(', '),criteres:JSON.stringify(crit3),message:'Alerte e-mail : '+(critChips(c,1).filter(x=>x!=='Favoris').join(' · ')||'tous les biens')});
    btn.disabled=false;if(r.ok){$('input[name=email]',af).value='';$('.form-ok',af).style.display='block';toast(T('Alerte créée','Alert created'))}else toast(T('Envoi impossible pour le moment : merci de m\'appeler.','Could not send right now: please call me.'))});
  draw();
})();

/* ================= page Carte ================= */
const mapApp=$('#map-app');
if(mapApp)(async()=>{
  const list=await fetchAnnonces(),L=window.L;
  const el={list:$('#mp-list'),count:$('#mp-count'),type:$('#mp-type'),max:$('#mp-max'),prix:$('#mp-prix'),zone:$('#mp-zone')};
  let statut=params.get('statut')||'dispo';if(params.get('type'))el.type.value=params.get('type');
  $$('#mp-statut button').forEach(b=>b.classList.toggle('on',b.dataset.v===statut));
  if(!L)$('#bigmap').innerHTML=`<div class="empty" style="margin:20px">${T("La carte n'a pas pu se charger.",'The map could not load.')} <a href="${U('/acheter/')}">${T('Voir la liste des biens','See the list of properties')}</a></div>`;
  let map=null,base=null,markers={},prixLayer=null,zoneLayer=null,pts={},group=null;
  list.forEach((a,i)=>pts[a.id]=coordsOf(a,i));
  if(L){
    map=L.map('bigmap',{zoomControl:false,scrollWheelZoom:true,minZoom:8}).setView([49.58,-1.55],10);
    L.control.zoom({position:'topleft'}).addTo(map);
    base=TILES.plan().addTo(map);group=clusterGroup(L).addTo(map);
    zoneLayer=L.layerGroup();GEO().then(gj=>{if(!gj)return;const c=communesLayer(L,gj,{list,prix:el.prix.checked});zoneLayer.addLayer(c);zoneLayer.com=c;c.bringToBack()});
    const pm=CONF.prixM2||{};
    prixLayer=L.layerGroup(Object.entries(pm).map(([c,v])=>{const p=COORDS[nk(c)];if(!p)return null;const t=pmHi>pmLo?(v-pmLo)/(pmHi-pmLo):.5;
      return L.marker(p,{interactive:false,zIndexOffset:-1000,icon:L.divIcon({className:'',iconSize:[0,0],html:`<span class="m2chip" style="--t:${t.toFixed(2)}"><b>${pm2(v)}</b>${esc(c.replace('Cherbourg-en-Cotentin','Cherbourg'))}</span>`})})}).filter(Boolean));
    if(el.zone.checked)zoneLayer.addTo(map);
    el.zone.addEventListener('change',()=>el.zone.checked?zoneLayer.addTo(map):zoneLayer.remove());
    el.prix.addEventListener('change',()=>{el.prix.checked?prixLayer.addTo(map):prixLayer.remove();if(zoneLayer.com)zoneLayer.com.setPrix(el.prix.checked)});
    $$('[data-layer]').forEach(b=>b.addEventListener('click',()=>{$$('[data-layer]').forEach(x=>x.classList.toggle('on',x===b));base.remove();base=TILES[b.dataset.layer]().addTo(map);if(base.bringToBack)base.bringToBack()}));
  }
  function rows(){const t=el.type.value,mx=num(el.max.value)||Infinity;
    return list.filter(a=>(statut==='tous'||(statut==='vendus'?a.sold:!a.sold))&&(!t||a.type===t)&&(!a.prix||a.prix<=mx)).sort((a,b)=>(a.sold-b.sold)||(b.prix-a.prix))}
  function item(a){const ft=(EN?[a.surface?a.surface+' m²':'',a.chambres?a.chambres+' bed':'']:[a.surface?a.surface+' m²':'',a.pieces?a.pieces+' p.':'']).filter(Boolean).join(' · ');
    return `<article class="mp-item${a.sold?' is-sold':''}" data-id="${esc(a.id)}" tabindex="0"><div class="th" style="background-image:url('${esc(a.photos[0]||'')}')"></div>
    <div class="bd"><div class="pr">${a.sold?esc(a.soldLabel):eur(a.prix)}</div><b>${esc(a.t)}</b><span class="mt">${esc(a.lieu)}${ft?' · '+esc(ft):''}</span>${a.badge&&!a.sold?`<span class="badge ${a.badge[0]}">${esc(a.badge[1])}</span>`:''}</div></article>`}
  function hl(id,on){const c=$(`.mp-item[data-id="${CSS.escape(String(id))}"]`,el.list);if(c)c.classList.toggle('hl',!!on);const p=$(`[data-pin="${CSS.escape(String(id))}"]`);if(p)p.classList.toggle('hl',!!on);if(markers[id])markers[id].setZIndexOffset(on?1000:0)}
  function focus(a){if(!map){location.href=ficheUrl(a);return}const m=markers[a.id];if(m&&group.zoomToShowLayer){group.zoomToShowLayer(m,()=>{map.panTo(pts[a.id]);m.openPopup()})}else{map.flyTo(pts[a.id],Math.max(map.getZoom(),13),{duration:.8});if(m)setTimeout(()=>m.openPopup(),650)}
    if(innerWidth<=900)$('#bigmap').scrollIntoView({behavior:'smooth',block:'center'})}
  let fitPts=[];
  function draw(fit){
    const r=rows();el.count.textContent=r.length?(EN?`${pl(r.length,'property','properties')} ${statut==='vendus'?'sold':statut==='tous'?'in total':'for sale'}`:`${r.length} bien${r.length>1?'s':''} ${statut==='vendus'?'vendu'+(r.length>1?'s':''):statut==='tous'?'au total':'à vendre'}`):'';
    el.list.innerHTML=r.length?r.map(item).join(''):`<div class="empty">${T('Aucun bien ne correspond à ces critères pour le moment.','No property matches these criteria at the moment.')}</div>`;
    $$('.mp-item',el.list).forEach(x=>{const a=r.find(y=>String(y.id)===x.dataset.id);x.addEventListener('mouseenter',()=>hl(a.id,1));x.addEventListener('mouseleave',()=>hl(a.id,0));x.addEventListener('click',()=>focus(a));x.addEventListener('keydown',e=>{if(e.key==='Enter')focus(a)})});
    if(!map)return;
    group.clearLayers();markers={};fitPts=[];
    r.forEach(a=>{const m=L.marker(pts[a.id],{icon:pinIcon(L,a,a.id),riseOnHover:true,keyboard:true,title:a.t}).addTo(group)
      .bindPopup(popHtml(a),{className:'mp-popup',maxWidth:280,minWidth:260,offset:[0,-34],autoPanPadding:[30,30]});
      m.on('mouseover',()=>hl(a.id,1));m.on('mouseout',()=>hl(a.id,0));m.on('popupopen',()=>{const c=$(`.mp-item[data-id="${CSS.escape(String(a.id))}"]`,el.list);if(c&&innerWidth>900)c.scrollIntoView({block:'nearest',behavior:'smooth'})});
      markers[a.id]=m;fitPts.push(pts[a.id])});
    if(fit!==false)fitAll();
    const u=new URLSearchParams();if(statut!=='dispo')u.set('statut',statut);if(el.type.value)u.set('type',el.type.value);history.replaceState(null,'',location.pathname+(u.toString()?'?'+u:''));
  }
  function fitAll(){if(!map)return;fitPts.length?map.fitBounds(fitPts,{padding:[60,60],maxZoom:12}):map.fitBounds(ZONE_BOUNDS,{padding:[20,20]})}
  $$('#mp-statut button').forEach(b=>b.addEventListener('click',()=>{statut=b.dataset.v;$$('#mp-statut button').forEach(x=>x.classList.toggle('on',x===b));draw()}));
  [el.type,el.max].forEach(x=>x.addEventListener('change',()=>draw()));
  $('#mp-fit').addEventListener('click',fitAll);
  draw();
  const deep=params.get('bien');if(deep){const a=list.find(x=>String(x.id)===deep);if(a){if(a.sold&&statut==='dispo'){statut='tous';$$('#mp-statut button').forEach(x=>x.classList.toggle('on',x.dataset.v==='tous'));draw()}setTimeout(()=>focus(a),300)}}
})();

/* mini-carte de l'accueil */
$$('[data-minimap]').forEach(async box=>{
  const L=window.L;if(!L){const s=box.closest('section');if(s)s.remove();return}
  const list=(await fetchAnnonces()).filter(a=>!a.sold);
  const map=L.map(box,{zoomControl:false,dragging:false,scrollWheelZoom:false,doubleClickZoom:false,boxZoom:false,keyboard:false,touchZoom:false,attributionControl:true}).setView([49.58,-1.55],10);
  TILES.plan().addTo(map);GEO().then(gj=>{if(gj)communesLayer(L,gj,{mini:1,list}).addTo(map).bringToBack()});
  const p=[];list.forEach((a,i)=>{const c=coordsOf(a,i);p.push(c);L.marker(c,{icon:pinIcon(L,a,'mini-'+a.id)}).addTo(map).on('click',()=>location.href=U('/carte/')+'?bien='+encodeURIComponent(a.id))});
  if(p.length)map.fitBounds(p,{padding:[50,50],maxZoom:11});
  const n=$('[data-minimap-count]');if(n)n.textContent=list.length;
});

/* ================= fiche bien ================= */
const BEACH=[['Plage de Collignon',49.6505,-1.567],['Plage verte de Cherbourg',49.6455,-1.614],['Plage de Querqueville',49.669,-1.692],["Plage d'Urville-Nacqueville",49.676,-1.738],['Anse de Vauville',49.633,-1.853],['Plage de Siouville',49.561,-1.844],['Plage de Sciotot',49.505,-1.853],['Plage du Rozel',49.479,-1.846],['Plage de Surtainville',49.458,-1.827],['Plage de Barneville-Carteret',49.375,-1.787],['Plages de Fermanville',49.686,-1.457],['Barfleur',49.671,-1.262],['Plage de Saint-Vaast',49.587,-1.26],['Plage de Réville',49.617,-1.23],['Plage de Ravenoville',49.471,-1.244]];
const GARES=[[T('Gare de Cherbourg','Cherbourg station'),49.6337,-1.6223],[T('Gare de Valognes','Valognes station'),49.5055,-1.4665]];
function nearest(p,arr){let b=null;arr.forEach(x=>{const d=km(p,[x[1],x[2]]);if(!b||d<b[1])b=[x[0],d]});return b}
const fmtKm=d=>EN?(d<1?'under 1 km':(d<10?String(Math.round(d*10)/10):Math.round(d))+' km · '+(d*.621<1?'under 1 mile':Math.round(d*.621)+' mi')):d<1?'moins de 1 km':(d<10?String(Math.round(d*10)/10).replace('.',','):Math.round(d))+' km';
function aroundHTML(a){
  const p=basePoint(a),pl=nearest(p,BEACH),ga=nearest(p,GARES),ce=km(p,[49.6386,-1.6163]),fe=km(p,[49.647,-1.611]),av=km(p,[49.6505,-1.4703]);
  const rows=[['waves',T('Plage la plus proche','Nearest beach'),pl[0],pl[1]],['train',T('Gare SNCF','Railway station'),ga[0],ga[1]],['town',T('Centre de Cherbourg','Cherbourg town centre'),T('Commerces, services, hôpital','Shops, services, hospital'),ce],['ship',T('Ferries transmanche','Cross-Channel ferries'),T('Gare maritime de Cherbourg','Cherbourg ferry terminal'),fe],['plane',T('Aéroport','Airport'),'Cherbourg-Maupertus',av]];
  return `<div class="around">${rows.map(([i,b,s,d])=>`<div><span class="ai">${ico(i)}</span><span><b>${b}</b><small>${esc(s)}</small></span><strong>${fmtKm(d)}</strong></div>`).join('')}</div>`;
}
function videoEmbed(u){
  u=String(u||'').trim();if(!/^https?:\/\//.test(u))return '';
  let m=u.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/);if(m)return `https://www.youtube-nocookie.com/embed/${m[1]}`;
  m=u.match(/vimeo\.com\/(?:video\/)?(\d+)/);if(m)return `https://player.vimeo.com/video/${m[1]}`;
  return '';
}
function dpeHTML(a){
  if(!a.dpe)return '';
  return `<div class="dpe" aria-label="${T('Classe énergie','Energy class')} ${esc(a.dpe)}">${'ABCDEFG'.split('').map((l,i)=>`<span class="${l===a.dpe?'on':''}" style="background:${DPE[l]};width:${34+i*9}%">${l}${l===a.dpe?T(' : ce bien',': this property'):''}</span>`).join('')}</div>${a.consoEnergie||a.ges||a.emissionsGES?`<p class="small muted">${a.consoEnergie?T(`Consommation : ${esc(a.consoEnergie)} kWh/m²/an (énergie primaire)`,`Energy use: ${esc(a.consoEnergie)} kWh/m²/year (primary energy)`):''}${a.emissionsGES?T(` · Émissions : ${esc(a.emissionsGES)} kg CO₂/m²/an`,` · Emissions: ${esc(a.emissionsGES)} kg CO₂/m²/year`):''}${a.ges?T(` · GES : classe ${esc(a.ges)}`,` · Greenhouse gases: class ${esc(a.ges)}`):''}</p>`:''}${a.depensesEnergie?`<p class="small muted">${T("Montant estimé des dépenses annuelles d'énergie pour un usage standard : ","Estimated annual energy costs for standard use: ")}${esc(EN?enRange(a.depensesEnergie):a.depensesEnergie)}.</p>`:''}`;
}
async function share(a){const url=location.origin+ficheUrl(a);if(navigator.share){try{await navigator.share({title:a.t,url})}catch(_){}return}try{await navigator.clipboard.writeText(url);toast(T('Lien copié','Link copied'))}catch(_){window.prompt(T('Copiez le lien de l\'annonce :','Copy the link to this property:'),url)}}
function openViewer(photos,start=0,title=''){
  const v=document.createElement('div');v.className='fv';v.setAttribute('role','dialog');v.setAttribute('aria-modal','true');v.setAttribute('aria-label',T('Photos du bien','Property photos'));
  v.innerHTML=`<div class="fv-top"><b><span data-n>${start+1}</span> / ${photos.length}</b><button type="button" data-x>${ico('x')} ${T('Fermer','Close')}</button></div>
  <div class="fv-track" tabindex="0">${photos.map((p,i)=>`<figure><img src="${esc(p)}" alt="Photo ${i+1}${title?' : '+esc(title):''}" ${Math.abs(i-start)>1?'loading="lazy"':''} decoding="async"></figure>`).join('')}</div>
  ${photos.length>1?`<button type="button" class="fv-nav p" aria-label="${T('Photo précédente','Previous photo')}">${ico('left')}</button><button type="button" class="fv-nav n" aria-label="${T('Photo suivante','Next photo')}">${ico('right')}</button>`:''}
  <div class="fv-th">${photos.map((p,i)=>`<button type="button" data-i="${i}" aria-label="Photo ${i+1}"><img src="${esc(p)}" alt="" loading="lazy"></button>`).join('')}</div>`;
  const prev=document.activeElement;document.body.append(v);document.body.classList.add('nav-open');
  const tr=$('.fv-track',v),th=$('.fv-th',v);let cur=start;
  const go=(i,smooth=true)=>{i=Math.max(0,Math.min(photos.length-1,i));tr.scrollTo({left:i*tr.clientWidth,behavior:smooth&&!REDUCE?'smooth':'auto'})};
  const upd=()=>{cur=Math.round(tr.scrollLeft/Math.max(1,tr.clientWidth));$('[data-n]',v).textContent=cur+1;$$('button',th).forEach((b,i)=>b.classList.toggle('on',i===cur));const b=$$('button',th)[cur];if(b)th.scrollLeft=b.offsetLeft-th.clientWidth/2+b.clientWidth/2};
  tr.addEventListener('scroll',()=>{clearTimeout(tr._t);tr._t=setTimeout(upd,60)},{passive:true});
  const close=()=>{removeEventListener('keydown',key);document.body.classList.remove('nav-open');v.remove();if(prev&&prev.focus)prev.focus()};
  const key=e=>{if(e.key==='Escape')close();else if(e.key==='ArrowRight'){e.preventDefault();go(cur+1)}else if(e.key==='ArrowLeft'){e.preventDefault();go(cur-1)}};
  addEventListener('keydown',key);
  v.addEventListener('click',e=>{if(e.target.closest('[data-x]'))close();else if(e.target.closest('.fv-nav.p'))go(cur-1);else if(e.target.closest('.fv-nav.n'))go(cur+1);else{const b=e.target.closest('.fv-th button');if(b)go(+b.dataset.i)}});
  requestAnimationFrame(()=>{go(start,false);upd();v.classList.add('on');tr.focus()});
}
const det=$('#annonce-detail');
if(det)(async()=>{
  const list=await fetchAnnonces(),a=list.find(x=>String(x.id)===params.get('id'));
  if(!a){det.innerHTML=`<div class="empty" style="margin:48px 0"><b>${T("Ce bien n'est plus en ligne.",'This property is no longer online.')}</b><br>${T('Il a peut-être déjà trouvé preneur.','It may already have found a buyer.')}<div class="acts"><a class="btn" href="${U('/acheter/')}">${T('Voir les biens disponibles','See available properties')}</a><a class="btn ghost" href="${U('/acheter/')}#alerte">${T('Créer une alerte','Set up an alert')}</a></div></div>`;return}
  document.title=`${a.t}, ${a.lieu} | Ismaïl Oujdi Immobilier`;
  const md=$('meta[name=description]');if(md)md.content=EN?`${a.t} in ${a.lieu}: ${a.sold?a.soldLabel:eur(a.prix)}${a.surface?', '+area(a.surface):''}${a.chambres?', '+pl(a.chambres,'bedroom','bedrooms'):''}. English-speaking agent, video viewings.`:`${a.titre} à ${a.lieu} : ${a.sold?a.soldLabel:eur(a.prix)}${a.surface?', '+a.surface+' m²':''}${a.pieces?', '+a.pieces+' pièces':''}.`;
  const ph=a.nophoto?[]:a.photos,n=ph.length,fav=favs.has(String(a.id));
  const seq=a.sold?list:list.filter(x=>!x.sold),k=seq.indexOf(a),prev=seq.length>1?seq[(k-1+seq.length)%seq.length]:null,next=seq.length>1?seq[(k+1)%seq.length]:null;
  const vid=videoEmbed(a.video);
  const tours=(a.video?`<a href="${vid?'#video':esc(a.video)}"${vid?'':' target="_blank" rel="noopener"'}>${ico('video')} ${T('Vidéo','Video')}</a>`:'')+(a.visite?`<a href="${esc(a.visite)}" target="_blank" rel="noopener">${ico('cube')} ${T('Visite virtuelle','Virtual tour')}</a>`:'');
  const shown=n>=5?5:n>=3?3:n;
  const fg=n?`<div class="fg n${shown}">${ph.slice(0,shown).map((p,i)=>`<button type="button" data-fv="${i}" aria-label="${T('Agrandir la photo','Enlarge photo')} ${i+1}"><img src="${esc(p)}" alt="${i?'':esc(a.t)}" ${i?'loading="lazy"':'fetchpriority="high"'} decoding="async"></button>`).join('')}${n>1?`<button type="button" class="all" data-fv="0">${ico('camera')} ${T(`Voir les ${n} photos`,`See all ${n} photos`)}</button>`:''}${tours?`<div class="tour">${tours}</div>`:''}</div>`
    :`<div class="fg n1"><button type="button" disabled style="cursor:default"><img src="/assets/img/photos-a-venir.svg" alt="${T('Photos à venir','Photos coming soon')}"></button></div>`;
  const fcar=`<div class="fcar"><div class="track">${(n?ph:['/assets/img/photos-a-venir.svg']).map((p,i)=>`<button type="button" ${n?`data-fv="${i}"`:'disabled'} aria-label="Photo ${i+1}"><img src="${esc(p)}" alt="" ${i?'loading="lazy"':''} decoding="async"></button>`).join('')}</div>
    <a class="back" href="${U('/acheter/')}" aria-label="${T('Retour aux biens','Back to properties')}">${ico('left')}</a><div class="acts2"><button type="button" data-share aria-label="${T('Partager','Share')}">${ico('share')}</button><button type="button" data-heart="${esc(a.id)}" class="${fav?'on':''}" aria-pressed="${fav}" aria-label="${T('Favori','Favourite')}">${ico('heart')}</button></div>
    ${n>1?`<span class="num">1 / ${n}</span>`:''}${tours?`<div class="tour">${tours}</div>`:''}</div>`;
  const kf=(EN?[['area',a.surface&&fr(a.surface)+' m²',a.surface&&'Living area · '+sqft(a.surface)],['bed',a.chambres&&pl(a.chambres,'bedroom','bedrooms'),'Bedrooms'],['door',a.pieces&&pl(a.pieces,'room','rooms'),'Rooms (French count)'],['leaf',a.terrain&&fr(a.terrain)+' m²',a.terrain&&'Land · '+acres(a.terrain)],['zap',a.dpe&&'Class '+a.dpe,'Energy rating (DPE)']]
    :[['area',a.surface&&fr(a.surface)+' m²','Surface habitable'],['door',a.pieces&&a.pieces+' pièces','Pièces'],['bed',a.chambres&&a.chambres+' chambre'+(a.chambres>1?'s':''),'Chambres'],['leaf',a.terrain&&fr(a.terrain)+' m²','Terrain'],['zap',a.dpe&&'Classe '+a.dpe,'DPE']]).filter(x=>x[1]);
  const facts=(EN?[['Type',typeLabel(a.type)],['Living area',a.surface&&area(a.surface)],['Rooms',a.pieces],['Bedrooms',a.chambres],['Land',a.terrain&&area(a.terrain,1)],['Bathrooms',a.sdb],['Shower rooms',a.salleEau],['WC',a.wc],['Garage',a.garages],['Parking',a.parkings&&pl(+a.parkings||a.parkings,'space','spaces')],['Kitchen',a.cuisine&&valEn(a.cuisine)],['Condition',a.etat&&valEn(a.etat)],['Surroundings',a.environnement&&valEn(a.environnement)],['Year built',a.annee],['Heating',a.chauffage&&valEn(a.chauffage)],['Floor',a.etage],['Co-ownership',a.lots&&a.lots+' units'],['Property tax',a.taxeFonciere&&(num(a.taxeFonciere)?eur(num(a.taxeFonciere))+' a year':a.taxeFonciere)],['Available',a.disponibilite&&valEn(a.disponibilite)]]
    :[['Type',a.type],['Surface habitable',a.surface&&fr(a.surface)+' m²'],['Pièces',a.pieces],['Chambres',a.chambres],['Terrain',a.terrain&&fr(a.terrain)+' m²'],['Salle(s) de bains',a.sdb],["Salle(s) d'eau",a.salleEau],['WC',a.wc],['Garage',a.garages],['Stationnement',a.parkings&&a.parkings+' place(s)'],['Cuisine',a.cuisine],['État',a.etat],['Environnement',a.environnement],['Année',a.annee],['Chauffage',a.chauffage],['Étage',a.etage],['Copropriété',a.lots&&a.lots+' lots'],['Taxe foncière',a.taxeFonciere],['Disponibilité',a.disponibilite]]).filter(x=>x[1]);
  const at=EN?{jardin:'Garden or outdoor space',garage:'Garage or parking',mer:'Near the sea',pp:'Single-storey',invest:'Rental potential','3ch':'3 bedrooms or more'}:{jardin:'Jardin ou extérieur',garage:'Garage ou stationnement',mer:'Proche de la mer',pp:'Plain-pied',invest:'Potentiel locatif','3ch':'3 chambres et plus'};
  const atouts=a.tags.filter(t=>at[t]).map(t=>`<span>${ico('check')} ${at[t]}</span>`).join('');
  const long=String(a.description||'').length>650;
  const visEmbed=a.visite&&/matterport\.com|kuula\.co|nodalview|cloudpano|panoee/.test(a.visite);
  const wa=(CONF.whatsapp||'')+'?text='+encodeURIComponent(EN?`Hello Ismaïl, I am interested in the property ${a.ref||a.id} (${a.t}): ${location.origin+ficheUrl(a)}`:`Bonjour, je suis intéressé par le bien ${a.ref||a.id} (${a.titre}) : ${location.origin+ficheUrl(a)}`);
  const navCard=(x,cls,lab)=>x?`<a class="${cls}" href="${ficheUrl(x)}"><img src="${esc(x.photos[0])}" alt="" loading="lazy"><span><small>${lab}</small><b>${esc(x.t)}</b></span></a>`:'<span></span>';
  const desc=`<div class="desc${long?' clip':''}"${EN?' lang="fr"':''}>${esc(a.description||T('Description à venir.','Description coming soon.'))}</div>${long?`<button type="button" class="btn link" data-more style="margin-top:10px">${T('Lire la suite','Read more')}</button>`:''}`;
  /* version anglaise : résumé rédigé à partir des caractéristiques, puis la description d'origine en français */
  const descSec=EN?`<div class="fsec"><h2>In brief</h2><p class="en-sum">${esc(enSummary(a))}</p>${atouts?`<div class="atouts">${atouts}</div>`:''}
      <h3 class="en-orig">Full description, in French</h3>${desc}<p class="small muted" style="margin-top:12px">I am happy to go through it with you in English, by phone or video call.</p></div>`
    :`<div class="fsec"><h2>Description</h2>${desc}${atouts?`<div class="atouts">${atouts}</div>`:''}</div>`;
  det.innerHTML=`<nav class="crumbs" aria-label="${T("Fil d'Ariane",'Breadcrumb')}"><a href="${U('/')}">${T('Accueil','Home')}</a><span aria-hidden="true">/</span><a href="${U('/acheter/')}">${T('Acheter','Buy')}</a><span aria-hidden="true">/</span><span>${esc(a.lieu)}</span></nav>
  ${fg}${fcar}
  <div class="fhead"><div>${a.badge?`<span class="pill${a.sold?' dark':''}">${esc(a.badge[1])}</span>`:''}<h1>${esc(a.t)}</h1><div class="loc">${ico('pin')} ${esc(a.lieu)}<span aria-hidden="true">·</span><span>${T('Réf.','Ref.')} ${esc(a.ref||a.id)}</span></div></div>
    <div class="tools"><button type="button" data-share>${ico('share')} ${T('Partager','Share')}</button><button type="button" data-heart="${esc(a.id)}" class="${fav?'on':''}" aria-pressed="${fav}">${ico('heart')} ${T('Favori','Favourite')}</button></div></div>
  ${kf.length?`<div class="keyf">${kf.map(([i,b,s])=>`<div>${ico(i)}<span><b>${b}</b><small>${s}</small></span></div>`).join('')}</div>`:''}
  <div class="detail"><div>
    ${descSec}
    ${facts.length?`<div class="fsec"><h2>${T('Caractéristiques','Details')}</h2><div class="facts">${facts.map(x=>`<div><small>${x[0]}</small><b>${esc(x[1])}</b></div>`).join('')}</div>${a.charges?`<p class="small muted" style="margin-top:12px">${EN?`Part of a co-ownership${a.lots?' of '+esc(a.lots)+' units':''}; annual service charges: ${eur(num(a.charges))}.`:`Bien en copropriété${a.lots?' de '+esc(a.lots)+' lots':''}, charges annuelles : ${eur(num(a.charges))}.`}</p>`:''}</div>`:''}
    ${vid?`<div class="fsec" id="video"><h2>${T('Vidéo','Video')}</h2><div class="video"><iframe src="${vid}" title="${T('Vidéo du bien','Property video')}" loading="lazy" allow="fullscreen; picture-in-picture" allowfullscreen></iframe></div></div>`:''}
    ${a.visite?`<div class="fsec" id="visite-virtuelle"><h2>${T('Visite virtuelle','Virtual tour')}</h2>${visEmbed?`<div class="video"><iframe src="${esc(a.visite)}" title="${T('Visite virtuelle du bien','Virtual tour of the property')}" loading="lazy" allow="fullscreen; xr-spatial-tracking" allowfullscreen></iframe></div>`:''}<p style="margin-top:12px"><a class="btn ghost" href="${esc(a.visite)}" target="_blank" rel="noopener">${ico('cube')} ${T('Ouvrir la visite virtuelle','Open the virtual tour')}</a></p></div>`:''}
    <div class="fsec"><h2>${T('Autour du bien','Around the property')}</h2>${aroundHTML(a)}<div class="fmap" id="fmap" role="region" aria-label="${T('Situation approximative du bien','Approximate location of the property')}"></div><p class="small muted" style="margin-top:10px">${T("Distances indicatives à vol d'oiseau depuis le centre de la commune ; l'adresse exacte est communiquée lors de la visite.",'Approximate straight-line distances from the centre of the commune; the exact address is given at the viewing.')}</p></div>
    ${a.dpe?`<div class="fsec"><h2>${T('Performance énergétique','Energy performance (DPE)')}</h2>${dpeHTML(a)}</div>`:''}
    ${a.sold?'':`<div class="fsec"><h2>${T('Simuler mon financement','Mortgage calculator')}</h2><div class="card"><div class="field-row"><label>${T('Apport','Deposit')} <b id="c-ap"></b></label><input type="range" id="c-apport" min="0" max="${Math.max(50000,Math.round(a.prix*.5/1000)*1000)}" step="1000" value="${Math.round(a.prix*.1/1000)*1000}"></div>
      <div class="field-row"><label>${T('Durée','Term')} <b id="c-du"></b></label><input type="range" id="c-duree" min="10" max="25" value="25"></div>
      <div class="field-row"><label>${T('Taux (hors assurance)','Interest rate (excl. insurance)')} <b id="c-ta"></b></label><input type="range" id="c-taux" min="2" max="5" step=".05" value="3.3"></div>
      <div class="mens"><small>${T('Mensualité estimée','Estimated monthly payment')}</small><b id="c-out"></b></div><p class="small muted" style="margin:4px 0 0">${EN?`Estimated notary fees (about 8% for an older property, mostly taxes): ${eur(a.prix*.08)}. Indicative only, based on a French mortgage in euros.`:`Frais de notaire estimés (environ 8 % dans l'ancien) : ${eur(a.prix*.08)}. Simulation indicative.`}</p></div></div>`}
    <div class="fsec"><p class="small muted" style="margin:0">${T('Les informations sur les risques auxquels ce bien est exposé sont disponibles sur le site Géorisques :','Information on the natural and technological risks this property is exposed to is available on the Géorisques website (in French):')} <a href="https://www.georisques.gouv.fr" rel="noopener" target="_blank">georisques.gouv.fr</a>.</p></div>
    <div class="fnav">${navCard(prev,'pv',T('Bien précédent','Previous property'))}${navCard(next,'nx',T('Bien suivant','Next property'))}</div>
  </div><aside><div class="fbox" id="visiter">
    <div class="price">${a.sold?esc(a.soldLabel):eur(a.prix)}${m2Of(a)?`<small>${m2Of(a)}</small>`:''}</div>
    ${!a.sold&&gbp(a.prix)?`<p class="gbp-line">≈ ${gbp(a.prix)} <small>indicative only, at €1 = £${GBP}${CONF.gbpDate?' ('+esc(CONF.gbpDate)+')':''}; the price is paid in euros</small></p>`:''}
    ${a.honoraires?`<p class="small muted" style="margin:10px 0 0">${esc(feesText(a.honoraires))}</p>`:''}<hr>
    ${a.sold?`<h3 style="margin:0 0 6px">${T('Être prévenu de biens similaires','Hear about similar properties')}</h3><p class="small muted">${EN?`This property ${a.soldLabel==='Sold'?'is sold':'has a sale agreed'}. Leave your e-mail: I will tell you about comparable properties, often before they go online.`:`Ce bien est ${esc(a.soldLabel.toLowerCase())}. Laissez votre e-mail : je vous signale les biens comparables, souvent avant leur mise en ligne.`}</p>
      <form class="form" data-alert-sim><input type="email" name="email" required placeholder="${T('Votre e-mail','Your e-mail')}" autocomplete="email" aria-label="${T('Votre e-mail','Your e-mail')}"><p hidden><input name="bot-field"></p><button class="btn acc block" type="submit">${T('Créer mon alerte','Create my alert')}</button><div class="form-ok">${T("Alerte créée. Je vous écris dès qu'un bien comparable arrive.",'Alert created. I will write to you as soon as a comparable property comes up.')}</div></form>`
      :`<div data-booking data-types="visite,visio" data-type="visite" data-bien="${esc(a.id)}"></div>`}
    <hr><div class="agent-mini"><img class="av" src="/assets/img/ismail-oujdi-avatar.webp" alt="" width="44" height="44"><div><b>Ismaïl Oujdi</b><br><small>${T('Votre conseiller','Your agent · English spoken')}</small></div></div>
    <div class="fb-acts"><a class="btn ghost sm" href="${esc(CONF.telHref||'#')}">${ico('phone')} ${T('Appeler','Call')}</a><a class="btn ghost sm" href="${esc(wa)}" target="_blank" rel="noopener">${ico('chat')} WhatsApp</a></div>
  </div></aside></div>`;
  document.body.insertAdjacentHTML('beforeend',`<div class="vbar"><div class="p"><b>${a.sold?esc(a.soldLabel):eur(a.prix)}</b><small>${esc(a.lieu)}</small></div><a class="btn ghost" href="${esc(CONF.telHref||'#')}" aria-label="${T('Appeler','Call')}">${ico('phone')}</a><a class="btn acc" href="#visiter">${a.sold?T('Être alerté','Get alerts'):T('Visiter','Book a viewing')}</a></div>`);
  document.body.classList.add('has-vbar');
  $$('[data-fv]',det).forEach(b=>b.addEventListener('click',()=>openViewer(ph,+b.dataset.fv,a.t)));
  $$('[data-share]',det).forEach(b=>b.addEventListener('click',()=>share(a)));
  const more=$('[data-more]',det);if(more)more.addEventListener('click',()=>{$('.desc',det).classList.remove('clip');more.remove()});
  const trk=$('.fcar .track',det),numEl=$('.fcar .num',det);if(trk&&numEl)trk.addEventListener('scroll',()=>{numEl.textContent=`${Math.round(trk.scrollLeft/trk.clientWidth)+1} / ${n}`},{passive:true});
  const back=$('.fcar .back',det);if(back&&document.referrer.startsWith(location.origin))back.addEventListener('click',e=>{e.preventDefault();history.back()});
  if(!a.sold){const calc=()=>{const ap=+$('#c-apport').value,nn=+$('#c-duree').value*12,t=+$('#c-taux').value/1200,kk=Math.max(0,a.prix*1.08-ap);$('#c-ap').textContent=ap?eur(ap):T('0 €','€0');$('#c-du').textContent=nn/12+T(' ans',' years');$('#c-ta').textContent=EN?(+$('#c-taux').value)+'%':String(+$('#c-taux').value).replace('.',',')+' %';$('#c-out').textContent=(kk?eur(kk*t/(1-Math.pow(1+t,-nn))):T('0 €','€0'))+T(' / mois',' / month')};
    $$('#c-apport,#c-duree,#c-taux').forEach(i=>i.addEventListener('input',calc));calc()}
  const sim=$('form[data-alert-sim]',det);if(sim)sim.addEventListener('submit',async e=>{e.preventDefault();const fd=new FormData(sim);if(fd.get('bot-field'))return;
    const cr={type:a.type,communes:[a.commune],budgetMin:Math.round(a.prix*.8),budgetMax:Math.round(a.prix*1.2),surfaceMin:Math.round(a.surface*.8)||0,chambresMin:0,tags:[]};
    const r=await postLead({kind:'alerte',type:'acheteur',email:fd.get('email'),type_bien:a.type,secteurs:a.commune,budget:String(cr.budgetMax),annonce_id:a.id,annonce_ref:a.ref||'',criteres:JSON.stringify(cr),message:`Alerte biens similaires à ${a.titre} (${a.ref||a.id})`});
    if(r.ok){$('.form-ok',sim).style.display='block';toast(T('Alerte créée','Alert created'))}});
  $$('[data-booking]',det).forEach(booking);
  if(window.L){const L=window.L,pt=coordsOf(a,list.indexOf(a));
    const m=L.map('fmap',{scrollWheelZoom:false,zoomControl:true}).setView(pt,13);TILES.plan().addTo(m);
    GEO().then(gj=>{if(!gj)return;const k=nk(a.commune);L.geoJSON(gj,{filter:f=>nk(f.properties.nom)===k,style:{color:'#9A694E',weight:1.5,fillOpacity:.04},interactive:false}).addTo(m)});
    L.circle(pt,{radius:650,color:'#9A694E',weight:2,fillColor:'#9A694E',fillOpacity:.18}).addTo(m);}
  const sims=list.filter(x=>x!==a&&!x.sold).map(x=>({x,s:(x.commune===a.commune?2:0)+(x.type===a.type?1.5:0)-Math.abs(x.prix-a.prix)/Math.max(a.prix,1)})).sort((p,q)=>q.s-p.s).slice(0,3).map(o=>o.x);
  const box=$('[data-similaires]');if(box&&sims.length){box.innerHTML=sims.map(card).join('');box.closest('section').hidden=false;observe(box)}
  const ld={"@context":"https://schema.org","@type":"Offer","name":a.t,"price":a.prix,"priceCurrency":"EUR","url":location.origin+ficheUrl(a),"availability":a.sold?"https://schema.org/SoldOut":"https://schema.org/InStock","image":a.nophoto?undefined:location.origin+a.photos[0],"itemOffered":{"@type":a.type==='Appartement'?'Apartment':'SingleFamilyResidence',"address":{"@type":"PostalAddress","addressLocality":a.commune,"postalCode":a.cp||undefined,"addressCountry":"FR"},"floorSize":a.surface?{"@type":"QuantitativeValue","value":a.surface,"unitCode":"MTK"}:undefined,"numberOfRooms":a.pieces||undefined}};
  const s=document.createElement('script');s.type='application/ld+json';s.textContent=JSON.stringify(ld);document.head.append(s);
  if(location.hash==='#visiter')setTimeout(()=>$('#visiter').scrollIntoView({block:'start'}),300);
})();

/* ================= prise de rendez-vous en ligne (créneaux libres de l'agenda du CRM) ================= */
const BK={estimation:{t:['Estimation à domicile','Home valuation'],d:['Visite et avis de valeur','Visit and written valuation'],i:'home',dur:60,lead:'vendeur'},
  visite:{t:['Visite du bien','Viewing in person'],d:['Sur place, avec Ismaïl','On site, with Ismaïl'],i:'key',dur:45,lead:'acheteur'},
  visio:{t:['Visite en visio','Video viewing'],d:['En direct, par appel vidéo','Live, by video call'],i:'video',dur:30,lead:'acheteur'},
  appel:{t:['Appel ou visio','Phone or video call'],d:['Faire le point sur votre projet','Talk through your plans'],i:'phone',dur:30,lead:'autre'}};
const bkT=k=>BK[k].t[EN?1:0],bkD=k=>BK[k].d[EN?1:0];
const DEF_DISPO={jours:{1:[['09:00','12:00'],['14:00','19:00']],2:[['09:00','12:00'],['14:00','19:00']],3:[['09:00','12:00'],['14:00','19:00']],4:[['09:00','12:00'],['14:00','19:00']],5:[['09:00','12:00'],['14:00','19:00']],6:[['09:00','12:00']]},pas:30,delaiMin:24,horizon:21};
const toMin=s=>{const[h,m]=String(s).split(':').map(Number);return h*60+(m||0)},hm=t=>pad(Math.floor(t/60))+':'+pad(t%60),ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const longDate=(s,loc=LOC)=>new Date(s+'T12:00').toLocaleDateString(loc,{weekday:'long',day:'numeric',month:'long'});
/* heures : « 14h00 » en français, « 14:00 » en anglais ; le Royaume-Uni a toujours une heure de moins que Paris */
const hShow=h=>EN?h:h.replace(':','h'),hUK=h=>{const[a,b]=h.split(':').map(Number);return pad((a+23)%24)+':'+pad(b)};
const slotCache={};
async function getSlots(type){
  if(slotCache[type])return slotCache[type];
  try{const r=await fetch('/api/slots?type='+encodeURIComponent(type),{cache:'no-store'});if(r.ok&&(r.headers.get('content-type')||'').includes('json')){const d=await r.json();if(d&&Array.isArray(d.jours))return slotCache[type]={...d,live:true}}}catch(_){}
  return slotCache[type]={...localSlots(type),live:false};
}
const FER={};
function ferie(d){const y=d.getFullYear();if(!FER[y]){const a=y%19,b=Math.floor(y/100),c=y%100,e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-Math.floor(b/4)-g+15)%30,l=(32+2*e+2*Math.floor(c/4)-h-c%4)%7,m=Math.floor((a+11*h+22*l)/451),n=h+l-7*m+114,P=new Date(y,Math.floor(n/31)-1,n%31+1);
  FER[y]=new Set(['01-01','05-01','05-08','07-14','08-15','11-01','11-11','12-25'].map(x=>y+'-'+x).concat([1,39,50].map(k=>ymd(new Date(y,P.getMonth(),P.getDate()+k)))))}return FER[y].has(ymd(d))}
function localSlots(type){
  const dur=(BK[type]||{}).dur||45,D=DEF_DISPO,out=[],now=new Date(),min=new Date(now.getTime()+D.delaiMin*36e5);
  for(let i=0;i<=D.horizon&&out.length<14;i++){
    const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()+i),h=[];if(ferie(d))continue;
    (D.jours[d.getDay()]||[]).forEach(([a,b])=>{for(let t=toMin(a);t+dur<=toMin(b);t+=D.pas){if(new Date(d.getFullYear(),d.getMonth(),d.getDate(),0,t)>=min)h.push(hm(t))}});
    if(h.length)out.push({d:ymd(d),h});
  }
  return{type,duree:dur,jours:out};
}
function icsText(o){
  const [y,m,d]=o.date.split('-').map(Number),[hh,mm]=o.time.split(':').map(Number),f=x=>`${x.getUTCFullYear()}${pad(x.getUTCMonth()+1)}${pad(x.getUTCDate())}T${pad(x.getUTCHours())}${pad(x.getUTCMinutes())}00`;
  const st=new Date(Date.UTC(y,m-1,d,hh,mm)),en=new Date(st.getTime()+o.dur*6e4),now=new Date(),e=s=>String(s||'').replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/([,;])/g,'\\$1');
  const stamp=`${now.getUTCFullYear()}${pad(now.getUTCMonth()+1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Ismail Oujdi Immobilier//Rendez-vous//'+(EN?'EN':'FR'),'CALSCALE:GREGORIAN','METHOD:PUBLISH',
    'BEGIN:VTIMEZONE','TZID:Europe/Paris','BEGIN:DAYLIGHT','TZOFFSETFROM:+0100','TZOFFSETTO:+0200','TZNAME:CEST','DTSTART:19700329T020000','RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU','END:DAYLIGHT',
    'BEGIN:STANDARD','TZOFFSETFROM:+0200','TZOFFSETTO:+0100','TZNAME:CET','DTSTART:19701025T030000','RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU','END:STANDARD','END:VTIMEZONE',
    'BEGIN:VEVENT',`UID:${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}@ismail-oujdi`,`DTSTAMP:${stamp}`,`DTSTART;TZID=Europe/Paris:${f(st)}`,`DTEND;TZID=Europe/Paris:${f(en)}`,
    `SUMMARY:${e(o.title)}`,`LOCATION:${e(o.loc)}`,`DESCRIPTION:${e(o.desc)}`,
    'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+T('Rappel : rendez-vous demain','Reminder: appointment tomorrow'),'TRIGGER:-P1D','END:VALARM','BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+T('Rappel : rendez-vous dans 2 heures','Reminder: appointment in 2 hours'),'TRIGGER:-PT2H','END:VALARM',
    'END:VEVENT','END:VCALENDAR'].join('\r\n')+'\r\n';
}
function gcalUrl(o){const [y,m,d]=o.date.split('-').map(Number),[hh,mm]=o.time.split(':').map(Number),st=new Date(Date.UTC(y,m-1,d,hh,mm)),en=new Date(st.getTime()+o.dur*6e4),f=x=>`${x.getUTCFullYear()}${pad(x.getUTCMonth()+1)}${pad(x.getUTCDate())}T${pad(x.getUTCHours())}${pad(x.getUTCMinutes())}00`;
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent(o.title)+'&dates='+f(st)+'/'+f(en)+'&ctz=Europe/Paris&details='+encodeURIComponent(o.desc)+'&location='+encodeURIComponent(o.loc)}
/* après la réservation : ce qui se passe ensuite et comment s'y préparer */
function bkNext(type){
  const L={estimation:[T('La suite','What happens next'),[T('Je vous appelle la veille pour confirmer.','I call you the day before to confirm.'),T('Visite de 45 minutes à 1 heure, sans engagement.','A 45-minute to 1-hour visit, with no obligation.'),T('Avis de valeur écrit sous 48 h, avec mes conseils pour vendre au meilleur prix.','A written valuation within 48 hours, with my advice on getting the best price.')],
      T('Utile si vous les avez (facultatif)','Useful if you have them (optional)'),[T('Titre de propriété','Title deed (titre de propriété)'),T('Dernier avis de taxe foncière','Latest property tax notice (taxe foncière)'),T('Diagnostics déjà réalisés (DPE…)','Existing surveys (DPE energy rating…)'),T('Factures de travaux','Invoices for work done'),T('Appartement : charges et procès-verbaux d\'assemblée générale','Flat: service charges and minutes of general meetings')]],
    visite:[T('La suite','What happens next'),[T('Je vous confirme le rendez-vous et l\'adresse exacte.','I confirm the appointment and the exact address.'),T('Visite commentée : posez toutes vos questions.','A guided viewing: ask me anything.')],
      T('Pour faire une offre plus vite','To make an offer faster'),[T('Une simulation de financement ou un accord de principe bancaire','A mortgage simulation or an agreement in principle'),T('Vos critères indispensables, pour comparer sereinement','Your must-haves, to compare with a clear head')]],
    visio:[T('La suite','What happens next'),[T('Je vous appelle en vidéo à l\'heure dite (WhatsApp ou lien envoyé).','I video call you at the agreed time (WhatsApp or a link I send you).'),T('Je fais la visite en direct, pièce par pièce, et je réponds à vos questions.','I show you round live, room by room, and answer your questions.')],null,null]}[type];
  if(!L)return '';
  return `<div class="bk-next"><p class="ty-k">${L[0]}</p><ol class="ty-steps">${L[1].map(x=>`<li>${x}</li>`).join('')}</ol>${L[2]?`<p class="ty-k">${L[2]}</p><ul class="ty-docs">${L[3].map(x=>`<li>${x}</li>`).join('')}</ul>`:''}</div>`;
}
function booking(el){
  if(el._bk)return;el._bk=1;
  const types=(el.dataset.types||'estimation').split(',').filter(t=>BK[t]);if(!types.length)return;
  let type=types.includes(el.dataset.type)?el.dataset.type:types[0];
  const sj=params.get('sujet');if(sj&&types.includes('appel')&&!/^(estimation|vente|vente-rapide)$/.test(sj))type='appel';
  const st={type,day:null,time:null,slots:null,bien:null};
  if(el.dataset.bien)fetchAnnonces().then(l=>{st.bien=l.find(a=>String(a.id)===el.dataset.bien)||null});
  const view=/^(visite|visio)$/.test(type);
  el.innerHTML=`<div class="bk">
  <div class="bk-step on" data-s="1">
    <div class="bk-h"><b>${view?T('Réserver une visite','Book a viewing'):T('Prendre rendez-vous','Book an appointment')}</b><small data-live></small></div>
    ${types.length>1?`<div class="bk-types" role="radiogroup" aria-label="${T('Type de rendez-vous','Appointment type')}">${types.map(t=>`<button type="button" class="bk-type${t===type?' on':''}" role="radio" aria-checked="${t===type}" data-t="${t}">${ico(BK[t].i)}<span><b>${bkT(t)}</b><small>${bkD(t)} · ${BK[t].dur} min</small></span></button>`).join('')}</div>`:''}
    <div class="bk-days" aria-label="${T('Choisissez un jour','Choose a day')}"></div>
    <div class="bk-times" aria-label="${T('Choisissez une heure','Choose a time')}"><p class="bk-none">${T('Chargement des créneaux…','Loading available times…')}</p></div>
    <button type="button" class="btn acc block" data-next disabled>${T('Choisir ce créneau','Choose this time')}</button>
    <p class="bk-note" data-note></p>
  </div>
  <form class="bk-step form" data-s="2" novalidate>
    <div class="bk-sum">${ico('cal')}<span data-sum></span><button type="button" class="btn link" data-back>${T('Modifier','Change')}</button></div>
    <div class="two"><input name="prenom" required placeholder="${T('Prénom','First name')}" autocomplete="given-name" aria-label="${T('Prénom','First name')}"><input name="nom" placeholder="${T('Nom','Last name')}" autocomplete="family-name" aria-label="${T('Nom','Last name')}"></div>
    <div class="two"><input name="telephone" type="tel" required placeholder="${T('Téléphone','Phone, with country code')}" autocomplete="tel" aria-label="${T('Téléphone','Phone number')}"><input name="email" type="email" placeholder="${T('E-mail (facultatif)','E-mail (optional)')}" autocomplete="email" aria-label="E-mail"></div>
    <input name="adresse" placeholder="${T('Adresse du bien à estimer','Address of the property to value')}" autocomplete="street-address" aria-label="${T('Adresse du bien à estimer','Address of the property to value')}" data-only="estimation">
    <textarea name="message" rows="2" placeholder="${T('Un mot sur votre projet (facultatif)','A few words about your plans (optional)')}" aria-label="Message"></textarea>
    <p hidden><input name="bot-field" tabindex="-1" autocomplete="off"></p>
    <button class="btn acc block" type="submit">${T('Confirmer le rendez-vous','Confirm the appointment')}</button>
    <p class="consent">${T('Vos données servent uniquement à organiser ce rendez-vous.','Your details are only used to arrange this appointment.')} <a href="${U('/mentions-legales/')}">${T('Confidentialité','Privacy')}</a></p>
  </form>
  <div class="bk-step bk-ok" data-s="3" aria-live="polite"></div></div>`;
  const days=$('.bk-days',el),times=$('.bk-times',el),next=$('[data-next]',el),form=$('form',el),ok=$('.bk-ok',el);
  const show=s=>{$$('.bk-step',el).forEach(x=>x.classList.toggle('on',x.dataset.s===String(s)));if(s>1){const f=s===2?$('input[name=prenom]',form):ok;if(f&&f.focus)f.focus({preventScroll:true})}};
  const only=()=>$$('[data-only]',form).forEach(i=>{const on=i.dataset.only===st.type;i.hidden=!on;i.required=on});
  const when=()=>EN?`${longDate(st.day)} at ${st.time} French time (${hUK(st.time)} in the UK)`:`${longDate(st.day)} à ${hShow(st.time)}`;
  async function load(){
    times.innerHTML=`<p class="bk-none">${T('Chargement des créneaux…','Loading available times…')}</p>`;next.disabled=true;
    const d=await getSlots(st.type);st.slots=d;
    $('[data-live]',el).textContent=d.live?T('Agenda en temps réel','Live diary'):'';
    $('[data-note]',el).textContent=(EN?'French time, one hour ahead of the UK. ':'Heure de Paris. ')+(d.live?T('Le créneau choisi est réservé dès votre confirmation.','The slot is reserved as soon as you confirm.'):T('Je vous confirme le créneau par SMS ou téléphone.','I will confirm the slot by text message or phone.'));
    renderDays();
  }
  function renderDays(){
    const J=st.slots.jours;
    if(!J.length){days.innerHTML='';times.innerHTML=`<p class="bk-none">${T('Aucun créneau libre en ligne pour le moment. Appelez-moi au','No free slot online at the moment. Call me on')} <a href="${esc(CONF.telHref||'#')}">${esc(EN?CONF.telIntl||CONF.tel||'':CONF.tel||'')}</a>.</p>`;return}
    if(!st.day||!J.some(j=>j.d===st.day))st.day=J[0].d;
    days.innerHTML=J.map(j=>{const dt=new Date(j.d+'T12:00');return `<button type="button" class="bk-day${j.d===st.day?' on':''}" data-d="${j.d}" aria-pressed="${j.d===st.day}" aria-label="${longDate(j.d)}"><small>${dt.toLocaleDateString(LOC,{weekday:'short'})}</small><b>${dt.getDate()}</b><em>${dt.toLocaleDateString(LOC,{month:'short'})}</em></button>`}).join('');
    renderTimes();
  }
  function renderTimes(){
    const j=st.slots.jours.find(x=>x.d===st.day);if(!j){times.innerHTML='';return}
    if(st.time&&!j.h.includes(st.time))st.time=null;
    times.innerHTML=j.h.map(h=>`<button type="button" class="bk-time${h===st.time?' on':''}" data-h="${h}" aria-pressed="${h===st.time}"${EN?` title="${hUK(h)} UK time"`:''}>${hShow(h)}</button>`).join('');
    next.disabled=!st.time;
  }
  el.addEventListener('click',e=>{
    const t=e.target.closest('.bk-type');if(t&&t.dataset.t!==st.type){st.type=t.dataset.t;st.time=null;$$('.bk-type',el).forEach(x=>{x.classList.toggle('on',x===t);x.setAttribute('aria-checked',String(x===t))});only();load();return}
    const d=e.target.closest('.bk-day');if(d){st.day=d.dataset.d;$$('.bk-day',el).forEach(x=>{x.classList.toggle('on',x===d);x.setAttribute('aria-pressed',String(x===d))});renderTimes();return}
    const h=e.target.closest('.bk-time');if(h){st.time=h.dataset.h;$$('.bk-time',el).forEach(x=>{x.classList.toggle('on',x===h);x.setAttribute('aria-pressed',String(x===h))});next.disabled=false;return}
    if(e.target.closest('[data-back]')){show(1);return}
  });
  next.addEventListener('click',()=>{if(!st.time)return;track('bk_slot',{k:st.type});$('[data-sum]',form).innerHTML=`<b>${bkT(st.type)}</b><br>${when()} · ${BK[st.type].dur} min`;only();show(2)});
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const bad=$$('input[required]:not([hidden])',form).find(i=>!i.value.trim());if(bad){bad.focus();toast(T('Merci de compléter : ','Please fill in: ')+bad.getAttribute('aria-label').toLowerCase());return}
    const fd=Object.fromEntries(new FormData(form));if(fd['bot-field'])return;
    const btn=$('[type=submit]',form);btn.disabled=true;btn.textContent=T('Réservation…','Booking…');
    const b=st.bien,ex=el.hasAttribute('data-from-estimator')&&window.__ioEstim?window.__ioEstim():{};
    const lead=BK[st.type].lead==='autre'?({achat:'acheteur',recherche:'acheteur',investissement:'investisseur',vente:'vendeur',estimation:'vendeur'}[sj]||'autre'):BK[st.type].lead;
    /* le message est lu dans le CRM : il reste en français */
    const data={...ex,...fd,kind:'rdv',type:lead,rdv_type:st.type,rdv_date:st.day,rdv_heure:st.time,rdv_duree:String(BK[st.type].dur),
      message:[`${BK[st.type].t[0]} le ${longDate(st.day,'fr-FR')} à ${st.time.replace(':','h')}`,b?`Bien : ${b.titre} (réf. ${b.ref||b.id})`:'',ex.message||'',fd.message||''].filter(Boolean).join('\n'),
      annonce_id:b?String(b.id):'',annonce_ref:b?(b.ref||''):'',commune_bien:ex.commune_bien||(b?b.commune:'')};
    const r=await postLead(data);
    btn.disabled=false;btn.textContent=T('Confirmer le rendez-vous','Confirm the appointment');
    if(r.status===409){toast(T('Ce créneau vient d\'être réservé : choisissez-en un autre.','This slot has just been taken: please choose another one.'));delete slotCache[st.type];st.time=null;show(1);load();return}
    if(!r.ok){toast(r.status===429?T('Trop de demandes envoyées : merci de m\'appeler directement.','Too many requests sent: please call me directly.'):T('Envoi impossible pour le moment : merci de m\'appeler.','Could not send right now: please call me.'));return}
    delete slotCache[st.type];
    const loc=st.type==='estimation'?(fd.adresse||T('Adresse du bien','Address of the property')):st.type==='visite'&&b?b.lieu:st.type==='visio'?T('Appel vidéo','Video call'):T('Par téléphone','By phone');
    const ev={date:st.day,time:st.time,dur:BK[st.type].dur,title:`${bkT(st.type)} ${T('avec','with')} Ismaïl Oujdi`,loc,desc:`${bkT(st.type)}${b?' : '+b.t:''}\nIsmaïl Oujdi, ${T('conseiller immobilier','estate agent')}\n${EN?CONF.telIntl||CONF.tel||'':CONF.tel||''}`};
    ok.innerHTML=`<div class="ck">${ico('check')}</div><h3>${r.live?T('Rendez-vous réservé','Appointment booked'):T('Demande envoyée','Request sent')}</h3>
      <p class="muted">${EN?`${bkT(st.type)} on <b>${when()}</b>.<br>${r.live?"It is now in Ismaïl's diary.":'I will confirm this slot by text message or phone.'}${st.type==='visio'?' I will call you on WhatsApp video at that time, or send you a link.':''} Add it to your calendar: you will get a reminder the day before and two hours before.`
        :`${bkT(st.type)} le <b>${when()}</b>.<br>${r.live?'Il est inscrit dans l\'agenda d\'Ismaïl.':'Je vous confirme ce créneau par SMS ou téléphone.'}${st.type==='visio'?' Je vous appelle en vidéo sur WhatsApp à l\'heure dite, ou je vous envoie un lien.':''} Ajoutez-le à votre agenda : un rappel vous sera proposé la veille et deux heures avant.`}</p>
      <div class="acts"><button type="button" class="btn" data-ics>${ico('cal')} ${T('Ajouter à mon agenda','Add to my calendar')}</button><a class="btn ghost" target="_blank" rel="noopener" href="${esc(gcalUrl(ev))}">${T('Google Agenda','Google Calendar')}</a></div>${bkNext(st.type)}`;
    $('[data-ics]',ok).addEventListener('click',()=>{const u=URL.createObjectURL(new Blob([icsText(ev)],{type:'text/calendar;charset=utf-8'})),l=document.createElement('a');l.href=u;l.download=T('rendez-vous-ismail-oujdi.ics','appointment-ismail-oujdi.ics');document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)});
    show(3);toast(r.live?T('Rendez-vous réservé','Appointment booked'):T('Demande envoyée','Request sent'));
  });
  only();
  const io2=('IntersectionObserver' in window)?new IntersectionObserver(es=>{if(es[0].isIntersecting){io2.disconnect();load()}},{rootMargin:'300px'}):null;
  io2?io2.observe(el):load();
}
$$('[data-booking]').forEach(booking);

/* ================= parcours guidés : je vends, j'achète, j'investis ================= */
/* options : [valeur française (envoyée au CRM), icône, valeur numérique, libellé anglais] */
const WZ={
  vendre:{k:['Je vends',"I'm selling"],q:[
    {id:'type',t:['Quel type de bien vendez-vous ?','What type of property are you selling?'],o:[['Maison','home',null,'House'],['Appartement','apart',null,'Flat'],['Immeuble','build',null,'Whole building'],['Terrain','leaf',null,'Land']],cols:1},
    {id:'ville',t:['Où se situe-t-il ?','Where is it?'],input:['Commune, ex. Tourlaville','Town, e.g. Tourlaville']},
    {id:'delai',t:['Quand souhaitez-vous vendre ?','When would you like to sell?'],o:[['Dès que possible','zap',null,'As soon as possible'],['Dans les 6 mois','cal',null,'Within 6 months'],["Dans l'année",'clock',null,'Within a year'],['Je me renseigne','search',null,'Just finding out']]}]},
  acheter:{k:["J'achète","I'm buying"],q:[
    {id:'type',t:['Quel bien cherchez-vous ?','What are you looking for?'],o:[['Maison','home',null,'House'],['Appartement','apart',null,'Flat'],['Immeuble','build',null,'Whole building'],['Terrain','leaf',null,'Land'],['Peu importe','search',null,'Anything']],cols:1},
    {id:'ville',t:['Dans quel secteur ?','Which area?'],sect:1},
    {id:'budget',t:['Quel est votre budget maximum ?','What is your maximum budget?'],o:[['150 000 €','euro',150000,'€150,000'],['200 000 €','euro',200000,'€200,000'],['250 000 €','euro',250000,'€250,000'],['300 000 €','euro',300000,'€300,000'],['400 000 €','euro',400000,'€400,000'],['Plus de 400 000 €','euro',0,'Over €400,000']],cols:1}]},
  investir:{k:["J'investis","I'm investing"],q:[
    {id:'type',t:["Quel type d'investissement ?",'What kind of investment?'],o:[['Immeuble de rapport','build',null,'Rental building'],['Petite surface (T1, T2)','apart',null,'Small flat (studio, 1 bedroom)'],['Location saisonnière','waves',null,'Holiday let'],['Je ne sais pas encore','help',null,'Not sure yet']]},
    {id:'budget',t:['Quel budget envisagez-vous ?','What budget do you have in mind?'],o:[['Moins de 100 000 €','euro',100000,'Under €100,000'],['100 000 à 200 000 €','euro',200000,'€100,000 to €200,000'],['200 000 à 350 000 €','euro',350000,'€200,000 to €350,000'],['Plus de 350 000 €','euro',0,'Over €350,000']],cols:1},
    {id:'prio',t:['Votre priorité ?','Your priority?'],o:[['La rentabilité','trend',null,'Yield'],["La sécurité de l'emplacement",'shield',null,'A safe location'],['La valorisation à long terme','spark',null,'Long-term growth']]}]}
};
const tx=x=>Array.isArray(x)?x[EN?1:0]:x;
function openWizard(kind,preset={}){
  const W=WZ[kind];if(!W)return;track('wz_start',{k:kind});
  const ans={...preset},lab={};let i=0;
  const m=modal('<div class="wz"></div>',tx(W.k)),box=$('.wz',m);
  const L2=(id,dflt)=>lab[id]||ans[id]||dflt;  // libellé affiché d'une réponse
  function step(){
    if(i>=W.q.length){result();return}
    const q=W.q[i];
    let body='';
    if(q.o)body=`<div class="wz-opts${q.cols?' cols':''}">${q.o.map((o,j)=>`<button type="button" class="wz-opt" data-j="${j}">${ico(o[1])}<span>${esc(EN?o[3]:o[0])}</span></button>`).join('')}</div>`;
    else if(q.sect)body=`<div class="wz-opts cols">${SECT.map(s=>`<button type="button" class="wz-opt" data-s="${esc(s.slug)}">${ico('pin')}<span>${esc(s.label||s.court)}</span></button>`).join('')}<button type="button" class="wz-opt" data-s="">${ico('map')}<span>${T('Tout le Nord-Cotentin','Anywhere in the Nord-Cotentin')}</span></button></div>`;
    else body=`<form class="wz-in"><input name="v" list="wz-dl" placeholder="${esc(tx(q.input))}" aria-label="${esc(tx(q.t))}" value="${esc(ans[q.id]||'')}" autocomplete="off"><datalist id="wz-dl">${Object.keys(CONF.prixM2||{}).map(c=>`<option value="${esc(c)}">`).join('')}</datalist><button class="btn" type="submit">${T('Continuer','Continue')}</button></form>`;
    box.innerHTML=`<div class="wz-prog">${W.q.map((_,j)=>`<i class="${j<=i?'on':''}"></i>`).join('')}</div><span class="wz-k">${tx(W.k)} · ${i+1} ${T('sur','of')} ${W.q.length}</span><h3 class="wz-q">${tx(q.t)}</h3>${body}${i?`<button type="button" class="wz-back">${T('Retour','Back')}</button>`:''}`;
    $$('.wz-opt',box).forEach(b=>b.addEventListener('click',()=>{if(q.sect)ans[q.id]=b.dataset.s;else{const o=q.o[+b.dataset.j];ans[q.id]=o[0];lab[q.id]=EN?o[3]:o[0];if(o[2]!=null)ans[q.id+'_v']=o[2]}i++;step()}));
    const f=$('form',box);if(f)f.addEventListener('submit',e=>{e.preventDefault();ans[q.id]=$('input',f).value.trim();i++;step()});
    const bk=$('.wz-back',box);if(bk)bk.addEventListener('click',()=>{i--;step()});
    m.focusFirst();
  }
  async function result(){
    track('wz_done',{k:kind});
    const list=await fetchAnnonces(),pm=CONF.prixM2||{};
    if(kind==='vendre'){
      const v=ans.ville||'',key=Object.keys(pm).find(c=>nk(c)===nk(v))||Object.keys(pm).find(c=>v&&nk(c).includes(nk(v))),p=key?pm[key]:0;
      const adv={'Dès que possible':["Pour vendre vite au bon prix, le plus efficace est une estimation sur place cette semaine : je vous remets un avis de valeur écrit sous 48 h.","To sell quickly at the right price, the most effective step is a valuation visit this week: you get a written valuation within 48 hours."],
        'Dans les 6 mois':["Six mois, c'est le bon délai pour préparer la vente : estimation, diagnostics et mise en valeur, sans précipitation.","Six months is the right time to prepare a sale: valuation, the compulsory surveys (diagnostics) and presentation, without rushing."],
        "Dans l'année":["Faites estimer dès maintenant : vous saurez quels petits travaux valorisent votre bien et à quel moment le mettre en vente.","Get a valuation now: you will know which small improvements add value and when to put the property on the market."],
        'Je me renseigne':["Commencez par une fourchette en ligne en une minute. Quand vous serez prêt, je viens voir le bien gratuitement.","Start with an online price range in one minute. When you are ready, I will come and see the property, free of charge."]}[ans.delai];
      box.innerHTML=`<span class="wz-k">${T('Votre prochaine étape','Your next step')}</span><div class="wz-res"><h3 class="wz-q">${esc(L2('type',T('Votre bien','Your property')))}${v?T(' à ',' in ')+esc(key||v):''}</h3>
        ${p?`<div><div class="big">${pm2(p)}</div><small class="muted">${T('Prix moyen indicatif du secteur : seule une estimation sur place fixe le juste prix.','Average guide price for the area: only an on-site valuation sets the right price.')}</small></div>`:''}
        <p class="muted" style="margin:0">${adv?tx(adv):''}</p>
        <div class="acts"><a class="btn acc" href="${U('/contact/')}?sujet=estimation#rdv">${ico('cal')} ${T("Réserver une visite d'estimation",'Book a valuation visit')}</a><a class="btn ghost" href="${U('/estimation/')}?ville=${encodeURIComponent(key||v)}&type=${encodeURIComponent(ans.type||'')}">${T('Fourchette en ligne en 1 minute','Online price range in 1 minute')}</a></div>
        <form class="wz-in" data-cb><input name="telephone" type="tel" required placeholder="${T('Ou laissez votre numéro : je vous rappelle','Or leave your number: I will call you back')}" aria-label="${T('Votre téléphone','Your phone number')}" autocomplete="tel"><button class="btn" type="submit">${T('Être rappelé','Call me back')}</button></form></div>`;
      $('form[data-cb]',box).addEventListener('submit',async e=>{e.preventDefault();const t=$('input',e.target).value.trim();if(!t)return;const r=await postLead({type:'vendeur',telephone:t,type_bien:ans.type||'',commune_bien:key||v,delai:ans.delai||'',message:`Parcours « Je vends » : ${ans.type||''} à ${key||v}, vente ${String(ans.delai||'').toLowerCase()}. Rappel demandé.`});if(r.ok){e.target.outerHTML=`<div class="form-ok" style="display:block">${T('Merci ! Je vous rappelle sous 24 h (jours ouvrés). Pour gagner du temps, vous pouvez aussi','Thank you! I will call you back within 24 hours (working days). To save time, you can also')} <a href="${U('/contact/')}?sujet=estimation#rdv" data-next="rdv">${T('choisir dès maintenant un créneau de visite','pick a visit slot right now')}</a>.</div>`}else toast(r.status===429?T('Trop de demandes envoyées : merci de m\'appeler directement.','Too many requests sent: please call me directly.'):T('Envoi impossible pour le moment : merci de m\'appeler.','Could not send right now: please call me.'))});
    }else if(kind==='acheter'){
      const s=SECT.find(x=>x.slug===ans.ville),type=ans.type&&ans.type!=='Peu importe'?ans.type:'',max=ans.budget_v||0;
      const c={type,max,min:0,surf:0,ch:0,pieces:0,tags:[],lieux:s?[{label:s.nom,test:a=>sectMatch(a,s)}]:[],ref:'',cp:'',text:[]};
      const r=list.filter(a=>!a.sold&&matchA(a,c)),q=[type,s?(s.court.includes(' et ')?s.nom:s.court):'',max?'max '+max:''].filter(Boolean).join(' ');
      box.innerHTML=`<span class="wz-k">${T('Votre sélection','Your selection')}</span><div class="wz-res"><div><div class="big">${EN?pl(r.length,'property','properties'):r.length+' bien'+(r.length>1?'s':'')}</div><small class="muted">${EN?(r.length?(r.length>1?'match':'matches')+' your search right now':'for now: properties often sell before they are advertised'):(r.length?(r.length>1?'correspondent':'correspond')+' à votre recherche en ce moment':'pour l\'instant : les biens partent souvent avant d\'être publiés')}</small></div>
        ${r.length?`<div class="mini">${r.slice(0,3).map(a=>`<a href="${ficheUrl(a)}"><img src="${esc(a.photos[0])}" alt=""><span><b>${esc(a.t)}</b><small>${eur(a.prix)} · ${esc(a.lieu)}</small></span></a>`).join('')}</div>`:''}
        <div class="acts">${r.length?`<a class="btn" href="${U('/acheter/')}?q=${encodeURIComponent(q)}">${EN?(r.length>1?'See the '+r.length+' properties':'See the property'):'Voir '+(r.length>1?'les '+r.length+' biens':'le bien')}</a>`:''}<a class="btn ghost" href="${U('/recherche-sur-mesure/')}">${T('Confier ma recherche','Let me search for you')}</a></div>
        <form class="wz-in" data-al><input name="email" type="email" required placeholder="${T("Votre e-mail pour l'alerte",'Your e-mail for the alert')}" aria-label="${T('Votre e-mail','Your e-mail')}" autocomplete="email"><button class="btn acc" type="submit">${ico('bell')} ${T("Créer l'alerte",'Create the alert')}</button></form></div>`;
      $('form[data-al]',box).addEventListener('submit',async e=>{e.preventDefault();const em=$('input',e.target).value.trim();if(!em)return;
        const cr={type,communes:s?s.communes:[],zones:s?[s.nom]:[],budgetMin:0,budgetMax:max,surfaceMin:0,chambresMin:0,tags:[]};
        const rr=await postLead({kind:'alerte',type:'acheteur',email:em,type_bien:type,secteurs:s?s.nom:'',budget:max?String(max):'',criteres:JSON.stringify(cr),message:`Alerte e-mail (parcours « J'achète ») : ${[type||'tous types',s?s.nom:'tout le Nord-Cotentin',max?'jusqu\'à '+max.toLocaleString('fr-FR')+' €':'budget libre'].join(', ')}`});
        if(rr.ok){e.target.outerHTML=`<div class="form-ok" style="display:block">${T("Alerte créée. Je vous écris dès qu'un bien correspond.",'Alert created. I will write to you as soon as a property matches.')}</div>`;toast(T('Alerte créée','Alert created'))}});
    }else{
      const inv=list.filter(a=>!a.sold&&a.tags.includes('invest')),adv={'Immeuble de rapport':["Un immeuble de rapport mutualise les risques locatifs. À Cherbourg, l'arsenal, l'hôpital et les étudiants entretiennent la demande.","A rental building spreads the letting risk. In Cherbourg, the naval dockyard, the hospital and students keep demand steady."],
        'Petite surface (T1, T2)':['Les T1 et T2 proches du centre et de la gare de Cherbourg se louent rapidement, avec une gestion simple.','Small flats near Cherbourg town centre and the station let quickly and are simple to manage.'],
        'Location saisonnière':['La côte des Isles, le Val de Saire et la Hague attirent les vacanciers : vérifiez les règles locales et le potentiel avant l\'achat.','The Côte des Isles, the Val de Saire and La Hague attract holidaymakers: check the local rules and the potential before buying.'],
        'Je ne sais pas encore':['Parlons de votre objectif : rendement, patrimoine ou fiscalité, la bonne stratégie dépend de vous.','Let us talk about your goal: income, long-term wealth or tax, the right strategy depends on you.']}[ans.type];
      box.innerHTML=`<span class="wz-k">${T('Votre projet','Your project')}</span><div class="wz-res"><h3 class="wz-q">${esc(L2('type',T('Investissement locatif','Buy-to-let investment')))}</h3><p class="muted" style="margin:0">${adv?tx(adv):''} ${T('Priorité :','Priority:')} ${esc(String(L2('prio','')).toLowerCase())}.</p>
        <div><div class="big">${inv.length}</div><small class="muted">${EN?(inv.length===1?'property':'properties')+' with rental potential for sale right now':'bien'+(inv.length>1?'s':'')+' à potentiel locatif en vente en ce moment'}</small></div>
        <div class="acts"><a class="btn" href="${U('/acheter/')}?tags=invest">${T('Voir les biens investisseurs','See investment properties')}</a><a class="btn ghost" href="${U('/investir/')}#simulateur">${T('Simuler la rentabilité','Work out the yield')}</a><a class="btn acc" href="${U('/contact/')}?sujet=investissement#rdv">${ico('cal')} ${T('En parler avec Ismaïl','Talk it through with Ismaïl')}</a></div></div>`;
    }
    m.focusFirst();
  }
  step();
}
document.addEventListener('click',e=>{const t=e.target.closest('[data-wizard]');if(!t||e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();const p={};if(t.dataset.ville){const s=SECT.find(x=>x.court===t.dataset.ville||x.nom===t.dataset.ville);if(s)p.ville=s.slug}openWizard(t.dataset.wizard,p)});

/* ================= pages communes ================= */
$$('[data-hero-map]').forEach(el=>{
  const L=window.L;if(!L)return;const [lat,lng,z]=el.dataset.heroMap.split(',').map(Number);
  const m=L.map(el,{zoomControl:false,attributionControl:false,dragging:false,scrollWheelZoom:false,doubleClickZoom:false,boxZoom:false,keyboard:false,touchZoom:false,zoomSnap:.25,fadeAnimation:true}).setView([lat,lng],z+.25);
  L.tileLayer(ESRI('World_Imagery'),{maxZoom:19}).addTo(m);
  const h=el.closest('.hero');if(h&&!$('.credit',h))h.insertAdjacentHTML('beforeend',`<p class="credit">${T('Imagerie satellite','Satellite imagery')} © Esri, Maxar, IGN</p>`);
});
$$('[data-commune-map]').forEach(async el=>{
  const L=window.L;if(!L)return;let o;try{o=JSON.parse(el.dataset.communeMap)}catch(_){return}
  const map=L.map(el,{scrollWheelZoom:false,zoomControl:true}).setView(o.centre,o.zoom);TILES.plan().addTo(map);
  const [list,gj]=await Promise.all([fetchAnnonces(),GEO()]);
  if(gj&&o.geo.length){const names=new Set(o.geo);const hi=L.geoJSON(gj,{filter:f=>names.has(f.properties.nom),style:{color:'#9A694E',weight:2,fillColor:'#9A694E',fillOpacity:.12},interactive:false}).addTo(map);try{map.fitBounds(hi.getBounds(),{padding:[16,16]})}catch(_){}}
  else L.circle(o.centre,{radius:1800,color:'#9A694E',weight:2,fillColor:'#9A694E',fillOpacity:.1,interactive:false}).addTo(map);
  list.filter(a=>sectMatch(a,o)).forEach((a,i)=>L.marker(coordsOf(a,i),{icon:pinIcon(L,a,'c-'+a.id),title:a.t}).addTo(map).bindPopup(popHtml(a),{className:'mp-popup',maxWidth:280,minWidth:260,offset:[0,-34]}));
});
const cc=$('[data-commune-count]'),cg=$('.cards[data-annonces="commune"]');
if(cc&&cg)fetchAnnonces().then(list=>{const s={communes:(cg.dataset.communes||'').split('|').filter(Boolean),quartiers:(cg.dataset.quartiers||'').split('|').filter(Boolean)};const n=list.filter(a=>!a.sold&&sectMatch(a,s)).length;if(n){cc.textContent=n;cc.nextElementSibling.textContent=EN?`${n>1?'properties':'property'} for sale with Ismaïl`:`bien${n>1?'s':''} en vente avec Ismaïl`}});

/* ================= formulaires → CRM (/api/leads) ; sinon Netlify Forms + boîte locale ================= */
async function postLead(data){
  if(data['bot-field'])return{ok:true,live:false};
  data={...data};if(EN)data.langue='en';
  if(!data.canal)data.canal=SESS.s+(SESS.h?' ('+SESS.h+')':'');  // origine de la visite : Google, Facebook, accès direct…
  if(!data.page)data.page=location.pathname;
  let res=null;
  try{const r=await fetch('/api/leads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    if(r.ok)res={ok:true,status:r.status,live:true};
    else if(r.status===409||r.status===429||r.status===400)return{ok:false,status:r.status};
  }catch(_){}
  if(!res){
    try{const inbox=JSON.parse(localStorage.getItem('cci_inbox')||'[]');inbox.push({...data,id:Date.now().toString(36),recu:new Date().toISOString(),source:'Site web'});localStorage.setItem('cci_inbox',JSON.stringify(inbox))}catch(_){}
    try{const fd=new URLSearchParams();fd.set('form-name','contact');Object.entries(data).forEach(([k,v])=>fd.set(k,typeof v==='string'?v:JSON.stringify(v)));await fetch('/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:fd.toString()})}catch(_){}
    res={ok:true,live:false};
  }
  leadDone(data);
  return res;
}
/* nature de la demande pour la mesure du tunnel : rendez-vous, alerte, estimation, ou projet déclaré */
function leadCat(d){
  if(d.kind==='rdv')return 'rdv-'+(BK[d.rdv_type]?d.rdv_type:'appel');
  if(d.kind==='alerte')return 'alerte';
  if(d.demande==='estimation-email'||d.demande==='rappel')return 'estimation';
  if(d.demande==='recherche')return 'recherche';
  return {vendeur:'vendeur',acheteur:'acheteur',investisseur:'investisseur'}[d.type]||'autre';
}
const segOf=d=>d.type==='vendeur'?'v':(d.type==='acheteur'||d.type==='investisseur'||d.kind==='alerte')?'a':'o';
function leadDone(d){
  const k=leadCat(d);track('lead',{k,sg:segOf(d)});DL('generate_lead',{lead_type:k});
  try{localStorage.setItem('io_lead',String(Date.now()))}catch(_){}
  const n=$('.nudge');if(n)n.remove();
}
function collect(form){
  const fd=new FormData(form),pick=n=>$$(`[data-group="${n}"] .on`,form).map(b=>b.dataset.v).join(', ');
  $$('[data-group][data-field]',form).forEach(g=>fd.set(g.dataset.field,pick(g.dataset.group)));
  return Object.fromEntries(fd);
}
/* après une demande : ce qui se passe ensuite, et la prochaine étape utile (le tunnel continue) */
const CR_EN={Matin:'morning',Midi:'lunchtime','Après-midi':'afternoon',Soir:'evening'};
function tyConf(kind,d){
  const rdv={a:U('/contact/')+'?sujet=estimation#rdv',l:T("Réserver la visite d'estimation",'Book the valuation visit'),i:'cal',k:'rdv'},
    methode={a:U('/vendre/'),l:T('Découvrir ma méthode de vente','See how I sell'),k:'methode'},
    biens={a:U('/acheter/'),l:T('Voir les biens à vendre','See properties for sale'),i:'search',k:'biens'},
    h=n=>T(`Merci${n?' '+n:''}, votre demande est bien reçue.`,`Thank you${n?', '+n:''}, your request has been received.`),
    soon=T('Je vous réponds sous 24 h (jours ouvrés).','I will get back to you within 24 hours (working days).'),
    cr=String(d.creneau||'').split(/,\s*/).filter(Boolean);
  const vente=[T("Visite d'estimation gratuite, sans engagement",'A free valuation visit, with no obligation'),T('Avis de valeur écrit sous 48 h','A written valuation within 48 hours'),T('Mise en vente au juste prix, à votre rythme','Sale at the right price, at your own pace')];
  return {
    estimation:{h:n=>T(`C'est noté${n?', '+n:''} !`,`Thank you${n?', '+n:''}!`),p:T('Je compare votre bien aux ventes récentes du secteur et vous envoie votre estimation affinée par e-mail sous 24 h (jours ouvrés).','I am comparing your property with recent sales nearby and will e-mail you a refined valuation within 24 hours (working days).'),
      s:[T('Estimation affinée par e-mail, sous 24 h','A refined valuation by e-mail within 24 hours'),T('Si vous le souhaitez, visite gratuite et avis de valeur écrit','If you wish, a free visit and a written valuation'),vente[2]],x:[rdv,methode]},
    rappel:{h,p:T('Je vous rappelle sous 24 h (jours ouvrés)','I will call you back within 24 hours (working days)')+(cr.length?T(', de préférence : ','; ideally: ')+esc((EN?cr.map(x=>CR_EN[x]||x):cr.map(x=>x.toLowerCase())).join(', ')):'')+'.',
      s:[T('Un court appel pour comprendre votre projet','A short call to understand your plans'),vente[0],vente[1]],x:[rdv,methode]},
    vendeur:{h,p:soon,s:[T('Un échange sur votre projet de vente','A chat about your plans to sell'),vente[0],vente[1]],x:[rdv,{a:U('/estimation/'),l:T('Fourchette en ligne en 1 minute','Online price range in 1 minute'),k:'estimation'}]},
    acheteur:{h,p:T('Je vous recontacte sous 24 h (jours ouvrés) pour préciser votre recherche.','I will get back to you within 24 hours (working days) to fine-tune your search.'),
      s:[T('Un échange sur votre projet et votre financement','A chat about your plans and your financing'),T('Une sélection de biens, y compris hors annonces','A selection of properties, including off-market ones'),T('Des visites organisées au bon moment','Viewings arranged at the right time')],x:[biens,{w:'acheter',l:T('Créer une alerte e-mail','Set up an e-mail alert'),i:'bell',k:'alerte'}]},
    investisseur:{h,p:soon,s:[T('Un échange sur votre objectif : rendement, patrimoine ou fiscalité','A chat about your goal: income, long-term wealth or tax'),T('Une sélection de biens à potentiel locatif','A selection of properties with rental potential'),T('Une étude de rentabilité avant toute offre','A yield study before any offer')],
      x:[{a:U('/investir/')+'#simulateur',l:T('Simuler la rentabilité','Work out the yield'),i:'trend',k:'simulateur'},{a:U('/acheter/')+'?tags=invest',l:T('Voir les biens investisseurs','See investment properties'),k:'biens'}]},
    autre:{h,p:soon,s:null,x:[biens,{a:U('/estimation/'),l:T('Estimer mon bien','Value my property'),k:'estimation'}]}
  }[kind]||null;
}
function thanks(host,kind,d){
  const C=tyConf(kind,d)||tyConf('autre',d),n=d.prenom?esc(String(d.prenom).trim().split(/\s+/)[0]):'',inEst=!!host.closest('#estimator');
  const btn=(x,i)=>{const c=`btn ${i?'ghost':'acc'}`,ic=x.i?ico(x.i)+' ':'';
    if(inEst&&x.k==='rdv')return `<button type="button" class="${c}" data-est-c="visite" data-next="rdv">${ic}${x.l}</button>`;
    if(x.w)return `<button type="button" class="${c}" data-wizard="${x.w}" data-next="${x.k}">${ic}${x.l}</button>`;
    return `<a class="${c}" href="${x.a}" data-next="${x.k}">${ic}${x.l}</a>`};
  const p=document.createElement('div');p.className='ty';p.setAttribute('role','status');p.tabIndex=-1;
  p.innerHTML=`<div class="ck">${ico('check')}</div><h3>${C.h(n)}</h3><p class="muted">${C.p}</p>${C.s?`<p class="ty-k">${T('La suite','What happens next')}</p><ol class="ty-steps">${C.s.map(x=>`<li>${x}</li>`).join('')}</ol>`:''}<div class="acts">${C.x.map(btn).join('')}</div>`;
  [...host.children].forEach(c=>{c.hidden=true});host.append(p);
  try{p.focus({preventScroll:true})}catch(_){}
  p.scrollIntoView({block:'nearest',behavior:REDUCE?'auto':'smooth'});
}
function bindLead(form){
  if(!form||form._b)return;form._b=1;
  form.addEventListener('submit',async e=>{
    e.preventDefault();const btn=$('button[type=submit]',form);btn.disabled=true;
    let data=collect(form);if(form.dataset.demande)data.demande=form.dataset.demande;
    if(form.closest('#estimator')&&window.__ioEstim){  // demande faite depuis le résultat de l'estimation : on joint le bien et la fourchette (message lu dans le CRM, en français)
      const ex=window.__ioEstim(),note=data.demande==='estimation-email'?'Souhaite recevoir une estimation affinée par e-mail.':data.demande==='rappel'?'Souhaite être rappelé'+(data.creneau?' ('+data.creneau.toLowerCase()+')':'')+'.':'';
      data={...ex,...data,message:[ex.message,note].filter(Boolean).join('\n')};
    }
    const r=await postLead(data);btn.disabled=false;
    if(r.ok){thanks(form,form.dataset.thanks||{vendeur:'vendeur',acheteur:'acheteur',investisseur:'investisseur'}[data.type]||'autre',data);toast(T('Demande envoyée','Request sent'))}
    else toast(r.status===429?T('Trop de demandes envoyées : merci de m\'appeler directement.','Too many requests sent: please call me directly.'):T('Envoi impossible pour le moment : merci de m\'appeler.','Could not send right now: please call me.'));
  });
}
$$('form[data-lead]').forEach(bindLead);
$$('[data-prefill]').forEach(i=>{const v=params.get(i.dataset.prefill);if(v)i.value=v});

/* ================= estimation en 4 étapes ================= */
const est=$('#estimator');
if(est){
  const steps=$$('.step',est),bars=$$('.prog i',est);let k=0;
  const PRIX=CONF.prixM2||{};
  const ville=$('#e-ville');ville.innerHTML=Object.keys(PRIX).map(v=>`<option>${esc(v)}</option>`).join('');
  const pv=params.get('ville')||params.get('q');if(pv){const o=[...ville.options].find(o=>nk(o.value)===nk(pv))||[...ville.options].find(o=>nk(o.value).includes(nk(pv)));if(o)ville.value=o.value}
  const pt=params.get('type');if(pt){const b=$(`[data-group=e-type] [data-v="${CSS.escape(pt)}"]`,est);if(b)$$('[data-group=e-type] button',est).forEach(x=>x.classList.toggle('on',x===b))}
  let started=false,shown=false;
  const show=()=>{const last=k===steps.length-1;steps.forEach((s,i)=>s.classList.toggle('on',i===k));bars.forEach((b,i)=>b.classList.toggle('on',i<=k));$('#e-prev').style.visibility=k?'visible':'hidden';$('#e-next').hidden=last;est.classList.toggle('last',last);
    if(last){calc();if(!shown){shown=true;track('est_result')}}};
  $('#e-next').onclick=()=>{if(!started){started=true;track('est_start')}k=Math.min(k+1,steps.length-1);show()};$('#e-prev').onclick=()=>{k=Math.max(k-1,0);show()};
  $('#e-surf').oninput=e=>$('#e-sv').textContent=area(+e.target.value);
  let last={};
  function calc(){
    const type=$('[data-group=e-type] .on',est).dataset.v,base=PRIX[ville.value]||2000,etat=+$('[data-group=e-etat] .on',est).dataset.v;
    const plus=$$('[data-group=e-plus] .on',est).reduce((s,b)=>s+ +b.dataset.v,0),tf={Maison:1,Appartement:1.05,Immeuble:.8,Terrain:.18}[type]||1;
    const m2=Math.round(base*tf*etat*(1+plus)),s=+$('#e-surf').value,mid=m2*s,r=n=>Math.round(n/1000)*1000;
    $('#e-range').textContent=eur(r(mid*.92))+' – '+eur(r(mid*1.08));$('#e-m2').textContent='≈ '+pm2(m2)+' · '+ville.value+(gbp(mid)?` · ${gbp(mid*.92)} – ${gbp(mid*1.08)}`:'');
    const adr=($('#e-adr')||{}).value||'';
    const lo=r(mid*.92).toLocaleString('fr-FR'),hi=r(mid*1.08).toLocaleString('fr-FR');
    const msg=`Estimation en ligne${EN?' (site anglais)':''} : ${type} de ${s} m² à ${ville.value}${adr?' ('+adr+')':''}, état « ${$('[data-group=e-etat] .on',est).textContent.trim()} »${plus?', atouts : '+$$('[data-group=e-plus] .on',est).map(b=>b.textContent.trim()).join(', '):''}. Fourchette indicative affichée : ${lo} € – ${hi} €.`;
    last={type_bien:type,commune_bien:ville.value,surface:String(s),adresse:adr,estimation_basse:String(r(mid*.92)),estimation_haute:String(r(mid*1.08)),message:msg};
  }
  /* résultat : trois suites possibles (visite, estimation par e-mail, rappel) */
  const ch=$('.est-ch',est);
  const pick=c=>{if(!ch)return;$$('.est-c',ch).forEach(b=>{const on=b.dataset.c===c;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))});$$('.est-p',est).forEach(x=>{x.hidden=x.dataset.p!==c})};
  if(ch)ch.addEventListener('click',e=>{const b=e.target.closest('.est-c');if(b)pick(b.dataset.c)});
  est.addEventListener('click',e=>{const a=e.target.closest('[data-est-c]');if(!a)return;e.preventDefault();pick(a.dataset.estC);ch.scrollIntoView({block:'nearest',behavior:REDUCE?'auto':'smooth'});const f=$('.est-c.on',ch);if(f)f.focus({preventScroll:true})});
  window.__ioEstim=()=>{calc();return last};
  show();
}

/* ================= calculateur d'honoraires ================= */
const fc=$('#fee-calc');
if(fc){const B=CONF.bareme||[];const p=$('input',fc);
  const f=()=>{const v=+p.value,t=B.find(x=>v<=x[0])||B[B.length-1];const fee=t[2]==='forfait'?t[1]:v*t[1]/100;$('[data-pv]',fc).textContent=eur(v);$('[data-fee]',fc).textContent=eur(fee);$('[data-net]',fc).textContent=eur(v-fee);$('[data-pct]',fc).textContent=EN?(fee/v*100).toFixed(1)+'%':(fee/v*100).toFixed(1).replace('.',',')+' %'};
  p.addEventListener('input',f);f();
  const tb=$('#bareme');if(tb)tb.innerHTML=B.map((x,i)=>`<tr><td>${x[0]>=1e12?T('Plus de ','Over ')+eur(B[i-1][0]):i?T('De ','From ')+eur(B[i-1][0]+1)+T(' à ',' to ')+eur(x[0]):T('Jusqu\'à ','Up to ')+eur(x[0])}</td><td><b>${x[2]==='forfait'?eur(x[1])+T(' forfait',' flat fee'):EN?x[1]+'% incl. VAT':String(x[1]).replace('.',',')+' % TTC'}</b></td></tr>`).join('');}

/* ================= simulateur d'investissement locatif ================= */
const inv=$('#invest-sim');
if(inv){const g=id=>+$('#'+id).value;
  const pct=v=>EN?(+v).toFixed(2).replace(/\.?0+$/,'')+'%':String(v).replace('.',',')+' %';
  const c=()=>{$$('[data-out-of]',inv).forEach(o=>{const i=$('#'+o.dataset.outOf);o.textContent=i.dataset.unit==='%'?pct(i.value):i.dataset.unit==='ans'?i.value+T(' ans',' years'):(+i.value?eur(+i.value):T('0 €','€0'))});
    const prix=g('i-prix'),trav=g('i-trav'),loyer=g('i-loyer'),ch=g('i-ch'),tf=g('i-tf'),ap=g('i-ap'),tx=g('i-tx')/1200,n=g('i-du')*12;
    const cout=prix*1.08+trav,an=loyer*12,brut=an/cout*100,net=(an*.92-ch-tf)/cout*100,kk=Math.max(0,cout-ap),men=kk?kk*tx/(1-Math.pow(1+tx,-n)):0,cf=loyer*.92-ch/12-tf/12-men;
    $('#o-cout').textContent=eur(cout);$('#o-brut').textContent=EN?brut.toFixed(2)+'%':brut.toFixed(2).replace('.',',')+' %';$('#o-net').textContent=EN?net.toFixed(2)+'%':net.toFixed(2).replace('.',',')+' %';$('#o-men').textContent=men?eur(men):T('0 €','€0');
    const o=$('#o-cf');o.textContent=(cf>=0?'+':'−')+(EN?'€'+fr(Math.abs(cf))+' / month':fr(Math.abs(cf))+' € / mois');o.style.color=cf>=0?'#e2c3ad':'#ffb199'};
  $$('input',inv).forEach(i=>i.addEventListener('input',c));c();}

/* ================= compteurs animés ================= */
function countUp(el){const to=+el.dataset.count,pre=el.dataset.prefix||'',suf=el.dataset.suffix||'';if(REDUCE||!to){el.textContent=pre+fr(to)+suf;return}
  let t0=null;const stp=t=>{if(t0===null)t0=t;const p=Math.min(1,(t-t0)/1400);el.textContent=pre+fr(to*(1-Math.pow(1-p,3)))+suf;if(p<1)requestAnimationFrame(stp)};requestAnimationFrame(stp)}
const cio=('IntersectionObserver' in window)?new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){cio.unobserve(e.target);countUp(e.target)}}),{threshold:.6}):null;
const stat=$('[data-stat="vendus"]');
if(stat)fetchAnnonces().then(l=>{const n=l.filter(a=>a.sold).length;if(n)stat.dataset.count=n});
$$('[data-count]').forEach(el=>{if(cio)cio.observe(el)});

/* ================= invitation discrète : estimation pour les vendeurs, alerte pour les acheteurs =================
   Une fois par visite au plus, après un vrai temps de lecture (ou quand la souris quitte la page sur ordinateur) ;
   jamais après une demande envoyée (30 jours) ni après une fermeture (14 jours). */
(()=>{
  const kind=['accueil','vendre','honoraires','faq','conseiller','secteurs','commune'].includes(GROUP)?'vendre':['annonce','investir','guide'].includes(GROUP)?'acheter':'';
  if(!kind)return;
  const D=864e5,num=k=>{try{return +localStorage.getItem(k)||0}catch(_){return Date.now()}};
  try{if(sessionStorage.getItem('io_nudge'))return}catch(_){return}
  if(Date.now()-num('io_lead')<30*D||Date.now()-num('io_nudge_x')<14*D)return;
  const t0=Date.now();let shown=false,deep=false;
  const busy=()=>document.body.classList.contains('nav-open')||$('.modal')||$('.nudge')||(document.activeElement&&document.activeElement.matches('input,textarea,select'));
  function show(){
    if(shown||busy())return;shown=true;
    try{sessionStorage.setItem('io_nudge','1')}catch(_){}
    removeEventListener('scroll',onScroll);document.removeEventListener('mouseout',onOut);clearInterval(tick);
    const ville=$('a[href*="/estimation/?ville="],a[href*="/valuation/?ville="]'),est=ville?ville.getAttribute('href'):U('/estimation/');
    const C=kind==='vendre'
      ?{e:T('Estimation gratuite','Free valuation'),h:T('Combien vaut votre bien ?','How much is your property worth?'),p:T('Une fourchette de prix en 1 minute, sans inscription.','A price range in 1 minute, no sign-up.'),b:`<a class="btn acc" href="${esc(est)}">${T('Estimer mon bien','Value my property')} ${ico('right')}</a>`}
      :{e:T('Alerte e-mail','E-mail alert'),h:T('Ne manquez pas le prochain bien','Don\'t miss the next property'),p:T('Recevez en priorité les biens qui correspondent à votre recherche, parfois avant leur mise en ligne.','Be the first to hear about properties matching your search, sometimes before they go online.'),b:`<button type="button" class="btn acc" data-wizard="acheter">${ico('bell')} ${T('Créer mon alerte','Set up my alert')}</button>`};
    const n=document.createElement('aside');n.className='nudge';n.setAttribute('aria-label',C.e);
    n.innerHTML=`<button type="button" class="nudge-x" aria-label="${T('Fermer','Close')}">${ico('x')}</button><span class="eyebrow">${C.e}</span><b class="nudge-h">${C.h}</b><p>${C.p}</p>${C.b}`;
    document.body.append(n);requestAnimationFrame(()=>requestAnimationFrame(()=>n.classList.add('on')));
    track('nudge_show',{k:kind});
    const close=()=>{n.classList.remove('on');setTimeout(()=>n.remove(),300);document.removeEventListener('keydown',key)};
    const key=e=>{if(e.key==='Escape'&&!$('.modal')){track('nudge_close',{k:kind});try{localStorage.setItem('io_nudge_x',String(Date.now()))}catch(_){}close()}};
    document.addEventListener('keydown',key);
    n.addEventListener('click',e=>{
      if(e.target.closest('.nudge-x')){track('nudge_close',{k:kind});try{localStorage.setItem('io_nudge_x',String(Date.now()))}catch(_){}close()}
      else if(e.target.closest('.btn')){track('nudge_click',{k:kind});close()}
    });
  }
  const ready=()=>Date.now()-t0>=20000&&deep;
  const onScroll=()=>{const h=document.documentElement.scrollHeight-innerHeight;if(h<=0||scrollY/h>=.5)deep=true;if(ready())show()};
  const onOut=e=>{if(!e.relatedTarget&&e.clientY<=0&&Date.now()-t0>=8000&&matchMedia('(hover:hover) and (pointer:fine)').matches)show()};
  addEventListener('scroll',onScroll,{passive:true});document.addEventListener('mouseout',onOut);
  const tick=setInterval(()=>{if(document.hidden)return;if(document.documentElement.scrollHeight<=innerHeight*1.3)deep=true;if(ready())show()},2000);
})();

window.IO={fetchAnnonces,card,toast,esc,eur,parseQuery,openWizard};
})();
