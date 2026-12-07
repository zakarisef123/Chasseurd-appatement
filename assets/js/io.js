/* Ismaïl Oujdi Immobilier — scripts du site (aucune dépendance ; Leaflet chargé uniquement sur /acheter/) */
(function(){
'use strict';
const $=(s,c=document)=>c.querySelector(s),$$=(s,c=document)=>[...c.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>{const n=parseFloat(String(v??'').replace(/[^\d.,-]/g,'').replace(',','.'));return isFinite(n)?n:0};
const eur=n=>n?Math.round(n).toLocaleString('fr-FR')+' €':'Prix sur demande';
const CONF=window.IO_CONF||{};
const params=new URLSearchParams(location.search);

/* ---------- interface commune ---------- */
const burger=$('.burger'),menu=$('.menu');
if(burger)burger.addEventListener('click',()=>{const o=menu.classList.toggle('open');burger.setAttribute('aria-expanded',o);burger.textContent=o?'✕':'☰';document.body.style.overflow=o?'hidden':''});
const io=('IntersectionObserver' in window)?new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.1}):null;
const observe=()=>$$('.reveal:not(.in)').forEach(el=>io?io.observe(el):el.classList.add('in'));observe();
$$('[data-year]').forEach(e=>e.textContent=new Date().getFullYear());
function toast(m){let t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';t.className='toast';t.setAttribute('role','status');document.body.append(t)}t.textContent=m;t.classList.add('on');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('on'),2600)}
function segs(root){$$('[data-group]',root).forEach(g=>$$('button',g).forEach(b=>b.addEventListener('click',()=>{if(g.hasAttribute('data-multi'))b.classList.toggle('on');else $$('button',g).forEach(x=>x.classList.toggle('on',x===b));g.dispatchEvent(new Event('change'))})))}
segs(document);

/* ---------- favoris ---------- */
let favs=new Set();try{favs=new Set(JSON.parse(localStorage.getItem('io_favs')||'[]'))}catch(_){}
const favCount=()=>$$('[data-fav-count]').forEach(e=>{e.textContent=favs.size;e.hidden=!favs.size});favCount();
function toggleFav(id){id=String(id);favs.has(id)?favs.delete(id):favs.add(id);try{localStorage.setItem('io_favs',JSON.stringify([...favs]))}catch(_){}favCount();toast(favs.has(id)?'Ajouté à vos favoris ♥':'Retiré des favoris');return favs.has(id)}

/* ---------- annonces (CRM serveur → /api/annonces, sinon /annonces.json exporté du CRM) ---------- */
let cache=null;
async function fetchAnnonces(){
  if(cache)return cache;
  for(const u of ['/api/annonces','/annonces.json']){
    try{const r=await fetch(u,{cache:'no-store'});if(r.ok&&(r.headers.get('content-type')||'').includes('json')){const d=await r.json();if(Array.isArray(d)){cache=d.map(norm);return cache}}}catch(_){}
  }
  return cache=[];
}
function norm(a){
  const txt=(a.titre+' '+a.description+' '+(a.atouts||'')).toLowerCase(),st=String(a.statut||'À vendre');
  const sold=/vendu|compromis|acte/i.test(st),soldLabel=/vendu/i.test(st)?'Vendu':'Compromis',ex=/exclu/i.test(st)||a.exclusivite==='Oui';
  const tags=[];
  if(num(a.terrain)>0||/jardin/.test(txt))tags.push('jardin');if(/garage|stationnement|parking/.test(txt))tags.push('garage');
  if(/vue mer|aperçu mer|vue sur la mer|plage|bord de mer/.test(txt))tags.push('mer');
  if(/immeuble|rapport|invest|locati|lou[ée]/.test(txt)||a.type==='Immeuble')tags.push('invest');
  if(num(a.chambres)>=3)tags.push('3ch');if(/plain-pied|plain pied/.test(txt))tags.push('pp');
  const lieu=a.quartier&&a.quartier!==a.commune?a.quartier+(a.cp?' ('+a.cp+')':''):a.commune+(a.cp&&a.commune!=='Cherbourg-en-Cotentin'?'':a.cp?' ('+a.cp+')':'');
  return {...a,lieu,prix:num(a.prix),surface:num(a.surface),pieces:num(a.pieces),chambres:num(a.chambres),terrain:num(a.terrain),photos:(a.photos||[]).filter(Boolean).length?(a.photos||[]).filter(Boolean):['/assets/img/photos-a-venir.svg'],nophoto:!(a.photos||[]).filter(Boolean).length,sold,soldLabel,ex,tags,
    badge:sold?['sold',st]:ex?['ex','Exclusivité']:/offre/i.test(st)?['off',st]:/nouveau/i.test(st)?['new','Nouveauté']:null};
}
const DPE={A:'#009c6d',B:'#52b153',C:'#a5cc4f',D:'#e3c81c',E:'#f0b33b',F:'#eb8235',G:'#d7221f'};
const ficheUrl=a=>'/annonce/?id='+encodeURIComponent(a.id);
function card(a){
  const m2=a.prix&&a.surface?Math.round(a.prix/a.surface).toLocaleString('fr-FR')+' €/m²':'';
  return `<article class="pc reveal${a.sold?' is-sold':''}" data-id="${esc(a.id)}" tabindex="0">
  <div class="im" style="background-image:url('${esc(a.photos[0]||'')}')">${a.badge?`<span class="badge ${a.badge[0]}">${esc(a.badge[1])}</span>`:''}
  <button class="heart${favs.has(String(a.id))?' on':''}" data-heart="${esc(a.id)}" aria-label="Ajouter aux favoris">${favs.has(String(a.id))?'♥':'♡'}</button></div>
  <div class="bd"><div class="pr">${eur(a.prix)}<small>${m2}</small></div><h3>${esc(a.titre)}</h3><div class="mt">${esc(a.lieu)}</div>
  <div class="ft">${a.surface?`<span><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.4 2.4 0 0 1 0-3.4l2.6-2.6a2.4 2.4 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2M11.5 9.5l2-2M8.5 6.5l2-2M17.5 15.5l2-2"/></svg> ${a.surface} m²</span>`:''}${a.pieces?`<span><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 4h3a2 2 0 0 1 2 2v14M2 20h3M13 20h9M10 12v.01"/><path d="M13 4.56v16.18a1 1 0 0 1-1.24.97L5 20V5.56a2 2 0 0 1 1.51-1.94l4-1A2 2 0 0 1 13 4.56Z"/></svg> ${a.pieces} p.</span>`:''}${a.chambres?`<span><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9"/></svg> ${a.chambres} ch.</span>`:''}${a.dpe?`<span style="margin-left:auto"><span class="dpe-m" style="background:${DPE[a.dpe]||'#999'}">${esc(a.dpe)}</span></span>`:''}</div></div></article>`;
}
function bindCards(root,list,onOpen){
  $$('.pc',root).forEach(el=>{
    const a=list.find(x=>String(x.id)===el.dataset.id);
    const open=e=>{if(e.target.closest('[data-heart]'))return;onOpen?onOpen(a):location.href=ficheUrl(a)};
    el.addEventListener('click',open);el.addEventListener('keydown',e=>{if(e.key==='Enter')open(e)});
  });
  $$('[data-heart]',root).forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();const on=toggleFav(b.dataset.heart);b.classList.toggle('on',on);b.textContent=on?'♥':'♡';root.dispatchEvent(new Event('favchange'))}));
  observe();
}
window.IO={fetchAnnonces,card,toast,esc,eur};

