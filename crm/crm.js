/* CRM Chasseur immobilier & marchand de biens — application autonome (données dans le navigateur) */
(function () {
'use strict';
const KEY = 'cci_crm_v1';
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const num = v => parseFloat(v) || 0;
const eur = n => (isFinite(n) ? Math.round(n).toLocaleString('fr-FR') : '0') + ' €';
const pct = n => (isFinite(n) ? n.toFixed(1).replace('.', ',') : '0') + ' %';
const fdate = d => d ? new Date(d + 'T00:00').toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);

/* ---------- Référentiels ---------- */
const CONTACT_TYPES = ['Acheteur', 'Investisseur', 'Vendeur', 'Notaire', 'Agence', 'Artisan', 'Courtier', 'Gestionnaire locatif', 'Diagnostiqueur', 'Autre'];
const LEAD_STATUTS = ['Nouveau', 'À qualifier', 'RDV fixé', 'Mandat signé', 'Client', 'Perdu', 'Partenaire'];
const SOURCES = ['Site web', 'Téléphone', 'Recommandation', 'Google', 'Facebook / Instagram', 'LinkedIn', 'Leboncoin', 'Notaire', 'Salon / événement', 'Autre'];
const PROJETS = ['Résidence principale', 'Investissement locatif', 'Résidence secondaire', 'Achat-revente (marchand)'];
const TYPES_BIEN = ['Maison', 'Appartement', 'Immeuble de rapport', 'Terrain', 'Local commercial', 'Indifférent'];
const MANDAT_STATUTS = ['Prospect', 'Actif', 'Offre en cours', 'Compromis', 'Acte signé', 'Expiré', 'Annulé'];
const BIEN_STAGES = ['Repéré', 'Contacté', 'Visité', 'Proposé au client', 'Offre', 'Compromis', 'Acte signé', 'Écarté'];
const BIEN_SOURCES = ['Off-market', 'Leboncoin', 'SeLoger', 'Bien\'ici', 'Agence', 'Notaire', 'Particulier', 'Enchères', 'Prospection terrain', 'Autre'];
const DPE = ['', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'Non soumis'];
const OP_STATUTS = ['Étude', 'Offre', 'Compromis', 'Acquis', 'Travaux', 'En vente', 'Sous compromis revente', 'Vendu', 'Abandonné'];
const TASK_TYPES = ['Appel', 'Visite', 'RDV client', 'Relance', 'Signature', 'Travaux', 'Administratif'];
const INTER_TYPES = ['Appel', 'E-mail', 'SMS', 'RDV', 'Visite', 'Note'];
const FACT_STATUTS = ['Brouillon', 'Envoyée', 'Payée', 'Annulée'];
const COMMUNES = ['Cherbourg-Octeville', 'Tourlaville', 'Équeurdreville-Hainneville', 'La Glacerie', 'Querqueville', 'La Hague', 'Les Pieux', 'Flamanville', 'Valognes', 'Bricquebec-en-Cotentin', 'Barneville-Carteret', 'Saint-Vaast-la-Hougue', 'Barfleur', 'Quettehou', 'Saint-Pierre-Église', 'Montebourg', 'Martinvast', 'Tollevast'];

/* ---------- Stockage ---------- */
let db;
function emptyDb() {
  return { contacts: [], mandats: [], biens: [], operations: [], taches: [], factures: [], interactions: [],
    settings: { societe: 'Cotentin Chasse Immo', nom: '', adresse: 'Cherbourg-en-Cotentin (50100)', tel: '', email: '', siret: '', carteT: '', rcp: '', garantie: '',
      pctRP: 3, minRP: 4900, pctInvest: 5, minInvest: 6900, dureeMandat: 3, tauxNotaireMdB: 3, pin: '' } };
}
/* Deux modes : "server" (node server.js : base partagée, annonces publiées en ligne, demandes web en direct)
   et "local" (hébergement statique : données dans ce navigateur). */
let MODE = 'local', serverInbox = [], saveTimer = null, saving = false, dirty = false;
function normalize() {
  if (!db) { db = emptyDb(); seedDemo(); }
  const base = emptyDb();
  for (const k in base) if (!db[k]) db[k] = base[k];
  db.settings = { ...base.settings, ...db.settings };
}
function loadLocal() { try { db = JSON.parse(localStorage.getItem(KEY)); } catch (_) { db = null; } const fresh = !db; normalize(); if (fresh) save(); }
async function loadServer() {
  const r = await fetch('/api/db', { credentials: 'same-origin' }); if (!r.ok) throw new Error('db');
  db = await r.json(); const fresh = !db; normalize(); if (fresh) save();
  await refreshInbox();
}
async function refreshInbox() {
  if (MODE !== 'server') return;
  try { const r = await fetch('/api/inbox'); if (r.status === 401) return sessionExpired(); if (r.ok) serverInbox = await r.json(); updateCounts(); } catch (_) {}
}
function save() {
  if (MODE === 'local') { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { alert('Stockage du navigateur plein : exportez une sauvegarde et passez en mode serveur.'); } }
  else { dirty = true; setSync('…'); clearTimeout(saveTimer); saveTimer = setTimeout(pushServer, 600); }
  updateCounts();
}
async function pushServer() {
  if (saving) { saveTimer = setTimeout(pushServer, 400); return; }
  saving = true; dirty = false;
  try {
    const r = await fetch('/api/db', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(db) });
    if (r.status === 401) return sessionExpired();
    if (!r.ok) throw new Error();
    setSync(dirty ? '…' : '✓');
  } catch (_) { dirty = true; setSync('!'); saveTimer = setTimeout(pushServer, 5000); }
  finally { saving = false; }
}
function setSync(s) { const el = $('#sync'); if (!el) return; el.textContent = { '✓': '☁ Synchronisé', '…': '☁ Enregistrement…', '!': '⚠ Hors ligne — nouvel essai…' }[s]; el.style.color = s === '!' ? 'var(--red)' : 'var(--muted)'; }
function sessionExpired() { alert('Session expirée, reconnectez-vous.'); location.reload(); }
addEventListener('beforeunload', e => { if (MODE === 'server' && (dirty || saving)) { e.preventDefault(); e.returnValue = ''; } });

/* Image : redimensionnement + envoi (mode serveur) */
function resizeImage(file, max = 1600) {
  return new Promise((ok, ko) => { const img = new Image(); img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); ok(c.toDataURL('image/jpeg', 0.82)); }; img.onerror = ko; img.src = URL.createObjectURL(file); });
}
async function uploadImage(file) {
  const data = await resizeImage(file);
  const r = await fetch('/api/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data }) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Échec de l\'envoi');
  return (await r.json()).url;
}
const byId = (col, id) => db[col].find(r => r.id === id);

/* ---------- Libellés ---------- */
const cName = c => c ? [c.prenom, c.nom].filter(Boolean).join(' ') || c.societe || '(sans nom)' : '';
const LABEL = {
  contacts: c => cName(c) + (c.societe && (c.prenom || c.nom) ? ' — ' + c.societe : ''),
  mandats: m => m.titre || ('Mandat ' + cName(byId('contacts', m.contactId))),
  biens: b => b.titre || [b.type, b.commune].filter(Boolean).join(' — '),
  operations: o => o.titre || 'Opération',
  taches: t => t.titre, factures: f => f.numero, interactions: i => i.resume
};
const tone = v => ({
  'Nouveau': 'amber', 'À qualifier': 'amber', 'RDV fixé': 'blue', 'Mandat signé': 'green', 'Client': 'navy', 'Perdu': 'red', 'Partenaire': 'blue',
  'Prospect': 'amber', 'Actif': 'green', 'Offre en cours': 'blue', 'Compromis': 'blue', 'Acte signé': 'navy', 'Expiré': 'red', 'Annulé': 'red',
  'Repéré': '', 'Contacté': 'amber', 'Visité': 'blue', 'Proposé au client': 'blue', 'Offre': 'blue', 'Écarté': 'red',
  'Étude': 'amber', 'Acquis': 'green', 'Travaux': 'amber', 'En vente': 'blue', 'Sous compromis revente': 'blue', 'Vendu': 'navy', 'Abandonné': 'red',
  'Brouillon': '', 'Envoyée': 'amber', 'Payée': 'green', 'Annulée': 'red'
}[v] ?? '');
const pill = v => v ? `<span class="pill ${tone(v)}">${esc(v)}</span>` : '';

/* ---------- Calculs métier ---------- */
function honoraires(m) {
  const s = db.settings;
  const invest = m.projet === 'Investissement locatif' || m.projet === 'Achat-revente (marchand)';
  const p = m.honoPct !== undefined && m.honoPct !== '' ? num(m.honoPct) : (invest ? s.pctInvest : s.pctRP);
  const min = m.honoMin !== undefined && m.honoMin !== '' ? num(m.honoMin) : (invest ? s.minInvest : s.minRP);
  const bien = m.bienId && byId('biens', m.bienId);
  const base = bien ? num(bien.prixNegocie || bien.prix) : num(m.budgetMax);
  return Math.max(base * p / 100, min);
}
function opCalc(o) {
  const achat = num(o.prixAchat), revente = num(o.prixReventeReel || o.prixRevente);
  const notaire = achat * num(o.tauxNotaire === undefined || o.tauxNotaire === '' ? db.settings.tauxNotaireMdB : o.tauxNotaire) / 100;
  const cout = achat + notaire + num(o.travaux) + num(o.fraisFinanciers) + num(o.autresFrais) + num(o.fraisAgenceAchat);
  const tva = o.tvaMarge === 'Oui' ? Math.max(0, (revente - achat) / 1.2 * 0.2) : 0;
  const marge = revente - cout - tva - num(o.fraisAgenceRevente);
  const mois = o.dateAchat && (o.dateRevente) ? Math.max(1, Math.round(daysBetween(o.dateAchat, o.dateRevente) / 30.4)) : null;
  return { notaire, cout, tva, marge, roi: cout ? marge / cout * 100 : 0, mois, apport: cout - num(o.emprunt) };
}
function matches(m, b) {
  if (['Écarté', 'Acte signé'].includes(b.etape)) return null;
  let score = 0; const why = [];
  const prix = num(b.prixNegocie || b.prix);
  if (m.budgetMax) { if (prix > num(m.budgetMax) * 1.1) return null; score += 30; why.push('budget'); }
  if (m.typeBien && m.typeBien !== 'Indifférent') { if (b.type !== m.typeBien) return null; score += 20; why.push('type'); }
  const secteurs = (m.secteurs || '').toLowerCase().split(/[,;]/).map(s => s.trim()).filter(Boolean);
  if (secteurs.length) { if (!secteurs.some(s => (b.commune || '').toLowerCase().includes(s) || s.includes((b.commune || '~').toLowerCase()))) return null; score += 25; why.push('secteur'); }
  if (m.surfaceMin) { if (num(b.surface) < num(m.surfaceMin)) return null; score += 15; why.push('surface'); }
  if (m.piecesMin) { if (num(b.pieces) < num(m.piecesMin)) return null; score += 10; why.push('pièces'); }
  return { score: Math.min(100, score || 50), why };
}

