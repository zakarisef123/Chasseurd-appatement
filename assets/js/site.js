(function(){
  const $ = (s,c=document)=>c.querySelector(s), $$=(s,c=document)=>[...c.querySelectorAll(s)];
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const eur=n=>isFinite(n)&&n!==''?Math.round(n).toLocaleString('fr-FR')+' €':'Prix sur demande';

  const header=$('.site-header');
  if(header&&!header.classList.contains('solid')){const onScroll=()=>header.classList.toggle('scrolled',scrollY>40);addEventListener('scroll',onScroll,{passive:true});onScroll();}
  const burger=$('.burger'),links=$('.nav-links');
  if(burger){burger.addEventListener('click',()=>{const o=links.classList.toggle('open');burger.setAttribute('aria-expanded',o)});$$('.nav-links a').forEach(a=>a.addEventListener('click',()=>links.classList.remove('open')));}
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12});
  const observe=()=>$$('.reveal:not(.in)').forEach(el=>io.observe(el));observe();
  $$('#year').forEach(e=>e.textContent=new Date().getFullYear());

  /* ---- Annonces (API serveur, sinon fichier annonces.json) ---- */
  async function fetchAnnonces(){
    for(const u of ['/api/annonces','annonces.json']){
      try{const r=await fetch(u,{cache:'no-store'});if(r.ok&&(r.headers.get('content-type')||'').includes('json')){const d=await r.json();if(Array.isArray(d))return d;}}catch(_){}
    }
    return [];
  }
  const badgeClass=s=>/vendu|compromis|offre/i.test(s)?'sold':'';
  const card=a=>`<a class="prop reveal" href="annonce.html?id=${encodeURIComponent(a.id)}" style="text-decoration:none;color:inherit">
    <div class="img" style="background-image:url('${esc((a.photos||[])[0]||'')}')"><span class="badge ${badgeClass(a.statut)}">${esc(a.statut||'À vendre')}</span></div>
    <div class="body"><h3>${esc(a.titre)}</h3><p class="meta">${esc(a.commune)} · ${esc(a.surface)} m² · ${esc(a.pieces)} pièces${a.chambres?' · '+esc(a.chambres)+' ch.':''}</p>
    <div class="kpi"><span><b style="font-size:1.15rem;color:var(--sea)">${eur(a.prix)}</b></span><span>DPE <b>${esc(a.dpe||'–')}</b></span></div></div></a>`;
  window.CCI={fetchAnnonces,card,esc,eur};

  const latest=$('#latest-annonces');
  if(latest) fetchAnnonces().then(list=>{
    const sec=$('#annonces');
    if(!list.length){sec.hidden=true;return;}
    latest.innerHTML=list.slice(0,3).map(card).join('');observe();
  });

  const grid=$('#annonces-grid');
  if(grid) fetchAnnonces().then(list=>{
    const f={type:$('#fl-type'),prix:$('#fl-prix'),commune:$('#fl-commune'),statut:$('#fl-dispo')};
    const communes=[...new Set(list.map(a=>a.commune).filter(Boolean))].sort();
    f.commune.innerHTML='<option value="">Toutes les communes</option>'+communes.map(c=>`<option>${esc(c)}</option>`).join('');
    const draw=()=>{
      const r=list.filter(a=>(!f.type.value||a.type===f.type.value)&&(!f.prix.value||+a.prix<=+f.prix.value)&&(!f.commune.value||a.commune===f.commune.value)&&(!f.statut.checked||!/vendu|compromis/i.test(a.statut)));
      $('#annonces-count').textContent=r.length+' bien'+(r.length>1?'s':'');
      grid.innerHTML=r.map(card).join('')||'<p class="lead">Aucun bien ne correspond à ces critères pour le moment. <a href="index.html#contact">Confiez-moi votre recherche</a> : 40 % des biens que je trouve ne sont jamais publiés.</p>';observe();
    };
    Object.values(f).forEach(x=>x.addEventListener('input',draw));draw();
  });

  /* ---- Fiche annonce ---- */
  const detail=$('#annonce-detail');
  if(detail) fetchAnnonces().then(list=>{
    const id=new URLSearchParams(location.search).get('id');
    const a=list.find(x=>x.id===id);
    if(!a){detail.innerHTML='<h1>Annonce introuvable</h1><p class="lead">Ce bien n\'est plus en ligne. <a href="annonces.html">Voir les biens disponibles</a>.</p>';return;}
    document.title=a.titre+' — '+document.title.split('—').pop().trim();
    const ph=a.photos||[];
    const dpeScale=(v,lbl)=>`<div class="dpe"><small>${lbl}</small><div>${'ABCDEFG'.split('').map(l=>`<span class="l${l}${l===v?' on':''}">${l}</span>`).join('')}</div></div>`;
    const facts=[['Type',a.type],['Surface',a.surface&&a.surface+' m²'],['Pièces',a.pieces],['Chambres',a.chambres],['Terrain',a.terrain&&a.terrain+' m²'],['Étage',a.etage],['Construction',a.annee],['Chauffage',a.chauffage],['Copropriété',a.lots&&a.lots+' lots'+(a.charges?' · '+eur(a.charges)+'/an':'')],['Référence',a.ref]].filter(x=>x[1]);
    detail.innerHTML=`<p><a href="annonces.html">← Tous les biens</a></p>
      <div class="gallery">${ph.length?`<img id="g-main" src="${esc(ph[0])}" alt="${esc(a.titre)}">`:'<div class="g-empty">Photos à venir</div>'}
      ${ph.length>1?`<div class="thumbs">${ph.map((u,i)=>`<img src="${esc(u)}" data-i="${i}" alt="Photo ${i+1}" class="${i?'':'on'}">`).join('')}</div>`:''}</div>
      <div class="split" style="align-items:start;margin-top:36px">
        <div>
          <span class="eyebrow">${esc(a.commune)} · ${esc(a.statut||'À vendre')}</span>
          <h1 style="font-size:clamp(1.8rem,3.5vw,2.6rem)">${esc(a.titre)}</h1>
          <p class="price-big">${eur(a.prix)}</p><p class="rgpd">${esc(a.honoraires||'')}</p>
          <div class="facts">${facts.map(([k,v])=>`<div><small>${k}</small><b>${esc(v)}</b></div>`).join('')}</div>
          <h2 style="font-size:1.4rem;margin-top:1.5em">Description</h2>
          <div class="desc">${esc(a.description||a.atouts||'').split(/\n\n+/).map(p=>`<p>${p.replace(/\n/g,'<br>')}</p>`).join('')}</div>
          <h2 style="font-size:1.4rem;margin-top:1.5em">Performance énergétique</h2>
          ${dpeScale(a.dpe,'Consommation énergétique (DPE)')}${dpeScale(a.ges,'Émissions de gaz à effet de serre (GES)')}
          <p class="rgpd">Les informations sur les risques auxquels ce bien est exposé sont disponibles sur <a href="https://www.georisques.gouv.fr" target="_blank" rel="noopener">georisques.gouv.fr</a>.</p>
        </div>
        <aside class="contact-box" style="position:sticky;top:100px">
          <h3>Ce bien vous intéresse ?</h3><p class="rgpd">Réf. ${esc(a.ref)} — réponse sous 24 h ouvrées.</p>
          <form id="lead-form" class="lead-form">
            <input type="hidden" name="type" value="acheteur"><input type="hidden" name="annonce_ref" value="${esc(a.ref)}"><input type="hidden" name="annonce_id" value="${esc(a.id)}">
            <p hidden><label>Ne pas remplir <input name="bot-field"></label></p>
            <div class="row2"><div class="field"><label>Prénom *</label><input name="prenom" required></div><div class="field"><label>Nom *</label><input name="nom" required></div></div>
            <div class="field"><label>E-mail *</label><input name="email" type="email" required></div>
            <div class="field"><label>Téléphone *</label><input name="telephone" type="tel" required></div>
            <div class="field"><label>Message</label><textarea name="message" rows="3">Bonjour, je souhaite visiter ce bien (réf. ${esc(a.ref)}).</textarea></div>
            <label class="rgpd" style="display:flex;gap:8px;margin-bottom:14px"><input type="checkbox" required> J'accepte d'être recontacté au sujet de ce bien (<a href="mentions-legales.html#rgpd">confidentialité</a>).</label>
            <button class="btn btn-primary" style="width:100%;justify-content:center">Demander une visite</button>
            <div class="form-ok">Merci ! Je vous recontacte très vite pour organiser la visite.</div>
          </form>
          <hr style="border:0;border-top:1px solid var(--line);margin:22px 0">
          <h3 style="font-size:1.05rem">Estimez votre mensualité</h3>
          <div class="row2"><div class="field"><label>Apport (€)</label><input id="m-apport" type="number" value="20000" step="1000"></div><div class="field"><label>Durée (ans)</label><input id="m-duree" type="number" value="25"></div></div>
          <div class="field"><label>Taux (%)</label><input id="m-taux" type="number" value="3.4" step="0.05"></div>
          <p>Mensualité estimée : <b id="m-res" style="color:var(--sea);font-size:1.2rem"></b><br><small class="rgpd">frais de notaire ~7,5 % inclus, hors assurance</small></p>
        </aside>
      </div>`;
    $$('.thumbs img').forEach(t=>t.onclick=()=>{$('#g-main').src=t.src;$$('.thumbs img').forEach(x=>x.classList.toggle('on',x===t));});
    const calc=()=>{const P=(+a.prix||0)*1.075-(+$('#m-apport').value||0),r=(+$('#m-taux').value||0)/1200,n=(+$('#m-duree').value||1)*12;const m=P<=0?0:r?P*r/(1-Math.pow(1+r,-n)):P/n;$('#m-res').textContent=Math.round(m).toLocaleString('fr-FR')+' € / mois';};
    $$('#m-apport,#m-duree,#m-taux').forEach(i=>i.oninput=calc);calc();
    bindForm($('#lead-form'));
  });

  /* ---- Simulateur rentabilité (accueil) ---- */
  if($('#sim')){
    const pct=n=>isFinite(n)?n.toFixed(2).replace('.',',')+' %':'–';
    const v=id=>parseFloat($('#'+id).value)||0;
    const sim=()=>{
      const prix=v('s-prix'),trav=v('s-travaux'),mob=v('s-mobilier'),loyer=v('s-loyer'),ch=v('s-charges');
      const notaire=prix*parseFloat($('#s-type').value);
      const honos=$('#s-honos').value==='1'?Math.max(prix*0.05,6900):0;
      const total=prix+notaire+trav+mob+honos;
      const r=v('s-taux')/100/12,n=v('s-duree')*12;
      const mens=r?total*r/(1-Math.pow(1+r,-n)):total/n;
      $('#r-total').textContent=eur(total);$('#r-brut').textContent=pct(loyer*12/total*100);$('#r-net').textContent=pct((loyer*12-ch)/total*100);
      $('#r-mens').textContent=eur(mens);
      const cf=loyer-ch/12-mens,el=$('#r-cf');el.textContent=(cf>0?'+':'')+eur(cf);el.style.color=cf>=0?'var(--sea)':'#b4443c';
    };
    $$('#sim input,#sim select').forEach(i=>i.addEventListener('input',sim));sim();
  }

  /* ---- Onglets du formulaire de contact ---- */
  const ftype=$('#f-type');
  function setTab(t){
    if(!ftype)return; ftype.value=t;
    $$('.tabs button').forEach(b=>b.classList.toggle('active',b.dataset.tab===t));
    $$('.buy-only').forEach(e=>e.hidden=t==='vendeur');
    $$('.sell-only').forEach(e=>e.hidden=t!=='vendeur');
  }
  $$('.tabs button').forEach(b=>b.addEventListener('click',()=>setTab(b.dataset.tab)));
  $$('[data-type]').forEach(a=>a.addEventListener('click',()=>setTab(a.dataset.type)));

  /* ---- Envoi : serveur CRM (/api/leads) ; sinon Netlify Forms + copie locale ---- */
  async function sendLead(form){
    const fd=new FormData(form),data=Object.fromEntries(fd);
    if(data['bot-field'])return true;
    try{const r=await fetch('/api/leads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});if(r.ok)return true;if(r.status===429)return false;}catch(_){}
    try{const inbox=JSON.parse(localStorage.getItem('cci_inbox')||'[]');inbox.push({...data,id:Date.now().toString(36),recu:new Date().toISOString(),source:'Site web'});localStorage.setItem('cci_inbox',JSON.stringify(inbox));}catch(_){}
    try{if(!fd.get('form-name'))fd.set('form-name','contact');await fetch('/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(fd).toString()});}catch(_){}
    return true;
  }
  function bindForm(form){
    if(!form)return;
    form.addEventListener('submit',async e=>{
      e.preventDefault();const btn=form.querySelector('button[type=submit],button:not([type])');btn.disabled=true;
      const ok=await sendLead(form);btn.disabled=false;
      const msg=form.querySelector('.form-ok');
      if(ok){const t=ftype&&ftype.value;form.reset();if(t)setTab(t);msg.style.display='block';}
      else{msg.style.display='block';msg.textContent='Trop de demandes envoyées, merci de réessayer plus tard ou de m\'appeler.';}
    });
  }
  bindForm($('#contact #lead-form'));
})();