/* blocs « dernières annonces » / « ventes récentes » */
$$('[data-annonces]').forEach(async el=>{
  const mode=el.dataset.annonces,n=+el.dataset.limit||6,list=await fetchAnnonces();
  let l=mode==='vendus'?list.filter(a=>a.sold):mode==='invest'?list.filter(a=>a.tags.includes('invest')):mode==='dispo'?list.filter(a=>!a.sold):list;
  l=l.slice(0,n);
  if(!l.length){const s=el.closest('[data-hide-empty]');if(s)s.hidden=true;else el.innerHTML='<div class="empty">Aucun bien pour le moment — revenez bientôt ou créez une alerte.</div>';return}
  el.innerHTML=l.map(card).join('');bindCards(el,l,window.innerWidth>760&&$('#drawer')?openDrawer:null);
});
$$('[data-rail-prev],[data-rail-next]').forEach(b=>b.addEventListener('click',()=>{const r=$(b.dataset.railPrev||b.dataset.railNext);r.scrollBy({left:(b.dataset.railNext?1:-1)*350,behavior:'smooth'})}));

/* ---------- recherche d'accueil ---------- */
const hs=$('#home-search');
if(hs){
  const go={acheter:'/acheter/',estimer:'/estimation/',chercher:'/recherche-sur-mesure/'};let mode='acheter';
  $$('.tabs button',hs).forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.mode;$$('.tabs button',hs).forEach(x=>x.classList.toggle('on',x===b));$('[data-lbl]',hs).textContent={acheter:'Rechercher',estimer:'Estimer',chercher:'Lancer ma recherche'}[mode];$$('[data-only]',hs).forEach(f=>f.hidden=!f.dataset.only.split(' ').includes(mode))}));
  hs.addEventListener('submit',e=>{e.preventDefault();const p=new URLSearchParams();const q=$('[name=q]',hs).value.trim(),t=$('[name=type]',hs).value,m=$('[name=max]',hs).value;if(q)p.set('q',q);if(t)p.set('type',t);if(m&&mode!=='estimer')p.set('max',m);location.href=go[mode]+(p.toString()?'?'+p:'')});
  fetchAnnonces().then(l=>{const dl=$('#dl-communes');if(dl)dl.innerHTML=[...new Set([...l.map(a=>a.commune),...Object.keys(COORDS).map(cap)])].sort().map(c=>`<option value="${esc(c)}">`).join('')});
}
function cap(s){return s.replace(/(^|[\s-])\S/g,m=>m.toUpperCase())}