/* ---------- Schémas ---------- */
const ref = col => ({ t: 'ref', col });
const ENT = {
  contacts: {
    title: 'Contacts', one: 'contact', icon: '👤',
    fields: [
      { k: 'type', l: 'Type', t: 'select', o: CONTACT_TYPES },
      { k: 'statut', l: 'Statut', t: 'select', o: LEAD_STATUTS },
      { k: 'prenom', l: 'Prénom' }, { k: 'nom', l: 'Nom' },
      { k: 'telephone', l: 'Téléphone', t: 'tel' }, { k: 'email', l: 'E-mail', t: 'email' },
      { k: 'societe', l: 'Société / étude' }, { k: 'source', l: 'Source', t: 'select', o: SOURCES },
      { k: 'adresse', l: 'Adresse', full: true },
      { k: 'projet', l: 'Projet', t: 'select', o: ['', ...PROJETS] }, { k: 'budget', l: 'Budget (€)', t: 'number' },
      { k: 'financement', l: 'Financement', t: 'select', o: ['', 'Comptant', 'Accord de principe', 'Prêt à obtenir', 'Vente préalable à réaliser'] },
      { k: 'relance', l: 'Prochaine relance', t: 'date' },
      { k: 'tags', l: 'Étiquettes (séparées par des virgules)', full: true },
      { k: 'rgpd', l: 'Consentement RGPD', t: 'select', o: ['Oui', 'Non'] }, { k: 'notes', l: 'Notes', t: 'textarea', full: true }
    ],
    defaults: () => ({ type: 'Acheteur', statut: 'Nouveau', source: 'Téléphone', rgpd: 'Oui' }),
    cols: [
      { l: 'Nom', v: c => `<b>${esc(cName(c))}</b><br><small class="muted">${esc(c.societe || '')}</small>`, s: c => cName(c) },
      { l: 'Type', v: c => esc(c.type), s: c => c.type }, { l: 'Statut', v: c => pill(c.statut), s: c => c.statut },
      { l: 'Téléphone', v: c => c.telephone ? `<a href="tel:${esc(c.telephone)}" onclick="event.stopPropagation()">${esc(c.telephone)}</a>` : '' },
      { l: 'Projet', v: c => esc(c.projet || '') + (c.budget ? `<br><small class="muted">${eur(c.budget)}</small>` : '') },
      { l: 'Source', v: c => esc(c.source || '') }, { l: 'Relance', v: c => c.relance ? `<span class="${c.relance < today() ? 'late' : ''}">${fdate(c.relance)}</span>` : '', s: c => c.relance || 'z' }
    ],
    filters: [{ k: 'type', o: CONTACT_TYPES }, { k: 'statut', o: LEAD_STATUTS }],
    tabs: c => [
      { l: 'Historique', r: el => renderTimeline(el, c) },
      { l: '✉️ E-mails', r: el => renderEmails(el, c) },
      { l: 'Mandats', r: el => relList(el, 'mandats', db.mandats.filter(m => m.contactId === c.id), { contactId: c.id, projet: c.projet, budgetMax: c.budget }) },
      { l: 'Biens', r: el => relList(el, 'biens', db.biens.filter(b => b.vendeurId === c.id), { vendeurId: c.id }) },
      { l: 'Tâches', r: el => relList(el, 'taches', db.taches.filter(t => t.contactId === c.id), { contactId: c.id }) }
    ]
  },
  mandats: {
    title: 'Mandats de recherche', one: 'mandat', icon: '📋',
    fields: [
      { k: 'titre', l: 'Intitulé', full: true, ph: 'ex. Maison 4 ch. Tourlaville — famille Martin' },
      { k: 'numero', l: 'N° au registre des mandats' },
      { k: 'statut', l: 'Statut', t: 'select', o: MANDAT_STATUTS }, { k: 'contactId', l: 'Client mandant', ...ref('contacts') },
      { k: 'projet', l: 'Projet', t: 'select', o: PROJETS }, { k: 'typeBien', l: 'Type de bien', t: 'select', o: TYPES_BIEN },
      { k: 'budgetMin', l: 'Budget min (€)', t: 'number' }, { k: 'budgetMax', l: 'Budget max (€)', t: 'number' },
      { k: 'surfaceMin', l: 'Surface min (m²)', t: 'number' }, { k: 'piecesMin', l: 'Pièces min', t: 'number' },
      { k: 'secteurs', l: 'Secteurs (séparés par des virgules)', full: true, list: COMMUNES },
      { k: 'criteres', l: 'Critères indispensables / rédhibitoires', t: 'textarea', full: true },
      { k: 'dateSignature', l: 'Date de signature', t: 'date' }, { k: 'dateEcheance', l: 'Échéance du mandat', t: 'date' },
      { k: 'exclusif', l: 'Exclusivité', t: 'select', o: ['Oui', 'Non'] }, { k: 'bienId', l: 'Bien retenu', ...ref('biens') },
      { k: 'honoPct', l: 'Honoraires % (vide = barème)', t: 'number' }, { k: 'honoMin', l: 'Minimum € (vide = barème)', t: 'number' },
      { k: 'notes', l: 'Notes', t: 'textarea', full: true }
    ],
    defaults: () => ({ numero: nextMandat(), statut: 'Actif', projet: 'Résidence principale', typeBien: 'Maison', exclusif: 'Oui', dateSignature: today(), dateEcheance: addDays(today(), db.settings.dureeMandat * 30) }),
    cols: [
      { l: 'Mandat', v: m => `<b>${esc(LABEL.mandats(m))}</b><br><small class="muted">${m.numero ? 'N° ' + esc(m.numero) + ' · ' : ''}${esc(cName(byId('contacts', m.contactId)))}</small>`, s: m => LABEL.mandats(m) },
      { l: 'Statut', v: m => pill(m.statut), s: m => m.statut }, { l: 'Projet', v: m => esc(m.projet) + `<br><small class="muted">${esc(m.typeBien || '')}</small>` },
      { l: 'Budget', v: m => (m.budgetMin ? eur(m.budgetMin) + ' – ' : '≤ ') + eur(m.budgetMax), c: 'num', s: m => num(m.budgetMax) },
      { l: 'Échéance', v: m => m.dateEcheance ? `<span class="${m.dateEcheance < today() && ['Actif', 'Offre en cours'].includes(m.statut) ? 'late' : ''}">${fdate(m.dateEcheance)}</span>` : '', s: m => m.dateEcheance || 'z' },
      { l: 'Biens compatibles', v: m => db.biens.filter(b => matches(m, b)).length, c: 'num' },
      { l: 'Honoraires est.', v: m => eur(honoraires(m)), c: 'num', s: m => honoraires(m) }
    ],
    filters: [{ k: 'statut', o: MANDAT_STATUTS }, { k: 'projet', o: PROJETS }],
    tabs: m => [
      { l: 'Biens compatibles', r: el => renderMatching(el, m) },
      { l: 'Tâches', r: el => relList(el, 'taches', db.taches.filter(t => t.mandatId === m.id), { mandatId: m.id, contactId: m.contactId }) },
      { l: 'Documents', r: el => docsPanel(el, [['Lettre de mission / mandat de recherche', () => docMandat(m)], ['Facture d\'honoraires', () => factureFromMandat(m)]]) }
    ]
  },
  biens: {
    title: 'Biens', one: 'bien', icon: '🏠',
    fields: [
      { k: 'titre', l: 'Intitulé', full: true, ph: 'ex. T3 rénové proche gare' },
      { k: 'etape', l: 'Étape', t: 'select', o: BIEN_STAGES }, { k: 'type', l: 'Type', t: 'select', o: TYPES_BIEN.slice(0, -1) },
      { k: 'adresse', l: 'Adresse' }, { k: 'commune', l: 'Commune', list: COMMUNES },
      { k: 'surface', l: 'Surface (m²)', t: 'number' }, { k: 'pieces', l: 'Pièces', t: 'number' },
      { k: 'terrain', l: 'Terrain (m²)', t: 'number' }, { k: 'dpe', l: 'DPE', t: 'select', o: DPE },
      { k: 'prix', l: 'Prix affiché (€)', t: 'number' }, { k: 'prixNegocie', l: 'Prix négocié (€)', t: 'number' },
      { k: 'travauxEstimes', l: 'Travaux estimés (€)', t: 'number' }, { k: 'loyerEstime', l: 'Loyer estimé / mois (€)', t: 'number' },
      { k: 'source', l: 'Source', t: 'select', o: BIEN_SOURCES }, { k: 'lien', l: 'Lien de l\'annonce', t: 'url' },
      { k: 'vendeurId', l: 'Vendeur / agence', ...ref('contacts') }, { k: 'mandatId', l: 'Proposé pour le mandat', ...ref('mandats') },
      { k: 'dateVisite', l: 'Date de visite', t: 'date' }, { k: 'proprio', l: 'Situation vendeur', t: 'select', o: ['', 'Succession', 'Divorce', 'Mutation', 'Vente pour achat', 'Investisseur', 'Bien vacant', 'Autre'] },
      { k: 'pointsForts', l: 'Points forts', t: 'textarea' }, { k: 'pointsFaibles', l: 'Points de vigilance', t: 'textarea' },
      { k: 'notes', l: 'Compte-rendu de visite', t: 'textarea', full: true }
    ],
    defaults: () => ({ etape: 'Repéré', type: 'Maison', source: 'Leboncoin', commune: 'Cherbourg-Octeville' }),
    cols: [
      { l: 'Bien', v: b => `<b>${esc(LABEL.biens(b))}</b>${b.publie === 'Oui' ? ' <span class="pill green">En ligne</span>' : ''}<br><small class="muted">${esc(b.commune || '')} · ${b.surface || '?'} m² · ${b.pieces || '?'} p.</small>`, s: b => LABEL.biens(b) },
      { l: 'Étape', v: b => pill(b.etape), s: b => BIEN_STAGES.indexOf(b.etape) },
      { l: 'Prix', v: b => eur(b.prix) + (b.prixNegocie ? `<br><small style="color:var(--sea)">${eur(b.prixNegocie)} (${pct((b.prixNegocie - b.prix) / b.prix * 100)})</small>` : ''), c: 'num', s: b => num(b.prix) },
      { l: '€/m²', v: b => b.surface ? eur(num(b.prixNegocie || b.prix) / b.surface) : '', c: 'num', s: b => num(b.prix) / (num(b.surface) || 1) },
      { l: 'Rdt brut', v: b => b.loyerEstime ? pct(b.loyerEstime * 12 / (num(b.prixNegocie || b.prix) + num(b.travauxEstimes)) * 100) : '', c: 'num' },
      { l: 'Source', v: b => esc(b.source || '') }, { l: 'DPE', v: b => esc(b.dpe || '') }
    ],
    filters: [{ k: 'etape', o: BIEN_STAGES }, { k: 'type', o: TYPES_BIEN.slice(0, -1) }],
    tabs: b => [
      { l: '📣 Annonce', r: el => renderAnnonceTab(el, b) },
      { l: 'Mandats compatibles', r: el => { const list = db.mandats.filter(m => ['Actif', 'Offre en cours', 'Prospect'].includes(m.statut)).map(m => ({ m, r: matches(m, b) })).filter(x => x.r).sort((a, c) => c.r.score - a.r.score);
        el.innerHTML = list.length ? '<ul class="list">' + list.map(x => `<li><div class="grow"><b>${esc(LABEL.mandats(x.m))}</b><br><small>${esc(cName(byId('contacts', x.m.contactId)))} · budget ${eur(x.m.budgetMax)}</small></div><span class="pill green">${x.r.score} %</span><button class="btn sm" data-open="mandats:${x.m.id}">Ouvrir</button></li>`).join('') + '</ul>' : '<p class="muted">Aucun mandat actif ne correspond à ce bien.</p>'; } },
      { l: 'Documents', r: el => docsPanel(el, [['Bon de visite', () => docBonVisite(b)], ['Offre d\'achat', () => docOffre(b)], ['Fiche bien (client)', () => docFiche(b)]]) },
      { l: 'Créer une opération', r: el => { el.innerHTML = '<p>Transformer ce bien en opération d\'achat-revente (marchand de biens) pour suivre travaux, coûts et marge.</p><button class="btn primary" id="mk-op">Créer l\'opération</button>';
        $('#mk-op', el).onclick = () => { const o = { id: uid(), created: today(), titre: LABEL.biens(b), bienId: b.id, statut: 'Étude', prixAchat: b.prixNegocie || b.prix, travaux: b.travauxEstimes, tvaMarge: 'Non', tauxNotaire: db.settings.tauxNotaireMdB }; db.operations.push(o); save(); go('operations'); openForm('operations', o); }; } }
    ]
  },
  operations: {
    title: 'Achat-revente', one: 'opération', icon: '💼',
    fields: [
      { k: 'titre', l: 'Intitulé', full: true }, { k: 'statut', l: 'Statut', t: 'select', o: OP_STATUTS }, { k: 'bienId', l: 'Bien', ...ref('biens') },
      { k: 'prixAchat', l: 'Prix d\'achat (€)', t: 'number' }, { k: 'tauxNotaire', l: 'Frais de notaire (%)', t: 'number', step: '0.1' },
      { k: 'fraisAgenceAchat', l: 'Frais d\'agence à l\'achat (€)', t: 'number' }, { k: 'travaux', l: 'Budget travaux (€)', t: 'number' },
      { k: 'fraisFinanciers', l: 'Frais financiers (€)', t: 'number' }, { k: 'autresFrais', l: 'Autres frais (diag., taxe, assurance…)', t: 'number' },
      { k: 'emprunt', l: 'Montant emprunté (€)', t: 'number' }, { k: 'tvaMarge', l: 'TVA sur marge', t: 'select', o: ['Non', 'Oui'] },
      { k: 'prixRevente', l: 'Prix de revente prévu (€)', t: 'number' }, { k: 'prixReventeReel', l: 'Prix de revente réel (€)', t: 'number' },
      { k: 'fraisAgenceRevente', l: 'Frais de commercialisation (€)', t: 'number' }, { k: 'dateAchat', l: 'Date d\'achat', t: 'date' },
      { k: 'dateRevente', l: 'Date de revente (prévue/réelle)', t: 'date' }, { k: 'notes', l: 'Suivi travaux / notes', t: 'textarea', full: true }
    ],
    defaults: () => ({ statut: 'Étude', tvaMarge: 'Non', tauxNotaire: db.settings.tauxNotaireMdB }),
    live: (form) => { const o = formData(form); const c = opCalc(o); return `<div class="calc">
      <div><small>Frais de notaire</small><b>${eur(c.notaire)}</b></div><div><small>Prix de revient total</small><b>${eur(c.cout)}</b></div><div><small>TVA sur marge</small><b>${eur(c.tva)}</b></div>
      <div><small>Marge nette avant IS</small><b style="color:${c.marge >= 0 ? 'var(--sea)' : 'var(--red)'}">${eur(c.marge)}</b></div><div><small>Rentabilité / coût</small><b>${pct(c.roi)}</b></div><div><small>Durée · apport</small><b>${c.mois ? c.mois + ' mois' : '–'} · ${eur(c.apport)}</b></div></div>`; },
    cols: [
      { l: 'Opération', v: o => `<b>${esc(o.titre)}</b>`, s: o => o.titre }, { l: 'Statut', v: o => pill(o.statut), s: o => OP_STATUTS.indexOf(o.statut) },
      { l: 'Prix de revient', v: o => eur(opCalc(o).cout), c: 'num', s: o => opCalc(o).cout },
      { l: 'Revente', v: o => eur(o.prixReventeReel || o.prixRevente), c: 'num', s: o => num(o.prixReventeReel || o.prixRevente) },
      { l: 'Marge', v: o => { const m = opCalc(o).marge; return `<b style="color:${m >= 0 ? 'var(--sea)' : 'var(--red)'}">${eur(m)}</b>`; }, c: 'num', s: o => opCalc(o).marge },
      { l: 'Rentab.', v: o => pct(opCalc(o).roi), c: 'num', s: o => opCalc(o).roi }, { l: 'Revente', v: o => fdate(o.dateRevente), s: o => o.dateRevente || 'z' }
    ],
    filters: [{ k: 'statut', o: OP_STATUTS }],
    tabs: o => [{ l: '🔨 Travaux & dépenses', r: el => renderTravaux(el, o) }, { l: 'Tâches', r: el => relList(el, 'taches', db.taches.filter(t => t.operationId === o.id), { operationId: o.id }) }]
  },
  taches: {
    title: 'Agenda & tâches', one: 'tâche', icon: '📅',
    fields: [
      { k: 'titre', l: 'Titre', full: true }, { k: 'type', l: 'Type', t: 'select', o: TASK_TYPES },
      { k: 'fait', l: 'Statut', t: 'select', o: ['À faire', 'Fait'] },
      { k: 'date', l: 'Date', t: 'date' }, { k: 'heure', l: 'Heure', t: 'time' },
      { k: 'contactId', l: 'Contact', ...ref('contacts') }, { k: 'mandatId', l: 'Mandat', ...ref('mandats') },
      { k: 'bienId', l: 'Bien', ...ref('biens') }, { k: 'operationId', l: 'Opération', ...ref('operations') },
      { k: 'lieu', l: 'Lieu', full: true }, { k: 'notes', l: 'Notes', t: 'textarea', full: true }
    ],
    defaults: () => ({ type: 'Appel', fait: 'À faire', date: today() }),
    cols: [
      { l: '', v: t => `<input type="checkbox" data-done="${t.id}" ${t.fait === 'Fait' ? 'checked' : ''} onclick="event.stopPropagation()">` },
      { l: 'Tâche', v: t => `<b style="${t.fait === 'Fait' ? 'text-decoration:line-through;opacity:.5' : ''}">${esc(t.titre)}</b><br><small class="muted">${esc(t.type)}${t.contactId ? ' · ' + esc(cName(byId('contacts', t.contactId))) : ''}</small>`, s: t => t.titre },
      { l: 'Date', v: t => `<span class="${t.fait !== 'Fait' && t.date < today() ? 'late' : ''}">${fdate(t.date)} ${esc(t.heure || '')}</span>`, s: t => (t.date || '') + (t.heure || '') },
      { l: 'Lieu', v: t => esc(t.lieu || '') }
    ],
    filters: [{ k: 'type', o: TASK_TYPES }, { k: 'fait', o: ['À faire', 'Fait'] }]
  },
  factures: {
    title: 'Honoraires & factures', one: 'facture', icon: '🧾',
    fields: [
      { k: 'numero', l: 'N° de facture' }, { k: 'statut', l: 'Statut', t: 'select', o: FACT_STATUTS },
      { k: 'contactId', l: 'Client', ...ref('contacts') }, { k: 'mandatId', l: 'Mandat', ...ref('mandats') },
      { k: 'date', l: 'Date d\'émission', t: 'date' }, { k: 'echeance', l: 'Échéance', t: 'date' },
      { k: 'libelle', l: 'Libellé', full: true }, { k: 'montantTTC', l: 'Montant TTC (€)', t: 'number' },
      { k: 'tauxTVA', l: 'TVA (%)', t: 'number' }, { k: 'datePaiement', l: 'Date de paiement', t: 'date' },
      { k: 'notes', l: 'Notes', t: 'textarea', full: true }
    ],
    defaults: () => ({ numero: nextInvoice(), statut: 'Brouillon', date: today(), echeance: addDays(today(), 30), tauxTVA: 20, libelle: 'Honoraires de recherche immobilière' }),
    cols: [
      { l: 'N°', v: f => `<b>${esc(f.numero)}</b>`, s: f => f.numero }, { l: 'Client', v: f => esc(cName(byId('contacts', f.contactId))) },
      { l: 'Date', v: f => fdate(f.date), s: f => f.date }, { l: 'Statut', v: f => pill(f.statut), s: f => f.statut },
      { l: 'HT', v: f => eur(num(f.montantTTC) / (1 + num(f.tauxTVA) / 100)), c: 'num' }, { l: 'TTC', v: f => `<b>${eur(f.montantTTC)}</b>`, c: 'num', s: f => num(f.montantTTC) }
    ],
    filters: [{ k: 'statut', o: FACT_STATUTS }],
    tabs: f => [{ l: 'Imprimer', r: el => docsPanel(el, [['Facture (PDF / impression)', () => docFacture(f)]]) }]
  }
};
function nextMandat() { const nums = db.mandats.map(m => parseInt(m.numero, 10)).filter(n => n > 0); return String((nums.length ? Math.max(...nums) : 0) + 1); }
function nextInvoice() { const y = new Date().getFullYear(); const n = db.factures.filter(f => (f.numero || '').startsWith('F-' + y)).length + 1; return `F-${y}-${String(n).padStart(3, '0')}`; }

/* ---------- Navigation ---------- */
const NAV = [
  ['dashboard', '📊', 'Tableau de bord'], ['inbox', '📥', 'Demandes web'], ['contacts', '👤', 'Contacts'], ['mandats', '📋', 'Mandats'],
  ['biens', '🏠', 'Biens (pipeline)'], ['annonces', '📣', 'Annonces'], ['operations', '💼', 'Achat-revente'], ['taches', '📅', 'Agenda'], ['factures', '🧾', 'Honoraires'], ['reglages', '⚙️', 'Réglages']
];
let current = 'dashboard';
const viewState = {};
function buildNav() {
  $('#nav').innerHTML = NAV.map(([k, i, l]) => `<a href="#${k}" data-k="${k}"><span>${i}</span>${l}<span class="count" id="cnt-${k}" hidden></span></a>`).join('');
}
function updateCounts() {
  const set = (k, n) => { const e = $('#cnt-' + k); if (e) { e.hidden = !n; e.textContent = n; } };
  set('inbox', inbox().length);
  set('taches', db.taches.filter(t => t.fait !== 'Fait' && t.date && t.date <= today()).length);
}
function go(k) { location.hash = k; }
function route() {
  current = (location.hash.slice(1) || 'dashboard');
  $$('#nav a').forEach(a => a.classList.toggle('active', a.dataset.k === current));
  $('.side').classList.remove('open');
  const v = $('#view');
  if (current === 'dashboard') renderDashboard(v);
  else if (current === 'inbox') renderInbox(v);
  else if (current === 'reglages') renderSettings(v);
  else if (current === 'annonces') renderAnnonces(v);
  else if (ENT[current]) renderList(v, current);
  else renderDashboard(v);
  updateCounts();
  window.scrollTo(0, 0);
}