/* ---------- coordonnées approximatives des communes (pour la carte) ---------- */
const COORDS={'cherbourg-en-cotentin':[49.633,-1.622],'cherbourg':[49.639,-1.616],'cherbourg-octeville':[49.632,-1.635],'tourlaville':[49.637,-1.57],'équeurdreville-hainneville':[49.646,-1.66],'la glacerie':[49.607,-1.583],'querqueville':[49.665,-1.7],
'le vast':[49.617,-1.364],'montebourg':[49.488,-1.379],'le rozel':[49.48,-1.84],'valognes':[49.509,-1.47],'les pieux':[49.513,-1.806],'bricquebec-en-cotentin':[49.47,-1.633],'barfleur':[49.671,-1.264],'saint-vaast-la-hougue':[49.588,-1.268],
'la hague':[49.665,-1.84],'saint-pierre-église':[49.668,-1.402],'quettehou':[49.594,-1.302],'flamanville':[49.53,-1.866],'bretteville':[49.653,-1.523],'martinvast':[49.598,-1.67],'tollevast':[49.583,-1.632],'sideville':[49.596,-1.695],'brix':[49.546,-1.58],'siouville-hague':[49.56,-1.84],'saint-sauveur-le-vicomte':[49.387,-1.531],'surtainville':[49.457,-1.817],'le rozel':[49.48,-1.84],'barneville-carteret':[49.383,-1.75]};
const CP={'50100':[49.638,-1.619],'50130':[49.626,-1.652],'50120':[49.646,-1.666],'50110':[49.637,-1.57],'50470':[49.607,-1.583],'50460':[49.665,-1.7]};
function coordsOf(a,i){
  if(a.lat&&a.lng)return [+a.lat,+a.lng];
  const cp=String(a.cp||'').match(/(50\d{3})/)||(String(a.titre||'')+' '+String(a.commune||'')+' '+String(a.id||'')).match(/\b(50\d{3})\b/);
  const k=String(a.commune||'').toLowerCase().replace(/\s*\(.*\)/,'').trim();
  const c=(cp&&CP[cp[1]])||COORDS[k]||COORDS[Object.keys(COORDS).find(x=>k.includes(x))]||COORDS.cherbourg;
  const h=[...String(a.id||i)].reduce((s,ch)=>(s*31+ch.charCodeAt(0))>>>0,7),ang=(h%360)*Math.PI/180,r=.004+((h>>>9)%6)*.0016;
  return [c[0]+r*Math.sin(ang),c[1]+r*1.5*Math.cos(ang)];
}
const kPrice=a=>!a.prix?'—':a.prix>=1e6?(a.prix/1e6).toFixed(1).replace('.',',')+' M€':Math.round(a.prix/1000)+' k€';
const ESRI=n=>`https://server.arcgisonline.com/ArcGIS/rest/services/${n}/MapServer/tile/{z}/{y}/{x}`;
const TILES={
  plan:()=>window.L.tileLayer(ESRI('World_Topo_Map'),{attribution:'Fond © Esri, OpenStreetMap, IGN',maxZoom:19}),
  sat:()=>window.L.layerGroup([window.L.tileLayer(ESRI('World_Imagery'),{attribution:'Imagerie © Esri, Maxar, IGN',maxZoom:19}),
    window.L.tileLayer(ESRI('Reference/World_Boundaries_and_Places'),{maxZoom:19})])
};
/* zone d'intervention : vraies limites communales du Nord-Cotentin (IGN, arrondissement de Cherbourg) */
const ZONE_BOUNDS=[[49.30,-1.96],[49.73,-1.22]];
const GEO=()=>GEO.p||(GEO.p=fetch('/assets/data/cotentin-communes.geojson').then(r=>r.ok?r.json():null).catch(()=>null));
const nk=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z]+/g,' ').trim();
const PM=(()=>{const o={};Object.entries((window.IO_CONF||{}).prixM2||{}).forEach(([k,v])=>o[nk(k)]=v);return o})();
const pmLo=Math.min(...Object.values(PM)),pmHi=Math.max(...Object.values(PM));
function pmColor(v){const t=pmHi>pmLo?(v-pmLo)/(pmHi-pmLo):.5,a=[240,233,222],b=[122,78,52];return `rgb(${a.map((x,i)=>Math.round(x+(b[i]-x)*t)).join(',')})`}
function communesLayer(L,gj,o={}){
  const count={};(o.list||[]).forEach(a=>{const k=nk(a.commune);count[k]=(count[k]||0)+1});
  const st=f=>{const v=PM[nk(f.properties.nom)];return{color:'#9A694E',weight:o.mini?.6:.8,opacity:o.mini?.4:.5,fillColor:o.prix&&v?pmColor(v):'#9A694E',fillOpacity:o.prix&&v?.55:(count[nk(f.properties.nom)]?.10:.03)}};
  const lay=L.geoJSON(gj,{style:st,interactive:!o.mini,onEachFeature:(f,l)=>{if(o.mini)return;
    const n=f.properties.nom,v=PM[nk(n)],c=count[nk(n)]||0;
    l.bindTooltip(`<b>${esc(n)}</b>${v?`<span>${v.toLocaleString('fr-FR')} €/m² (indicatif)</span>`:''}${c?`<span>${c} bien${c>1?'s':''}</span>`:''}`,{sticky:true,className:'com-tip',direction:'top',offset:[0,-8]});
    l.on('mouseover',()=>l.setStyle({weight:2.5,opacity:1,fillOpacity:Math.max(.18,st(f).fillOpacity)}));l.on('mouseout',()=>lay.resetStyle(l));
    l.on('click',e=>{if(e.originalEvent&&e.originalEvent.target.closest('.mpin'))return;l._map.fitBounds(l.getBounds(),{padding:[40,40],maxZoom:13})})}});
  lay.setPrix=on=>{o.prix=on;lay.setStyle(st)};
  return lay;
}
function pinHtml(a,id){const cls=a.sold?'s':a.ex?'x':'a';return `<span class="mpin ${cls}" data-pin="${esc(id)}">${a.sold?a.soldLabel:kPrice(a)}</span>`}
function popHtml(a){
  const m2=a.prix&&a.surface?Math.round(a.prix/a.surface).toLocaleString('fr-FR')+' €/m²':'';
  const ft=[a.surface?a.surface+' m²':'',a.pieces?a.pieces+' pièces':'',a.chambres?a.chambres+' ch.':''].filter(Boolean).join(' · ');
  return `<div class="mpop"><div class="ph" style="background-image:url('${esc(a.photos[0]||'')}')">${a.badge?`<span class="badge ${a.badge[0]}">${esc(a.badge[1])}</span>`:''}</div>
  <div class="bd"><div class="pr">${a.sold?(a.soldLabel==='Vendu'?'Vendu':'Sous compromis'):eur(a.prix)}${m2&&!a.sold?`<small>${m2}</small>`:''}</div><b>${esc(a.titre)}</b><div class="mt">${esc(a.lieu)}${ft?' · '+esc(ft):''}</div>
  <div class="ac"><a class="btn sm" href="${ficheUrl(a)}">Voir le bien</a>${a.sold?'':`<a class="btn ghost sm" href="/acheter/?bien=${encodeURIComponent(a.id)}">Visiter</a>`}</div></div></div>`;
}

const clusterGroup=L=>L.markerClusterGroup?L.markerClusterGroup({showCoverageOnHover:false,maxClusterRadius:42,spiderfyOnMaxZoom:true,spiderfyDistanceMultiplier:1.6,
  iconCreateFunction:c=>L.divIcon({className:'',iconSize:[0,0],html:`<span class="mclu">${c.getChildCount()}<small>biens</small></span>`})}):L.layerGroup();
/* ---------- page Carte ---------- */
const mapApp=$('#map-app');
if(mapApp)(async()=>{
  const list=await fetchAnnonces(),L=window.L;
  const el={list:$('#mp-list'),count:$('#mp-count'),type:$('#mp-type'),max:$('#mp-max'),prix:$('#mp-prix'),zone:$('#mp-zone')};
  let statut=params.get('statut')||'dispo';if(params.get('type'))el.type.value=params.get('type');
  $$('#mp-statut button').forEach(b=>b.classList.toggle('on',b.dataset.v===statut));
  if(!L){$('#bigmap').innerHTML='<div class="empty" style="margin:20px">La carte n\'a pas pu se charger. <a href="/acheter/">Voir la liste des biens</a></div>'}
  let map=null,base=null,markers={},prixLayer=null,zoneLayer=null,pts={},group=null;
  list.forEach((a,i)=>pts[a.id]=coordsOf(a,i));
  if(L){
    map=L.map('bigmap',{zoomControl:false,scrollWheelZoom:true,minZoom:8}).setView([49.58,-1.55],10);
    L.control.zoom({position:'topleft'}).addTo(map);
    base=TILES.plan().addTo(map);group=clusterGroup(L).addTo(map);
    zoneLayer=L.layerGroup();GEO().then(gj=>{if(!gj)return;const c=communesLayer(L,gj,{list,prix:el.prix.checked});zoneLayer.addLayer(c);zoneLayer.com=c;c.bringToBack()});
    const pm=(window.IO_CONF||{}).prixM2||{},vals=Object.values(pm);const lo=Math.min(...vals),hi=Math.max(...vals);
    prixLayer=L.layerGroup(Object.entries(pm).map(([c,v])=>{const k=c.toLowerCase();const p=COORDS[k]||COORDS[Object.keys(COORDS).find(x=>x.includes(k)||k.includes(x))];if(!p)return null;
      const t=hi>lo?(v-lo)/(hi-lo):.5;
      return L.marker(p,{interactive:false,zIndexOffset:-1000,icon:L.divIcon({className:'',iconSize:[0,0],html:`<span class="m2chip" style="--t:${t.toFixed(2)}"><b>${Math.round(v).toLocaleString('fr-FR')} €/m²</b>${esc(c.replace('Cherbourg-en-Cotentin','Cherbourg'))}</span>`})})}).filter(Boolean));
    if(el.zone.checked)zoneLayer.addTo(map);
    el.zone.addEventListener('change',()=>el.zone.checked?zoneLayer.addTo(map):zoneLayer.remove());
    el.prix.addEventListener('change',()=>{el.prix.checked?prixLayer.addTo(map):prixLayer.remove();if(zoneLayer.com)zoneLayer.com.setPrix(el.prix.checked)});
    $$('[data-layer]').forEach(b=>b.addEventListener('click',()=>{$$('[data-layer]').forEach(x=>x.classList.toggle('on',x===b));base.remove();base=TILES[b.dataset.layer]().addTo(map);base.bringToBack&&base.bringToBack()}));
  }
  function rows(){const t=el.type.value,mx=num(el.max.value)||Infinity;
    return list.filter(a=>(statut==='tous'||(statut==='vendus'?a.sold:!a.sold))&&(!t||a.type===t)&&(!a.prix||a.prix<=mx)).sort((a,b)=>(a.sold-b.sold)||(b.prix-a.prix));}
  function item(a){const ft=[a.surface?a.surface+' m²':'',a.pieces?a.pieces+' p.':''].filter(Boolean).join(' · ');
    return `<article class="mp-item${a.sold?' is-sold':''}" data-id="${esc(a.id)}" tabindex="0"><div class="th" style="background-image:url('${esc(a.photos[0]||'')}')"></div>
    <div class="bd"><div class="pr">${a.sold?(a.soldLabel==='Vendu'?'Vendu':'Sous compromis'):eur(a.prix)}</div><b>${esc(a.titre)}</b><span class="mt">${esc(a.lieu)}${ft?' · '+esc(ft):''}</span>${a.badge&&!a.sold?`<span class="badge ${a.badge[0]}">${esc(a.badge[1])}</span>`:''}</div></article>`}
  function hl(id,on){const c=$(`.mp-item[data-id="${CSS.escape(String(id))}"]`,el.list);if(c)c.classList.toggle('hl',!!on);const p=$(`[data-pin="${CSS.escape(String(id))}"]`);if(p)p.classList.toggle('hl',!!on);if(markers[id])markers[id].setZIndexOffset(on?1000:0)}
  function focus(a){if(!map)return location.href=ficheUrl(a);const m=markers[a.id];if(m&&group.zoomToShowLayer){group.zoomToShowLayer(m,()=>{map.panTo(pts[a.id]);m.openPopup()})}else{map.flyTo(pts[a.id],Math.max(map.getZoom(),13),{duration:.8});if(m)setTimeout(()=>m.openPopup(),650)}
    if(innerWidth<=900)$('#bigmap').scrollIntoView({behavior:'smooth',block:'center'})}
  let fitPts=[];
  function draw(fit){
    const r=rows();el.count.textContent=r.length?`${r.length} bien${r.length>1?'s':''} ${statut==='vendus'?'vendu'+(r.length>1?'s':''):statut==='tous'?'au total':'à vendre'}`:'';
    el.list.innerHTML=r.length?r.map(item).join(''):'<div class="empty">Aucun bien ne correspond à ces critères pour le moment.</div>';
    $$('.mp-item',el.list).forEach(x=>{const a=r.find(y=>String(y.id)===x.dataset.id);x.addEventListener('mouseenter',()=>hl(a.id,1));x.addEventListener('mouseleave',()=>hl(a.id,0));x.addEventListener('click',()=>focus(a));x.addEventListener('keydown',e=>{if(e.key==='Enter')focus(a)})});
    if(!map)return;
    group.clearLayers();markers={};fitPts=[];
    r.forEach(a=>{const m=L.marker(pts[a.id],{icon:L.divIcon({className:'',iconSize:[0,0],html:pinHtml(a,a.id)}),riseOnHover:true,keyboard:true,title:a.titre}).addTo(group)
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

/* ---------- mini-carte (accueil) ---------- */
$$('[data-minimap]').forEach(async box=>{
  const L=window.L;if(!L){box.closest('section')?.remove();return}
  const list=(await fetchAnnonces()).filter(a=>!a.sold);
  const map=L.map(box,{zoomControl:false,dragging:false,scrollWheelZoom:false,doubleClickZoom:false,boxZoom:false,keyboard:false,touchZoom:false,attributionControl:true}).setView([49.58,-1.55],10);
  TILES.plan().addTo(map);GEO().then(gj=>{if(gj)communesLayer(L,gj,{mini:1,list}).addTo(map).bringToBack()});
  const p=[];list.forEach((a,i)=>{const c=coordsOf(a,i);p.push(c);L.marker(c,{icon:L.divIcon({className:'',iconSize:[0,0],html:pinHtml(a,'mini-'+a.id)})}).addTo(map).on('click',()=>location.href='/carte/?bien='+encodeURIComponent(a.id))});
  if(p.length)map.fitBounds(p,{padding:[50,50],maxZoom:11});
  const n=$('[data-minimap-count]');if(n)n.textContent=list.length;
});

/* ---------- page Acheter ---------- */
const app=$('#search-app');
if(app)(async()=>{
  const list=await fetchAnnonces();
  const f={q:$('#f-q'),type:$('#f-type'),max:$('#f-max'),sort:$('#f-sort'),chips:$('#f-chips'),count:$('#r-count'),grid:$('#r-grid'),favs:$('#f-favs')};
  if(params.get('q'))f.q.value=params.get('q');if(params.get('type'))f.type.value=params.get('type');if(params.get('max'))f.max.value=params.get('max');
  if(params.get('favs'))f.favs.classList.add('on');if(params.get('tag')){const c=$(`[data-tag="${params.get('tag')}"]`,f.chips);if(c)c.classList.add('on')}
  let map=null,markers={},agroup=null;
  function rows(){
    const q=f.q.value.trim().toLowerCase(),t=f.type.value,mx=num(f.max.value)||Infinity,tags=$$('.on[data-tag]',f.chips).map(b=>b.dataset.tag),onlyFav=f.favs.classList.contains('on');
    let r=list.filter(a=>(!q||(a.commune+' '+a.lieu+' '+a.titre+' '+a.ref).toLowerCase().includes(q))&&(!t||a.type===t)&&(!a.prix||a.prix<=mx)&&(!onlyFav||favs.has(String(a.id)))&&tags.every(g=>g==='dispo'?!a.sold:a.tags.includes(g)));
    const s=f.sort.value;r.sort((a,b)=>(a.sold-b.sold)||(s==='asc'?a.prix-b.prix:s==='desc'?b.prix-a.prix:s==='m2'?(a.prix/(a.surface||1))-(b.prix/(b.surface||1)):String(b.datePublication).localeCompare(String(a.datePublication))));
    return r;
  }
  function draw(){
    const r=rows();f.count.textContent=r.length+' bien'+(r.length>1?'s':'');
    f.grid.innerHTML=r.length?r.map(card).join(''):'<div class="empty">Aucun bien ne correspond pour l\'instant.<br><b>Créez une alerte</b> ci-dessous ou <a href="/recherche-sur-mesure/">confiez-moi votre recherche</a> : je cherche aussi hors annonces.</div>';
    bindCards(f.grid,r,openDrawer);
    $$('.pc',f.grid).forEach(el=>{el.addEventListener('mouseenter',()=>hl(el.dataset.id,1));el.addEventListener('mouseleave',()=>hl(el.dataset.id,0))});
    if(map){agroup.clearLayers();markers={};const pts=[];
      r.forEach((a,i)=>{const c=coordsOf(a,i);pts.push(c);const k=a.prix>=1e6?(a.prix/1e6).toFixed(1).replace('.',',')+' M€':Math.round(a.prix/1000)+' k€';
        const m=window.L.marker(c,{icon:window.L.divIcon({className:'',html:pinHtml(a,a.id),iconSize:[0,0]})}).addTo(agroup);
        m.on('click',()=>openDrawer(a));m.on('mouseover',()=>hl(a.id,1));m.on('mouseout',()=>hl(a.id,0));markers[a.id]=m});
      if(pts.length)map.fitBounds(pts,{padding:[50,50],maxZoom:12})}
    const u=new URLSearchParams();if(f.q.value)u.set('q',f.q.value);if(f.type.value)u.set('type',f.type.value);if(f.max.value)u.set('max',f.max.value);history.replaceState(null,'',location.pathname+(u.toString()?'?'+u:''));
  }
  function hl(id,on){const c=$(`.pc[data-id="${CSS.escape(String(id))}"]`,f.grid);if(c)c.classList.toggle('hl',!!on);const p=$(`[data-pin="${CSS.escape(String(id))}"]`);if(p){p.classList.toggle('hl',!!on);const m=markers[id];if(m)m.setZIndexOffset(on?1000:0)}}
  [f.q,f.type,f.max,f.sort].forEach(e=>e.addEventListener('input',draw));
  $$('[data-tag]',f.chips).forEach(b=>b.addEventListener('click',()=>{b.classList.toggle('on');draw()}));
  f.favs.addEventListener('click',()=>{f.favs.classList.toggle('on');draw()});
  f.grid.addEventListener('favchange',()=>{if(f.favs.classList.contains('on'))draw()});
  if(window.L){map=window.L.map('map',{scrollWheelZoom:false,zoomControl:true}).setView([49.6,-1.6],10);
    TILES.plan().addTo(map);agroup=clusterGroup(window.L).addTo(map);}
  else $('.mapbox').innerHTML='<div class="empty" style="margin:20px">Carte indisponible hors connexion.</div>';
  const mt=$('#map-toggle');if(mt)mt.addEventListener('click',()=>{const o=$('.mapbox').classList.toggle('open');mt.textContent=o?'Voir la liste':'Voir la carte';if(o&&map)setTimeout(()=>map.invalidateSize(),50)});
  draw();
  const deep=params.get('bien');if(deep){const a=list.find(x=>String(x.id)===deep);if(a)openDrawer(a)}
})();

/* ---------- volet de fiche (aperçu rapide) ---------- */
function slotsHTML(){
  const d=[];const t=new Date();while(d.length<5){t.setDate(t.getDate()+1);if(t.getDay()!==0)d.push(new Date(t))}
  return `<div class="slots" data-group="jour">${d.map((x,i)=>`<button type="button" class="slot${i?'':' on'}" data-v="${x.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})}"><small>${x.toLocaleDateString('fr-FR',{weekday:'short'})}</small><b>${x.getDate()}</b></button>`).join('')}</div>
  <div class="hours" data-group="heure">${['9h30','11h00','14h00','15h30','17h00','18h00','18h30','Samedi matin'].slice(0,8).map((h,i)=>`<button type="button" class="slot${i?'':' on'}" data-v="${h}">${h}</button>`).join('')}</div>`;
}
function feesHTML(a){
  return `<div class="fees-box"><div><span>Prix de vente</span><b>${eur(a.prix)}</b></div>${a.honoraires?`<div class="muted small" style="display:block">${esc(a.honoraires)}</div>`:''}</div>`;
}
function dpeHTML(a){
  if(!a.dpe)return '';
  return `<div class="dpe" aria-label="Classe énergie ${esc(a.dpe)}">${'ABCDEFG'.split('').map((l,i)=>`<span class="${l===a.dpe?'on':''}" style="background:${DPE[l]};width:${34+i*9}%">${l}${l===a.dpe?' — votre bien':''}</span>`).join('')}</div>${a.consoEnergie||a.ges||a.emissionsGES?`<p class="small muted">${a.consoEnergie?`Consommation : ${esc(a.consoEnergie)} kWh/m²/an (énergie primaire)`:''}${a.emissionsGES?` · Émissions : ${esc(a.emissionsGES)} kg CO₂/m²/an`:''}${a.ges?` · GES : classe ${esc(a.ges)}`:''}</p>`:''}${a.depensesEnergie?`<p class="small muted">Montant estimé des dépenses annuelles d'énergie pour un usage standard : ${esc(a.depensesEnergie)}.</p>`:''}`;
}
function visitForm(a,compact){
  return `<form class="form" data-lead data-visit>
   <input type="hidden" name="type" value="acheteur"><input type="hidden" name="annonce_ref" value="${esc(a.ref)}"><input type="hidden" name="annonce_id" value="${esc(a.id)}">
   <input type="hidden" name="message" value="Demande de visite : ${esc(a.titre)} (${esc(a.ref)})"><p hidden><input name="bot-field"></p>
   ${a.sold?`<p class="muted">Ce bien est ${esc(a.statut.toLowerCase())}. Laissez vos coordonnées : je vous propose des biens similaires avant leur mise en ligne.</p>`:`<b>Choisissez un créneau de visite</b>${slotsHTML()}`}
   <div class="two"><input name="prenom" required placeholder="Prénom" autocomplete="given-name"><input name="telephone" type="tel" required placeholder="Téléphone" autocomplete="tel"></div>
   ${compact?'':'<input name="email" type="email" placeholder="E-mail (facultatif)" autocomplete="email">'}
   <button class="btn acc block" type="submit">${a.sold?'Être prévenu des biens similaires':'Demander cette visite'}</button>
   <p class="consent">Vos données servent uniquement à traiter votre demande. <a href="/mentions-legales/">Confidentialité</a></p>
   <div class="form-ok">Merci ! Je vous confirme le rendez-vous par téléphone ou SMS rapidement.</div></form>`;
}
let drawer=null;
function openDrawer(a){
  if(!a)return;
  if(!drawer){drawer=document.createElement('div');drawer.innerHTML=`<div class="drawer-bg" data-close></div><aside class="drawer" id="drawer" role="dialog" aria-modal="true" aria-label="Fiche du bien"><div class="dh"><b class="ref"></b><div style="display:flex;gap:8px"><button data-share>↗ Partager</button><button data-close aria-label="Fermer">✕ Fermer</button></div></div><div class="db"></div><div class="df"></div></aside>`;document.body.append(drawer);
    $$('[data-close]',drawer).forEach(b=>b.addEventListener('click',closeDrawer));addEventListener('keydown',e=>{if(e.key==='Escape')closeDrawer()})}
  $('.ref',drawer).textContent='Réf. '+(a.ref||a.id);
  const ph=a.photos.length?a.photos:[''];
  $('.db',drawer).innerHTML=`<div class="gal${ph.length<3?' one':''}">${ph.slice(0,3).map((p,i)=>`<div data-lb="${i}" style="background-image:url('${esc(p)}')"></div>`).join('')}</div>
  <div class="dc">${a.badge?`<span class="pill">${esc(a.badge[1])}</span>`:''}<h2 style="margin:.4em 0 .1em;font-size:1.6rem">${esc(a.titre)}</h2><p class="muted" style="margin:0">${esc(a.lieu)}</p>
  <div style="font-size:1.9rem;font-weight:700;letter-spacing:-.03em;margin:8px 0">${eur(a.prix)}</div>
  <div class="facts">${a.surface?`<div><small>Surface</small><b>${a.surface} m²</b></div>`:''}${a.pieces?`<div><small>Pièces</small><b>${a.pieces}</b></div>`:''}${a.chambres?`<div><small>Chambres</small><b>${a.chambres}</b></div>`:''}${a.terrain?`<div><small>Terrain</small><b>${a.terrain.toLocaleString('fr-FR')} m²</b></div>`:''}</div>
  <p class="desc">${esc(String(a.description||'').split('\n\n').slice(0,2).join('\n\n'))}</p>
  <p><a class="btn ghost sm" href="${ficheUrl(a)}">Voir la fiche complète →</a></p>
  <h3>Honoraires</h3>${feesHTML(a)}${a.dpe?'<h3 style="margin-top:18px">Performance énergétique</h3>'+dpeHTML(a):''}
  <h3 style="margin-top:18px" id="d-visit">${a.sold?'Être alerté':'Visiter ce bien'}</h3>${visitForm(a,true)}</div>`;
  $('.df',drawer).innerHTML=`<div class="agent-mini"><img class="av" src="/assets/img/ismail-oujdi-avatar.webp" alt="" width="42" height="42"><div><b>Ismaïl Oujdi</b><br><small>Votre conseiller</small></div></div><a class="btn ghost" href="${esc(CONF.telHref||'#')}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg> Appeler</a><button class="btn acc" data-gov>${a.sold?'Être alerté':'Réserver une visite'}</button>`;
  $('[data-gov]',drawer).onclick=()=>$('#d-visit',drawer).scrollIntoView({behavior:'smooth'});
  $('[data-share]',drawer).onclick=()=>share(a);
  segs(drawer);bindLead($('form',drawer));bindLightbox($('.db',drawer),ph);
  $('.db',drawer).scrollTop=0;document.body.classList.add('drawer-open');setTimeout(()=>$('[data-close].drawer-bg,.dh [data-close]',drawer)?.focus?.(),320);
}
function closeDrawer(){document.body.classList.remove('drawer-open')}
async function share(a){const url=location.origin+ficheUrl(a);try{if(navigator.share){await navigator.share({title:a.titre,url});return}await navigator.clipboard.writeText(url);toast('Lien copié ✓')}catch(_){}}
function bindLightbox(root,ph){$$('[data-lb]',root).forEach(d=>d.addEventListener('click',()=>{let i=+d.dataset.lb;const lb=document.createElement('div');lb.className='lightbox';
  const show=()=>lb.innerHTML=`<img src="${esc(ph[i])}" alt="Photo ${i+1}"><button class="x" aria-label="Fermer">✕</button>${ph.length>1?'<button class="p" aria-label="Précédente">←</button><button class="n" aria-label="Suivante">→</button>':''}`;show();
  lb.addEventListener('click',e=>{if(e.target.matches('.p')){i=(i-1+ph.length)%ph.length;show()}else if(e.target.matches('.n')){i=(i+1)%ph.length;show()}else if(e.target===lb||e.target.matches('.x'))lb.remove()});document.body.append(lb)}))}

/* ---------- fiche complète /annonce/?id= ---------- */
const det=$('#annonce-detail');
if(det)(async()=>{
  const list=await fetchAnnonces(),a=list.find(x=>String(x.id)===params.get('id'));
  if(!a){det.innerHTML='<div class="empty" style="margin:40px 0">Ce bien n\'est plus en ligne. <a href="/acheter/">Voir les biens disponibles</a></div>';return}
  document.title=a.titre+' — '+a.lieu+' | Ismaïl Oujdi Immobilier';
  const md=$('meta[name=description]');if(md)md.content=`${a.titre} à ${a.lieu} : ${eur(a.prix)}, ${a.surface} m², ${a.pieces} pièces.`;
  const ph=a.photos.length?a.photos:[''];
  det.innerHTML=`<div class="crumbs"><a href="/">Accueil</a> › <a href="/acheter/">Acheter</a> › ${esc(a.lieu)}</div>
  <div class="gal${ph.length<3?' one':''}">${ph.slice(0,3).map((p,i)=>`<div data-lb="${i}" style="background-image:url('${esc(p)}')"></div>`).join('')}</div>
  ${ph.length>3?`<p class="small muted" style="margin-top:6px">${ph.length} photos — cliquez pour agrandir</p>`:''}
  <div class="detail"><div>
    ${a.badge?`<span class="pill">${esc(a.badge[1])}</span>`:''}<h1 style="font-size:clamp(1.7rem,3.6vw,2.5rem);margin:.4em 0 .15em">${esc(a.titre)}</h1><p class="muted">${esc(a.lieu)} · Réf. ${esc(a.ref)}</p>
    <div class="facts">${[['Surface',a.surface&&a.surface+' m²'],['Pièces',a.pieces],['Chambres',a.chambres],['Terrain',a.terrain&&a.terrain.toLocaleString('fr-FR')+' m²'],['Salle(s) de bains',a.sdb],["Salle(s) d'eau",a.salleEau],['WC',a.wc],['Garage',a.garages],['Stationnement',a.parkings&&a.parkings+' place(s)'],['Cuisine',a.cuisine],['État',a.etat],['Environnement',a.environnement],['Année',a.annee],['Chauffage',a.chauffage],['Étage',a.etage],['Copropriété',a.lots&&a.lots+' lots'],['Taxe foncière',a.taxeFonciere],['Disponibilité',a.disponibilite]].filter(x=>x[1]).map(x=>`<div><small>${x[0]}</small><b>${esc(x[1])}</b></div>`).join('')}</div>
    <h2 style="font-size:1.4rem">Description</h2><p class="desc">${esc(a.description)}</p>
    ${a.charges?`<p class="small muted">Bien en copropriété${a.lots?' de '+esc(a.lots)+' lots':''} — charges annuelles : ${eur(num(a.charges))}.</p>`:''}
    ${a.dpe?`<h2 style="font-size:1.4rem;margin-top:28px">Diagnostic de performance énergétique</h2>${dpeHTML(a)}`:''}
    <p class="small muted">Les informations sur les risques auxquels ce bien est exposé sont disponibles sur le site Géorisques : <a href="https://www.georisques.gouv.fr" rel="noopener" target="_blank">georisques.gouv.fr</a>.</p>
    <h2 style="font-size:1.4rem;margin-top:28px">Simuler mon financement</h2>
    <div class="card"><div class="field-row"><label>Apport <b id="c-ap"></b></label><input type="range" id="c-apport" min="0" max="${Math.max(50000,Math.round(a.prix*.5/1000)*1000)}" step="1000" value="${Math.round(a.prix*.1/1000)*1000}"></div>
      <div class="field-row"><label>Durée <b id="c-du"></b></label><input type="range" id="c-duree" min="10" max="25" value="25"></div>
      <div class="field-row"><label>Taux (hors assurance) <b id="c-ta"></b></label><input type="range" id="c-taux" min="2" max="5" step=".05" value="3.3"></div>
      <p style="margin:0">Mensualité estimée : <b style="font-size:1.6rem;color:var(--brand)" id="c-out"></b></p><p class="small muted" style="margin:4px 0 0">Frais de notaire estimés (~8 % dans l'ancien) : ${eur(a.prix*.08)}. Simulation indicative.</p></div>
  </div><aside><div class="card shadow">
    <div style="font-size:2rem;font-weight:700;letter-spacing:-.03em">${eur(a.prix)}</div>${feesHTML(a)}
    <div class="agent-mini" style="margin:18px 0"><img class="av" src="/assets/img/ismail-oujdi-avatar.webp" alt="" width="42" height="42"><div><b>Ismaïl Oujdi</b><br><small>Conseiller immobilier · Cotentin</small></div></div>
    <div style="display:flex;gap:8px;margin-bottom:16px"><a class="btn ghost sm" style="flex:1" href="${esc(CONF.telHref||'#')}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg> Appeler</a><button class="btn ghost sm" style="flex:1" data-share>↗ Partager</button><button class="btn ghost sm" data-heart="${esc(a.id)}" aria-label="Favori">${favs.has(String(a.id))?'♥':'♡'}</button></div>
    ${visitForm(a,false)}</div></aside></div>`;
  segs(det);bindLead($('form',det));bindLightbox(det,ph);
  $('[data-share]',det).onclick=()=>share(a);const h=$('[data-heart]',det);h.onclick=()=>{h.textContent=toggleFav(a.id)?'♥':'♡'};
  const calc=()=>{const ap=+$('#c-apport').value,n=+$('#c-duree').value*12,t=+$('#c-taux').value/1200,k=Math.max(0,a.prix*1.08-ap);$('#c-ap').textContent=eur(ap)||'0 €';$('#c-du').textContent=n/12+' ans';$('#c-ta').textContent=String(+$('#c-taux').value).replace('.',',')+' %';$('#c-out').textContent=eur(k*t/(1-Math.pow(1+t,-n)))+' / mois'};
  $$('#c-apport,#c-duree,#c-taux').forEach(i=>i.addEventListener('input',calc));calc();
  const ld={"@context":"https://schema.org","@type":"Offer","name":a.titre,"price":a.prix,"priceCurrency":"EUR","availability":a.sold?"https://schema.org/SoldOut":"https://schema.org/InStock","image":a.photos[0],"itemOffered":{"@type":"SingleFamilyResidence","address":{"@type":"PostalAddress","addressLocality":a.commune,"addressCountry":"FR"},"floorSize":{"@type":"QuantitativeValue","value":a.surface,"unitCode":"MTK"}}};
  const s=document.createElement('script');s.type='application/ld+json';s.textContent=JSON.stringify(ld);document.head.append(s);
})();

/* ---------- formulaires → CRM (/api/leads) ; sinon Netlify Forms + boîte locale ---------- */
async function sendLead(form){
  const fd=new FormData(form);
  const pick=n=>$$(`[data-group="${n}"] .on`,form).map(b=>b.dataset.v).join(', ');
  if(form.hasAttribute('data-visit')&&$('[data-group=jour]',form))fd.set('message',fd.get('message')+` — créneau souhaité : ${pick('jour')} à ${pick('heure')}`);
  if($('[data-group=rdv-jour]',form))fd.set('message',`Rendez-vous souhaité : ${pick('rdv-jour')} à ${pick('rdv-heure')} (${pick('rdv-lieu')}).\n`+(fd.get('message')||''));
  $$('[data-group][data-field]',form).forEach(g=>fd.set(g.dataset.field,pick(g.dataset.group)));
  const data=Object.fromEntries(fd);
  if(data['bot-field'])return true;
  try{const r=await fetch('/api/leads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});if(r.ok)return true;if(r.status===429)return false}catch(_){}
  try{const inbox=JSON.parse(localStorage.getItem('cci_inbox')||'[]');inbox.push({...data,id:Date.now().toString(36),recu:new Date().toISOString(),source:'Site web'});localStorage.setItem('cci_inbox',JSON.stringify(inbox))}catch(_){}
  try{fd.set('form-name','contact');await fetch('/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(fd).toString()})}catch(_){}
  return true;
}
function bindLead(form){
  if(!form||form._b)return;form._b=1;
  form.addEventListener('submit',async e=>{
    e.preventDefault();const btn=$('button[type=submit]',form);btn.disabled=true;const ok=await sendLead(form);btn.disabled=false;
    const msg=$('.form-ok',form);
    if(ok){$$('input:not([type=hidden]),textarea',form).forEach(i=>i.value='');if(msg){msg.style.display='block';msg.scrollIntoView({block:'nearest',behavior:'smooth'})}toast('Demande envoyée ✓')}
    else{toast('Trop de demandes envoyées — merci de m\'appeler directement.')}
  });
}
$$('form[data-lead]').forEach(bindLead);
/* pré-remplissage depuis l'URL (?ville=, ?q=, ?type=) */
$$('[data-prefill]').forEach(i=>{const v=params.get(i.dataset.prefill);if(v)i.value=v});

/* créneaux de rendez-vous (page contact) */
$$('[data-rdv]').forEach(el=>{
  const d=[];const t=new Date();while(d.length<6){t.setDate(t.getDate()+1);if(t.getDay()!==0)d.push(new Date(t))}
  el.innerHTML=`<div class="seg" data-group="rdv-lieu" style="margin-bottom:12px"><button type="button" class="on" data-v="au bureau / par téléphone">Téléphone</button><button type="button" data-v="chez moi">Chez moi</button><button type="button" data-v="en visio">Visio</button></div>
  <div class="slots" style="grid-template-columns:repeat(6,1fr)" data-group="rdv-jour">${d.map((x,i)=>`<button type="button" class="slot${i?'':' on'}" data-v="${x.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})}"><small>${x.toLocaleDateString('fr-FR',{weekday:'short'})}</small><b>${x.getDate()}</b></button>`).join('')}</div>
  <div class="hours" data-group="rdv-heure">${['9h30','11h00','14h00','15h30','17h00','18h00','18h30','19h00'].map((h,i)=>`<button type="button" class="slot${i?'':' on'}" data-v="${h}">${h}</button>`).join('')}</div>`;
  segs(el);
});

/* ---------- estimation en 4 étapes ---------- */
const est=$('#estimator');
if(est){
  const steps=$$('.step',est),bars=$$('.prog i',est);let k=0;
  const PRIX=CONF.prixM2||{};
  const ville=$('#e-ville');ville.innerHTML=Object.keys(PRIX).map(v=>`<option>${esc(v)}</option>`).join('');
  const pv=params.get('q')||params.get('ville');if(pv){const o=[...ville.options].find(o=>o.value.toLowerCase().includes(pv.toLowerCase()));if(o)ville.value=o.value}
  const show=()=>{steps.forEach((s,i)=>s.classList.toggle('on',i===k));bars.forEach((b,i)=>b.classList.toggle('on',i<=k));$('#e-prev').style.visibility=k?'visible':'hidden';$('#e-next').hidden=k===steps.length-1;if(k===steps.length-1)calc()};
  $('#e-next').onclick=()=>{k=Math.min(k+1,steps.length-1);show()};$('#e-prev').onclick=()=>{k=Math.max(k-1,0);show()};
  $('#e-surf').oninput=e=>$('#e-sv').textContent=e.target.value+' m²';
  function calc(){
    const type=$('[data-group=e-type] .on',est).dataset.v,base=PRIX[ville.value]||2000,etat=+$('[data-group=e-etat] .on',est).dataset.v;
    const plus=$$('[data-group=e-plus] .on',est).reduce((s,b)=>s+ +b.dataset.v,0),tf={Maison:1,Appartement:1.05,Immeuble:.8,Terrain:.18}[type]||1;
    const m2=Math.round(base*tf*etat*(1+plus)),s=+$('#e-surf').value,mid=m2*s,r=n=>Math.round(n/1000)*1000;
    $('#e-range').textContent=eur(r(mid*.92))+' – '+eur(r(mid*1.08));$('#e-m2').textContent='≈ '+m2.toLocaleString('fr-FR')+' €/m² · '+ville.value;
    const form=$('form',est);form.type_bien.value=type;form.commune_bien.value=ville.value;form.surface.value=s;
    form.message.value=`Estimation en ligne : ${type} de ${s} m² à ${ville.value}, état « ${$('[data-group=e-etat] .on',est).textContent} »${plus?', atouts : '+$$('[data-group=e-plus] .on',est).map(b=>b.textContent).join(', '):''}. Fourchette indicative affichée : ${$('#e-range').textContent}.`;
  }
  show();
}

/* ---------- calculateur d'honoraires ---------- */
const fc=$('#fee-calc');
if(fc){const B=CONF.bareme||[];const p=$('input',fc);
  const f=()=>{const v=+p.value,t=B.find(x=>v<=x[0])||B[B.length-1];const fee=t[2]==='forfait'?t[1]:v*t[1]/100;$('[data-pv]',fc).textContent=eur(v);$('[data-fee]',fc).textContent=eur(fee);$('[data-net]',fc).textContent=eur(v-fee);$('[data-pct]',fc).textContent=(fee/v*100).toFixed(1).replace('.',',')+' %'};
  p.addEventListener('input',f);f();
  const tb=$('#bareme');if(tb)tb.innerHTML=B.map((x,i)=>`<tr><td>${x[0]>=1e12?'Plus de '+eur(B[i-1][0]):i?'De '+eur(B[i-1][0]+1)+' à '+eur(x[0]):'Jusqu\'à '+eur(x[0])}</td><td><b>${x[2]==='forfait'?eur(x[1])+' forfait':String(x[1]).replace('.',',')+' % TTC'}</b></td></tr>`).join('');}

/* ---------- simulateur investissement locatif ---------- */
const inv=$('#invest-sim');
if(inv){const g=id=>+$('#'+id).value;
  const c=()=>{$$('[data-out-of]',inv).forEach(o=>{const i=$('#'+o.dataset.outOf);o.textContent=i.dataset.unit==='%'?String(i.value).replace('.',',')+' %':i.dataset.unit==='ans'?i.value+' ans':eur(+i.value)||'0 €'});
    const prix=g('i-prix'),trav=g('i-trav'),loyer=g('i-loyer'),ch=g('i-ch'),tf=g('i-tf'),ap=g('i-ap'),tx=g('i-tx')/1200,n=g('i-du')*12;
    const cout=prix*1.08+trav,an=loyer*12,brut=an/cout*100,net=(an*.92-ch-tf)/cout*100,k=Math.max(0,cout-ap),men=k?k*tx/(1-Math.pow(1+tx,-n)):0,cf=loyer*.92-ch/12-tf/12-men;
    $('#o-cout').textContent=eur(cout);$('#o-brut').textContent=brut.toFixed(2).replace('.',',')+' %';$('#o-net').textContent=net.toFixed(2).replace('.',',')+' %';$('#o-men').textContent=eur(men)||'0 €';
    const o=$('#o-cf');o.textContent=(cf>=0?'+':'−')+eur(Math.abs(cf)).replace(' €','')+' € / mois';o.style.color=cf>=0?'#e2c3ad':'#ffb199'};
  $$('input',inv).forEach(i=>i.addEventListener('input',c));c();}

/* ---------- carrousel avis / compteur ---------- */
$$('[data-count]').forEach(el=>{const to=+el.dataset.count,suf=el.dataset.suffix||'';let st=null;const ob=new IntersectionObserver(es=>{if(!es[0].isIntersecting)return;ob.disconnect();const step=t=>{st??=t;const p=Math.min(1,(t-st)/1200);el.textContent=Math.round(to*(1-Math.pow(1-p,3))).toLocaleString('fr-FR')+suf;if(p<1)requestAnimationFrame(step)};requestAnimationFrame(step)});ob.observe(el)});
})();