/* ---------- Liste générique ---------- */
function renderList(v, col) {
  const E = ENT[col], st = viewState[col] ||= { q: '', f: {}, sort: null, dir: 1, mode: col === 'biens' ? 'kanban' : col === 'taches' ? 'cal' : 'table', month: today().slice(0, 7) };
  const modes = col === 'biens' ? [['kanban', 'Pipeline'], ['table', 'Tableau']] : col === 'taches' ? [['cal', 'Calendrier'], ['table', 'Liste']] : null;
  v.innerHTML = `<div class="page-head"><div><h1>${E.icon} ${E.title}</h1><p>${db[col].length} ${E.one}${db[col].length > 1 ? 's' : ''}</p></div>
    <div style="display:flex;gap:8px">${modes ? `<div class="seg">${modes.map(([k, l]) => `<button data-mode="${k}" class="${st.mode === k ? 'on' : ''}">${l}</button>`).join('')}</div>` : ''}
    ${col === 'mandats' ? '<button class="btn" id="registre">Registre des mandats</button>' : ''}<button class="btn" id="csv">Exporter CSV</button><button class="btn primary" id="add">+ ${E.one[0].toUpperCase() + E.one.slice(1)}</button></div></div>
    <div class="toolbar"><input type="search" id="q" placeholder="Filtrer…" value="${esc(st.q)}">
    ${(E.filters || []).map(f => `<select data-f="${f.k}"><option value="">${esc(E.fields.find(x => x.k === f.k).l)} : tous</option>${f.o.map(o => `<option ${st.f[f.k] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`).join('')}</div>
    <div id="list"></div>`;
  $('#add', v).onclick = () => openForm(col);
  $('#csv', v).onclick = () => exportCSV(col);
  if (col === 'mandats') $('#registre', v).onclick = docRegistre;
  $$('[data-mode]', v).forEach(b => b.onclick = () => { st.mode = b.dataset.mode; renderList(v, col); });
  $('#q', v).oninput = e => { st.q = e.target.value; draw(); };
  $$('[data-f]', v).forEach(s => s.onchange = () => { st.f[s.dataset.f] = s.value; draw(); });
  function rows() {
    const q = st.q.toLowerCase();
    let r = db[col].filter(x => Object.entries(st.f).every(([k, val]) => !val || x[k] === val) && (!q || JSON.stringify(x).toLowerCase().includes(q) || (LABEL[col](x) || '').toLowerCase().includes(q)));
    if (st.sort !== null) { const c = E.cols[st.sort]; const key = c.s || c.v; r.sort((a, b) => { const A = key(a), B = key(b); return (A > B ? 1 : A < B ? -1 : 0) * st.dir; }); }
    else r.sort((a, b) => (b.created || '').localeCompare(a.created || ''));
    return r;
  }
  function draw() {
    const el = $('#list', v), r = rows();
    if (st.mode === 'kanban') return drawKanban(el, r);
    if (st.mode === 'cal') return drawCalendar(el, r, st, draw);
    el.innerHTML = r.length ? `<div class="table-wrap"><table><thead><tr>${E.cols.map((c, i) => `<th class="${c.c || ''}" data-s="${i}">${c.l}${st.sort === i ? (st.dir > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('')}</tr></thead>
      <tbody>${r.map(x => `<tr data-id="${x.id}">${E.cols.map(c => `<td class="${c.c || ''}">${c.v(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : `<div class="panel empty">Aucun élément. <a href="#" id="e-add">Ajouter un ${E.one}</a></div>`;
    $$('th', el).forEach(th => th.onclick = () => { const i = +th.dataset.s; st.dir = st.sort === i ? -st.dir : 1; st.sort = i; draw(); });
    $$('tbody tr', el).forEach(tr => tr.onclick = () => openForm(col, byId(col, tr.dataset.id)));
    $$('[data-done]', el).forEach(cb => cb.onchange = () => { byId('taches', cb.dataset.done).fait = cb.checked ? 'Fait' : 'À faire'; save(); draw(); });
    const ea = $('#e-add', el); if (ea) ea.onclick = e => { e.preventDefault(); openForm(col); };
  }
  function drawKanban(el, r) {
    el.innerHTML = `<div class="kanban">${BIEN_STAGES.map(s => { const items = r.filter(b => b.etape === s);
      return `<div class="col" data-stage="${esc(s)}"><h3>${esc(s)}<span>${items.length}</span></h3>${items.map(b => `<div class="kcard" draggable="true" data-id="${b.id}" style="border-color:${s === 'Écarté' ? 'var(--red)' : s === 'Acte signé' ? 'var(--navy)' : 'var(--sea)'}">
        <b>${esc(LABEL.biens(b))}</b><small>${esc(b.commune || '')} · ${b.surface || '?'} m² · DPE ${esc(b.dpe || '?')}</small>
        <div class="row"><span>${eur(b.prixNegocie || b.prix)}</span><span class="muted">${esc(b.source || '')}</span></div>
        ${b.mandatId ? `<small style="margin-top:4px">→ ${esc(LABEL.mandats(byId('mandats', b.mandatId) || {}))}</small>` : ''}</div>`).join('')}</div>`; }).join('')}</div>`;
    $$('.kcard', el).forEach(c => { c.onclick = () => openForm('biens', byId('biens', c.dataset.id)); c.ondragstart = e => e.dataTransfer.setData('text', c.dataset.id); });
    $$('.col', el).forEach(c => {
      c.ondragover = e => { e.preventDefault(); c.classList.add('drop'); }; c.ondragleave = () => c.classList.remove('drop');
      c.ondrop = e => { e.preventDefault(); const b = byId('biens', e.dataTransfer.getData('text')); if (b) { b.etape = c.dataset.stage; log(b.vendeurId, 'Note', `Bien « ${LABEL.biens(b)} » → ${b.etape}`); save(); toast('Étape : ' + b.etape); draw(); } };
    });
  }
  draw();
}

function drawCalendar(el, r, st, redraw) {
  const [y, m] = st.month.split('-').map(Number);
  const first = new Date(y, m - 1, 1), start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
  const label = first.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i); const ds = d.toLocaleDateString('sv-SE');
    const evs = r.filter(t => t.date === ds).sort((a, b) => (a.heure || '').localeCompare(b.heure || ''));
    cells += `<div class="d ${d.getMonth() !== m - 1 ? 'out' : ''} ${ds === today() ? 'today' : ''}" data-d="${ds}"><span class="n">${d.getDate()}</span>${evs.map(t => `<span class="ev ${t.fait === 'Fait' ? 'done' : ''}" data-id="${t.id}" title="${esc(t.titre)}">${esc(t.heure || '')} ${esc(t.titre)}</span>`).join('')}</div>`;
  }
  const upcoming = r.filter(t => t.fait !== 'Fait').sort((a, b) => (a.date + (a.heure || '')).localeCompare(b.date + (b.heure || ''))).slice(0, 12);
  el.innerHTML = `<div class="grid" style="grid-template-columns:1fr 300px;align-items:start"><div>
    <div class="toolbar"><button class="btn sm" data-m="-1">‹</button><b style="min-width:150px;text-align:center;text-transform:capitalize">${label}</b><button class="btn sm" data-m="1">›</button><button class="btn sm" data-m="0">Aujourd'hui</button></div>
    <div class="cal">${['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(d => `<div class="h">${d}</div>`).join('')}${cells}</div></div>
    <div class="panel"><h2>À venir</h2><ul class="list">${upcoming.map(t => `<li data-id="${t.id}" style="cursor:pointer"><div class="grow"><b>${esc(t.titre)}</b><br><small class="${t.date < today() ? 'late' : ''}">${fdate(t.date)} ${esc(t.heure || '')} · ${esc(t.type)}</small></div></li>`).join('') || '<li class="muted">Rien de prévu.</li>'}</ul></div></div>`;
  $$('[data-m]', el).forEach(b => b.onclick = () => { const k = +b.dataset.m; if (!k) st.month = today().slice(0, 7); else { const d = new Date(y, m - 1 + k, 1); st.month = d.toLocaleDateString('sv-SE').slice(0, 7); } redraw(); });
  $$('.d', el).forEach(d => d.onclick = e => { if (e.target.closest('.ev')) return; openForm('taches', null, { date: d.dataset.d }); });
  $$('.ev,[data-id]', el).forEach(x => x.onclick = e => { e.stopPropagation(); openForm('taches', byId('taches', x.dataset.id)); });
  if (window.innerWidth < 900) el.firstChild.style.gridTemplateColumns = '1fr';
}

/* ---------- Formulaire générique ---------- */
function fieldHtml(f, val) {
  const v = val ?? '';
  const ph = f.ph ? ` placeholder="${esc(f.ph)}"` : '';
  let input;
  if (f.t === 'select') input = `<select name="${f.k}">${f.o.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  else if (f.t === 'textarea') input = `<textarea name="${f.k}" rows="3"${ph}>${esc(v)}</textarea>`;
  else if (f.t === 'ref') input = `<select name="${f.k}"><option value="">—</option>${db[f.col].map(r => `<option value="${r.id}" ${r.id === v ? 'selected' : ''}>${esc(LABEL[f.col](r))}</option>`).join('')}</select>`;
  else input = `<input name="${f.k}" type="${f.t || 'text'}" value="${esc(v)}"${ph}${f.step ? ` step="${f.step}"` : f.t === 'number' ? ' step="any"' : ''}${f.list ? ` list="dl-${f.k}"` : ''}>${f.list ? `<datalist id="dl-${f.k}">${f.list.map(o => `<option value="${esc(o)}">`).join('')}</datalist>` : ''}`;
  return `<label class="${f.full ? 'full' : ''}">${esc(f.l)}${input}</label>`;
}
function formData(form) { const o = {}; new FormData(form).forEach((v, k) => o[k] = v); return o; }
function openForm(col, rec, defaults) {
  const E = ENT[col], isNew = !rec;
  const data = rec || { ...E.defaults(), ...(defaults || {}) };
  const tabs = !isNew && E.tabs ? E.tabs(rec) : [];
  $('#modal-title').textContent = isNew ? `Nouveau ${E.one}` : LABEL[col](rec);
  const body = $('#modal-body');
  body.innerHTML = (tabs.length ? `<div class="tabs-in"><button class="on" data-t="-1">Fiche</button>${tabs.map((t, i) => `<button data-t="${i}">${t.l}</button>`).join('')}</div>` : '') +
    `<div data-pane="-1"><form class="form" id="ef">${E.fields.map(f => fieldHtml(f, data[f.k])).join('')}</form>
    ${E.live ? '<div id="live" class="mt"></div>' : ''}
    <div class="form-actions"><div>${isNew ? '' : '<button class="btn danger" id="del">Supprimer</button>'}</div><div style="display:flex;gap:8px">
    ${col === 'contacts' && !isNew ? '<button class="btn" id="mk-mandat">+ Mandat</button><button class="btn" id="mk-task">+ Tâche</button>' : ''}
    <button class="btn" data-close>Annuler</button><button class="btn primary" id="sv">Enregistrer</button></div></div></div>` +
    tabs.map((t, i) => `<div data-pane="${i}" hidden></div>`).join('');
  const form = $('#ef', body);
  if (E.live) { const upd = () => $('#live', body).innerHTML = E.live(form); form.addEventListener('input', upd); upd(); }
  $$('.tabs-in button', body).forEach(b => b.onclick = () => {
    $$('.tabs-in button', body).forEach(x => x.classList.toggle('on', x === b));
    $$('[data-pane]', body).forEach(p => p.hidden = p.dataset.pane !== b.dataset.t);
    if (b.dataset.t !== '-1') tabs[+b.dataset.t].r($(`[data-pane="${b.dataset.t}"]`, body));
  });
  $('#sv', body).onclick = () => {
    const o = formData(form);
    if (isNew) { const r = { id: uid(), created: new Date().toISOString(), ...o }; db[col].push(r); onCreate(col, r); }
    else {
      if (col === 'contacts' && rec.statut !== o.statut) log(rec.id, 'Note', `Statut : ${rec.statut} → ${o.statut}`);
      if (col === 'biens' && rec.etape !== o.etape) log(o.vendeurId, 'Note', `Bien « ${LABEL.biens(rec)} » → ${o.etape}`);
      if (col === 'mandats' && rec.statut !== o.statut) log(o.contactId, 'Note', `Mandat « ${LABEL.mandats(rec)} » → ${o.statut}`);
      Object.assign(rec, o);
    }
    save(); closeModal(); toast('Enregistré'); route();
  };
  const del = $('#del', body);
  if (del) del.onclick = () => { if (confirm('Supprimer définitivement ?')) { db[col] = db[col].filter(x => x !== rec); if (col === 'contacts') db.interactions = db.interactions.filter(i => i.contactId !== rec.id); save(); closeModal(); toast('Supprimé'); route(); } };
  const mm = $('#mk-mandat', body); if (mm) mm.onclick = () => openForm('mandats', null, { contactId: rec.id, projet: rec.projet || 'Résidence principale', budgetMax: rec.budget, titre: `${rec.projet || 'Recherche'} — ${cName(rec)}` });
  const mt = $('#mk-task', body); if (mt) mt.onclick = () => openForm('taches', null, { contactId: rec.id, titre: 'Rappeler ' + cName(rec) });
  body.onclick = e => { const o = e.target.closest('[data-open]'); if (o) { const [c, id] = o.dataset.open.split(':'); openForm(c, byId(c, id)); } };
  $('#modal').hidden = false;
  setTimeout(() => { const f = form.querySelector('input,select'); if (isNew && f) f.focus(); }, 30);
}
function onCreate(col, r) {
  if (col === 'mandats' && r.dateEcheance) db.taches.push({ id: uid(), created: new Date().toISOString(), titre: 'Point échéance mandat — ' + LABEL.mandats(r), type: 'Relance', fait: 'À faire', date: addDays(r.dateEcheance, -15), contactId: r.contactId, mandatId: r.id });
  if (col === 'mandats') log(r.contactId, 'Note', 'Mandat créé : ' + LABEL.mandats(r));
}
function closeModal() { $('#modal').hidden = true; }

function relList(el, col, items, defaults) {
  el.innerHTML = `<div style="display:flex;justify-content:flex-end;margin-bottom:10px"><button class="btn sm primary" id="rel-add">+ ${ENT[col].one}</button></div>` +
    (items.length ? `<ul class="list">${items.map(x => `<li><div class="grow"><b>${esc(LABEL[col](x))}</b><br><small>${esc(x.statut || x.etape || x.type || '')} ${x.date ? '· ' + fdate(x.date) : ''}</small></div><button class="btn sm" data-open="${col}:${x.id}">Ouvrir</button></li>`).join('')}</ul>` : '<p class="muted">Aucun élément lié.</p>');
  $('#rel-add', el).onclick = () => openForm(col, null, defaults);
}
function log(contactId, type, resume) { if (contactId) db.interactions.push({ id: uid(), contactId, type, resume, date: new Date().toISOString() }); }
function renderTimeline(el, c) {
  const items = db.interactions.filter(i => i.contactId === c.id).sort((a, b) => b.date.localeCompare(a.date));
  el.innerHTML = `<form class="form" id="int-f" style="grid-template-columns:150px 1fr auto;align-items:end;margin-bottom:18px">
    <label>Type<select name="type">${INTER_TYPES.map(t => `<option>${t}</option>`).join('')}</select></label>
    <label>Échange<input name="resume" placeholder="ex. Appel : souhaite visiter samedi" required></label><button class="btn primary">Ajouter</button></form>
    <div class="timeline">${items.map(i => `<div class="it"><b>${esc(i.type)}</b> — ${esc(i.resume)}<br><small>${new Date(i.date).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}</small></div>`).join('') || '<p class="muted">Aucun échange enregistré.</p>'}</div>`;
  $('#int-f', el).onsubmit = e => { e.preventDefault(); const o = formData(e.target); log(c.id, o.type, o.resume); save(); renderTimeline(el, c); };
}
function renderMatching(el, m) {
  const list = db.biens.map(b => ({ b, r: matches(m, b) })).filter(x => x.r).sort((a, c) => c.r.score - a.r.score);
  el.innerHTML = `<p class="muted">Critères : ${esc(m.typeBien || '')} · ≤ ${eur(m.budgetMax)} (+10 % de marge de négo) · ${esc(m.secteurs || 'tous secteurs')} · ≥ ${m.surfaceMin || 0} m² · ≥ ${m.piecesMin || 0} p.</p>` +
    (list.length ? `<ul class="list">${list.map(x => `<li><div class="grow"><b>${esc(LABEL.biens(x.b))}</b><br><small>${esc(x.b.commune || '')} · ${x.b.surface || '?'} m² · ${eur(x.b.prixNegocie || x.b.prix)} · ${esc(x.b.etape)}</small></div>
      <span class="pill green">${x.r.score} %</span><button class="btn sm" data-propose="${x.b.id}">${x.b.mandatId === m.id ? '✓ Proposé' : 'Proposer'}</button><button class="btn sm" data-open="biens:${x.b.id}">Ouvrir</button></li>`).join('')}</ul>` : '<p>Aucun bien en base ne correspond pour l\'instant.</p>');
  $$('[data-propose]', el).forEach(b => b.onclick = () => { const bien = byId('biens', b.dataset.propose); bien.mandatId = m.id; if (BIEN_STAGES.indexOf(bien.etape) < 3) bien.etape = 'Proposé au client'; log(m.contactId, 'Note', 'Bien proposé : ' + LABEL.biens(bien)); save(); toast('Bien proposé au client'); renderMatching(el, m); });
}

/* ---------- Tableau de bord ---------- */
function renderDashboard(v) {
  const y = String(new Date().getFullYear());
  const leadsNew = db.contacts.filter(c => ['Nouveau', 'À qualifier'].includes(c.statut)).length + inbox().length;
  const mActifs = db.mandats.filter(m => ['Actif', 'Offre en cours', 'Compromis'].includes(m.statut));
  const pipeHono = mActifs.reduce((s, m) => s + honoraires(m), 0);
  const encaisse = db.factures.filter(f => f.statut === 'Payée' && (f.datePaiement || f.date || '').startsWith(y)).reduce((s, f) => s + num(f.montantTTC), 0);
  const attente = db.factures.filter(f => f.statut === 'Envoyée').reduce((s, f) => s + num(f.montantTTC), 0);
  const opsEnCours = db.operations.filter(o => !['Vendu', 'Abandonné'].includes(o.statut));
  const margePrev = opsEnCours.reduce((s, o) => s + opCalc(o).marge, 0);
  const margeReal = db.operations.filter(o => o.statut === 'Vendu' && (o.dateRevente || '').startsWith(y)).reduce((s, o) => s + opCalc(o).marge, 0);
  const tasks = db.taches.filter(t => t.fait !== 'Fait' && t.date && t.date <= addDays(today(), 7)).sort((a, b) => (a.date + (a.heure || '')).localeCompare(b.date + (b.heure || '')));
  const echeances = db.mandats.filter(m => ['Actif', 'Offre en cours'].includes(m.statut) && m.dateEcheance && m.dateEcheance <= addDays(today(), 30)).sort((a, b) => a.dateEcheance.localeCompare(b.dateEcheance));
  const relances = db.contacts.filter(c => c.relance && c.relance <= today() && !['Perdu', 'Client'].includes(c.statut));
  const stageCount = BIEN_STAGES.map(s => [s, db.biens.filter(b => b.etape === s).length]); const maxS = Math.max(1, ...stageCount.map(x => x[1]));
  const srcCount = SOURCES.map(s => [s, db.contacts.filter(c => c.source === s && ['Acheteur', 'Investisseur', 'Vendeur'].includes(c.type)).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]); const maxSrc = Math.max(1, ...srcCount.map(x => x[1]));
  const conv = (() => { const leads = db.contacts.filter(c => ['Acheteur', 'Investisseur'].includes(c.type)).length; const signed = db.mandats.length; return leads ? signed / leads * 100 : 0; })();
  const recent = db.interactions.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  const hello = new Date().getHours() < 18 ? 'Bonjour' : 'Bonsoir';
  v.innerHTML = `<div class="page-head"><div><h1>${hello}${db.settings.nom ? ' ' + esc(db.settings.nom.split(' ')[0]) : ''} 👋</h1><p>${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p></div></div>
  ${db.settings.demo ? `<div class="panel" style="background:var(--amber-l);border-color:#f0d9a8;margin-bottom:18px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><span>Le CRM contient des <b>données de démonstration</b>. Videz-les avant de saisir vos vrais clients.</span><button class="btn" id="clear-demo">Vider la démo</button></div>` : ''}
  <div class="grid g4">
    <div class="panel kpi"><div class="lbl">Leads à traiter</div><div class="val">${leadsNew}</div><div class="sub">${inbox().length} demande(s) web non importée(s)</div></div>
    <div class="panel kpi"><div class="lbl">Mandats en cours</div><div class="val">${mActifs.length}</div><div class="sub">${eur(pipeHono)} d'honoraires potentiels</div></div>
    <div class="panel kpi"><div class="lbl">Honoraires encaissés ${y}</div><div class="val">${eur(encaisse)}</div><div class="sub">${eur(attente)} en attente de paiement</div></div>
    <div class="panel kpi"><div class="lbl">Marge achat-revente</div><div class="val">${eur(margePrev)}</div><div class="sub">prévisionnelle · ${eur(margeReal)} réalisée en ${y}</div></div>
  </div>
  <div class="panel mt"><h2>Chiffre d'affaires — 12 derniers mois</h2>${caChart()}</div>
  <div class="grid g3 mt">
    <div class="panel"><h2>Agenda des 7 prochains jours</h2><ul class="list">${tasks.slice(0, 8).map(t => `<li><input type="checkbox" data-done="${t.id}"><div class="grow" data-open="taches:${t.id}" style="cursor:pointer"><b>${esc(t.titre)}</b><br><small class="${t.date < today() ? 'late' : ''}">${t.date === today() ? 'Aujourd\'hui' : fdate(t.date)} ${esc(t.heure || '')} · ${esc(t.type)}</small></div></li>`).join('') || '<li class="muted">Rien de prévu 🎉</li>'}</ul></div>
    <div class="panel"><h2>À relancer</h2><ul class="list">${relances.map(c => `<li data-open="contacts:${c.id}" style="cursor:pointer"><div class="grow"><b>${esc(cName(c))}</b><br><small class="late">Relance prévue le ${fdate(c.relance)}</small></div>${pill(c.statut)}</li>`).join('')}
      ${echeances.map(m => `<li data-open="mandats:${m.id}" style="cursor:pointer"><div class="grow"><b>${esc(LABEL.mandats(m))}</b><br><small class="${m.dateEcheance < today() ? 'late' : ''}">Mandat : échéance ${fdate(m.dateEcheance)}</small></div></li>`).join('') || (relances.length ? '' : '<li class="muted">Aucune relance en retard.</li>')}</ul></div>
    <div class="panel"><h2>Pipeline des biens</h2><div class="bars">${stageCount.map(([s, n]) => `<div class="r"><span>${esc(s)}</span><div class="bar"><i style="width:${n / maxS * 100}%;${s === 'Écarté' ? 'background:var(--red)' : ''}"></i></div><b class="right">${n}</b></div>`).join('')}</div></div>
  </div>
  <div class="grid g3 mt">
    <div class="panel"><h2>Origine des clients</h2><div class="bars">${srcCount.map(([s, n]) => `<div class="r"><span>${esc(s)}</span><div class="bar"><i style="width:${n / maxSrc * 100}%;background:var(--gold)"></i></div><b class="right">${n}</b></div>`).join('') || '<p class="muted">Pas encore de données.</p>'}</div>
      <p class="muted mt">Taux de transformation lead → mandat : <b>${pct(conv)}</b></p></div>
    <div class="panel"><h2>Opérations en cours</h2><ul class="list">${opsEnCours.map(o => { const c = opCalc(o); return `<li data-open="operations:${o.id}" style="cursor:pointer"><div class="grow"><b>${esc(o.titre)}</b><br><small>${esc(o.statut)} · revient ${eur(c.cout)}</small></div><b style="color:${c.marge >= 0 ? 'var(--sea)' : 'var(--red)'}">${eur(c.marge)}</b></li>`; }).join('') || '<li class="muted">Aucune opération.</li>'}</ul></div>
    <div class="panel"><h2>Activité récente</h2><div class="timeline">${recent.map(i => `<div class="it"><b>${esc(cName(byId('contacts', i.contactId)))}</b> — ${esc(i.resume)}<br><small>${new Date(i.date).toLocaleDateString('fr-FR')}</small></div>`).join('') || '<p class="muted">Aucune activité.</p>'}</div></div>
  </div>`;
  $$('[data-done]', v).forEach(cb => cb.onchange = () => { byId('taches', cb.dataset.done).fait = 'Fait'; save(); toast('Tâche terminée'); renderDashboard(v); });
  $$('[data-open]', v).forEach(x => x.onclick = () => { const [c, id] = x.dataset.open.split(':'); openForm(c, byId(c, id)); });
  const cd = $('#clear-demo', v); if (cd) cd.onclick = () => { if (confirm('Supprimer toutes les données de démonstration ? Vos réglages sont conservés.')) { const s = db.settings; db = emptyDb(); db.settings = { ...s, demo: false }; save(); route(); } };
}

function caChart() {
  const months = []; const d0 = new Date(); d0.setDate(1);
  for (let i = 11; i >= 0; i--) { const d = new Date(d0.getFullYear(), d0.getMonth() - i, 1); months.push(d.toLocaleDateString('sv-SE').slice(0, 7)); }
  const hono = months.map(m => db.factures.filter(f => f.statut === 'Payée' && (f.datePaiement || f.date || '').startsWith(m)).reduce((s, f) => s + num(f.montantTTC) / (1 + num(f.tauxTVA) / 100), 0));
  const marge = months.map(m => db.operations.filter(o => o.statut === 'Vendu' && (o.dateRevente || '').startsWith(m)).reduce((s, o) => s + Math.max(0, opCalc(o).marge), 0));
  const max = Math.max(1, ...months.map((_, i) => hono[i] + marge[i]));
  const total = hono.reduce((a, b) => a + b, 0) + marge.reduce((a, b) => a + b, 0);
  return `<div style="display:flex;gap:6px;align-items:flex-end;height:150px;padding-top:10px">${months.map((m, i) => `<div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;height:100%" title="${m} — honoraires HT ${eur(hono[i])} · marge ${eur(marge[i])}">
    <div style="background:var(--gold);height:${marge[i] / max * 100}%;border-radius:4px 4px 0 0"></div><div style="background:var(--sea);height:${hono[i] / max * 100}%;${marge[i] ? '' : 'border-radius:4px 4px 0 0'}"></div></div>`).join('')}</div>
    <div style="display:flex;gap:6px;font-size:.72rem;color:var(--muted)">${months.map(m => `<span style="flex:1;text-align:center">${new Date(m + '-01').toLocaleDateString('fr-FR', { month: 'short' })}</span>`).join('')}</div>
    <p class="muted" style="margin:10px 0 0"><span style="color:var(--sea)">■</span> Honoraires HT encaissés &nbsp; <span style="color:var(--gold)">■</span> Marges achat-revente réalisées &nbsp;—&nbsp; Total : <b>${eur(total)}</b></p>`;
}

/* ---------- Demandes web ---------- */
function inbox() { if (MODE === 'server') return serverInbox; try { return JSON.parse(localStorage.getItem('cci_inbox') || '[]'); } catch (_) { return []; } }
async function removeInbox(i) {
  const all = inbox(), l = all[i];
  if (MODE === 'server') { await fetch('/api/inbox/' + encodeURIComponent(l.id), { method: 'DELETE' }); serverInbox = serverInbox.filter(x => x !== l); }
  else { all.splice(i, 1); localStorage.setItem('cci_inbox', JSON.stringify(all)); }
  updateCounts();
}
async function renderInbox(v) {
  await refreshInbox();
  const list = inbox();
  v.innerHTML = `<div class="page-head"><div><h1>📥 Demandes web</h1><p>Formulaires reçus depuis le site. Importez-les comme contacts.</p></div>
    <button class="btn" id="manual">Saisir une demande reçue par e-mail</button></div>
    ${MODE === 'server' ? '' : `<div class="panel" style="margin-bottom:18px;background:var(--blue-l);border-color:#c9dcf0"><b>Mode local :</b> seules les demandes envoyées depuis ce navigateur apparaissent ici. Lancez le CRM avec le serveur (<code>node server.js</code>, voir README) pour recevoir toutes les demandes du site en direct.</div>`}
    ${list.length ? `<div class="table-wrap"><table><thead><tr><th>Reçu le</th><th>Type</th><th>Nom</th><th>Coordonnées</th><th>Projet</th><th></th></tr></thead><tbody>
    ${list.map((l, i) => `<tr><td>${new Date(l.recu).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</td><td>${esc(l.type)}</td><td><b>${esc(l.prenom)} ${esc(l.nom)}</b></td><td>${esc(l.email)}<br>${esc(l.telephone)}</td>
    <td>${l.annonce_ref ? `<span class="pill blue">Annonce ${esc(l.annonce_ref)}</span><br>` : ''}${l.budget ? eur(l.budget) + ' · ' : ''}${esc(l.type_bien || l.commune_bien || '')}<br><small class="muted">${esc(l.message || '')}</small></td>
    <td class="right"><button class="btn sm primary" data-imp="${i}">Importer</button> <button class="btn sm danger" data-rm="${i}">✕</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="panel empty">Aucune nouvelle demande.</div>'}`;
  $$('[data-imp]', v).forEach(b => b.onclick = async () => {
    const all = inbox(), l = all[+b.dataset.imp];
    const type = l.type === 'vendeur' ? 'Vendeur' : l.type === 'investisseur' ? 'Investisseur' : 'Acheteur';
    const c = { id: uid(), created: new Date().toISOString(), type, statut: 'Nouveau', source: 'Site web', prenom: l.prenom, nom: l.nom, email: l.email, telephone: l.telephone, rgpd: 'Oui',
      projet: type === 'Investisseur' ? 'Investissement locatif' : type === 'Acheteur' ? 'Résidence principale' : '', budget: l.budget || '', relance: today(),
      notes: [l.message, l.secteurs && 'Secteurs : ' + l.secteurs, l.type_bien && 'Type : ' + l.type_bien, l.commune_bien && 'Bien à vendre : ' + l.commune_bien + (l.surface ? ' · ' + l.surface + ' m²' : '')].filter(Boolean).join('\n') };
    const annonce = l.annonce_id && byId('biens', l.annonce_id);
    if (annonce) c.notes = `Demande sur l'annonce ${annonce.ref || ''} « ${LABEL.biens(annonce)} »\n` + c.notes;
    const dup = db.contacts.find(x => (l.email && x.email === l.email) || (l.telephone && x.telephone === l.telephone));
    if (dup && confirm(`${cName(dup)} existe déjà avec ces coordonnées. Ajouter la demande à sa fiche plutôt que créer un doublon ?`)) {
      log(dup.id, 'Note', 'Nouvelle demande web : ' + (c.notes || '').replace(/\n/g, ' · ')); dup.relance = today();
      db.taches.push({ id: uid(), created: new Date().toISOString(), titre: 'Rappeler ' + cName(dup) + ' (nouvelle demande web)', type: 'Appel', fait: 'À faire', date: today(), contactId: dup.id });
    } else {
      db.contacts.push(c); log(c.id, 'Note', 'Demande reçue via le site web' + (annonce ? ' (annonce ' + (annonce.ref || '') + ')' : ''));
      db.taches.push({ id: uid(), created: new Date().toISOString(), titre: 'Rappeler ' + cName(c) + ' (demande web)', type: 'Appel', fait: 'À faire', date: today(), contactId: c.id });
    }
    await removeInbox(+b.dataset.imp); save(); toast('Contact créé + tâche de rappel'); renderInbox(v);
  });
  $$('[data-rm]', v).forEach(b => b.onclick = async () => { if (!confirm('Supprimer cette demande ?')) return; await removeInbox(+b.dataset.rm); renderInbox(v); });
  $('#manual', v).onclick = () => openForm('contacts', null, { source: 'Site web' });
}

/* ---------- Réglages ---------- */
function renderSettings(v) {
  const s = db.settings;
  const F = [['societe', 'Nom commercial'], ['nom', 'Votre nom'], ['adresse', 'Adresse'], ['tel', 'Téléphone'], ['email', 'E-mail'], ['siret', 'SIRET'], ['carteT', 'Carte professionnelle T n°'], ['garantie', 'Garantie financière'], ['rcp', 'Assurance RCP']];
  const H = [['pctRP', 'Honoraires résidence principale (%)'], ['minRP', 'Minimum RP (€ TTC)'], ['pctInvest', 'Honoraires investissement (%)'], ['minInvest', 'Minimum investissement (€ TTC)'], ['dureeMandat', 'Durée de mandat par défaut (mois)'], ['tauxNotaireMdB', 'Frais de notaire marchand de biens (%)']];
  v.innerHTML = `<div class="page-head"><div><h1>⚙️ Réglages</h1><p>Identité, barème, sécurité et sauvegardes</p></div></div>
  <div class="grid g2" style="align-items:start">
    <div class="panel"><h2>Société (apparaît sur les documents)</h2><form class="form" id="sf">${F.map(([k, l]) => `<label>${l}<input name="${k}" value="${esc(s[k])}"></label>`).join('')}</form>
    <h2 class="mt">Barème d'honoraires</h2><form class="form" id="hf">${H.map(([k, l]) => `<label>${l}<input type="number" step="any" name="${k}" value="${esc(s[k])}"></label>`).join('')}</form>
    <div class="form-actions"><span></span><button class="btn primary" id="s-save">Enregistrer</button></div></div>
    <div>
      <div class="panel" style="margin-bottom:18px"><h2>Mode de fonctionnement</h2>${MODE === 'server' ? '<p>☁ <b>Mode serveur</b> : données partagées entre vos appareils, sauvegarde automatique quotidienne sur le serveur, annonces publiées en direct.</p><button class="btn" id="logout">Se déconnecter</button>' : '<p>💻 <b>Mode local</b> : données enregistrées dans ce navigateur uniquement. Pour travailler sur plusieurs appareils et publier les annonces en direct, lancez le serveur (voir README).</p>'}</div>
      ${MODE === 'local' ? `<div class="panel"><h2>Code d'accès</h2><p class="muted">Protège l'ouverture du CRM sur cet appareil. Ce n'est pas un chiffrement : pour plusieurs utilisateurs ou appareils, passez à une base en ligne sécurisée.</p>
        <div class="toolbar"><input type="password" id="pin" placeholder="${s.pin ? 'Nouveau code' : 'Définir un code'}" inputmode="numeric"><button class="btn" id="pin-save">${s.pin ? 'Changer' : 'Activer'}</button>${s.pin ? '<button class="btn danger" id="pin-off">Désactiver</button>' : ''}</div></div>` : ''}
      <div class="panel mt"><h2>Sauvegardes</h2><p class="muted">${MODE === 'server' ? 'Le serveur garde une copie par jour (60 jours) dans data/backups. Vous pouvez aussi' : 'Les données sont enregistrées dans ce navigateur.'} Exportez une sauvegarde régulièrement (ex. chaque vendredi) et conservez-la en lieu sûr.</p>
        <div class="toolbar"><button class="btn primary" id="exp">Télécharger une sauvegarde (.json)</button><label class="btn">Restaurer…<input type="file" id="imp" accept=".json" hidden></label></div>
        <p class="muted">Dernière sauvegarde : ${s.lastBackup ? new Date(s.lastBackup).toLocaleString('fr-FR') : 'jamais'}</p></div>
      <div class="panel mt"><h2>Exports CSV (Excel)</h2><div class="toolbar">${Object.keys(ENT).map(k => `<button class="btn sm" data-csv="${k}">${ENT[k].title}</button>`).join('')}</div></div>
      <div class="panel mt"><h2>Zone sensible</h2><div class="toolbar"><button class="btn" id="demo">Recharger les données de démo</button><button class="btn danger" id="wipe">Tout effacer</button></div></div>
    </div></div>`;
  $('#s-save', v).onclick = () => { Object.assign(s, formData($('#sf', v))); const h = formData($('#hf', v)); for (const k in h) s[k] = num(h[k]); save(); toast('Réglages enregistrés'); };
  const lo = $('#logout', v); if (lo) lo.onclick = async () => { await fetch('/api/logout', { method: 'POST' }); location.reload(); };
  if ($('#pin-save', v)) $('#pin-save', v).onclick = async () => { const p = $('#pin', v).value.trim(); if (p.length < 4) return toast('4 caractères minimum'); s.pin = await hash(p); sessionStorage.setItem('cci_unlocked', '1'); save(); toast('Code activé'); renderSettings(v); };
  const po = $('#pin-off', v); if (po) po.onclick = () => { s.pin = ''; save(); toast('Code désactivé'); renderSettings(v); };
  $('#exp', v).onclick = () => { s.lastBackup = new Date().toISOString(); save(); download(`crm-sauvegarde-${today()}.json`, JSON.stringify({ crm: db, inbox: inbox() }, null, 1), 'application/json'); renderSettings(v); };
  $('#imp', v).onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { const d = JSON.parse(t); if (!d.crm || !d.crm.contacts) throw 0; if (!confirm('Remplacer toutes les données actuelles par cette sauvegarde ?')) return; db = d.crm; if (d.inbox) localStorage.setItem('cci_inbox', JSON.stringify(d.inbox)); save(); toast('Sauvegarde restaurée'); route(); } catch (_) { alert('Fichier de sauvegarde invalide.'); } }); };
  $$('[data-csv]', v).forEach(b => b.onclick = () => exportCSV(b.dataset.csv));
  $('#demo', v).onclick = () => { if (confirm('Remplacer les données par la démo ?')) { const st = db.settings; db = emptyDb(); db.settings = st; seedDemo(); save(); toast('Démo rechargée'); go('dashboard'); } };
  $('#wipe', v).onclick = () => { if (prompt('Tapez EFFACER pour tout supprimer') === 'EFFACER') { const st = db.settings; db = emptyDb(); db.settings = { ...st, demo: false }; save(); toast('Données effacées'); go('dashboard'); } };
}
async function hash(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('cci:' + s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }

/* ---------- Exports ---------- */
function download(name, content, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([content], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
function exportCSV(col) {
  const E = ENT[col]; const keys = E.fields.map(f => f.k);
  const val = (r, f) => f.t === 'ref' ? (byId(f.col, r[f.k]) ? LABEL[f.col](byId(f.col, r[f.k])) : '') : (r[f.k] ?? '');
  const lines = [E.fields.map(f => f.l), ...db[col].map(r => E.fields.map(f => val(r, f)))];
  const csv = '﻿' + lines.map(l => l.map(x => `"${String(x).replace(/"/g, '""')}"`).join(';')).join('\r\n');
  download(`${col}-${today()}.csv`, csv, 'text/csv;charset=utf-8'); void keys;
}

/* ---------- Documents imprimables ---------- */
function docsPanel(el, docs) { el.innerHTML = '<p class="muted">Documents pré-remplis, à imprimer ou enregistrer en PDF (Ctrl+P → Enregistrer au format PDF). Faites valider vos modèles par votre juriste / CCI.</p><ul class="list">' + docs.map((d, i) => `<li><div class="grow"><b>${d[0]}</b></div><button class="btn sm primary" data-doc="${i}">Générer</button></li>`).join('') + '</ul>'; $$('[data-doc]', el).forEach(b => b.onclick = () => docs[+b.dataset.doc][1]()); }
function printDoc(title, html) {
  const s = db.settings, w = window.open('', '_blank');
  if (!w) return alert('Autorisez les fenêtres pop-up pour générer le document.');
  w.document.write(`<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
    body{font:13px/1.55 Georgia,serif;color:#111;max-width:760px;margin:30px auto;padding:0 30px}h1{font-size:20px;text-align:center;margin:24px 0;text-transform:uppercase;letter-spacing:.05em}h2{font-size:14px;margin:20px 0 6px;text-transform:uppercase}
    .head{display:flex;justify-content:space-between;border-bottom:2px solid #0f2233;padding-bottom:12px;font-size:12px}.head b{font-size:16px;color:#0f2233}
    table{width:100%;border-collapse:collapse;margin:10px 0}td,th{border:1px solid #bbb;padding:6px 8px;text-align:left}.sig{display:flex;justify-content:space-between;margin-top:50px}.sig div{width:45%;border-top:1px solid #999;padding-top:6px;font-size:12px;height:90px}
    .small{font-size:11px;color:#555}.r{text-align:right}@media print{.np{display:none}}</style></head><body>
    <div class="np" style="text-align:right"><button onclick="print()">Imprimer / PDF</button></div>
    <div class="head"><div><b>${esc(s.societe)}</b><br>${esc(s.adresse)}<br>${esc(s.tel)} · ${esc(s.email)}</div><div class="r">SIRET ${esc(s.siret || '[à compléter]')}<br>Carte T n° ${esc(s.carteT || '[à compléter]')}<br>Garantie : ${esc(s.garantie || '[à compléter]')}<br>RCP : ${esc(s.rcp || '[à compléter]')}</div></div>
    <h1>${esc(title)}</h1>${html}</body></html>`);
  w.document.close();
}
const line = (l, v) => `<tr><th style="width:40%">${esc(l)}</th><td>${v}</td></tr>`;
function docMandat(m) {
  const c = byId('contacts', m.contactId) || {}, s = db.settings;
  const invest = ['Investissement locatif', 'Achat-revente (marchand)'].includes(m.projet);
  const p = m.honoPct || (invest ? s.pctInvest : s.pctRP), min = m.honoMin || (invest ? s.minInvest : s.minRP);
  printDoc('Mandat de recherche ' + (m.exclusif === 'Oui' ? 'exclusif' : 'simple'), `
  <p>Entre les soussignés :</p><p><b>Le mandant :</b> ${esc(cName(c))}, demeurant ${esc(c.adresse || '……………………')}, tél. ${esc(c.telephone || '')}, e-mail ${esc(c.email || '')}.</p>
  <p><b>Le mandataire :</b> ${esc(s.societe)}, ${esc(s.adresse)}, titulaire de la carte professionnelle n° ${esc(s.carteT || '……')}.</p>
  <h2>1. Objet</h2><p>Le mandant charge le mandataire de rechercher, en vue de son acquisition, un bien répondant aux caractéristiques suivantes :</p>
  <table>${line('Projet', esc(m.projet))}${line('Type de bien', esc(m.typeBien))}${line('Budget', (m.budgetMin ? eur(m.budgetMin) + ' à ' : 'jusqu\'à ') + eur(m.budgetMax) + ' (frais de notaire en sus)')}${line('Secteurs', esc(m.secteurs || ''))}${line('Surface / pièces minimum', (m.surfaceMin || '–') + ' m² / ' + (m.piecesMin || '–') + ' pièces')}${line('Critères', esc(m.criteres || '').replace(/\n/g, '<br>'))}</table>
  <h2>2. Missions</h2><p>Recherche active (annonces, réseau, off-market), présélection et visites, compte-rendu, assistance à la négociation et à la rédaction de l'offre, suivi jusqu'à l'acte authentique.</p>
  <h2>3. Durée</h2><p>Le présent mandat prend effet le ${fdate(m.dateSignature)} pour une durée irrévocable de ${s.dureeMandat} mois, soit jusqu'au ${fdate(m.dateEcheance)}. ${m.exclusif === 'Oui' ? 'Il est consenti à titre exclusif.' : ''} Passé cette période, il pourra être dénoncé à tout moment par lettre recommandée avec un préavis de 15 jours.</p>
  <h2>4. Rémunération</h2><p>En cas de réalisation de l'acquisition d'un bien présenté par le mandataire, le mandant versera des honoraires de <b>${String(p).replace('.', ',')} % TTC</b> du prix net vendeur, avec un minimum de <b>${eur(min)} TTC</b>, exigibles le jour de la signature de l'acte authentique. Aucune somme n'est due avant cette date (art. 6 loi n° 70-9 du 2 janvier 1970).</p>
  <h2>5. Rétractation</h2><p>Si le mandat est signé hors établissement ou à distance, le mandant dispose d'un délai de rétractation de 14 jours (art. L.221-18 du Code de la consommation). Formulaire de rétractation joint.</p>
  <h2>6. Données personnelles & médiation</h2><p class="small">Données traitées conformément au RGPD pour l'exécution du mandat. En cas de litige, le mandant peut recourir gratuitement au médiateur de la consommation : [à compléter]. Mandat inscrit au registre des mandats sous le n° ______.</p>
  <p>Fait à Cherbourg-en-Cotentin, le ${fdate(today())}, en deux exemplaires.</p>
  <div class="sig"><div>Le mandant<br><span class="small">« Bon pour mandat »</span></div><div>Le mandataire</div></div>`);
}
function docBonVisite(b) {
  const m = b.mandatId && byId('mandats', b.mandatId), c = m && byId('contacts', m.contactId);
  printDoc('Bon de visite', `<p>Je soussigné(e) <b>${esc(c ? cName(c) : '……………………………')}</b> reconnais avoir visité, par l'intermédiaire de ${esc(db.settings.societe)}, le bien suivant :</p>
  <table>${line('Bien', esc(LABEL.biens(b)))}${line('Adresse', esc([b.adresse, b.commune].filter(Boolean).join(', ')))}${line('Surface / pièces', (b.surface || '–') + ' m² / ' + (b.pieces || '–'))}${line('Prix annoncé', eur(b.prix))}${line('Date de visite', fdate(b.dateVisite || today()))}</table>
  <p>Je m'engage à ne pas traiter l'acquisition de ce bien directement ou par un autre intermédiaire, sans en informer ${esc(db.settings.societe)}, pendant la durée de mon mandat de recherche.</p>
  <div class="sig"><div>Le visiteur</div><div>${esc(db.settings.societe)}</div></div>`);
}
function docOffre(b) {
  const m = b.mandatId && byId('mandats', b.mandatId), c = m && byId('contacts', m.contactId);
  printDoc('Offre d\'achat', `<p>Je soussigné(e) <b>${esc(c ? cName(c) : '……………………………')}</b>, demeurant ${esc(c?.adresse || '……………………')},</p>
  <p>déclare faire une offre ferme d'achat pour le bien suivant :</p><table>${line('Bien', esc(LABEL.biens(b)))}${line('Adresse', esc([b.adresse, b.commune].filter(Boolean).join(', ')))}${line('Prix affiché', eur(b.prix))}</table>
  <p>au prix de <b>${eur(b.prixNegocie || b.prix)}</b> net vendeur (${numToWords(num(b.prixNegocie || b.prix))} euros), frais de notaire en sus.</p>
  <h2>Conditions suspensives</h2><p>☐ Obtention d'un prêt de ______ € sur ___ ans, au taux maximum de ___ % · ☐ Absence de servitude grevant le bien · ☐ Autre : __________</p>
  <p>Cette offre est valable jusqu'au ${fdate(addDays(today(), 7))} à 18h. En cas d'acceptation, un compromis de vente sera signé chez le notaire sous 30 jours.</p>
  <p class="small">Conformément à l'article 1589-1 du Code civil, aucun versement ne peut être exigé ni effectué à l'occasion de cette offre.</p>
  <div class="sig"><div>L'acquéreur<br><span class="small">Date et signature</span></div><div>Le vendeur — « Bon pour acceptation »</div></div>`);
}
function docFiche(b) {
  const prix = num(b.prixNegocie || b.prix);
  const ph0 = photosOf(b)[0];
  printDoc('Fiche bien — ' + LABEL.biens(b), `${ph0 ? `<img src="${esc(new URL(ph0, location.href).href)}" style="width:100%;max-height:320px;object-fit:cover;border-radius:6px">` : ''}
  <table>${line('Commune', esc(b.commune))}${line('Type', esc(b.type))}${line('Surface', (b.surface || '–') + ' m²' + (b.terrain ? ' · terrain ' + b.terrain + ' m²' : ''))}${line('Pièces', b.pieces || '–')}${line('DPE', esc(b.dpe || '–'))}
  ${line('Prix affiché', eur(b.prix))}${b.prixNegocie ? line('Prix négociable estimé', eur(b.prixNegocie)) : ''}${line('Prix au m²', b.surface ? eur(prix / b.surface) : '–')}${b.travauxEstimes ? line('Travaux estimés', eur(b.travauxEstimes)) : ''}
  ${b.loyerEstime ? line('Loyer estimé', eur(b.loyerEstime) + ' / mois — rendement brut ' + pct(b.loyerEstime * 12 / (prix + num(b.travauxEstimes)) * 100)) : ''}</table>
  <h2>Points forts</h2><p>${esc(b.pointsForts || '—').replace(/\n/g, '<br>')}</p><h2>Points de vigilance</h2><p>${esc(b.pointsFaibles || '—').replace(/\n/g, '<br>')}</p><h2>Compte-rendu de visite</h2><p>${esc(b.notes || '—').replace(/\n/g, '<br>')}</p>`);
}
function factureFromMandat(m) {
  let f = db.factures.find(x => x.mandatId === m.id);
  if (!f) { f = { id: uid(), created: new Date().toISOString(), ...ENT.factures.defaults(), contactId: m.contactId, mandatId: m.id, montantTTC: Math.round(honoraires(m)), libelle: 'Honoraires — ' + LABEL.mandats(m) }; db.factures.push(f); save(); toast('Facture ' + f.numero + ' créée'); }
  docFacture(f);
}
function docFacture(f) {
  const c = byId('contacts', f.contactId) || {}, ttc = num(f.montantTTC), ht = ttc / (1 + num(f.tauxTVA) / 100);
  printDoc('Facture ' + f.numero, `<p><b>Client :</b> ${esc(cName(c))}<br>${esc(c.adresse || '')}</p><p>Date : ${fdate(f.date)} — Échéance : ${fdate(f.echeance)}</p>
  <table><tr><th>Désignation</th><th class="r">Montant HT</th></tr><tr><td>${esc(f.libelle)}</td><td class="r">${eur(ht)}</td></tr>
  <tr><td class="r">TVA ${f.tauxTVA} %</td><td class="r">${eur(ttc - ht)}</td></tr><tr><th class="r">Total TTC</th><th class="r">${eur(ttc)}</th></tr></table>
  <p>Règlement par virement — IBAN : [à compléter]</p><p class="small">En cas de retard de paiement, pénalités au taux de 3 fois le taux d'intérêt légal et indemnité forfaitaire de 40 € pour frais de recouvrement (professionnels). Pas d'escompte pour paiement anticipé.</p>`);
}
function numToWords(n) {
  n = Math.round(n); if (!n) return 'zéro';
  const u = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
  const t = ['', 'dix', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];
  const lt100 = x => { if (x <= 16) return u[x]; if (x < 20) return 'dix-' + u[x - 10]; if (x < 70) { const d = Math.floor(x / 10), r = x % 10; return t[d] + (r === 1 ? '-et-un' : r ? '-' + u[r] : ''); } if (x < 80) return 'soixante' + (x === 71 ? '-et-onze' : '-' + lt100(x - 60)); return 'quatre-vingt' + (x === 80 ? 's' : '-' + lt100(x - 80)); };
  const lt1000 = x => { const c = Math.floor(x / 100), r = x % 100; let s = c ? (c > 1 ? u[c] + '-cent' + (r ? '' : 's') : 'cent') : ''; if (r) s += (s ? '-' : '') + lt100(r); return s; };
  const mil = Math.floor(n / 1e6), k = Math.floor(n % 1e6 / 1000), r = n % 1000;
  return [mil ? lt1000(mil) + (mil > 1 ? ' millions' : ' million') : '', k ? (k > 1 ? lt1000(k) + '-mille' : 'mille') : '', r ? lt1000(r) : ''].filter(Boolean).join(' ');
}

/* ---------- Annonces ---------- */
const ANNONCE_FIELDS = [
  { k: 'publie', l: 'Publiée sur le site', t: 'select', o: ['Non', 'Oui'] },
  { k: 'statutAnnonce', l: 'Statut affiché', t: 'select', o: ['À vendre', 'Nouveauté', 'Exclusivité', 'Sous offre', 'Sous compromis', 'Vendu'] },
  { k: 'ref', l: 'Référence' }, { k: 'datePublication', l: 'Date de publication', t: 'date' },
  { k: 'annonceTitre', l: 'Titre de l\'annonce', full: true, ph: 'ex. Maison rénovée 4 chambres avec jardin — Tourlaville' },
  { k: 'prixVente', l: 'Prix de vente affiché (€)', t: 'number' }, { k: 'honorairesAnnonce', l: 'Mention honoraires', ph: 'Honoraires à la charge du vendeur' },
  { k: 'chambres', l: 'Chambres', t: 'number' }, { k: 'annee', l: 'Année de construction', t: 'number' },
  { k: 'chauffage', l: 'Chauffage', list: ['Gaz', 'Électrique', 'Pompe à chaleur', 'Fioul', 'Bois / granulés', 'Collectif'] }, { k: 'ges', l: 'GES', t: 'select', o: DPE },
  { k: 'etage', l: 'Étage (appartement)' }, { k: 'chargesCopro', l: 'Charges copro / an (€)', t: 'number' },
  { k: 'lotsCopro', l: 'Nb de lots copro' }, { k: 'exclusiviteAnnonce', l: 'Bandeau exclusivité', t: 'select', o: ['Non', 'Oui'] },
  { k: 'annonceDescription', l: 'Description', t: 'textarea', full: true },
  { k: 'photos', l: 'Photos (une URL par ligne — la 1re est la photo principale)', t: 'textarea', full: true }
];
function nextRef() { const n = db.biens.map(b => parseInt(String(b.ref || '').replace(/\D/g, ''), 10)).filter(x => x > 0); return 'CCI-' + String((n.length ? Math.max(...n) : 100) + 1); }
const photosOf = b => String(b.photos || b.photo || '').split(/\n+/).map(x => x.trim()).filter(Boolean);
function genDescription(b) {
  const t = (b.type || 'bien').toLowerCase(), parts = [];
  parts.push(`${b.statutAnnonce === 'Exclusivité' || b.exclusiviteAnnonce === 'Oui' ? 'EXCLUSIVITÉ — ' : ''}${b.commune ? 'À ' + b.commune + ', ' : ''}${t === 'appartement' ? 'bel appartement' : t === 'maison' ? 'belle maison' : t} de ${b.surface || '…'} m²${b.pieces ? ' offrant ' + b.pieces + ' pièces' : ''}${b.chambres ? ' dont ' + b.chambres + ' chambre' + (b.chambres > 1 ? 's' : '') : ''}${b.terrain ? ', sur un terrain de ' + b.terrain + ' m²' : ''}.`);
  if (b.pointsForts) parts.push(b.pointsForts.trim().replace(/\n+/g, ' '));
  const info = [b.annee && `Construction : ${b.annee}`, b.chauffage && `Chauffage : ${b.chauffage}`, b.etage && `Étage : ${b.etage}`].filter(Boolean);
  if (info.length) parts.push(info.join(' · ') + '.');
  parts.push(`Idéalement situé dans le Cotentin, à quelques minutes de Cherbourg-en-Cotentin, de ses commerces, écoles et de la gare.`);
  parts.push(`Prix : ${eur(b.prixVente || b.prix)}${b.honorairesAnnonce ? ' — ' + b.honorairesAnnonce : ''}.`);
  if (b.lotsCopro) parts.push(`Bien en copropriété de ${b.lotsCopro} lots${b.chargesCopro ? ', charges annuelles : ' + eur(b.chargesCopro) : ''}. Pas de procédure en cours.`);
  parts.push(`Classe énergie : ${b.dpe || 'en cours'} — Classe climat : ${b.ges || 'en cours'}. Les informations sur les risques auxquels ce bien est exposé sont disponibles sur le site Géorisques : www.georisques.gouv.fr`);
  parts.push(`Contact : ${db.settings.nom || db.settings.societe}${db.settings.tel ? ' — ' + db.settings.tel : ''}. Réf. ${b.ref || ''}`);
  return parts.join('\n\n');
}
function portalText(b) {
  return `${b.annonceTitre || LABEL.biens(b)}\n\n${b.annonceDescription || genDescription(b)}\n\n— Surface : ${b.surface || '?'} m² | Pièces : ${b.pieces || '?'} | Chambres : ${b.chambres || '?'}${b.terrain ? ' | Terrain : ' + b.terrain + ' m²' : ''}\n— DPE : ${b.dpe || '?'} | GES : ${b.ges || '?'}\n— Prix : ${eur(b.prixVente || b.prix)}`;
}
function siteUrl(b) { return new URL('../annonce.html?id=' + encodeURIComponent(b.id), location.href).href; }
function renderAnnonceTab(el, b) {
  if (!b.ref) b.ref = nextRef();
  const d = { publie: 'Non', statutAnnonce: 'À vendre', datePublication: today(), honorairesAnnonce: 'Honoraires à la charge du vendeur', exclusiviteAnnonce: 'Non', prixVente: b.prix, annonceTitre: b.titre, photos: b.photo || '', ...b };
  el.innerHTML = `<form class="form" id="af">${ANNONCE_FIELDS.map(f => fieldHtml(f, d[f.k])).join('')}</form>
    <div class="toolbar mt">
      ${MODE === 'server' ? '<label class="btn">📷 Ajouter des photos<input type="file" id="ph-up" accept="image/*" multiple hidden></label>' : '<span class="muted">Mode local : collez des liens d\'images (ou lancez le serveur pour envoyer des photos).</span>'}
      <button class="btn" id="gen">✨ Générer la description</button><button class="btn" id="copy">📋 Copier pour Leboncoin / SeLoger</button><button class="btn" id="fiche">🖨 Fiche vitrine</button>
    </div>
    <div id="ph-prev" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"></div>
    <div class="form-actions"><span class="muted" id="pub-state"></span><div style="display:flex;gap:8px"><button class="btn" id="a-save">Enregistrer</button><button class="btn primary" id="a-pub"></button></div></div>`;
  const form = $('#af', el);
  const prev = () => {
    const ph = photosOf({ photos: form.photos.value });
    $('#ph-prev', el).innerHTML = ph.map((u, i) => `<div style="position:relative"><img src="${esc(u)}" style="width:110px;height:80px;object-fit:cover;border-radius:6px;${i ? '' : 'outline:3px solid var(--sea)'}"><button type="button" class="btn sm" data-rmph="${i}" style="position:absolute;top:2px;right:2px;padding:0 6px">✕</button></div>`).join('');
    $$('[data-rmph]', el).forEach(x => x.onclick = () => { const a = photosOf({ photos: form.photos.value }); a.splice(+x.dataset.rmph, 1); form.photos.value = a.join('\n'); prev(); });
    const on = form.publie.value === 'Oui';
    $('#a-pub', el).textContent = on ? 'Retirer du site' : '🚀 Publier sur le site';
    $('#pub-state', el).innerHTML = on ? `🟢 En ligne — <a href="${siteUrl(b)}" target="_blank">voir l'annonce</a>${MODE === 'local' ? ' (après export annonces.json)' : ''}` : '⚪ Brouillon (non visible sur le site)';
  };
  form.addEventListener('input', prev); prev();
  const commit = () => { Object.assign(b, formData(form)); save(); };
  $('#a-save', el).onclick = () => { commit(); toast('Annonce enregistrée'); };
  $('#a-pub', el).onclick = () => {
    const on = form.publie.value !== 'Oui';
    if (on) { const miss = [!form.annonceTitre.value && 'titre', !form.prixVente.value && 'prix', !photosOf({ photos: form.photos.value }).length && 'photo', !form.annonceDescription.value && 'description', !b.dpe && 'DPE (fiche)'].filter(Boolean); if (miss.length && !confirm('Il manque : ' + miss.join(', ') + '. Publier quand même ?')) return; }
    form.publie.value = on ? 'Oui' : 'Non'; if (on && !form.datePublication.value) form.datePublication.value = today();
    commit(); prev(); toast(on ? (MODE === 'server' ? 'Annonce en ligne ✅' : 'Publiée — exportez annonces.json depuis « Annonces »') : 'Annonce retirée');
  };
  $('#gen', el).onclick = () => { if (form.annonceDescription.value && !confirm('Remplacer la description actuelle ?')) return; form.annonceDescription.value = genDescription({ ...b, ...formData(form) }); };
  $('#copy', el).onclick = () => { navigator.clipboard.writeText(portalText({ ...b, ...formData(form) })).then(() => toast('Texte copié — collez-le sur le portail')); };
  $('#fiche', el).onclick = () => { commit(); docFiche(b); };
  const up = $('#ph-up', el);
  if (up) up.onchange = async () => { for (const f of up.files) { try { toast('Envoi de ' + f.name + '…'); const u = await uploadImage(f); form.photos.value = (form.photos.value.trim() ? form.photos.value.trim() + '\n' : '') + u; prev(); } catch (e) { alert(e.message); } } commit(); toast('Photos ajoutées'); up.value = ''; };
}
function renderAnnonces(v) {
  const st = viewState.annonces ||= { f: 'all' };
  const all = db.biens.filter(b => b.publie === 'Oui' || b.annonceTitre || b.prixVente);
  const list = all.filter(b => st.f === 'all' || (st.f === 'on' ? b.publie === 'Oui' : b.publie !== 'Oui'));
  v.innerHTML = `<div class="page-head"><div><h1>📣 Annonces</h1><p>${all.filter(b => b.publie === 'Oui').length} en ligne · ${all.filter(b => b.publie !== 'Oui').length} brouillon(s)</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><div class="seg">${[['all', 'Toutes'], ['on', 'En ligne'], ['off', 'Brouillons']].map(([k, l]) => `<button data-af="${k}" class="${st.f === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <a class="btn" href="../annonces.html" target="_blank">Voir la page du site</a>${MODE === 'local' ? '<button class="btn" id="exp-ann">Exporter annonces.json</button>' : ''}<button class="btn primary" id="new-ann">+ Nouvelle annonce</button></div></div>
    ${MODE === 'local' ? '<div class="panel" style="margin-bottom:18px;background:var(--amber-l);border-color:#f0d9a8"><b>Mode local :</b> pour mettre les annonces en ligne, cliquez sur « Exporter annonces.json » et déposez le fichier à la racine du site (à côté de index.html). Avec le serveur (<code>node server.js</code>), la publication est instantanée.</div>' : ''}
    <div class="grid g3">${list.map(b => { const ph = photosOf(b)[0]; return `<div class="panel" style="padding:0;overflow:hidden;cursor:pointer" data-b="${b.id}">
      <div style="aspect-ratio:16/10;background:#e3e8ed ${ph ? `url('${esc(ph)}') center/cover` : ''};position:relative">${b.publie === 'Oui' ? '<span class="pill green" style="position:absolute;top:10px;left:10px">En ligne</span>' : '<span class="pill" style="position:absolute;top:10px;left:10px;background:#fff">Brouillon</span>'}<span class="pill navy" style="position:absolute;top:10px;right:10px">${esc(b.statutAnnonce || 'À vendre')}</span></div>
      <div style="padding:14px 16px"><b>${esc(b.annonceTitre || LABEL.biens(b))}</b><br><small class="muted">${esc(b.ref || '')} · ${esc(b.commune || '')} · ${b.surface || '?'} m² · ${photosOf(b).length} photo(s)</small>
      <div style="display:flex;justify-content:space-between;margin-top:8px"><b style="color:var(--sea)">${eur(b.prixVente || b.prix)}</b><small class="muted">${b.datePublication ? 'publiée le ' + fdate(b.datePublication) : ''}</small></div></div></div>`; }).join('') || '<div class="panel empty" style="grid-column:1/-1">Aucune annonce. Créez-en une, ou ouvrez un bien et utilisez l\'onglet « Annonce ».</div>'}</div>`;
  $$('[data-af]', v).forEach(b => b.onclick = () => { st.f = b.dataset.af; renderAnnonces(v); });
  $$('[data-b]', v).forEach(x => x.onclick = () => { openForm('biens', byId('biens', x.dataset.b)); setTimeout(() => $('.tabs-in button[data-t="0"]')?.click(), 0); });
  $('#new-ann', v).onclick = () => {
    const b = { id: uid(), created: new Date().toISOString(), titre: 'Nouveau bien à vendre', etape: 'Acte signé', type: 'Maison', source: 'Autre', ref: nextRef(), publie: 'Non', statutAnnonce: 'À vendre' };
    db.biens.push(b); save(); openForm('biens', b); setTimeout(() => $('.tabs-in button[data-t="0"]')?.click(), 0); toast('Complétez la fiche puis l\'onglet Annonce');
  };
  const ex = $('#exp-ann', v); if (ex) ex.onclick = exportAnnoncesJSON;
}
function exportAnnoncesJSON() {
  const out = db.biens.filter(b => b.publie === 'Oui').map(b => ({ id: b.id, ref: b.ref || '', titre: b.annonceTitre || b.titre || '', type: b.type || '', commune: b.commune || '', surface: b.surface || '', pieces: b.pieces || '', chambres: b.chambres || '', terrain: b.terrain || '', dpe: b.dpe || '', ges: b.ges || '', prix: b.prixVente || '', honoraires: b.honorairesAnnonce || '', statut: b.statutAnnonce || 'À vendre', description: b.annonceDescription || '', atouts: b.pointsForts || '', photos: photosOf(b), exclusivite: b.exclusiviteAnnonce || '', datePublication: b.datePublication || '', annee: b.annee || '', chauffage: b.chauffage || '', etage: b.etage || '', charges: b.chargesCopro || '', lots: b.lotsCopro || '' }));
  download('annonces.json', JSON.stringify(out, null, 1), 'application/json'); toast(out.length + ' annonce(s) exportée(s)');
}

/* ---------- Travaux d'une opération ---------- */
const LOTS = ['Démolition', 'Gros œuvre', 'Toiture / charpente', 'Menuiseries', 'Isolation', 'Plâtrerie', 'Électricité', 'Plomberie', 'Chauffage', 'Cuisine', 'Salle de bain', 'Sols', 'Peinture', 'Extérieurs', 'Diagnostics', 'Divers'];
function renderTravaux(el, o) {
  o.lignes ||= [];
  const tot = k => o.lignes.reduce((s, l) => s + num(l[k]), 0);
  const draw = () => {
    const devis = tot('devis'), paye = tot('paye'), budget = num(o.travaux);
    el.innerHTML = `<div class="grid g3" style="margin-bottom:14px"><div class="panel kpi"><div class="lbl">Budget prévu</div><div class="val">${eur(budget)}</div></div>
      <div class="panel kpi"><div class="lbl">Devis signés</div><div class="val" style="color:${devis > budget && budget ? 'var(--red)' : 'inherit'}">${eur(devis)}</div><div class="sub">${budget ? pct(devis / budget * 100) + ' du budget' : ''}</div></div>
      <div class="panel kpi"><div class="lbl">Payé</div><div class="val">${eur(paye)}</div><div class="bar" style="margin-top:8px"><i style="width:${devis ? Math.min(100, paye / devis * 100) : 0}%"></i></div></div></div>
      <div class="table-wrap"><table><thead><tr><th>Lot</th><th>Artisan</th><th class="num">Devis (€)</th><th class="num">Payé (€)</th><th>Avancement</th><th></th></tr></thead><tbody>
      ${o.lignes.map((l, i) => `<tr style="cursor:default"><td><select data-i="${i}" data-k="lot">${LOTS.map(x => `<option ${x === l.lot ? 'selected' : ''}>${x}</option>`).join('')}</select></td>
        <td><select data-i="${i}" data-k="artisanId"><option value="">—</option>${db.contacts.filter(c => c.type === 'Artisan').map(c => `<option value="${c.id}" ${c.id === l.artisanId ? 'selected' : ''}>${esc(LABEL.contacts(c))}</option>`).join('')}</select></td>
        <td class="num"><input data-i="${i}" data-k="devis" type="number" value="${esc(l.devis || '')}" style="width:100px"></td><td class="num"><input data-i="${i}" data-k="paye" type="number" value="${esc(l.paye || '')}" style="width:100px"></td>
        <td><select data-i="${i}" data-k="etat">${['À chiffrer', 'Devis reçu', 'Signé', 'En cours', 'Terminé'].map(x => `<option ${x === l.etat ? 'selected' : ''}>${x}</option>`).join('')}</select></td><td><button class="btn sm danger" data-del="${i}">✕</button></td></tr>`).join('') || '<tr><td colspan="6" class="empty">Aucune ligne de travaux.</td></tr>'}
      </tbody></table></div><div class="toolbar mt"><button class="btn" id="tl-add">+ Ligne de travaux</button>${devis ? '<button class="btn" id="tl-sync">Reporter les devis dans le budget travaux</button>' : ''}</div>`;
    $$('[data-k]', el).forEach(x => x.onchange = () => { o.lignes[+x.dataset.i][x.dataset.k] = x.value; save(); draw(); });
    $$('[data-del]', el).forEach(x => x.onclick = () => { o.lignes.splice(+x.dataset.del, 1); save(); draw(); });
    $('#tl-add', el).onclick = () => { o.lignes.push({ lot: 'Divers', etat: 'À chiffrer' }); save(); draw(); };
    const sy = $('#tl-sync', el); if (sy) sy.onclick = () => { o.travaux = devis; const f = $('#ef'); if (f) { f.travaux.value = devis; f.dispatchEvent(new Event('input')); } save(); toast('Budget travaux mis à jour'); draw(); };
  };
  draw();
}

/* ---------- Modèles d'e-mails ---------- */
function renderEmails(el, c) {
  const s = db.settings, sig = `\n\nBien cordialement,\n${s.nom || ''}\n${s.societe}\n${s.tel || ''}`;
  const m = db.mandats.find(x => x.contactId === c.id && ['Actif', 'Offre en cours', 'Prospect'].includes(x.statut));
  const proposes = m ? db.biens.filter(b => b.mandatId === m.id && !['Écarté'].includes(b.etape)) : [];
  const T = [
    ['Accusé de réception', 'Votre projet immobilier dans le Cotentin', `Bonjour ${c.prenom || ''},\n\nMerci pour votre demande. Je vous propose un premier échange gratuit de 30 minutes pour faire le point sur votre projet (budget, critères, financement, délais).\n\nQuelles sont vos disponibilités cette semaine ?`],
    ['Sélection de biens', 'Nouvelle sélection de biens pour vous', `Bonjour ${c.prenom || ''},\n\nVoici les biens que j'ai sélectionnés pour vous :\n\n${proposes.map(b => `• ${LABEL.biens(b)} — ${b.commune || ''}, ${b.surface || '?'} m², ${eur(b.prixNegocie || b.prix)}${b.publie === 'Oui' ? '\n  ' + siteUrl(b) : ''}`).join('\n') || '• (aucun bien proposé pour le moment)'}\n\nDites-moi lesquels vous souhaitez visiter.`],
    ['Compte-rendu de visite', 'Compte-rendu de visite', `Bonjour ${c.prenom || ''},\n\nComme convenu, voici mon compte-rendu de la visite d'aujourd'hui :\n\nPoints forts :\n- \n\nPoints de vigilance :\n- \n\nEstimation des travaux : \nMon avis : `],
    ['Relance', 'Où en est votre projet ?', `Bonjour ${c.prenom || ''},\n\nJe me permets de revenir vers vous au sujet de votre projet immobilier. Vos critères ont-ils évolué ? Je reste à votre disposition pour en parler.`],
    ['Proposition d\'achat (vendeur)', 'Proposition d\'achat de votre bien', `Bonjour ${c.prenom || ''},\n\nSuite à ma visite, j'ai le plaisir de vous faire une proposition d'achat de votre bien au prix de ______ € net vendeur, en l'état, sans condition de prêt.\n\nLa signature pourrait avoir lieu chez le notaire de votre choix sous 30 jours.`],
    ['Félicitations + avis Google', 'Félicitations pour votre acquisition !', `Bonjour ${c.prenom || ''},\n\nFélicitations pour votre acquisition ! Ce fut un plaisir de vous accompagner.\n\nSi vous avez été satisfait(e) de mon travail, un avis Google m'aiderait beaucoup : [lien vers la fiche Google].\n\nEt n'hésitez pas à me recommander autour de vous !`]
  ];
  el.innerHTML = `${!c.email ? '<p class="late">Pas d\'e-mail sur cette fiche.</p>' : ''}<ul class="list">${T.map((t, i) => `<li><div class="grow"><b>${t[0]}</b><br><small>${esc(t[1])}</small></div><button class="btn sm" data-cp="${i}">Copier</button><a class="btn sm primary" data-mail="${i}" href="mailto:${encodeURIComponent(c.email || '')}?subject=${encodeURIComponent(t[1])}&body=${encodeURIComponent(t[2] + sig)}">Ouvrir dans ma messagerie</a></li>`).join('')}</ul>
    <p class="muted">L'envoi est noté automatiquement dans l'historique du contact.</p>`;
  $$('[data-cp]', el).forEach(b => b.onclick = () => { const t = T[+b.dataset.cp]; navigator.clipboard.writeText(t[1] + '\n\n' + t[2] + sig).then(() => toast('Copié')); });
  $$('[data-mail]', el).forEach(a => a.addEventListener('click', () => { log(c.id, 'E-mail', T[+a.dataset.mail][0]); save(); }));
}

/* ---------- Registre des mandats ---------- */
function docRegistre() {
  const rows = db.mandats.slice().sort((a, b) => (parseInt(a.numero, 10) || 0) - (parseInt(b.numero, 10) || 0));
  printDoc('Registre des mandats', `<p class="small">Registre chronologique des mandats (art. 72 du décret n° 72-678 du 20 juillet 1972). À tenir sans blanc ni rature ; une version numérique sécurisée est admise.</p>
  <table><tr><th>N°</th><th>Date</th><th>Mandant</th><th>Nature / objet</th><th>Échéance</th><th>Issue</th></tr>${rows.map(m => { const c = byId('contacts', m.contactId) || {}; return `<tr><td>${esc(m.numero || '')}</td><td>${fdate(m.dateSignature)}</td><td>${esc(cName(c))}<br><span class="small">${esc(c.adresse || '')}</span></td><td>Recherche ${esc(m.exclusif === 'Oui' ? 'exclusive' : 'simple')} — ${esc(m.typeBien || '')}, ${esc(m.projet || '')}, budget ${eur(m.budgetMax)}</td><td>${fdate(m.dateEcheance)}</td><td>${esc(m.statut)}</td></tr>`; }).join('')}</table>`);
}

/* ---------- Recherche globale ---------- */
function setupSearch() {
  const inp = $('#global-search'), box = $('#search-results');
  inp.oninput = () => {
    const q = inp.value.trim().toLowerCase(); if (q.length < 2) { box.hidden = true; return; }
    const res = [];
    for (const col of ['contacts', 'mandats', 'biens', 'operations', 'factures']) for (const r of db[col]) if ((LABEL[col](r) + ' ' + JSON.stringify(r)).toLowerCase().includes(q)) res.push([col, r]);
    box.innerHTML = res.slice(0, 15).map(([col, r]) => `<a href="#" data-c="${col}" data-id="${r.id}">${ENT[col].icon} ${esc(LABEL[col](r))}<br><small>${ENT[col].one} · ${esc(r.statut || r.etape || r.type || '')} ${col === 'contacts' ? '· ' + esc(r.telephone || '') : ''}</small></a>`).join('') || '<a class="muted">Aucun résultat</a>';
    box.hidden = false;
    $$('a[data-c]', box).forEach(a => a.onclick = e => { e.preventDefault(); box.hidden = true; inp.value = ''; openForm(a.dataset.c, byId(a.dataset.c, a.dataset.id)); });
  };
  document.addEventListener('click', e => { if (!e.target.closest('.top')) box.hidden = true; });
}

/* ---------- Divers UI ---------- */
let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2200); }
function quickAdd() {
  $('#modal-title').textContent = 'Créer…';
  $('#modal-body').innerHTML = `<div class="grid g3">${Object.keys(ENT).map(k => `<button class="btn" style="padding:18px" data-new="${k}">${ENT[k].icon}<br>${ENT[k].one[0].toUpperCase() + ENT[k].one.slice(1)}</button>`).join('')}</div>`;
  $$('[data-new]').forEach(b => b.onclick = () => openForm(b.dataset.new));
  $('#modal').hidden = false;
}

/* ---------- Démo ---------- */
function seedDemo() {
  const d = n => addDays(today(), n), now = new Date().toISOString();
  const C = (o) => { const r = { id: uid(), created: now, rgpd: 'Oui', ...o }; db.contacts.push(r); return r; };
  const martin = C({ type: 'Acheteur', statut: 'Mandat signé', prenom: 'Julie', nom: 'Martin', telephone: '06 12 34 56 78', email: 'julie.martin@exemple.fr', source: 'Recommandation', projet: 'Résidence principale', budget: 280000, financement: 'Accord de principe', relance: d(2), notes: 'Mutation Naval Group, 2 enfants, arrivée prévue en mars.' });
  const leroy = C({ type: 'Investisseur', statut: 'Mandat signé', prenom: 'Thomas', nom: 'Leroy', telephone: '06 98 76 54 32', email: 't.leroy@exemple.fr', source: 'Google', projet: 'Investissement locatif', budget: 150000, financement: 'Prêt à obtenir', relance: d(-1), notes: 'Vit à Paris. Cherche rendement > 7 % brut, LMNP.' });
  const dupont = C({ type: 'Vendeur', statut: 'RDV fixé', prenom: 'Monique', nom: 'Dupont', telephone: '02 33 00 00 00', source: 'Notaire', adresse: 'Valognes', notes: 'Succession, maison à rénover, souhaite vendre vite.' });
  const lead = C({ type: 'Acheteur', statut: 'Nouveau', prenom: 'Karim', nom: 'Benali', telephone: '07 11 22 33 44', email: 'k.benali@exemple.fr', source: 'Site web', projet: 'Résidence principale', budget: 200000, relance: today() });
  C({ type: 'Investisseur', statut: 'À qualifier', prenom: 'Sophie', nom: 'Garnier', telephone: '06 55 44 33 22', source: 'LinkedIn', projet: 'Investissement locatif', budget: 250000 });
  C({ type: 'Acheteur', statut: 'Perdu', prenom: 'Paul', nom: 'Renard', source: 'Facebook / Instagram', projet: 'Résidence secondaire', budget: 180000, notes: 'A acheté via une agence.' });
  const notaire = C({ type: 'Notaire', statut: 'Partenaire', prenom: 'Me Anne', nom: 'Lefèvre', societe: 'Étude notariale (exemple)', telephone: '02 33 11 11 11', source: 'Autre' });
  C({ type: 'Artisan', statut: 'Partenaire', prenom: 'Marc', nom: 'Hamel', societe: 'Rénovation tous corps d\'état', telephone: '06 00 11 22 33', source: 'Recommandation', tags: 'plomberie, électricité, devis rapide' });
  C({ type: 'Courtier', statut: 'Partenaire', prenom: 'Claire', nom: 'Lemoine', societe: 'Courtage crédit (exemple)', telephone: '06 22 33 44 55', source: 'Autre' });
  const agence = C({ type: 'Agence', statut: 'Partenaire', prenom: 'Nicolas', nom: 'Simon', societe: 'Agence immobilière (exemple)', telephone: '02 33 22 22 22', source: 'Autre' });

  const M = o => { const r = { id: uid(), created: now, exclusif: 'Oui', ...o }; db.mandats.push(r); return r; };
  const m1 = M({ titre: 'Maison familiale 4 ch. — Martin', contactId: martin.id, statut: 'Actif', projet: 'Résidence principale', typeBien: 'Maison', budgetMin: 220000, budgetMax: 280000, surfaceMin: 110, piecesMin: 5, secteurs: 'Tourlaville, La Glacerie, Martinvast', criteres: 'Jardin indispensable, proche école, pas de gros travaux.', dateSignature: d(-20), dateEcheance: d(70) });
  const m2 = M({ titre: 'Investissement T2/T3 — Leroy', contactId: leroy.id, statut: 'Offre en cours', projet: 'Investissement locatif', typeBien: 'Appartement', budgetMax: 150000, surfaceMin: 40, piecesMin: 2, secteurs: 'Cherbourg-Octeville, Équeurdreville', criteres: 'Proche gare / centre, DPE ≤ E après travaux.', dateSignature: d(-45), dateEcheance: d(20) });

  const B = o => { const r = { id: uid(), created: now, ...o }; db.biens.push(r); return r; };
  B({ titre: 'Maison 5 p. avec jardin', etape: 'Visité', type: 'Maison', commune: 'Tourlaville', surface: 120, pieces: 6, terrain: 650, dpe: 'D', prix: 269000, prixNegocie: 255000, source: 'Agence', vendeurId: agence.id, mandatId: m1.id, dateVisite: d(-3), pointsForts: 'Calme, jardin plat, garage.', pointsFaibles: 'Menuiseries simple vitrage à l\'étage.' });
  B({ titre: 'Pavillon années 70', etape: 'Repéré', type: 'Maison', commune: 'La Glacerie', surface: 115, pieces: 5, terrain: 800, dpe: 'E', prix: 235000, source: 'Leboncoin' });
  const bApt = B({ titre: 'T3 proche gare', etape: 'Offre', type: 'Appartement', commune: 'Cherbourg-Octeville', surface: 62, pieces: 3, dpe: 'E', prix: 129000, prixNegocie: 118000, travauxEstimes: 14000, loyerEstime: 720, source: 'Off-market', mandatId: m2.id, dateVisite: d(-8), pointsForts: 'Lumineux, 5 min gare, copro saine.', pointsFaibles: 'Isolation à reprendre.' });
  B({ titre: 'Studio étudiant', etape: 'Contacté', type: 'Appartement', commune: 'Cherbourg-Octeville', surface: 24, pieces: 1, dpe: 'F', prix: 62000, loyerEstime: 410, source: 'SeLoger' });
  B({ titre: 'Immeuble 3 lots', etape: 'Repéré', type: 'Immeuble de rapport', commune: 'Équeurdreville-Hainneville', surface: 180, pieces: 9, dpe: 'E', prix: 289000, loyerEstime: 1950, source: 'Notaire', vendeurId: notaire.id });
  const bLong = B({ titre: 'Maison de bourg à rénover', etape: 'Compromis', type: 'Maison', commune: 'Valognes', surface: 95, pieces: 4, terrain: 300, dpe: 'G', prix: 98000, prixNegocie: 85000, travauxEstimes: 55000, source: 'Off-market', vendeurId: dupont.id });
  const U = id => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1400&q=70`;
  B({ titre: 'Maison rénovée 4 ch. — Tourlaville', etape: 'Acte signé', type: 'Maison', commune: 'Tourlaville', surface: 128, pieces: 6, chambres: 4, terrain: 540, dpe: 'C', ges: 'B', prix: 289000, source: 'Off-market', annee: 1978, chauffage: 'Pompe à chaleur',
    pointsForts: 'Entièrement rénovée en 2024 : isolation, menuiseries, cuisine équipée, deux salles d\'eau. Jardin clos sans vis-à-vis, garage.',
    ref: 'CCI-101', publie: 'Oui', statutAnnonce: 'Exclusivité', exclusiviteAnnonce: 'Oui', datePublication: d(-4), annonceTitre: 'Maison rénovée 4 chambres avec jardin — Tourlaville', prixVente: 289000, honorairesAnnonce: 'Vente directe, sans frais d\'agence',
    photos: [U('photo-1600585154340-be6161a56a0c'), U('photo-1484154218962-a197022b5858'), U('photo-1502672260266-1c1ef2d93688')].join('\n') });
  B({ titre: 'T2 rénové et meublé — centre', etape: 'Acte signé', type: 'Appartement', commune: 'Cherbourg-Octeville', surface: 44, pieces: 2, chambres: 1, dpe: 'D', ges: 'C', prix: 119000, loyerEstime: 590, source: 'Off-market', etage: '2e sur 3', chargesCopro: 640, lotsCopro: 8, chauffage: 'Électrique',
    pointsForts: 'Idéal investisseur : vendu meublé, à 5 minutes à pied du port et des commerces. Rénovation complète, double vitrage.',
    ref: 'CCI-102', publie: 'Oui', statutAnnonce: 'Sous compromis', datePublication: d(-25), annonceTitre: 'T2 rénové et meublé, idéal investissement — Cherbourg centre', prixVente: 119000, honorairesAnnonce: 'Vente directe, sans frais d\'agence',
    photos: [U('photo-1502672260266-1c1ef2d93688'), U('photo-1484154218962-a197022b5858')].join('\n') });
  B({ titre: 'Appartement vue mer', etape: 'Écarté', type: 'Appartement', commune: 'Querqueville', surface: 70, pieces: 3, dpe: 'C', prix: 199000, source: 'Bien\'ici', notes: 'Copropriété : gros travaux de façade votés.' });

  db.operations.push({ id: uid(), created: now, titre: 'Maison de bourg — Valognes', statut: 'Compromis', bienId: bLong.id, prixAchat: 85000, tauxNotaire: 3, travaux: 55000, fraisFinanciers: 3500, autresFrais: 2500, emprunt: 120000, tvaMarge: 'Oui', prixRevente: 189000, fraisAgenceRevente: 0, dateAchat: d(25), dateRevente: d(210), notes: 'Toiture + isolation + cuisine/SDB. Devis artisans reçus.' });
  db.operations.push({ id: uid(), created: now, titre: 'Appartement T2 — Cherbourg centre', statut: 'Vendu', prixAchat: 68000, tauxNotaire: 3, travaux: 22000, fraisFinanciers: 1800, autresFrais: 1200, tvaMarge: 'Oui', prixRevente: 119000, prixReventeReel: 117500, dateAchat: d(-260), dateRevente: d(-30) });

  const T = o => db.taches.push({ id: uid(), created: now, fait: 'À faire', ...o });
  T({ titre: 'Rappeler Karim Benali (demande web)', type: 'Appel', date: today(), heure: '10:00', contactId: lead.id });
  T({ titre: 'Contre-visite T3 gare avec artisan', type: 'Visite', date: d(1), heure: '14:30', contactId: leroy.id, mandatId: m2.id, bienId: bApt.id, lieu: 'Cherbourg-Octeville' });
  T({ titre: 'Visite estimation maison Dupont', type: 'RDV client', date: d(2), heure: '11:00', contactId: dupont.id, lieu: 'Valognes' });
  T({ titre: 'Relancer agence sur contre-offre Tourlaville', type: 'Relance', date: d(-1), contactId: agence.id, mandatId: m1.id });
  T({ titre: 'Signature compromis Valognes', type: 'Signature', date: d(6), heure: '16:00', contactId: notaire.id, lieu: 'Étude notariale' });
  T({ titre: 'Point mensuel Julie Martin', type: 'Appel', date: d(-7), fait: 'Fait', contactId: martin.id });

  db.factures.push({ id: uid(), created: now, numero: `F-${new Date().getFullYear()}-001`, statut: 'Payée', contactId: leroy.id, date: d(-60), echeance: d(-30), datePaiement: d(-40), libelle: 'Honoraires — investissement locatif (exemple)', montantTTC: 6900, tauxTVA: 20 });
  [[martin, 'Appel', 'Point sur les critères : priorité au jardin'], [leroy, 'E-mail', 'Envoi de l\'étude de rentabilité T3 gare'], [leroy, 'Note', 'Offre à 118 000 € transmise au vendeur'], [dupont, 'Appel', 'Premier contact via le notaire'], [lead, 'Note', 'Demande reçue via le site web']]
    .forEach(([c, t, r], i) => db.interactions.push({ id: uid(), contactId: c.id, type: t, resume: r, date: new Date(Date.now() - i * 864e5).toISOString() }));
  db.biens.filter(x => x.publie === 'Oui').forEach(x => x.annonceDescription = genDescription(x));
  db.settings.demo = true;
}

/* ---------- Démarrage ---------- */
function start() {
  buildNav(); route(); setupSearch();
  if (MODE === 'server') { const sp = document.createElement('span'); sp.id = 'sync'; sp.className = 'muted'; sp.style.fontSize = '.82rem'; $('.top').insertBefore(sp, $('#quick-add')); setSync('✓'); }
  addEventListener('hashchange', route);
  $('#quick-add').onclick = quickAdd;
  $('#menu-btn').onclick = () => $('.side').classList.toggle('open');
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.closest('[data-close]')) closeModal(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
  addEventListener('storage', e => { if (e.key === 'cci_inbox') { updateCounts(); if (current === 'inbox') route(); } });
}
async function boot() {
  let status = null;
  try { const r = await fetch('/api/status', { cache: 'no-store' }); if (r.ok && (r.headers.get('content-type') || '').includes('json')) status = await r.json(); } catch (_) {}
  if (status && status.server) {
    MODE = 'server';
    if (!status.authed) {
      $('#lock').hidden = false; $('#app').hidden = true;
      $('#lock-pin').type = 'password'; $('#lock-pin').placeholder = 'Mot de passe'; $('#lock-pin').removeAttribute('inputmode');
      $('.lock-box p').textContent = status.configured ? 'Entrez votre mot de passe' : 'Définissez la variable ADMIN_PASSWORD sur le serveur pour activer le CRM.';
      $('#lock-form').onsubmit = async e => { e.preventDefault();
        const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: $('#lock-pin').value }) });
        if (!r.ok) { $('#lock-err').textContent = (await r.json().catch(() => ({}))).error || 'Erreur'; return; }
        $('#lock').hidden = true; $('#app').hidden = false; await loadServer(); start();
      };
      return;
    }
    await loadServer(); start(); setInterval(refreshInbox, 60000); return;
  }
  loadLocal();
  if (db.settings.pin && !sessionStorage.getItem('cci_unlocked')) {
    $('#lock').hidden = false; $('#app').hidden = true;
    $('#lock-form').onsubmit = async e => { e.preventDefault(); if (await hash($('#lock-pin').value) === db.settings.pin) { sessionStorage.setItem('cci_unlocked', '1'); $('#lock').hidden = true; $('#app').hidden = false; start(); } else $('#lock-err').textContent = 'Code incorrect'; };
  } else start();
}
boot();
})();
