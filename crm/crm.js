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
/* copie dans le presse-papiers, avec repli pour les navigateurs qui refusent l'API (page non sécurisée, ancien Safari) */
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (_) {
    const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.append(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (_) {} ta.remove(); return ok;
  }
}
const eur = n => (isFinite(n) ? Math.round(n).toLocaleString('fr-FR') : '0') + ' €';
const pct = n => (isFinite(n) ? n.toFixed(1).replace('.', ',') : '0') + ' %';
const fdate = d => d ? new Date(d + 'T00:00').toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);

/* ---------- Référentiels (métier : conseiller immobilier mandataire) ---------- */
const CONTACT_TYPES = ['Vendeur', 'Acquéreur', 'Investisseur', 'Propriétaire (prospect)', 'Notaire', 'Courtier', 'Diagnostiqueur', 'Artisan', 'Confrère / réseau', 'Autre'];
const LEAD_STATUTS = ['Nouveau', 'À qualifier', 'RDV fixé', 'En cours', 'Client', 'Perdu', 'Partenaire'];
const SOURCES = ['Site web', 'Porteclés', 'Téléphone', 'Recommandation', 'Pige (particulier)', 'Boîtage / terrain', 'Google', 'Facebook / Instagram', 'Leboncoin', 'SeLoger / Bien\'ici', 'Notaire', 'Ancien client', 'Autre'];
const PROJETS = ['Résidence principale', 'Investissement locatif', 'Résidence secondaire', 'Primo-accession', 'Mutation professionnelle'];
const TYPES_BIEN = ['Maison', 'Appartement', 'Immeuble', 'Terrain', 'Local commercial', 'Indifférent'];
const PROSPECT_STATUTS = ['À appeler', 'Appelé — à rappeler', 'RDV estimation', 'Pas vendeur', 'Déjà vendu / agence', 'Transformé'];
const ESTIM_STATUTS = ['À planifier', 'RDV fixé', 'Avis remis', 'Relance', 'Mandat signé', 'Perdu'];
const MANDAT_TYPES = ['Exclusif', 'Simple', 'Semi-exclusif'];
const MANDAT_STATUTS = ['En cours', 'Sous offre', 'Compromis', 'Vendu', 'Expiré', 'Retiré'];
const BIEN_STAGES = ['Estimation', 'Mandat à signer', 'En vente', 'Sous offre', 'Compromis', 'Vendu', 'Retiré'];
const RECH_STATUTS = ['Active', 'En pause', 'Achat réalisé', 'Abandonnée'];
const VISITE_STATUTS = ['Planifiée', 'Effectuée', 'Annulée'];
const VISITE_AVIS = ['', 'Coup de cœur', 'Intéressé', 'À revoir (contre-visite)', 'Pas intéressé'];
const OFFRE_STATUTS = ['Reçue', 'Transmise au vendeur', 'Contre-offre', 'Acceptée', 'Refusée', 'Retirée'];
const VENTE_STATUTS = ['Compromis à signer', 'Compromis signé', 'Délai de rétractation', 'Conditions suspensives', 'Acte à signer', 'Acte signé', 'Annulée'];
const FINANCEMENTS = ['', 'Comptant', 'Accord de principe bancaire', 'Prêt à obtenir', 'Vente préalable à réaliser', 'Non vérifié'];
const DPE = ['', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'Non soumis'];
const OP_STATUTS = ['Étude', 'Offre', 'Compromis', 'Acquis', 'Travaux', 'En vente', 'Sous compromis revente', 'Vendu', 'Abandonné'];
const TASK_TYPES = ['Appel', 'Visite', 'Estimation', 'RDV vendeur', 'RDV acquéreur', 'Relance', 'Compte-rendu vendeur', 'Signature', 'Administratif', 'Indisponible'];
/* Rendez-vous en ligne : horaires proposés sur le site (mêmes valeurs par défaut que netlify/rdv.cjs) */
const DISPO_DEFAUT = () => ({ actif: true, jours: { 1: [['09:00', '12:00'], ['14:00', '19:00']], 2: [['09:00', '12:00'], ['14:00', '19:00']], 3: [['09:00', '12:00'], ['14:00', '19:00']], 4: [['09:00', '12:00'], ['14:00', '19:00']], 5: [['09:00', '12:00'], ['14:00', '19:00']], 6: [['09:00', '12:00']] },
  types: { estimation: { actif: true, duree: 60 }, visite: { actif: true, duree: 45 }, visio: { actif: true, duree: 30 }, appel: { actif: true, duree: 30 } }, delaiMin: 24, horizon: 21, pas: 30, pause: 15, feries: true });
const INTER_TYPES = ['Appel', 'E-mail', 'SMS', 'WhatsApp', 'RDV', 'Visite', 'Note'];
const FACT_STATUTS = ['Brouillon', 'Envoyée', 'Payée', 'Annulée'];
const DOCS_VENTE = ['Titre de propriété', 'Pièce d\'identité vendeur(s)', 'DPE', 'Diagnostics complets (DDT)', 'État des risques (ERP)', 'Taxe foncière', 'Plans / Carrez', 'Règlement de copro + 3 PV d\'AG', 'Pré-état daté / état daté', 'Assainissement', 'Attestation de financement acquéreur', 'Offre de prêt'];
const COMMUNES = ['Cherbourg-en-Cotentin', 'Cherbourg-Octeville', 'Tourlaville', 'Équeurdreville-Hainneville', 'La Glacerie', 'Querqueville', 'La Hague', 'Les Pieux', 'Flamanville', 'Le Rozel', 'Valognes', 'Bricquebec-en-Cotentin', 'Barneville-Carteret', 'Saint-Vaast-la-Hougue', 'Barfleur', 'Quettehou', 'Saint-Pierre-Église', 'Le Vast', 'Montebourg', 'Martinvast', 'Tollevast'];

/* ---------- Stockage ---------- */
let db;
const COLS = ['contacts', 'prospects', 'estimations', 'mandats', 'biens', 'recherches', 'visites', 'offres', 'ventes', 'operations', 'taches', 'factures', 'interactions'];
function emptyDb() {
  const d = { v: 2 }; COLS.forEach(c => d[c] = []);
  d.settings = { societe: 'Ismaïl Oujdi Immobilier', nom: 'Ismaïl Oujdi', adresse: 'Cherbourg-en-Cotentin (50100)', tel: '06 21 13 68 32', email: 'ismail.oujdi@immobilier.email',
    statut: 'Agent commercial indépendant (EI)', rsac: '878 351 204 — RSAC de Cherbourg', reseau: 'SAS Immobilier Email — réseau Les Porteclés', siret: '', carteT: '', rcp: '', garantie: '',
    pctHono: 5, minHono: 5000, tauxReversion: 70, tvaAgent: 0, dureeMandat: 3, crJours: 15, tauxNotaireMdB: 3, objectifMandats: 3, objectifCA: 60000, pin: '', dispo: DISPO_DEFAUT() };
  return d;
}
/* Deux modes : "server" (node server.js : base partagée, annonces publiées en ligne, demandes web en direct)
   et "local" (hébergement statique : données dans ce navigateur). */
let MODE = 'local', serverInbox = [], saveTimer = null, saving = false, dirty = false;
function normalize() {
  if (!db) { db = emptyDb(); seedDemo(); }
  const base = emptyDb();
  if (!db.v) migrateV1();
  for (const k in base) if (!db[k]) db[k] = base[k];
  db.settings = { ...base.settings, ...db.settings };
  const dd = DISPO_DEFAUT(), ds = db.settings.dispo = { ...dd, ...(db.settings.dispo || {}) };
  ds.jours = ds.jours && typeof ds.jours === 'object' ? ds.jours : dd.jours; ds.types = { ...dd.types, ...(ds.types || {}) };
  if (db.settings.societe === 'Cotentin Chasse Immo') db.settings.societe = base.settings.societe;
}
/* Ancienne version (chasseur / marchand) : les mandats de recherche deviennent des recherches acquéreurs, les étapes des biens sont converties. */
function migrateV1() {
  db.recherches = (db.mandats || []).map(m => ({ ...m, statut: m.statut === 'Acte signé' ? 'Achat réalisé' : ['Expiré', 'Annulé'].includes(m.statut) ? 'Abandonnée' : 'Active' }));
  db.mandats = [];
  const map = { 'Offre': 'Sous offre', 'Compromis': 'Compromis', 'Acte signé': 'Vendu', 'Écarté': 'Retiré' };
  (db.biens || []).forEach(b => { b.etape = map[b.etape] || 'En vente'; if (b.mandatId) { b.rechercheId = b.mandatId; delete b.mandatId; } });
  (db.contacts || []).forEach(c => { if (c.type === 'Acheteur') c.type = 'Acquéreur'; if (c.type === 'Agence') c.type = 'Confrère / réseau'; if (c.statut === 'Mandat signé') c.statut = 'En cours'; });
  (db.taches || []).forEach(t => { if (t.mandatId) { t.rechercheId = t.mandatId; delete t.mandatId; } });
  db.v = 2;
}
function loadLocal() { try { db = JSON.parse(localStorage.getItem(KEY)); } catch (_) { db = null; } const fresh = !db; normalize(); if (fresh) save(); }
async function loadServer() {
  const r = await fetch('/api/db', { credentials: 'same-origin' }); if (!r.ok) throw new Error('db');
  db = await r.json(); const fresh = !db; normalize(); if (fresh) save();
  await refreshInbox(false); // les RDV et alertes du site sont importés par afterStart(), une fois les annonces chargées
}
async function refreshInbox(auto = true) {
  if (MODE === 'server') try { const r = await fetch('/api/inbox'); if (r.status === 401) return sessionExpired(); if (r.ok) serverInbox = await r.json(); updateCounts(); } catch (_) {}
  if (auto !== false) await autoInbox();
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
function setSync(s) { const el = $('#sync'); if (!el) return; el.textContent = { '✓': 'Synchronisé', '…': 'Enregistrement…', '!': 'Hors ligne — nouvel essai…' }[s]; el.style.color = s === '!' ? 'var(--red)' : 'var(--muted)'; }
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
  prospects: p => p.nom || [p.type, p.commune].filter(Boolean).join(' — ') || 'Propriétaire',
  estimations: e => e.titre || [e.type, e.commune].filter(Boolean).join(' — ') || 'Estimation',
  mandats: m => (m.numero ? 'N° ' + m.numero + ' — ' : '') + (m.titre || LABEL.biens(byId('biens', m.bienId) || {}) || 'Mandat'),
  biens: b => b.titre || [b.type, b.commune].filter(Boolean).join(' — '),
  recherches: r => r.titre || ('Recherche ' + cName(byId('contacts', r.contactId))),
  visites: v => `${fdate(v.date)} — ${LABEL.biens(byId('biens', v.bienId) || {})}`,
  offres: o => `${eur(o.montant)} — ${LABEL.biens(byId('biens', o.bienId) || {})}`,
  ventes: v => v.titre || LABEL.biens(byId('biens', v.bienId) || {}) || 'Dossier de vente',
  operations: o => o.titre || 'Opération',
  taches: t => t.titre, factures: f => f.numero, interactions: i => i.resume
};
const tone = v => ({
  'Nouveau': 'amber', 'À qualifier': 'amber', 'RDV fixé': 'blue', 'En cours': 'green', 'Client': 'navy', 'Perdu': 'red', 'Partenaire': 'blue',
  'À appeler': 'amber', 'Appelé — à rappeler': 'blue', 'RDV estimation': 'green', 'Pas vendeur': 'red', 'Déjà vendu / agence': 'red', 'Transformé': 'navy',
  'À planifier': 'amber', 'Avis remis': 'blue', 'Relance': 'amber', 'Mandat signé': 'green',
  'Sous offre': 'blue', 'Compromis': 'blue', 'Vendu': 'navy', 'Expiré': 'red', 'Retiré': 'red', 'Estimation': 'amber', 'Mandat à signer': 'amber', 'En vente': 'green',
  'Exclusif': 'green', 'Simple': '', 'Semi-exclusif': 'blue',
  'Active': 'green', 'En pause': 'amber', 'Achat réalisé': 'navy', 'Abandonnée': 'red',
  'Planifiée': 'blue', 'Effectuée': 'green', 'Annulée': 'red', 'Coup de cœur': 'green', 'Intéressé': 'green', 'À revoir (contre-visite)': 'amber', 'Pas intéressé': 'red',
  'Reçue': 'amber', 'Transmise au vendeur': 'blue', 'Contre-offre': 'amber', 'Acceptée': 'green', 'Refusée': 'red', 'Retirée': 'red',
  'Compromis à signer': 'amber', 'Compromis signé': 'blue', 'Délai de rétractation': 'amber', 'Conditions suspensives': 'blue', 'Acte à signer': 'green', 'Acte signé': 'navy',
  'Étude': 'amber', 'Acquis': 'green', 'Travaux': 'amber', 'Sous compromis revente': 'blue', 'Abandonné': 'red',
  'Brouillon': '', 'Envoyée': 'amber', 'Payée': 'green'
}[v] ?? '');
const pill = v => v ? `<span class="pill ${tone(v)}">${esc(v)}</span>` : '';
const late = d => d && d < today();

/* ---------- Calculs métier ---------- */
/* Honoraires TTC d'un mandat : montant saisi, sinon barème des réglages (pourcentage du prix FAI, avec minimum). */
function honoraires(m) {
  if (!m) return 0;
  if (m.honoraires !== undefined && m.honoraires !== '') return num(m.honoraires);
  const s = db.settings, prix = num(m.prix || (byId('biens', m.bienId) || {}).prix);
  return prix ? Math.max(prix * num(s.pctHono) / 100, num(s.minHono)) : 0;
}
/* Ce qui revient au conseiller : part des honoraires HT reversée par le réseau (réglage), TVA de l'agent selon son régime. */
function commission(honoTTC) { const s = db.settings; const ht = num(honoTTC) / 1.2; return ht * num(s.tauxReversion) / 100; }
function mandatCalc(m) {
  const prix = num(m.prix), hono = honoraires(m), net = prix - hono;
  return { prix, hono, net, pctNet: net ? hono / net * 100 : 0, pctPrix: prix ? hono / prix * 100 : 0, com: commission(hono) };
}
function lastCR(m) { const d = db.interactions.filter(i => i.mandatId === m.id && i.type === 'Compte-rendu').map(i => i.date.slice(0, 10)).sort().pop(); return d || m.dateSignature || ''; }
function crDue(m) { return ['En cours', 'Sous offre'].includes(m.statut) && daysBetween(lastCR(m) || today(), today()) >= num(db.settings.crJours); }
function venteDates(v) {
  const retract = v.dateNotifSRU ? addDays(v.dateNotifSRU, 10) : v.dateCompromis ? addDays(v.dateCompromis, 11) : '';
  return { retract, pret: v.dateLimitePret || (v.dateCompromis ? addDays(v.dateCompromis, 45) : ''), acte: v.dateActe || (v.dateCompromis ? addDays(v.dateCompromis, 90) : '') };
}
function matches(r, b) {
  if (!['En vente', 'Sous offre', 'Mandat à signer'].includes(b.etape)) return null;
  let score = 0; const why = [];
  const prix = num(b.prix);
  if (r.budgetMax) { if (prix > num(r.budgetMax) * 1.08) return null; score += 30; why.push('budget'); }
  if (r.typeBien && r.typeBien !== 'Indifférent') { if (b.type !== r.typeBien) return null; score += 20; why.push('type'); }
  const secteurs = (r.secteurs || '').toLowerCase().split(/[,;]/).map(s => s.trim()).filter(Boolean);
  const loc = [b.commune, b.quartier].filter(Boolean).map(x => x.toLowerCase());
  if (secteurs.length) { if (!secteurs.some(s => loc.some(x => x.includes(s) || s.includes(x)))) return null; score += 25; why.push('secteur'); }
  if (r.surfaceMin) { if (b.surface && num(b.surface) < num(r.surfaceMin)) return null; score += 15; why.push('surface'); }
  if (r.piecesMin) { if (b.pieces && num(b.pieces) < num(r.piecesMin)) return null; score += 10; why.push('pièces'); }
  return { score: Math.min(100, score || 50), why };
}

/* ---------- Schémas ---------- */
const ref = col => ({ t: 'ref', col });
const telLink = t => t ? `<a href="tel:${esc(t)}" onclick="event.stopPropagation()">${esc(t)}</a>` : '';
const ENT = {
  contacts: {
    title: 'Contacts', one: 'contact', icon: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    fields: [
      { k: 'type', l: 'Type', t: 'select', o: CONTACT_TYPES }, { k: 'statut', l: 'Statut', t: 'select', o: LEAD_STATUTS },
      { k: 'prenom', l: 'Prénom' }, { k: 'nom', l: 'Nom' },
      { k: 'telephone', l: 'Téléphone', t: 'tel' }, { k: 'email', l: 'E-mail', t: 'email' },
      { k: 'societe', l: 'Société / étude' }, { k: 'source', l: 'Source', t: 'select', o: SOURCES }, { k: 'canal', l: 'Arrivé sur le site via', ph: 'ex. Google, Facebook / Instagram' },
      { k: 'adresse', l: 'Adresse', full: true },
      { k: 'projet', l: 'Projet', t: 'select', o: ['', ...PROJETS] }, { k: 'budget', l: 'Budget (€)', t: 'number' },
      { k: 'financement', l: 'Financement', t: 'select', o: FINANCEMENTS }, { k: 'relance', l: 'Prochaine relance', t: 'date' },
      { k: 'tags', l: 'Étiquettes (séparées par des virgules)', full: true },
      { k: 'rgpd', l: 'Consentement RGPD', t: 'select', o: ['Oui', 'Non'] }, { k: 'langue', l: 'Langue des échanges', t: 'select', o: ['Français', 'Anglais'] },
      { k: 'notes', l: 'Notes', t: 'textarea', full: true }
    ],
    defaults: () => ({ type: 'Acquéreur', statut: 'Nouveau', source: 'Téléphone', rgpd: 'Oui', langue: 'Français' }),
    cols: [
      { l: 'Nom', v: c => `<b>${esc(cName(c))}</b>${c.langue === 'Anglais' ? ' <span class="pill blue" title="Contact anglophone : échanges en anglais">EN</span>' : ''}<br><small class="muted">${esc(c.societe || '')}</small>`, s: c => cName(c) },
      { l: 'Type', v: c => esc(c.type), s: c => c.type }, { l: 'Statut', v: c => pill(c.statut), s: c => c.statut },
      { l: 'Téléphone', v: c => telLink(c.telephone) },
      { l: 'Projet', v: c => esc(c.projet || '') + (c.budget ? `<br><small class="muted">${eur(c.budget)}</small>` : '') },
      { l: 'Source', v: c => esc(c.source || '') }, { l: 'Relance', v: c => c.relance ? `<span class="${late(c.relance) ? 'late' : ''}">${fdate(c.relance)}</span>` : '', s: c => c.relance || 'z' }
    ],
    filters: [{ k: 'type', o: CONTACT_TYPES }, { k: 'statut', o: LEAD_STATUTS }, { k: 'source', o: SOURCES }],
    tabs: c => [
      { l: 'Historique', r: el => renderTimeline(el, c) },
      { l: 'Messages', r: el => renderEmails(el, c) },
      { l: 'Biens vendus / à vendre', r: el => relList(el, 'biens', db.biens.filter(b => b.vendeurId === c.id), { vendeurId: c.id }) },
      { l: 'Recherches', r: el => relList(el, 'recherches', db.recherches.filter(m => m.contactId === c.id), { contactId: c.id, projet: c.projet || 'Résidence principale', budgetMax: c.budget, titre: 'Recherche ' + cName(c) }) },
      { l: 'Visites', r: el => relList(el, 'visites', db.visites.filter(v => v.acquereurId === c.id), { acquereurId: c.id }) },
      { l: 'Offres', r: el => relList(el, 'offres', db.offres.filter(o => o.acquereurId === c.id), { acquereurId: c.id }) },
      { l: 'Tâches', r: el => relList(el, 'taches', db.taches.filter(t => t.contactId === c.id), { contactId: c.id }) }
    ]
  },
  prospects: {
    title: 'Prospection', one: 'propriétaire', icon: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>', sub: 'Piges de particuliers, boîtage, recommandations : les vendeurs à convaincre.',
    fields: [
      { k: 'nom', l: 'Nom du propriétaire' }, { k: 'telephone', l: 'Téléphone', t: 'tel' },
      { k: 'statut', l: 'Statut', t: 'select', o: PROSPECT_STATUTS }, { k: 'source', l: 'Origine', t: 'select', o: SOURCES },
      { k: 'type', l: 'Type de bien', t: 'select', o: TYPES_BIEN.slice(0, -1) }, { k: 'commune', l: 'Commune', list: COMMUNES },
      { k: 'adresse', l: 'Adresse', full: true }, { k: 'prix', l: 'Prix demandé (€)', t: 'number' }, { k: 'surface', l: 'Surface (m²)', t: 'number' },
      { k: 'lien', l: 'Lien de l\'annonce', t: 'url', full: true }, { k: 'relance', l: 'Prochaine relance', t: 'date' }, { k: 'enLigneDepuis', l: 'Annonce en ligne depuis', t: 'date' },
      { k: 'notes', l: 'Notes d\'appel', t: 'textarea', full: true }
    ],
    defaults: () => ({ statut: 'À appeler', source: 'Pige (particulier)', type: 'Maison', commune: 'Cherbourg-en-Cotentin', relance: today() }),
    cols: [
      { l: 'Propriétaire', v: p => `<b>${esc(LABEL.prospects(p))}</b><br><small class="muted">${esc(p.type || '')} · ${esc(p.commune || '')}</small>`, s: p => LABEL.prospects(p) },
      { l: 'Statut', v: p => pill(p.statut), s: p => PROSPECT_STATUTS.indexOf(p.statut) }, { l: 'Téléphone', v: p => telLink(p.telephone) },
      { l: 'Prix demandé', v: p => p.prix ? eur(p.prix) : '', c: 'num', s: p => num(p.prix) },
      { l: 'En ligne depuis', v: p => p.enLigneDepuis ? daysBetween(p.enLigneDepuis, today()) + ' j' : '', c: 'num', s: p => p.enLigneDepuis || 'z' },
      { l: 'Relance', v: p => p.relance ? `<span class="${late(p.relance) ? 'late' : ''}">${fdate(p.relance)}</span>` : '', s: p => p.relance || 'z' },
      { l: 'Annonce', v: p => p.lien ? `<a href="${esc(p.lien)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">voir ↗</a>` : '' }
    ],
    filters: [{ k: 'statut', o: PROSPECT_STATUTS }, { k: 'source', o: SOURCES }],
    tabs: p => [{ l: '➜ Transformer', r: el => { el.innerHTML = '<p>Le propriétaire accepte une estimation ? Créez sa fiche vendeur et le rendez-vous d\'estimation en un clic.</p><button class="btn primary" id="p2e">Créer contact + estimation</button>';
      $('#p2e', el).onclick = () => { const [prenom, ...rest] = String(p.nom || '').split(' '); const c = { id: uid(), created: new Date().toISOString(), type: 'Vendeur', statut: 'RDV fixé', prenom, nom: rest.join(' '), telephone: p.telephone, adresse: [p.adresse, p.commune].filter(Boolean).join(', '), source: p.source, rgpd: 'Oui', notes: p.notes };
        db.contacts.push(c); const e = { id: uid(), created: new Date().toISOString(), ...ENT.estimations.defaults(), contactId: c.id, type: p.type, commune: p.commune, adresse: p.adresse, surface: p.surface, titre: `${p.type || 'Bien'} — ${p.commune || ''} (${cName(c)})`, notes: p.prix ? 'Prix demandé en direct : ' + eur(p.prix) : '' };
        db.estimations.push(e); p.statut = 'Transformé'; log(c.id, 'Note', 'Issu de la prospection'); save(); go('estimations'); openForm('estimations', e); }; } }]
  },
  estimations: {
    title: 'Estimations', one: 'estimation', icon: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.4 2.4 0 0 1 0-3.4l2.6-2.6a2.4 2.4 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2M11.5 9.5l2-2M8.5 6.5l2-2M17.5 15.5l2-2"/></svg>', sub: 'Rendez-vous d\'estimation et avis de valeur : la porte d\'entrée des mandats.',
    kanban: { key: 'statut', stages: ESTIM_STATUTS },
    fields: [
      { k: 'titre', l: 'Intitulé', full: true, ph: 'ex. Maison 5 p. — Tourlaville (famille Durand)' },
      { k: 'statut', l: 'Statut', t: 'select', o: ESTIM_STATUTS }, { k: 'contactId', l: 'Propriétaire', ...ref('contacts') },
      { k: 'type', l: 'Type', t: 'select', o: TYPES_BIEN.slice(0, -1) }, { k: 'commune', l: 'Commune', list: COMMUNES },
      { k: 'adresse', l: 'Adresse', full: true },
      { k: 'surface', l: 'Surface (m²)', t: 'number' }, { k: 'pieces', l: 'Pièces', t: 'number' }, { k: 'terrain', l: 'Terrain (m²)', t: 'number' }, { k: 'dpe', l: 'DPE', t: 'select', o: DPE },
      { k: 'etat', l: 'État général', t: 'select', o: ['', 'À rénover', 'Rafraîchissement', 'Bon état', 'Rénové', 'Récent'] }, { k: 'motif', l: 'Motif de vente', t: 'select', o: ['', 'Achat d\'un autre bien', 'Mutation', 'Succession', 'Séparation', 'Retraite', 'Investisseur', 'Autre'] },
      { k: 'dateRdv', l: 'Date du RDV', t: 'date' }, { k: 'heure', l: 'Heure', t: 'time' },
      { k: 'prixBas', l: 'Fourchette basse (€)', t: 'number' }, { k: 'prixHaut', l: 'Fourchette haute (€)', t: 'number' },
      { k: 'prixConseille', l: 'Prix de présentation conseillé (€ FAI)', t: 'number' }, { k: 'prixSouhaite', l: 'Prix souhaité par le vendeur (€)', t: 'number' },
      { k: 'comparables', l: 'Ventes comparables (DVF, réseau) — une par ligne', t: 'textarea', full: true, ph: 'ex. 12 rue X, Tourlaville — 118 m² — 245 000 € — mars 2026' },
      { k: 'arguments', l: 'Points forts / points faibles', t: 'textarea', full: true },
      { k: 'dateRemise', l: 'Avis remis le', t: 'date' }, { k: 'relance', l: 'Relance', t: 'date' },
      { k: 'notes', l: 'Notes', t: 'textarea', full: true }
    ],
    defaults: () => ({ statut: 'À planifier', type: 'Maison', commune: 'Cherbourg-en-Cotentin' }),
    live: form => { const o = formData(form), s = num(o.surface); return `<div class="calc">
      <div><small>Fourchette au m²</small><b>${s && o.prixBas ? eur(o.prixBas / s) + ' – ' + eur(o.prixHaut / s) : '–'}</b></div><div><small>Prix conseillé au m²</small><b>${s && o.prixConseille ? eur(o.prixConseille / s) : '–'}</b></div>
      <div><small>Écart souhait vendeur</small><b style="color:${num(o.prixSouhaite) > num(o.prixHaut) && o.prixHaut ? 'var(--red)' : 'inherit'}">${o.prixSouhaite && o.prixConseille ? pct((o.prixSouhaite - o.prixConseille) / o.prixConseille * 100) : '–'}</b></div>
      <div><small>Honoraires au barème</small><b>${o.prixConseille ? eur(honoraires({ prix: o.prixConseille })) : '–'}</b></div><div><small>Votre commission estimée</small><b>${o.prixConseille ? eur(commission(honoraires({ prix: o.prixConseille }))) : '–'}</b></div></div>`; },
    cols: [
      { l: 'Bien', v: e => `<b>${esc(LABEL.estimations(e))}</b><br><small class="muted">${esc(cName(byId('contacts', e.contactId)))}</small>`, s: e => LABEL.estimations(e) },
      { l: 'Statut', v: e => pill(e.statut), s: e => ESTIM_STATUTS.indexOf(e.statut) },
      { l: 'RDV', v: e => e.dateRdv ? fdate(e.dateRdv) + ' ' + esc(e.heure || '') : '', s: e => e.dateRdv || 'z' },
      { l: 'Fourchette', v: e => e.prixBas ? eur(e.prixBas) + ' – ' + eur(e.prixHaut) : '', c: 'num', s: e => num(e.prixBas) },
      { l: 'Conseillé', v: e => e.prixConseille ? `<b>${eur(e.prixConseille)}</b>` : '', c: 'num', s: e => num(e.prixConseille) },
      { l: 'Relance', v: e => e.relance ? `<span class="${late(e.relance) ? 'late' : ''}">${fdate(e.relance)}</span>` : '', s: e => e.relance || 'z' }
    ],
    kcard: e => `<b>${esc(LABEL.estimations(e))}</b><small>${esc(cName(byId('contacts', e.contactId)))}</small><div class="row"><span>${e.prixConseille ? eur(e.prixConseille) : e.dateRdv ? '' + fdate(e.dateRdv) : ''}</span><span class="muted">${esc(e.surface ? e.surface + ' m²' : '')}</span></div>`,
    filters: [{ k: 'statut', o: ESTIM_STATUTS }],
    tabs: e => [
      { l: 'Avis de valeur', r: el => docsPanel(el, [['Avis de valeur (à remettre au propriétaire)', () => docAvisValeur(e)]]) },
      { l: '➜ Mandat', r: el => { el.innerHTML = '<p>Le propriétaire vous confie la vente ? Créez le bien (portefeuille) et le mandat de vente pré-remplis.</p><button class="btn primary" id="e2m">Créer bien + mandat</button>';
        $('#e2m', el).onclick = () => { const b = { id: uid(), created: new Date().toISOString(), titre: LABEL.estimations(e).replace(/\s*\(.*\)$/, ''), etape: 'Mandat à signer', type: e.type, commune: e.commune, adresse: e.adresse, surface: e.surface, pieces: e.pieces, terrain: e.terrain, dpe: e.dpe, prix: e.prixConseille, vendeurId: e.contactId, estimationId: e.id, pointsForts: e.arguments };
          db.biens.push(b); const m = { id: uid(), created: new Date().toISOString(), ...ENT.mandats.defaults(), bienId: b.id, vendeurId: e.contactId, prix: e.prixConseille, titre: b.titre };
          db.mandats.push(m); b.mandatId = m.id; e.statut = 'Mandat signé'; onCreate('mandats', m); save(); go('mandats'); openForm('mandats', m); toast('Bien et mandat créés'); }; } },
      { l: 'Tâches', r: el => relList(el, 'taches', db.taches.filter(t => t.estimationId === e.id), { estimationId: e.id, contactId: e.contactId, type: 'Estimation', titre: 'Estimation — ' + LABEL.estimations(e) }) }
    ]
  },
  mandats: {
    title: 'Mandats de vente', one: 'mandat', icon: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 12h6M9 16h6"/></svg>', sub: 'Registre, échéances, comptes-rendus vendeurs et honoraires.',
    fields: [
      { k: 'numero', l: 'N° au registre des mandats' }, { k: 'typeMandat', l: 'Type de mandat', t: 'select', o: MANDAT_TYPES },
      { k: 'titre', l: 'Intitulé', full: true }, { k: 'statut', l: 'Statut', t: 'select', o: MANDAT_STATUTS },
      { k: 'vendeurId', l: 'Vendeur (mandant)', ...ref('contacts') }, { k: 'bienId', l: 'Bien', ...ref('biens') },
      { k: 'prix', l: 'Prix de vente FAI (€)', t: 'number' }, { k: 'honoraires', l: 'Honoraires TTC (€) — vide = barème', t: 'number' },
      { k: 'charge', l: 'Honoraires à la charge de', t: 'select', o: ['Acquéreur', 'Vendeur'] }, { k: 'dateSignature', l: 'Date de signature', t: 'date' },
      { k: 'dateEcheance', l: 'Échéance (période irrévocable)', t: 'date' }, { k: 'avenant', l: 'Dernière baisse de prix (avenant)', t: 'date' },
      { k: 'notes', l: 'Notes (conditions, clés, visites…)', t: 'textarea', full: true }
    ],
    defaults: () => ({ numero: nextMandat(), statut: 'En cours', typeMandat: 'Exclusif', charge: 'Acquéreur', dateSignature: today(), dateEcheance: addDays(today(), db.settings.dureeMandat * 30) }),
    live: form => { const c = mandatCalc(formData(form)); return `<div class="calc">
      <div><small>Net vendeur</small><b>${eur(c.net)}</b></div><div><small>Honoraires TTC</small><b>${eur(c.hono)}</b></div><div><small>% du net vendeur (mention annonce)</small><b>${pct(c.pctNet)}</b></div>
      <div><small>% du prix FAI</small><b>${pct(c.pctPrix)}</b></div><div><small>Votre commission estimée (HT)</small><b style="color:var(--sea)">${eur(c.com)}</b></div></div>`; },
    cols: [
      { l: 'Mandat', v: m => `<b>${esc(LABEL.mandats(m))}</b><br><small class="muted">${esc(cName(byId('contacts', m.vendeurId)))}</small>`, s: m => parseInt(m.numero, 10) || 0 },
      { l: 'Type', v: m => pill(m.typeMandat), s: m => m.typeMandat }, { l: 'Statut', v: m => pill(m.statut), s: m => MANDAT_STATUTS.indexOf(m.statut) },
      { l: 'Prix FAI', v: m => eur(m.prix), c: 'num', s: m => num(m.prix) }, { l: 'Honoraires', v: m => eur(honoraires(m)), c: 'num', s: m => honoraires(m) },
      { l: 'Visites', v: m => db.visites.filter(x => x.bienId === m.bienId && x.statut === 'Effectuée').length, c: 'num' },
      { l: 'Dernier CR vendeur', v: m => `<span class="${crDue(m) ? 'late' : ''}">${fdate(lastCR(m)) || '—'}</span>`, s: m => lastCR(m) || '' },
      { l: 'Échéance', v: m => m.dateEcheance ? `<span class="${late(m.dateEcheance) && m.statut === 'En cours' ? 'late' : ''}">${fdate(m.dateEcheance)}</span>` : '', s: m => m.dateEcheance || 'z' }
    ],
    filters: [{ k: 'statut', o: MANDAT_STATUTS }, { k: 'typeMandat', o: MANDAT_TYPES }],
    tabs: m => [
      { l: 'Compte-rendu vendeur', r: el => renderCR(el, m) },
      { l: 'Visites', r: el => relList(el, 'visites', db.visites.filter(v => v.bienId === m.bienId), { bienId: m.bienId }) },
      { l: 'Offres', r: el => relList(el, 'offres', db.offres.filter(o => o.bienId === m.bienId), { bienId: m.bienId }) },
      { l: 'Documents', r: el => docsPanel(el, [['Mandat de vente (pré-rempli)', () => docMandat(m)], ['Rapport d\'activité vendeur', () => docRapport(m)], ['Avenant de baisse de prix', () => docAvenant(m)]]) }
    ]
  },
  biens: {
    title: 'Portefeuille de biens', one: 'bien', icon: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/></svg>', sub: 'Vos biens à la vente, de l\'estimation à l\'acte. Glissez les cartes pour changer d\'étape.',
    kanban: { key: 'etape', stages: BIEN_STAGES },
    fields: [
      { k: 'titre', l: 'Intitulé', full: true, ph: 'ex. Maison 6 pièces avec jardin — Tourlaville' },
      { k: 'etape', l: 'Étape', t: 'select', o: BIEN_STAGES }, { k: 'type', l: 'Type', t: 'select', o: TYPES_BIEN.slice(0, -1) },
      { k: 'adresse', l: 'Adresse' }, { k: 'commune', l: 'Commune', list: COMMUNES },
      { k: 'quartier', l: 'Quartier / commune déléguée' }, { k: 'cp', l: 'Code postal' },
      { k: 'surface', l: 'Surface habitable (m²)', t: 'number' }, { k: 'pieces', l: 'Pièces', t: 'number' },
      { k: 'chambres', l: 'Chambres', t: 'number' }, { k: 'salleEau', l: 'Salles d\'eau / de bains' },
      { k: 'terrain', l: 'Terrain (m²)', t: 'number' }, { k: 'dpe', l: 'DPE', t: 'select', o: DPE },
      { k: 'consoEnergie', l: 'Consommation (kWh/m²/an)' }, { k: 'chauffage', l: 'Chauffage' },
      { k: 'garages', l: 'Garage(s)' }, { k: 'taxeFonciere', l: 'Taxe foncière' },
      { k: 'refReseau', l: 'Réf. réseau (Porteclés)' }, { k: 'urlReseau', l: 'Annonce sur le site du réseau', full: true },
      { k: 'prix', l: 'Prix de vente FAI (€)', t: 'number' }, { k: 'vendeurId', l: 'Vendeur', ...ref('contacts') },
      { k: 'mandatId', l: 'Mandat', ...ref('mandats') }, { k: 'cles', l: 'Clés', t: 'select', o: ['', 'Au bureau', 'Chez le vendeur', 'Boîte à clés'] },
      { k: 'pointsForts', l: 'Points forts', t: 'textarea' }, { k: 'pointsFaibles', l: 'Points de vigilance', t: 'textarea' },
      { k: 'notes', l: 'Notes internes', t: 'textarea', full: true }
    ],
    defaults: () => ({ etape: 'En vente', type: 'Maison', commune: 'Cherbourg-en-Cotentin' }),
    cols: [
      { l: 'Bien', v: b => `<b>${esc(LABEL.biens(b))}</b>${b.publie === 'Oui' ? ' <span class="pill green">En ligne</span>' : ''}<br><small class="muted">${esc(b.ref || '')} · ${esc(b.commune || '')} · ${b.surface || '?'} m² · ${b.pieces || '?'} p.</small>`, s: b => LABEL.biens(b) },
      { l: 'Étape', v: b => pill(b.etape), s: b => BIEN_STAGES.indexOf(b.etape) },
      { l: 'Prix FAI', v: b => eur(b.prix), c: 'num', s: b => num(b.prix) },
      { l: '€/m²', v: b => b.surface ? eur(num(b.prix) / b.surface) : '', c: 'num', s: b => num(b.prix) / (num(b.surface) || 1) },
      { l: 'Visites', v: b => db.visites.filter(v => v.bienId === b.id && v.statut === 'Effectuée').length, c: 'num' },
      { l: 'Acquéreurs compatibles', v: b => db.recherches.filter(r => r.statut === 'Active' && matches(r, b)).length, c: 'num' },
      { l: 'Vendeur', v: b => esc(cName(byId('contacts', b.vendeurId))) }
    ],
    kcard: b => { const ph = photosOf(b)[0]; return `${ph ? `<div style="height:70px;margin:-10px -12px 8px;background:url('${esc(ph)}') center/cover;border-radius:8px 8px 0 0"></div>` : ''}<b>${esc(LABEL.biens(b))}</b><small>${esc(b.commune || '')} · ${b.surface || '?'} m² · DPE ${esc(b.dpe || '?')}</small>
      <div class="row"><span>${eur(b.prix)}</span><span class="muted">${db.visites.filter(v => v.bienId === b.id && v.statut === 'Effectuée').length} visite(s) · ${db.recherches.filter(r => r.statut === 'Active' && matches(r, b)).length} acq.</span></div>${b.publie === 'Oui' ? '<small style="color:var(--sea)">● en ligne</small>' : ''}`; },
    filters: [{ k: 'etape', o: BIEN_STAGES }, { k: 'type', o: TYPES_BIEN.slice(0, -1) }],
    tabs: b => [
      { l: 'Annonce', r: el => renderAnnonceTab(el, b) },
      { l: 'Acquéreurs compatibles', r: el => renderBuyersFor(el, b) },
      { l: 'Visites', r: el => relList(el, 'visites', db.visites.filter(v => v.bienId === b.id), { bienId: b.id }) },
      { l: 'Offres', r: el => relList(el, 'offres', db.offres.filter(o => o.bienId === b.id), { bienId: b.id }) },
      { l: 'Documents', r: el => docsPanel(el, [['Fiche vitrine', () => docFiche(b)], ['Bon de visite (vierge)', () => docBonVisite({ bienId: b.id, date: today() })]]) }
    ]
  },
  recherches: {
    title: 'Acquéreurs', one: 'recherche', icon: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>', sub: 'Les projets d\'achat de vos acquéreurs, rapprochés automatiquement de votre portefeuille.',
    fields: [
      { k: 'titre', l: 'Intitulé', full: true, ph: 'ex. Maison 3 ch. Tourlaville — famille Martin' }, { k: 'statut', l: 'Statut', t: 'select', o: RECH_STATUTS },
      { k: 'contactId', l: 'Acquéreur', ...ref('contacts') }, { k: 'projet', l: 'Projet', t: 'select', o: PROJETS }, { k: 'typeBien', l: 'Type de bien', t: 'select', o: TYPES_BIEN },
      { k: 'budgetMin', l: 'Budget min (€)', t: 'number' }, { k: 'budgetMax', l: 'Budget max (€ FAI)', t: 'number' },
      { k: 'surfaceMin', l: 'Surface min (m²)', t: 'number' }, { k: 'piecesMin', l: 'Pièces min', t: 'number' },
      { k: 'secteurs', l: 'Secteurs (séparés par des virgules)', full: true, list: COMMUNES },
      { k: 'financement', l: 'Financement', t: 'select', o: FINANCEMENTS }, { k: 'apport', l: 'Apport (€)', t: 'number' },
      { k: 'criteres', l: 'Critères indispensables / rédhibitoires', t: 'textarea', full: true }, { k: 'notes', l: 'Notes', t: 'textarea', full: true }
    ],
    defaults: () => ({ statut: 'Active', projet: 'Résidence principale', typeBien: 'Maison', financement: 'Non vérifié' }),
    cols: [
      { l: 'Acquéreur', v: r => `<b>${esc(cName(byId('contacts', r.contactId)) || LABEL.recherches(r))}</b><br><small class="muted">${esc(r.titre || '')}</small>`, s: r => LABEL.recherches(r) },
      { l: 'Statut', v: r => pill(r.statut), s: r => r.statut }, { l: 'Projet', v: r => esc(r.projet || '') + `<br><small class="muted">${esc(r.typeBien || '')} · ${esc(r.secteurs || 'tous secteurs')}</small>` },
      { l: 'Budget', v: r => (r.budgetMin ? eur(r.budgetMin) + ' – ' : '≤ ') + eur(r.budgetMax), c: 'num', s: r => num(r.budgetMax) },
      { l: 'Financement', v: r => esc(r.financement || '') },
      { l: 'Biens compatibles', v: r => { const n = db.biens.filter(b => matches(r, b)).length; return n ? `<span class="pill green">${n}</span>` : '0'; }, c: 'num', s: r => db.biens.filter(b => matches(r, b)).length },
      { l: 'Téléphone', v: r => telLink((byId('contacts', r.contactId) || {}).telephone) }
    ],
    filters: [{ k: 'statut', o: RECH_STATUTS }, { k: 'projet', o: PROJETS }],
    tabs: r => [
      { l: 'Biens compatibles', r: el => renderMatching(el, r) },
      { l: 'Visites', r: el => relList(el, 'visites', db.visites.filter(v => v.acquereurId === r.contactId), { acquereurId: r.contactId }) },
      { l: 'Tâches', r: el => relList(el, 'taches', db.taches.filter(t => t.rechercheId === r.id), { rechercheId: r.id, contactId: r.contactId }) }
    ]
  },
  visites: {
    title: 'Visites', one: 'visite', icon: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>', sub: 'Planning des visites, retours acquéreurs et bons de visite.',
    fields: [
      { k: 'bienId', l: 'Bien', ...ref('biens') }, { k: 'acquereurId', l: 'Visiteur', ...ref('contacts') },
      { k: 'date', l: 'Date', t: 'date' }, { k: 'heure', l: 'Heure', t: 'time' },
      { k: 'statut', l: 'Statut', t: 'select', o: VISITE_STATUTS }, { k: 'type', l: 'Type', t: 'select', o: ['1re visite', 'Contre-visite', 'Visite virtuelle'] },
      { k: 'avis', l: 'Avis du visiteur', t: 'select', o: VISITE_AVIS }, { k: 'bonSigne', l: 'Bon de visite signé', t: 'select', o: ['Non', 'Oui'] },
      { k: 'retour', l: 'Retour détaillé (sera repris dans le compte-rendu vendeur)', t: 'textarea', full: true },
      { k: 'prixPercu', l: 'Prix jugé', t: 'select', o: ['', 'Cohérent', 'Un peu élevé', 'Trop élevé', 'Attractif'] }, { k: 'suite', l: 'Suite', t: 'select', o: ['', 'Réfléchit', 'Va faire une offre', 'Contre-visite demandée', 'Abandonne'] }
    ],
    defaults: () => ({ statut: 'Planifiée', type: '1re visite', date: today(), bonSigne: 'Non' }),
    cols: [
      { l: 'Date', v: v => `<b class="${v.statut === 'Planifiée' && late(v.date) ? 'late' : ''}">${fdate(v.date)}</b> ${esc(v.heure || '')}`, s: v => (v.date || '') + (v.heure || '') },
      { l: 'Bien', v: v => esc(LABEL.biens(byId('biens', v.bienId) || {})) }, { l: 'Visiteur', v: v => esc(cName(byId('contacts', v.acquereurId))) + '<br>' + telLink((byId('contacts', v.acquereurId) || {}).telephone) },
      { l: 'Statut', v: v => pill(v.statut), s: v => v.statut }, { l: 'Avis', v: v => pill(v.avis), s: v => v.avis || '' }, { l: 'Bon', v: v => v.bonSigne === 'Oui' ? '✓' : '' }
    ],
    filters: [{ k: 'statut', o: VISITE_STATUTS }, { k: 'avis', o: VISITE_AVIS.slice(1) }],
    tabs: v => [{ l: 'Bon de visite', r: el => docsPanel(el, [['Bon de visite pré-rempli', () => docBonVisite(v)]]) },
      { l: '➜ Offre', r: el => { el.innerHTML = '<p>Le visiteur fait une proposition ?</p><button class="btn primary" id="v2o">Enregistrer une offre</button>'; $('#v2o', el).onclick = () => openForm('offres', null, { bienId: v.bienId, acquereurId: v.acquereurId }); } }]
  },
  offres: {
    title: 'Offres', one: 'offre', icon: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>', sub: 'Offres d\'achat reçues, transmises et négociées.',
    fields: [
      { k: 'bienId', l: 'Bien', ...ref('biens') }, { k: 'acquereurId', l: 'Acquéreur', ...ref('contacts') },
      { k: 'montant', l: 'Montant proposé (€ FAI)', t: 'number' }, { k: 'date', l: 'Date de l\'offre', t: 'date' },
      { k: 'validite', l: 'Valable jusqu\'au', t: 'date' }, { k: 'statut', l: 'Statut', t: 'select', o: OFFRE_STATUTS },
      { k: 'financement', l: 'Financement', t: 'select', o: FINANCEMENTS }, { k: 'apport', l: 'Apport (€)', t: 'number' },
      { k: 'conditions', l: 'Conditions suspensives / remarques', t: 'textarea', full: true }, { k: 'contreOffre', l: 'Contre-offre du vendeur (€)', t: 'number' }
    ],
    defaults: () => ({ statut: 'Reçue', date: today(), validite: addDays(today(), 7), financement: 'Prêt à obtenir' }),
    live: form => { const o = formData(form), b = byId('biens', o.bienId); if (!b) return ''; const ec = (num(o.montant) - num(b.prix)) / num(b.prix) * 100; return `<div class="calc"><div><small>Prix affiché</small><b>${eur(b.prix)}</b></div><div><small>Écart</small><b style="color:${ec < -5 ? 'var(--red)' : 'var(--sea)'}">${pct(ec)}</b></div><div><small>Autres offres sur ce bien</small><b>${db.offres.filter(x => x.bienId === b.id && x.montant !== o.montant).length}</b></div></div>`; },
    cols: [
      { l: 'Bien', v: o => `<b>${esc(LABEL.biens(byId('biens', o.bienId) || {}))}</b><br><small class="muted">${esc(cName(byId('contacts', o.acquereurId)))}</small>` },
      { l: 'Montant', v: o => `<b>${eur(o.montant)}</b>`, c: 'num', s: o => num(o.montant) },
      { l: 'Écart prix', v: o => { const b = byId('biens', o.bienId); return b && b.prix ? pct((num(o.montant) - num(b.prix)) / num(b.prix) * 100) : ''; }, c: 'num' },
      { l: 'Statut', v: o => pill(o.statut), s: o => o.statut }, { l: 'Financement', v: o => esc(o.financement || '') },
      { l: 'Validité', v: o => o.validite ? `<span class="${late(o.validite) && ['Reçue', 'Transmise au vendeur', 'Contre-offre'].includes(o.statut) ? 'late' : ''}">${fdate(o.validite)}</span>` : '', s: o => o.validite || 'z' }
    ],
    filters: [{ k: 'statut', o: OFFRE_STATUTS }],
    tabs: o => [{ l: 'Documents', r: el => docsPanel(el, [['Offre d\'achat pré-remplie', () => docOffre(o)]]) },
      { l: '➜ Dossier de vente', r: el => { el.innerHTML = '<p>Offre acceptée ? Ouvrez le dossier de vente (compromis → acte) : échéances calculées et checklist des pièces.</p><button class="btn primary" id="o2v">Créer le dossier de vente</button>';
        $('#o2v', el).onclick = () => { const b = byId('biens', o.bienId) || {}, m = byId('mandats', b.mandatId) || db.mandats.find(x => x.bienId === b.id) || {};
          const v = { id: uid(), created: new Date().toISOString(), ...ENT.ventes.defaults(), titre: LABEL.biens(b), bienId: b.id, mandatId: m.id, vendeurId: b.vendeurId, acquereurId: o.acquereurId, prix: o.montant, honoraires: m.id ? honoraires({ ...m, prix: o.montant, honoraires: m.honoraires }) : '', dateOffre: o.date };
          o.statut = 'Acceptée'; if (b.id) b.etape = 'Sous offre'; if (m.id) m.statut = 'Sous offre'; db.ventes.push(v); save(); go('ventes'); openForm('ventes', v); }; } }]
  },
  ventes: {
    title: 'Dossiers de vente', one: 'dossier', icon: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>', sub: 'Du compromis à l\'acte : délais légaux, pièces et notaires.',
    kanban: { key: 'statut', stages: VENTE_STATUTS },
    fields: [
      { k: 'titre', l: 'Intitulé', full: true }, { k: 'statut', l: 'Statut', t: 'select', o: VENTE_STATUTS },
      { k: 'bienId', l: 'Bien', ...ref('biens') }, { k: 'mandatId', l: 'Mandat', ...ref('mandats') },
      { k: 'vendeurId', l: 'Vendeur', ...ref('contacts') }, { k: 'acquereurId', l: 'Acquéreur', ...ref('contacts') },
      { k: 'notaireVendeurId', l: 'Notaire du vendeur', ...ref('contacts') }, { k: 'notaireAcqId', l: 'Notaire de l\'acquéreur', ...ref('contacts') },
      { k: 'prix', l: 'Prix de vente FAI (€)', t: 'number' }, { k: 'honoraires', l: 'Honoraires TTC (€)', t: 'number' },
      { k: 'dateOffre', l: 'Offre acceptée le', t: 'date' }, { k: 'dateCompromis', l: 'Compromis signé le', t: 'date' },
      { k: 'dateNotifSRU', l: 'Notification SRU reçue le (acquéreur)', t: 'date' }, { k: 'dateLimitePret', l: 'Date limite condition de prêt', t: 'date' },
      { k: 'dateActe', l: 'Date prévue de l\'acte', t: 'date' }, { k: 'sequestre', l: 'Dépôt de garantie (€)', t: 'number' },
      { k: 'docs', l: 'Pièces réunies', t: 'checks', o: DOCS_VENTE, full: true },
      { k: 'notes', l: 'Notes', t: 'textarea', full: true }
    ],
    defaults: () => ({ statut: 'Compromis à signer' }),
    live: form => { const o = formData(form), d = venteDates(o), n = String(o.docs || '').split('|').filter(Boolean).length;
      return `<div class="calc"><div><small>Fin de rétractation (10 j)</small><b class="${late(d.retract) ? '' : ''}">${fdate(d.retract) || '–'}</b></div><div><small>Condition de prêt</small><b>${fdate(d.pret) || '–'}</b></div><div><small>Acte</small><b>${fdate(d.acte) || '–'}</b></div>
      <div><small>Pièces</small><b>${n} / ${DOCS_VENTE.length}</b></div><div><small>Commission estimée (HT)</small><b style="color:var(--sea)">${eur(commission(o.honoraires))}</b></div></div>`; },
    cols: [
      { l: 'Dossier', v: v => `<b>${esc(LABEL.ventes(v))}</b><br><small class="muted">${esc(cName(byId('contacts', v.vendeurId)))} → ${esc(cName(byId('contacts', v.acquereurId)))}</small>`, s: v => LABEL.ventes(v) },
      { l: 'Statut', v: v => pill(v.statut), s: v => VENTE_STATUTS.indexOf(v.statut) }, { l: 'Prix', v: v => eur(v.prix), c: 'num', s: v => num(v.prix) },
      { l: 'Prochaine échéance', v: v => { const d = venteDates(v), n = [['Rétractation', d.retract], ['Prêt', d.pret], ['Acte', d.acte]].find(x => x[1] && x[1] >= today()); return n ? `${n[0]} : ${fdate(n[1])}` : ''; } },
      { l: 'Pièces', v: v => String(v.docs || '').split('|').filter(Boolean).length + ' / ' + DOCS_VENTE.length, c: 'num' },
      { l: 'Commission', v: v => eur(commission(v.honoraires)), c: 'num', s: v => commission(v.honoraires) }
    ],
    kcard: v => { const d = venteDates(v); return `<b>${esc(LABEL.ventes(v))}</b><small>${esc(cName(byId('contacts', v.acquereurId)))}</small><div class="row"><span>${eur(v.prix)}</span><span class="muted">acte ${fdate(d.acte) || '?'}</span></div>`; },
    filters: [{ k: 'statut', o: VENTE_STATUTS }],
    tabs: v => [{ l: 'Commission', r: el => { el.innerHTML = `<p>Honoraires TTC : <b>${eur(v.honoraires)}</b> — commission estimée : <b>${eur(commission(v.honoraires))} HT</b> (reversion ${db.settings.tauxReversion} % des honoraires HT, à ajuster dans Réglages).</p><button class="btn primary" id="v2f">Créer la facture de commission</button>`;
      $('#v2f', el).onclick = () => { let f = db.factures.find(x => x.venteId === v.id); if (!f) { f = { id: uid(), created: new Date().toISOString(), ...ENT.factures.defaults(), venteId: v.id, montantTTC: Math.round(commission(v.honoraires) * (1 + num(db.settings.tvaAgent) / 100)), libelle: 'Commission sur vente — ' + LABEL.ventes(v) }; db.factures.push(f); save(); } go('factures'); openForm('factures', f); }; } },
      { l: 'Tâches', r: el => relList(el, 'taches', db.taches.filter(t => t.venteId === v.id), { venteId: v.id }) }]
  },
  operations: {
    title: 'Investissements perso', one: 'opération', icon: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>', sub: 'Vos propres opérations d\'achat-revente ou locatives, si vous en réalisez.',
    fields: [
      { k: 'titre', l: 'Intitulé', full: true }, { k: 'statut', l: 'Statut', t: 'select', o: OP_STATUTS }, { k: 'bienId', l: 'Bien', ...ref('biens') },
      { k: 'prixAchat', l: 'Prix d\'achat (€)', t: 'number' }, { k: 'tauxNotaire', l: 'Frais de notaire (%)', t: 'number', step: '0.1' },
      { k: 'fraisAgenceAchat', l: 'Frais d\'agence à l\'achat (€)', t: 'number' }, { k: 'travaux', l: 'Budget travaux (€)', t: 'number' },
      { k: 'fraisFinanciers', l: 'Frais financiers (€)', t: 'number' }, { k: 'autresFrais', l: 'Autres frais (€)', t: 'number' },
      { k: 'emprunt', l: 'Montant emprunté (€)', t: 'number' }, { k: 'tvaMarge', l: 'TVA sur marge', t: 'select', o: ['Non', 'Oui'] },
      { k: 'prixRevente', l: 'Prix de revente prévu (€)', t: 'number' }, { k: 'prixReventeReel', l: 'Prix de revente réel (€)', t: 'number' },
      { k: 'fraisAgenceRevente', l: 'Frais de commercialisation (€)', t: 'number' }, { k: 'dateAchat', l: 'Date d\'achat', t: 'date' },
      { k: 'dateRevente', l: 'Date de revente', t: 'date' }, { k: 'notes', l: 'Notes', t: 'textarea', full: true }
    ],
    defaults: () => ({ statut: 'Étude', tvaMarge: 'Non', tauxNotaire: db.settings.tauxNotaireMdB }),
    live: (form) => { const o = formData(form); const c = opCalc(o); return `<div class="calc">
      <div><small>Frais de notaire</small><b>${eur(c.notaire)}</b></div><div><small>Prix de revient total</small><b>${eur(c.cout)}</b></div><div><small>TVA sur marge</small><b>${eur(c.tva)}</b></div>
      <div><small>Marge nette avant impôt</small><b style="color:${c.marge >= 0 ? 'var(--sea)' : 'var(--red)'}">${eur(c.marge)}</b></div><div><small>Rentabilité / coût</small><b>${pct(c.roi)}</b></div><div><small>Durée · apport</small><b>${c.mois ? c.mois + ' mois' : '–'} · ${eur(c.apport)}</b></div></div>`; },
    cols: [
      { l: 'Opération', v: o => `<b>${esc(o.titre)}</b>`, s: o => o.titre }, { l: 'Statut', v: o => pill(o.statut), s: o => OP_STATUTS.indexOf(o.statut) },
      { l: 'Prix de revient', v: o => eur(opCalc(o).cout), c: 'num', s: o => opCalc(o).cout },
      { l: 'Marge', v: o => { const m = opCalc(o).marge; return `<b style="color:${m >= 0 ? 'var(--sea)' : 'var(--red)'}">${eur(m)}</b>`; }, c: 'num', s: o => opCalc(o).marge }
    ],
    filters: [{ k: 'statut', o: OP_STATUTS }],
    tabs: o => [{ l: 'Travaux & dépenses', r: el => renderTravaux(el, o) }]
  },
  taches: {
    title: 'Agenda & tâches', one: 'tâche', icon: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    fields: [
      { k: 'titre', l: 'Titre', full: true }, { k: 'type', l: 'Type', t: 'select', o: TASK_TYPES },
      { k: 'fait', l: 'Statut', t: 'select', o: ['À faire', 'Fait'] },
      { k: 'date', l: 'Date', t: 'date' }, { k: 'heure', l: 'Heure', t: 'time' }, { k: 'duree', l: 'Durée (minutes)', t: 'number', ph: 'ex. 45' },
      { k: 'contactId', l: 'Contact', ...ref('contacts') }, { k: 'bienId', l: 'Bien', ...ref('biens') },
      { k: 'mandatId', l: 'Mandat', ...ref('mandats') }, { k: 'venteId', l: 'Dossier de vente', ...ref('ventes') },
      { k: 'lieu', l: 'Lieu', full: true }, { k: 'notes', l: 'Notes', t: 'textarea', full: true }
    ],
    defaults: () => ({ type: 'Appel', fait: 'À faire', date: today() }),
    cols: [
      { l: '', v: t => `<input type="checkbox" data-done="${t.id}" ${t.fait === 'Fait' ? 'checked' : ''} onclick="event.stopPropagation()">` },
      { l: 'Tâche', v: t => `<b style="${t.fait === 'Fait' ? 'text-decoration:line-through;opacity:.5' : ''}">${esc(t.titre)}</b><br><small class="muted">${esc(t.type)}${t.contactId ? ' · ' + esc(cName(byId('contacts', t.contactId))) : ''}</small>`, s: t => t.titre },
      { l: 'Date', v: t => `<span class="${t.fait !== 'Fait' && late(t.date) ? 'late' : ''}">${fdate(t.date)} ${esc(t.heure || '')}</span>`, s: t => (t.date || '') + (t.heure || '') },
      { l: 'Lieu', v: t => esc(t.lieu || '') }
    ],
    filters: [{ k: 'type', o: TASK_TYPES }, { k: 'fait', o: ['À faire', 'Fait'] }]
  },
  factures: {
    title: 'Commissions & factures', one: 'facture', icon: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 17.5v-11"/></svg>', sub: 'Vos notes d\'honoraires / factures de commission au réseau.',
    fields: [
      { k: 'numero', l: 'N° de facture' }, { k: 'statut', l: 'Statut', t: 'select', o: FACT_STATUTS },
      { k: 'destinataire', l: 'Destinataire', full: true }, { k: 'venteId', l: 'Dossier de vente', ...ref('ventes') },
      { k: 'contactId', l: 'Client (si facturation directe)', ...ref('contacts') },
      { k: 'date', l: 'Date d\'émission', t: 'date' }, { k: 'echeance', l: 'Échéance', t: 'date' },
      { k: 'libelle', l: 'Libellé', full: true }, { k: 'montantTTC', l: 'Montant TTC (€)', t: 'number' },
      { k: 'tauxTVA', l: 'TVA (%)', t: 'number' }, { k: 'datePaiement', l: 'Date de paiement', t: 'date' },
      { k: 'notes', l: 'Notes', t: 'textarea', full: true }
    ],
    defaults: () => ({ numero: nextInvoice(), statut: 'Brouillon', date: today(), echeance: addDays(today(), 30), tauxTVA: db.settings.tvaAgent, destinataire: db.settings.reseau, libelle: 'Commission sur vente' }),
    cols: [
      { l: 'N°', v: f => `<b>${esc(f.numero)}</b>`, s: f => f.numero }, { l: 'Libellé', v: f => esc(f.libelle) },
      { l: 'Date', v: f => fdate(f.date), s: f => f.date }, { l: 'Statut', v: f => pill(f.statut), s: f => f.statut },
      { l: 'HT', v: f => eur(num(f.montantTTC) / (1 + num(f.tauxTVA) / 100)), c: 'num' }, { l: 'TTC', v: f => `<b>${eur(f.montantTTC)}</b>`, c: 'num', s: f => num(f.montantTTC) }
    ],
    filters: [{ k: 'statut', o: FACT_STATUTS }],
    tabs: f => [{ l: 'Imprimer', r: el => docsPanel(el, [['Facture / note d\'honoraires', () => docFacture(f)]]) }]
  }
};
function opCalc(o) {
  const achat = num(o.prixAchat), revente = num(o.prixReventeReel || o.prixRevente);
  const notaire = achat * num(o.tauxNotaire === undefined || o.tauxNotaire === '' ? db.settings.tauxNotaireMdB : o.tauxNotaire) / 100;
  const cout = achat + notaire + num(o.travaux) + num(o.fraisFinanciers) + num(o.autresFrais) + num(o.fraisAgenceAchat);
  const tva = o.tvaMarge === 'Oui' ? Math.max(0, (revente - achat) / 1.2 * 0.2) : 0;
  const marge = revente - cout - tva - num(o.fraisAgenceRevente);
  const mois = o.dateAchat && o.dateRevente ? Math.max(1, Math.round(daysBetween(o.dateAchat, o.dateRevente) / 30.4)) : null;
  return { notaire, cout, tva, marge, roi: cout ? marge / cout * 100 : 0, mois, apport: cout - num(o.emprunt) };
}
function nextMandat() { const nums = db.mandats.map(m => parseInt(m.numero, 10)).filter(n => n > 0); return String((nums.length ? Math.max(...nums) : 0) + 1); }
function nextInvoice() { const y = new Date().getFullYear(); const n = db.factures.filter(f => (f.numero || '').startsWith('F-' + y)).length + 1; return `F-${y}-${String(n).padStart(3, '0')}`; }

/* ---------- Navigation ---------- */
const NAV = [
  ['dashboard', '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/></svg>', 'Tableau de bord'], ['inbox', '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>', 'Demandes web'], ['tunnel', '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18l-7 8.5V19l-4 2v-8.5z"/></svg>', 'Tunnel du site'],
  ['-', '', 'Vendeurs'], ['prospects', '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>', 'Prospection'], ['estimations', '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.4 2.4 0 0 1 0-3.4l2.6-2.6a2.4 2.4 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2M11.5 9.5l2-2M8.5 6.5l2-2M17.5 15.5l2-2"/></svg>', 'Estimations'], ['mandats', '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 12h6M9 16h6"/></svg>', 'Mandats de vente'], ['biens', '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/></svg>', 'Portefeuille'], ['annonces', '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>', 'Annonces'],
  ['-', '', 'Acquéreurs'], ['recherches', '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>', 'Acquéreurs'], ['visites', '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>', 'Visites'], ['offres', '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>', 'Offres'],
  ['-', '', 'Ventes & suivi'], ['ventes', '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>', 'Dossiers de vente'], ['taches', '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>', 'Agenda'], ['contacts', '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>', 'Contacts'], ['factures', '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 17.5v-11"/></svg>', 'Commissions'],
  ['-', '', ''], ['operations', '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>', 'Investissements perso'], ['reglages', '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>', 'Réglages']
];
let current = 'dashboard';
const viewState = {};
function buildNav() {
  $('#nav').innerHTML = NAV.map(([k, i, l]) => k === '-' ? `<div class="nav-sep">${l}</div>` : `<a href="#${k}" data-k="${k}"><span>${i}</span>${l}<span class="count" id="cnt-${k}" hidden></span></a>`).join('');
}
function updateCounts() {
  const set = (k, n) => { const e = $('#cnt-' + k); if (e) { e.hidden = !n; e.textContent = n; } };
  set('inbox', inbox().length);
  set('taches', db.taches.filter(t => t.fait !== 'Fait' && t.date && t.date <= today()).length);
  set('prospects', db.prospects.filter(p => p.relance && p.relance <= today() && !['Pas vendeur', 'Déjà vendu / agence', 'Transformé'].includes(p.statut)).length);
  set('mandats', db.mandats.filter(crDue).length);
  set('offres', db.offres.filter(o => ['Reçue', 'Contre-offre'].includes(o.statut)).length);
}
function go(k) { location.hash = k; }
function route() {
  current = (location.hash.slice(1) || 'dashboard');
  $$('#nav a').forEach(a => a.classList.toggle('active', a.dataset.k === current));
  $('.side').classList.remove('open');
  const v = $('#view');
  if (current === 'dashboard') renderDashboard(v);
  else if (current === 'inbox') renderInbox(v);
  else if (current === 'tunnel') renderTunnel(v);
  else if (current === 'reglages') renderSettings(v);
  else if (current === 'annonces') renderAnnonces(v);
  else if (ENT[current]) renderList(v, current);
  else renderDashboard(v);
  updateCounts();
  window.scrollTo(0, 0);
}

/* ---------- Liste générique ---------- */
function renderList(v, col) {
  const E = ENT[col], st = viewState[col] ||= { q: '', f: {}, sort: null, dir: 1, mode: E.kanban ? 'kanban' : col === 'taches' ? 'cal' : 'table', month: today().slice(0, 7) };
  const modes = E.kanban ? [['kanban', 'Pipeline'], ['table', 'Tableau']] : col === 'taches' ? [['cal', 'Calendrier'], ['table', 'Liste']] : null;
  v.innerHTML = `<div class="page-head"><div><h1>${E.icon} ${E.title}</h1><p>${db[col].length} ${E.one}${db[col].length > 1 ? 's' : ''}${E.sub ? ' · ' + esc(E.sub) : ''}</p></div>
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
    const K = E.kanban;
    el.innerHTML = `<div class="kanban">${K.stages.map(st => { const items = r.filter(x => x[K.key] === st);
      return `<div class="col" data-stage="${esc(st)}"><h3>${esc(st)}<span>${items.length}</span></h3>${items.map(x => `<div class="kcard" draggable="true" data-id="${x.id}" style="border-color:${['Retiré', 'Perdu', 'Annulée'].includes(st) ? 'var(--red)' : ['Vendu', 'Acte signé', 'Mandat signé'].includes(st) ? 'var(--navy)' : 'var(--sea)'}">${E.kcard(x)}</div>`).join('')}</div>`; }).join('')}</div>`;
    $$('.kcard', el).forEach(c => { c.onclick = () => openForm(col, byId(col, c.dataset.id)); c.ondragstart = e => e.dataTransfer.setData('text', c.dataset.id); });
    $$('.col', el).forEach(c => {
      c.ondragover = e => { e.preventDefault(); c.classList.add('drop'); }; c.ondragleave = () => c.classList.remove('drop');
      c.ondrop = e => { e.preventDefault(); const x = byId(col, e.dataTransfer.getData('text')); if (x) { x[K.key] = c.dataset.stage; stageHook(col, x); log(x.vendeurId || x.contactId, 'Note', `« ${LABEL[col](x)} » → ${x[K.key]}`); save(); toast(x[K.key]); draw(); } };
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
    cells += `<div class="d ${d.getMonth() !== m - 1 ? 'out' : ''} ${ds === today() ? 'today' : ''}" data-d="${ds}"><span class="n">${d.getDate()}</span>${evs.map(t => `<span class="ev ${t.fait === 'Fait' ? 'done' : ''} ${t.type === 'Indisponible' ? 'off' : ''} ${t.webId && t.heure ? 'web' : ''}" data-id="${t.id}" title="${esc((t.heure ? t.heure + (t.duree ? '–' + endTime(t.heure, t.duree) : '') + ' ' : '') + t.titre)}${t.webId ? ' (réservé sur le site)' : ''}">${esc(t.heure || '')} ${esc(t.titre)}</span>`).join('')}</div>`;
  }
  const upcoming = r.filter(t => t.fait !== 'Fait').sort((a, b) => (a.date + (a.heure || '')).localeCompare(b.date + (b.heure || ''))).slice(0, 12);
  el.innerHTML = `<div class="grid" style="grid-template-columns:1fr 300px;align-items:start"><div>
    <div class="toolbar"><button class="btn sm" data-m="-1">‹</button><b style="min-width:150px;text-align:center;text-transform:capitalize">${label}</b><button class="btn sm" data-m="1">›</button><button class="btn sm" data-m="0">Aujourd'hui</button></div>
    <div class="cal">${['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(d => `<div class="h">${d}</div>`).join('')}${cells}</div></div>
    <div class="panel"><h2>À venir</h2><ul class="list">${upcoming.map(t => `<li data-id="${t.id}" style="cursor:pointer"><div class="grow"><b>${esc(t.titre)}</b><br><small class="${t.date < today() ? 'late' : ''}">${fdate(t.date)} ${esc(t.heure || '')}${t.heure && t.duree ? '–' + endTime(t.heure, t.duree) : ''} · ${esc(t.type)}</small>${t.webId ? ` <span class="pill blue">${t.heure ? 'Réservé sur le site' : 'Alerte du site'}</span>` : ''}</div></li>`).join('') || '<li class="muted">Rien de prévu.</li>'}</ul></div></div>`;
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
  else if (f.t === 'checks') { const sel = String(v).split('|'); input = `<div class="checks"><input type="hidden" name="${f.k}" value="">${f.o.map(o => `<label class="chk"><input type="checkbox" name="${f.k}" value="${esc(o)}" ${sel.includes(o) ? 'checked' : ''}> ${esc(o)}</label>`).join('')}</div>`; }
  else if (f.t === 'ref') input = `<select name="${f.k}"><option value="">—</option>${db[f.col].map(r => `<option value="${r.id}" ${r.id === v ? 'selected' : ''}>${esc(LABEL[f.col](r))}</option>`).join('')}</select>`;
  else input = `<input name="${f.k}" type="${f.t || 'text'}" value="${esc(v)}"${ph}${f.step ? ` step="${f.step}"` : f.t === 'number' ? ' step="any"' : ''}${f.list ? ` list="dl-${f.k}"` : ''}>${f.list ? `<datalist id="dl-${f.k}">${f.list.map(o => `<option value="${esc(o)}">`).join('')}</datalist>` : ''}`;
  return `<label class="${f.full ? 'full' : ''}">${esc(f.l)}${input}</label>`;
}
function formData(form) { const o = {}; new FormData(form).forEach((v, k) => { o[k] = k in o && v ? [o[k], v].filter(Boolean).join('|') : (o[k] || v); }); return o; }
/* Effets automatiques quand une étape change (cohérence bien / mandat / annonce) */
function stageHook(col, x) {
  if (col === 'biens') { const m = byId('mandats', x.mandatId); const map = { 'Sous offre': 'Sous offre', 'Compromis': 'Compromis', 'Vendu': 'Vendu', 'Retiré': 'Retiré' };
    if (m && map[x.etape]) m.statut = map[x.etape]; if (x.publie === 'Oui') x.statutAnnonce = { 'Sous offre': 'Sous offre', 'Compromis': 'Sous compromis', 'Vendu': 'Vendu' }[x.etape] || x.statutAnnonce; }
  if (col === 'ventes') { const b = byId('biens', x.bienId), m = byId('mandats', x.mandatId);
    if (['Compromis signé', 'Délai de rétractation', 'Conditions suspensives', 'Acte à signer'].includes(x.statut)) { if (b) { b.etape = 'Compromis'; stageHook('biens', b); } }
    if (x.statut === 'Acte signé') { if (b) { b.etape = 'Vendu'; stageHook('biens', b); } if (m) m.statut = 'Vendu'; if (!x.dateActe) x.dateActe = today(); }
    if (x.statut === 'Annulée' && b) { b.etape = 'En vente'; if (m) m.statut = 'En cours'; if (b.publie === 'Oui') b.statutAnnonce = 'À vendre'; } }
  if (col === 'offres' && x.statut === 'Acceptée') { const b = byId('biens', x.bienId); if (b && ['En vente', 'Mandat à signer'].includes(b.etape)) { b.etape = 'Sous offre'; stageHook('biens', b); } }
}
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
    ${col === 'contacts' && !isNew ? '<button class="btn" id="mk-estim">+ Estimation</button><button class="btn" id="mk-mandat">+ Recherche</button><button class="btn" id="mk-task">+ Tâche</button>' : ''}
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
      if (col === 'mandats' && rec.statut !== o.statut) log(o.vendeurId, 'Note', `Mandat « ${LABEL.mandats(rec)} » → ${o.statut}`);
      const changed = (E.kanban && rec[E.kanban.key] !== o[E.kanban.key]) || (col === 'offres' && rec.statut !== o.statut);
      Object.assign(rec, o); if (changed) stageHook(col, rec);
    }
    save(); closeModal(); toast('Enregistré'); route();
  };
  const del = $('#del', body);
  if (del) del.onclick = () => { if (confirm('Supprimer définitivement ?')) { db[col] = db[col].filter(x => x !== rec); if (col === 'contacts') db.interactions = db.interactions.filter(i => i.contactId !== rec.id); save(); closeModal(); toast('Supprimé'); route(); } };
  const mm = $('#mk-mandat', body); if (mm) mm.onclick = () => openForm('recherches', null, { contactId: rec.id, projet: rec.projet || 'Résidence principale', budgetMax: rec.budget, financement: rec.financement || 'Non vérifié', titre: `Recherche — ${cName(rec)}` });
  const me = $('#mk-estim', body); if (me) me.onclick = () => openForm('estimations', null, { contactId: rec.id, titre: `Estimation — ${cName(rec)}`, adresse: rec.adresse || '' });
  const mt = $('#mk-task', body); if (mt) mt.onclick = () => openForm('taches', null, { contactId: rec.id, titre: 'Rappeler ' + cName(rec) });
  body.onclick = e => { const o = e.target.closest('[data-open]'); if (o) { const [c, id] = o.dataset.open.split(':'); openForm(c, byId(c, id)); } };
  $('#modal').hidden = false;
  setTimeout(() => { const f = form.querySelector('input,select'); if (isNew && f) f.focus(); }, 30);
}
function onCreate(col, r) {
  const T = o => db.taches.push({ id: uid(), created: new Date().toISOString(), fait: 'À faire', ...o });
  if (col === 'mandats') { if (r.dateEcheance) T({ titre: 'Échéance mandat ' + (r.numero || '') + ' — préparer le renouvellement', type: 'RDV vendeur', date: addDays(r.dateEcheance, -15), contactId: r.vendeurId, mandatId: r.id });
    T({ titre: 'Compte-rendu vendeur — ' + LABEL.mandats(r), type: 'Compte-rendu vendeur', date: addDays(today(), num(db.settings.crJours)), contactId: r.vendeurId, mandatId: r.id });
    const b = byId('biens', r.bienId); if (b) { b.mandatId = r.id; if (['Estimation', 'Mandat à signer'].includes(b.etape)) b.etape = 'En vente'; }
    log(r.vendeurId, 'Note', 'Mandat signé : ' + LABEL.mandats(r)); }
  if (col === 'estimations' && r.dateRdv) T({ titre: 'Estimation — ' + LABEL.estimations(r), type: 'Estimation', date: r.dateRdv, heure: r.heure, contactId: r.contactId, estimationId: r.id, lieu: [r.adresse, r.commune].filter(Boolean).join(', ') });
  if (col === 'visites' && r.statut === 'Planifiée') { const b = byId('biens', r.bienId); T({ titre: 'Visite — ' + LABEL.biens(b || {}), type: 'Visite', date: r.date, heure: r.heure, contactId: r.acquereurId, bienId: r.bienId, lieu: b ? [b.adresse, b.commune].filter(Boolean).join(', ') : '' }); }
  if (col === 'offres') { const b = byId('biens', r.bienId); log(r.acquereurId, 'Note', `Offre ${eur(r.montant)} sur ${LABEL.biens(b || {})}`); if (b) log(b.vendeurId, 'Note', `Offre reçue : ${eur(r.montant)}`); T({ titre: 'Transmettre l\'offre au vendeur — ' + LABEL.biens(b || {}), type: 'Appel', date: today(), contactId: b?.vendeurId, bienId: r.bienId }); stageHook('offres', r); }
  if (col === 'ventes') { const d = venteDates(r); if (d.retract) T({ titre: 'Fin du délai de rétractation — ' + LABEL.ventes(r), type: 'Administratif', date: d.retract, venteId: r.id });
    if (d.pret) T({ titre: 'Condition de prêt : vérifier l\'offre de prêt — ' + LABEL.ventes(r), type: 'Relance', date: addDays(d.pret, -7), contactId: r.acquereurId, venteId: r.id });
    if (d.acte) T({ titre: 'Signature de l\'acte — ' + LABEL.ventes(r), type: 'Signature', date: d.acte, venteId: r.id }); stageHook('ventes', r); }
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

/* ---------- Rapprochements ---------- */
function renderMatching(el, r) {
  const list = db.biens.map(b => ({ b, x: matches(r, b) })).filter(x => x.x).sort((a, c) => c.x.score - a.x.score);
  const c = byId('contacts', r.contactId) || {}, sent = new Set(r.envoyes || []);
  const crit = [r.typeBien && r.typeBien !== 'Indifférent' ? r.typeBien : 'Tous types', r.budgetMax ? (r.budgetMin ? eur(r.budgetMin) + ' à ' : '≤ ') + eur(r.budgetMax) : 'budget libre', r.secteurs || 'tous secteurs',
    r.surfaceMin ? '≥ ' + r.surfaceMin + ' m²' : '', r.piecesMin ? '≥ ' + r.piecesMin + ' pièces' : ''].filter(Boolean);
  const who = cName(c) !== '(sans nom)' ? cName(c) : c.email || c.telephone || 'l\'acquéreur';
  el.innerHTML = `<p class="muted">Critères : ${crit.map(esc).join(' · ')}${r.criteres ? '<br>' + esc(r.criteres).replace(/\n/g, ' · ') : ''}</p>` +
    (list.length ? `<div class="toolbar" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><b>Envoyer une sélection à ${esc(who)}</b><div style="display:flex;gap:6px;flex-wrap:wrap">
      <button class="btn sm primary" data-send="mail">Par e-mail</button><button class="btn sm" data-send="sms">SMS</button><button class="btn sm" data-send="wa">WhatsApp</button><button class="btn sm" data-send="copy">Copier le message</button></div></div>
      <ul class="list">${list.map(x => `<li><input type="checkbox" data-pick="${x.b.id}" ${!sent.has(x.b.id) ? 'checked' : ''} aria-label="Inclure dans la sélection"><div class="grow"><b>${esc(LABEL.biens(x.b))}</b>${sent.has(x.b.id) ? ' <span class="pill">déjà envoyé</span>' : ''}${x.b.publie === 'Oui' ? '' : ' <span class="pill amber">pas en ligne</span>'}<br><small>${esc(x.b.commune || '')} · ${x.b.surface || '?'} m² · ${eur(x.b.prix)} · ${esc(x.b.etape)}</small></div>
      <span class="pill green">${x.x.score} %</span><button class="btn sm" data-propose="${x.b.id}">Proposer</button><button class="btn sm" data-visit="${x.b.id}">+ Visite</button><button class="btn sm" data-open="biens:${x.b.id}">Ouvrir</button></li>`).join('')}</ul>
      ${r.dernierEnvoi ? `<p class="muted small">Dernière sélection envoyée le ${fdate(r.dernierEnvoi)}.</p>` : ''}` : '<p>Aucun bien du portefeuille ne correspond pour l\'instant. Pensez à la prospection ciblée sur ses secteurs.</p>');
  $$('[data-propose]', el).forEach(bt => bt.onclick = () => { const b = byId('biens', bt.dataset.propose); log(r.contactId, 'Note', 'Bien proposé : ' + LABEL.biens(b));
    const txt = isEn(c) ? `Hello${c.prenom ? ' ' + c.prenom : ''},\n\nA property matches your search: ${enBien(b)}${b.surface ? ', ' + b.surface + ' m² (' + Math.round(b.surface * 10.7639).toLocaleString('en-GB') + ' sq ft)' : ''}, ${eurEn(b.prix)}.\n${b.publie === 'Oui' ? siteUrl(b, 1) + '\n' : ''}\nWould you like to view it, in person or by video call?\n\n${db.settings.nom}\n${telIntl(db.settings.tel)}`
      : `Bonjour${c.prenom ? ' ' + c.prenom : ''},\n\nUn bien correspond à votre recherche : ${LABEL.biens(b)} à ${b.commune || ''}, ${b.surface || '?'} m², ${eur(b.prix)}.\n${b.publie === 'Oui' ? siteUrl(b) + '\n' : ''}\nSouhaitez-vous le visiter ?\n\n${db.settings.nom}\n${db.settings.tel}`;
    copyText(txt); save(); toast('Proposition notée — message copié (SMS / e-mail)'); });
  $$('[data-visit]', el).forEach(bt => bt.onclick = () => openForm('visites', null, { bienId: bt.dataset.visit, acquereurId: r.contactId, date: addDays(today(), 1) }));
  const pick = () => $$('[data-pick]:checked', el).map(i => byId('biens', i.dataset.pick)).filter(Boolean);
  const msg = bs => isEn(c) ? `Hello${c.prenom ? ' ' + c.prenom : ''},\n\n${bs.length > 1 ? `Here are ${bs.length} properties that match` : 'Here is a property that matches'} your search:\n\n` +
    bs.map(b => `- ${enBien(b)}: ${eurEn(b.prixVente || b.prix)}${b.surface ? ', ' + b.surface + ' m² (' + Math.round(b.surface * 10.7639).toLocaleString('en-GB') + ' sq ft)' : ''}${b.publie === 'Oui' ? '\n  ' + siteUrl(b, 1) : ''}`).join('\n') +
    `\n\nI can arrange viewings whenever suits you, in person or by live video call.\n\n${db.settings.nom}\n${telIntl(db.settings.tel)}`
    : `Bonjour${c.prenom ? ' ' + c.prenom : ''},\n\n${bs.length > 1 ? `Voici ${bs.length} biens qui correspondent` : 'Voici un bien qui correspond'} à votre recherche :\n\n` +
    bs.map(b => `- ${b.annonceTitre || LABEL.biens(b)} (${b.quartier || b.commune || ''}) : ${eur(b.prixVente || b.prix)}${b.surface ? ', ' + b.surface + ' m²' : ''}${b.publie === 'Oui' ? '\n  ' + siteUrl(b) : ''}`).join('\n') +
    `\n\nJe peux organiser les visites quand vous le souhaitez.\n\n${db.settings.nom}\n${db.settings.tel}`;
  $$('[data-send]', el).forEach(bt => bt.onclick = () => {
    const bs = pick(), how = bt.dataset.send, tel = String(c.telephone || '').replace(/\D/g, '');
    if (!bs.length) return toast('Cochez au moins un bien');
    const txt = msg(bs);
    if (how === 'mail') { if (!c.email) return toast('Aucun e-mail sur la fiche du contact'); location.href = `mailto:${encodeURIComponent(c.email)}?subject=${encodeURIComponent(isEn(c) ? `Your search: ${bs.length > 1 ? bs.length + ' properties' : 'a property'} for you` : `Votre recherche : ${bs.length} bien${bs.length > 1 ? 's' : ''} pour vous`)}&body=${encodeURIComponent(txt)}`; }
    else if (how === 'sms') { if (!tel) return toast('Aucun téléphone sur la fiche du contact'); location.href = `sms:${tel}?&body=${encodeURIComponent(txt)}`; }
    else if (how === 'wa') { if (!tel) return toast('Aucun téléphone sur la fiche du contact'); window.open(`https://wa.me/${waNum(c.telephone)}?text=${encodeURIComponent(txt)}`, '_blank', 'noopener'); }
    else copyText(txt);
    r.envoyes = [...new Set([...(r.envoyes || []), ...bs.map(b => b.id)])]; r.dernierEnvoi = today();
    log(r.contactId, { mail: 'E-mail', sms: 'SMS', wa: 'WhatsApp' }[how] || 'Note', `Sélection envoyée (${bs.length} bien${bs.length > 1 ? 's' : ''}) : ${bs.map(b => b.ref || LABEL.biens(b)).join(', ')}`);
    db.taches.filter(t => t.rechercheId === r.id && t.fait !== 'Fait' && /^Envoyer une sélection/.test(t.titre || '')).forEach(t => t.fait = 'Fait');
    save(); toast(how === 'copy' ? 'Message copié, envoi noté dans l\'historique' : 'Sélection notée dans l\'historique du contact'); renderMatching(el, r);
  });
}
function renderBuyersFor(el, b) {
  const list = db.recherches.filter(r => r.statut === 'Active').map(r => ({ r, x: matches(r, b) })).filter(x => x.x).sort((a, c) => c.x.score - a.x.score);
  el.innerHTML = list.length ? `<p class="muted">${list.length} acquéreur(s) à contacter en priorité — idéal avant même la publication.</p><ul class="list">${list.map(x => { const c = byId('contacts', x.r.contactId) || {}; return `<li><div class="grow"><b>${esc(cName(c))}</b><br><small>${esc(x.r.projet || '')} · ≤ ${eur(x.r.budgetMax)} · ${esc(x.r.financement || '')}</small></div><span class="pill green">${x.x.score} %</span>${telLink(c.telephone)}<button class="btn sm" data-visit="${c.id}">+ Visite</button><button class="btn sm" data-open="recherches:${x.r.id}">Ouvrir</button></li>`; }).join('')}</ul>` : '<p class="muted">Aucune recherche active ne correspond. Publiez l\'annonce et créez des alertes sur le site.</p>';
  $$('[data-visit]', el).forEach(bt => bt.onclick = () => openForm('visites', null, { bienId: b.id, acquereurId: bt.dataset.visit, date: addDays(today(), 1) }));
}
/* Compte-rendu vendeur : synthèse automatique des visites et offres depuis le dernier compte-rendu */
function renderCR(el, m) {
  const b = byId('biens', m.bienId) || {}, v = byId('contacts', m.vendeurId) || {}, since = lastCR(m) || '0000';
  const vis = db.visites.filter(x => x.bienId === b.id && x.statut === 'Effectuée' && (x.date || '') >= since.slice(0, 10));
  const off = db.offres.filter(x => x.bienId === b.id && (x.date || '') >= since.slice(0, 10));
  const totalVis = db.visites.filter(x => x.bienId === b.id && x.statut === 'Effectuée').length;
  const txt = `Bonjour${v.prenom ? ' ' + v.prenom : ''},\n\nVoici le point sur la commercialisation de votre bien (${LABEL.biens(b)}) depuis le ${fdate(since.slice(0, 10)) || 'début du mandat'} :\n\n` +
    `• ${vis.length} visite(s) sur la période (${totalVis} au total)\n` + vis.map(x => `   – ${fdate(x.date)} : ${x.avis || 'avis à venir'}${x.prixPercu ? ', prix jugé ' + x.prixPercu.toLowerCase() : ''}${x.retour ? ' — « ' + x.retour + ' »' : ''}`).join('\n') +
    `\n• ${off.length} offre(s) reçue(s)${off.length ? ' : ' + off.map(o => eur(o.montant) + ' (' + o.statut.toLowerCase() + ')').join(', ') : ''}\n` +
    `• Annonce ${b.publie === 'Oui' ? 'en ligne sur mon site' + (b.datePublication ? ' depuis le ' + fdate(b.datePublication) : '') : 'en préparation'}\n\nMon analyse : \n\nProchaines actions : \n\nJe reste à votre disposition,\n${db.settings.nom}\n${db.settings.tel}`;
  el.innerHTML = `<p class="muted">Dernier compte-rendu : <b>${fdate(lastCR(m)) || 'aucun'}</b>${crDue(m) ? ' — <span class="late">à envoyer (rythme : tous les ' + db.settings.crJours + ' jours)</span>' : ''}</p>
    <textarea id="cr-txt" rows="14" style="width:100%;font:inherit;padding:10px;border:1px solid var(--line);border-radius:8px">${esc(txt)}</textarea>
    <div class="toolbar mt"><button class="btn" id="cr-copy">Copier</button>${v.email ? `<a class="btn" id="cr-mail" href="mailto:${esc(v.email)}?subject=${encodeURIComponent('Point sur la vente de votre bien')}&body=${encodeURIComponent(txt)}">Ouvrir l'e-mail</a>` : ''}${v.telephone ? `<a class="btn" target="_blank" rel="noopener" href="https://wa.me/${esc(String(v.telephone).replace(/\D/g, '').replace(/^0/, '33'))}?text=${encodeURIComponent(txt)}">WhatsApp</a>` : ''}<button class="btn primary" id="cr-done">✓ Marquer comme envoyé</button><button class="btn" id="cr-pdf">Rapport PDF</button></div>`;
  $('#cr-copy', el).onclick = () => copyText($('#cr-txt', el).value).then(ok => toast(ok ? 'Copié' : 'Copie impossible : sélectionnez le texte'));
  $('#cr-done', el).onclick = () => { db.interactions.push({ id: uid(), contactId: m.vendeurId, mandatId: m.id, type: 'Compte-rendu', resume: 'Compte-rendu vendeur envoyé — ' + LABEL.biens(b), date: new Date().toISOString() }); save(); toast('Compte-rendu enregistré'); renderCR(el, m); };
  $('#cr-pdf', el).onclick = () => docRapport(m);
}

/* ---------- Tableau de bord ---------- */
function renderDashboard(v) {
  const y = String(new Date().getFullYear()), mo = today().slice(0, 7), s = db.settings;
  const enVente = db.biens.filter(b => ['En vente', 'Sous offre'].includes(b.etape));
  const mActifs = db.mandats.filter(m => ['En cours', 'Sous offre', 'Compromis'].includes(m.statut));
  const exclu = mActifs.filter(m => m.typeMandat === 'Exclusif').length;
  const mandatsMois = db.mandats.filter(m => (m.dateSignature || '').startsWith(mo)).length;
  const dossiers = db.ventes.filter(x => !['Acte signé', 'Annulée'].includes(x.statut));
  const comPrev = dossiers.reduce((a, x) => a + commission(x.honoraires), 0);
  const comReal = db.ventes.filter(x => x.statut === 'Acte signé' && (venteDates(x).acte || '').startsWith(y)).reduce((a, x) => a + commission(x.honoraires), 0);
  const portefeuilleHono = mActifs.reduce((a, m) => a + honoraires(m), 0);
  const estimOuvertes = db.estimations.filter(e => !['Mandat signé', 'Perdu'].includes(e.statut));
  const tauxTransfo = (() => { const done = db.estimations.filter(e => ['Mandat signé', 'Perdu'].includes(e.statut)); return done.length ? done.filter(e => e.statut === 'Mandat signé').length / done.length * 100 : 0; })();
  const tasks = db.taches.filter(t => t.fait !== 'Fait' && t.date && t.date <= addDays(today(), 7)).sort((a, b) => (a.date + (a.heure || '')).localeCompare(b.date + (b.heure || '')));
  const visitesJ = db.visites.filter(x => x.statut === 'Planifiée' && x.date >= today() && x.date <= addDays(today(), 7)).sort((a, b) => (a.date + (a.heure || '')).localeCompare(b.date + (b.heure || '')));
  const alertes = [];
  db.mandats.filter(crDue).forEach(m => alertes.push([`Compte-rendu à envoyer — ${LABEL.mandats(m)}`, 'mandats:' + m.id, 'amber']));
  db.mandats.filter(m => m.statut === 'En cours' && m.dateEcheance && m.dateEcheance <= addDays(today(), 21)).forEach(m => alertes.push([`Mandat ${m.numero || ''} : échéance ${fdate(m.dateEcheance)} — prévoir le renouvellement`, 'mandats:' + m.id, late(m.dateEcheance) ? 'red' : 'amber']));
  dossiers.forEach(x => { const d = venteDates(x); [['Fin de rétractation', d.retract], ['Condition de prêt', d.pret], ['Acte', d.acte]].forEach(([l, dt]) => { if (dt && dt >= today() && dt <= addDays(today(), 14)) alertes.push([`${l} le ${fdate(dt)} — ${LABEL.ventes(x)}`, 'ventes:' + x.id, 'blue']); }); });
  db.offres.filter(o => ['Reçue', 'Contre-offre', 'Transmise au vendeur'].includes(o.statut)).forEach(o => alertes.push([`Offre ${eur(o.montant)} en attente — ${LABEL.biens(byId('biens', o.bienId) || {})}`, 'offres:' + o.id, late(o.validite) ? 'red' : 'blue']));
  db.estimations.filter(e => e.statut === 'Avis remis' && e.dateRemise && daysBetween(e.dateRemise, today()) >= 7).forEach(e => alertes.push([`Relancer après avis de valeur — ${LABEL.estimations(e)}`, 'estimations:' + e.id, 'amber']));
  db.biens.filter(b => b.etape === 'En vente' && b.publie !== 'Oui').forEach(b => alertes.push([`Bien en vente non publié sur le site — ${LABEL.biens(b)}`, 'biens:' + b.id, '']));
  const relances = [...db.contacts.filter(c => c.relance && c.relance <= today() && !['Perdu', 'Client'].includes(c.statut)).map(c => [cName(c), 'contacts:' + c.id, c.relance]),
    ...db.prospects.filter(p => p.relance && p.relance <= today() && ['À appeler', 'Appelé — à rappeler'].includes(p.statut)).map(p => ['' + LABEL.prospects(p), 'prospects:' + p.id, p.relance])];
  const funnel = [['Propriétaires prospectés', db.prospects.length], ['Estimations', db.estimations.length], ['Mandats', db.mandats.length], ['Offres acceptées', db.offres.filter(o => o.statut === 'Acceptée').length], ['Actes signés', db.ventes.filter(x => x.statut === 'Acte signé').length]];
  const maxF = Math.max(1, ...funnel.map(f => f[1]));
  const srcCount = SOURCES.map(x => [x, db.contacts.filter(c => c.source === x && ['Vendeur', 'Acquéreur', 'Investisseur'].includes(c.type)).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]); const maxSrc = Math.max(1, ...srcCount.map(x => x[1]));
  const hello = new Date().getHours() < 18 ? 'Bonjour' : 'Bonsoir';
  const bar = (val, obj) => `<div class="bar" style="margin-top:6px"><i style="width:${Math.min(100, obj ? val / obj * 100 : 0)}%"></i></div>`;
  v.innerHTML = `<div class="page-head"><div><h1>${hello}${s.nom ? ' ' + esc(s.nom.split(' ')[0]) : ''} </h1><p>${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} · ${inbox().length ? `<a href="#inbox"><b>${inbox().length} nouvelle(s) demande(s) web</b></a>` : 'aucune nouvelle demande web'}</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-q="prospects">+ Propriétaire</button><button class="btn" data-q="estimations">+ Estimation</button><button class="btn" data-q="visites">+ Visite</button><button class="btn primary" data-q="offres">+ Offre</button></div></div>
  ${s.demo ? `<div class="panel" style="background:var(--amber-l);border-color:#f0d9a8;margin-bottom:18px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><span>Le CRM contient des <b>données de démonstration</b> (vos biens actuels + clients fictifs). « Vider la démo » supprime les clients fictifs et garde vos biens.</span><button class="btn" id="clear-demo">Vider la démo</button></div>` : ''}
  <div class="grid g4">
    <div class="panel kpi"><div class="lbl">Mandats actifs</div><div class="val">${mActifs.length}</div><div class="sub">${exclu} exclusif(s) · ${eur(portefeuilleHono)} d'honoraires en portefeuille</div></div>
    <div class="panel kpi"><div class="lbl">Mandats signés ce mois</div><div class="val">${mandatsMois} <small style="font-size:.9rem;color:var(--muted)">/ ${s.objectifMandats}</small></div>${bar(mandatsMois, s.objectifMandats)}<div class="sub">Estimations en cours : ${estimOuvertes.length} · transformation ${pct(tauxTransfo)}</div></div>
    <div class="panel kpi"><div class="lbl">Ventes en cours</div><div class="val">${dossiers.length}</div><div class="sub">${eur(comPrev)} de commissions à venir (HT)</div></div>
    <div class="panel kpi"><div class="lbl">Commissions ${y}</div><div class="val">${eur(comReal)}</div>${bar(comReal, s.objectifCA)}<div class="sub">objectif ${eur(s.objectifCA)} HT</div></div>
  </div>
  <div class="grid g3 mt">
    <div class="panel"><h2>À traiter</h2><ul class="list">${alertes.slice(0, 10).map(([t, o, c]) => `<li data-open="${o}" style="cursor:pointer"><span class="pill ${c}" style="min-width:8px;padding:4px"></span><div class="grow">${esc(t)}</div></li>`).join('') || '<li class="muted">Rien d\'urgent </li>'}</ul></div>
    <div class="panel"><h2>Agenda des 7 prochains jours</h2><ul class="list">${visitesJ.slice(0, 5).map(x => `<li data-open="visites:${x.id}" style="cursor:pointer"><div class="grow"><b>Visite — ${esc(LABEL.biens(byId('biens', x.bienId) || {}))}</b><br><small>${x.date === today() ? 'Aujourd\'hui' : fdate(x.date)} ${esc(x.heure || '')} · ${esc(cName(byId('contacts', x.acquereurId)))}</small></div></li>`).join('')}
      ${tasks.slice(0, 8).map(t => `<li><input type="checkbox" data-done="${t.id}"><div class="grow" data-open="taches:${t.id}" style="cursor:pointer"><b>${esc(t.titre)}</b><br><small class="${late(t.date) ? 'late' : ''}">${t.date === today() ? 'Aujourd\'hui' : fdate(t.date)} ${esc(t.heure || '')} · ${esc(t.type)}</small></div></li>`).join('') || (visitesJ.length ? '' : '<li class="muted">Rien de prévu.</li>')}</ul></div>
    <div class="panel"><h2>À relancer</h2><ul class="list">${relances.slice(0, 10).map(([n, o, d]) => `<li data-open="${o}" style="cursor:pointer"><div class="grow"><b>${esc(n)}</b><br><small class="late">prévu le ${fdate(d)}</small></div></li>`).join('') || '<li class="muted">Aucune relance en retard.</li>'}</ul></div>
  </div>
  <div class="grid g3 mt">
    <div class="panel"><h2>Portefeuille en vente</h2><ul class="list">${enVente.slice(0, 8).map(b => { const n = db.visites.filter(x => x.bienId === b.id && x.statut === 'Effectuée').length, d = b.datePublication ? daysBetween(b.datePublication, today()) : null; return `<li data-open="biens:${b.id}" style="cursor:pointer"><div class="grow"><b>${esc(LABEL.biens(b))}</b><br><small>${eur(b.prix)} · ${n} visite(s)${d !== null ? ' · en ligne depuis ' + d + ' j' : ''}</small></div>${pill(b.etape)}</li>`; }).join('') || '<li class="muted">Aucun bien en vente.</li>'}</ul></div>
    <div class="panel"><h2>Entonnoir commercial</h2><div class="bars">${funnel.map(([l, n]) => `<div class="r"><span>${l}</span><div class="bar"><i style="width:${n / maxF * 100}%"></i></div><b class="right">${n}</b></div>`).join('')}</div></div>
    <div class="panel"><h2>Origine des clients</h2><div class="bars">${srcCount.map(([x, n]) => `<div class="r"><span>${esc(x)}</span><div class="bar"><i style="width:${n / maxSrc * 100}%;background:var(--gold)"></i></div><b class="right">${n}</b></div>`).join('') || '<p class="muted">Pas encore de données.</p>'}</div></div>
  </div>
  <div class="panel mt"><h2>Commissions — 12 derniers mois</h2>${caChart()}</div>`;
  $$('[data-done]', v).forEach(cb => cb.onchange = () => { byId('taches', cb.dataset.done).fait = 'Fait'; save(); toast('Tâche terminée'); renderDashboard(v); });
  $$('[data-open]', v).forEach(x => x.onclick = () => { const [c, id] = x.dataset.open.split(':'); openForm(c, byId(c, id)); });
  $$('[data-q]', v).forEach(b => b.onclick = () => openForm(b.dataset.q));
  const cd = $('#clear-demo', v); if (cd) cd.onclick = () => { if (confirm('Supprimer toutes les données de démonstration ? Vos réglages sont conservés.')) { const st = db.settings; db = emptyDb(); db.settings = { ...st, demo: false }; save(); importSiteAnnonces(true).then(() => toast('Démo vidée : vos biens sont conservés')); } };
}
function caChart() {
  const months = []; const d0 = new Date(); d0.setDate(1);
  for (let i = 11; i >= 0; i--) { const d = new Date(d0.getFullYear(), d0.getMonth() - i, 1); months.push(d.toLocaleDateString('sv-SE').slice(0, 7)); }
  const real = months.map(m => db.ventes.filter(x => x.statut === 'Acte signé' && (venteDates(x).acte || '').startsWith(m)).reduce((a, x) => a + commission(x.honoraires), 0));
  const prev = months.map(m => db.ventes.filter(x => !['Acte signé', 'Annulée'].includes(x.statut) && (venteDates(x).acte || '').startsWith(m)).reduce((a, x) => a + commission(x.honoraires), 0));
  const max = Math.max(1, ...months.map((_, i) => real[i] + prev[i]));
  const total = real.reduce((a, b) => a + b, 0);
  return `<div style="display:flex;gap:6px;align-items:flex-end;height:150px;padding-top:10px">${months.map((m, i) => `<div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;height:100%" title="${m} — encaissé ${eur(real[i])} · prévu ${eur(prev[i])}">
    <div style="background:var(--gold);opacity:.6;height:${prev[i] / max * 100}%;border-radius:4px 4px 0 0"></div><div style="background:var(--sea);height:${real[i] / max * 100}%;${prev[i] ? '' : 'border-radius:4px 4px 0 0'}"></div></div>`).join('')}</div>
    <div style="display:flex;gap:6px;font-size:.72rem;color:var(--muted)">${months.map(m => `<span style="flex:1;text-align:center">${new Date(m + '-01').toLocaleDateString('fr-FR', { month: 'short' })}</span>`).join('')}</div>
    <p class="muted" style="margin:10px 0 0"><span style="color:var(--sea)">■</span> Commissions sur actes signés &nbsp; <span style="color:var(--gold)">■</span> Prévues (dossiers en cours) &nbsp;—&nbsp; Total signé : <b>${eur(total)}</b> HT</p>`;
}

/* ---------- Tunnel du site ----------
   Mesure d'audience anonyme du site (GET /api/stats : totaux par jour, sans cookie ni identifiant) :
   d'où viennent les visiteurs, où ils s'arrêtent, combien envoient une demande ; puis ce que deviennent
   dans le CRM les contacts arrivés par le site. */
const TUN_PERIODS = [[7, '7 jours'], [30, '30 jours'], [90, '3 mois'], [365, '12 mois']];
const TUN_PAGES = { accueil: 'Accueil', vendre: 'Vendre', estimation: 'Estimation', honoraires: 'Honoraires', acheter: 'Biens à vendre', annonce: 'Fiches des biens', carte: 'Carte des biens', investir: 'Investir', 'recherche-sur-mesure': 'Recherche sur mesure', secteurs: 'Secteurs', commune: 'Pages des communes', conseiller: 'Votre conseiller', contact: 'Contact et rendez-vous', faq: 'Questions fréquentes', guide: 'Guide d\'achat (anglais)', 'mentions-legales': 'Mentions légales', 404: 'Page introuvable', autre: 'Autres pages' };
const TUN_LEADS = [['rdv-estimation', 'Rendez-vous d\'estimation'], ['estimation', 'Estimation par e-mail ou rappel'], ['vendeur', 'Message vendeur'], ['rdv-visite', 'Visite d\'un bien'], ['rdv-visio', 'Visite en visio'], ['rdv-appel', 'Rendez-vous téléphonique'], ['alerte', 'Alerte e-mail'], ['recherche', 'Recherche sur mesure'], ['acheteur', 'Message acquéreur'], ['investisseur', 'Message investisseur'], ['autre', 'Autre demande']];
const TUN_WZ = { vendre: 'Je vends', acheter: 'J\'achète', investir: 'J\'investis' };
const nfr = n => Math.round(n || 0).toLocaleString('fr-FR');
const npl = (n, w, ws = w + 's') => `<span class="nw">${nfr(n)} ${n > 1 ? ws : w}</span>`;
const tunRate = (a, b) => b ? pct(a / b * 100) : '—';
function tunSum(days) {
  const t = { pv: 0, en: 0, v: {}, e: {}, lp: {}, rf: {}, f: {}, c: {}, dc: {} };
  for (const d of days) {
    t.pv += +d.pv || 0; t.en += +d.en || 0;
    for (const k of ['v', 'e', 'lp', 'rf', 'f', 'c', 'dc']) for (const [x, n] of Object.entries(d[k] || {})) t[k][x] = (t[k][x] || 0) + (+n || 0);
  }
  const f = t.f, sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  t.visits = sum(t.e);
  t.leads = Object.entries(f).filter(([k]) => k.startsWith('lead:')).reduce((a, [, n]) => a + n, 0);
  t.direct = (f.tel || 0) + (f.wa || 0) + (f.mail || 0);
  return t;
}
function tunDelta(cur, prev) {
  if (!prev) return cur ? '<span class="delta up">nouveau</span>' : '';
  const d = Math.round((cur - prev) / prev * 100);
  return d ? `<span class="delta ${d > 0 ? 'up' : 'down'}" title="Par rapport à la période précédente">${d > 0 ? '+' : '−'}${Math.abs(d)} %</span>` : '<span class="delta">=</span>';
}
/* barres horizontales d'une même couleur : étapes d'un parcours (taux de passage dans le libellé) ou classement */
function tunBars(rows, steps) {
  const max = Math.max(1, ...rows.map(r => r[1]));
  return `<div class="tbars">${rows.map(([l, n, sub], i) => `<div class="tb-r"><div class="tb-l"><span>${esc(l)}</span>${steps && i ? `<small>${tunRate(n, rows[i - 1][1])} de l'étape précédente</small>` : sub ? `<small>${esc(sub)}</small>` : ''}</div><div class="tb-b"><i style="width:${n ? Math.max(1.5, n / max * 100) : 0}%"></i></div><b class="tb-n">${nfr(n)}</b></div>`).join('')}</div>`;
}
/* évolution : colonnes par jour (7 et 30 jours), par semaine (3 mois) ou par mois (12 mois) */
function tunBuckets(days) {
  const n = days.length, out = [];
  if (n <= 31) days.forEach(d => out.push({ from: d.day, to: d.day, days: [d] }));
  else if (n <= 120) for (let i = 0; i < n; i += 7) { const g = days.slice(i, i + 7); out.push({ from: g[0].day, to: g[g.length - 1].day, days: g }); }
  else { const by = {}; days.forEach(d => (by[d.day.slice(0, 7)] ||= []).push(d)); Object.values(by).forEach(g => out.push({ from: g[0].day, to: g[g.length - 1].day, days: g, month: true })); }
  return out.map(b => { const t = tunSum(b.days); return { ...b, visits: t.visits, leads: t.leads }; });
}
const tunLabel = (b, short) => b.month ? new Date(b.from + 'T12:00').toLocaleDateString('fr-FR', { month: short ? 'short' : 'long', year: short ? undefined : 'numeric' })
  : b.from === b.to ? new Date(b.from + 'T12:00').toLocaleDateString('fr-FR', short ? { day: 'numeric', month: 'short' } : { weekday: 'long', day: 'numeric', month: 'long' })
  : `${short ? '' : 'semaine du '}${new Date(b.from + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;
function tunColumns(bk, key, title) {
  const max = Math.max(1, ...bk.map(b => b[key])), every = bk.length <= 14 ? 1 : Math.ceil(bk.length / 7);
  return `<div class="tch"><div class="tch-h"><b>${title}</b><small class="muted">max. ${nfr(max)}</small></div>
    <div class="tch-plot">${bk.map((b, i) => `<div class="tch-c" tabindex="0" data-i="${i}" aria-label="${esc(tunLabel(b))} : ${nfr(b.visits)} visite(s), ${nfr(b.leads)} demande(s)"><i style="height:${b[key] ? Math.max(2, b[key] / max * 100) : 0}%"></i></div>`).join('')}</div>
    <div class="tch-x">${bk.map((b, i) => `<span>${i % every === 0 || i === bk.length - 1 && bk.length <= 14 ? esc(tunLabel(b, true)) : ''}</span>`).join('')}</div></div>`;
}
/* ce que deviennent dans le CRM les contacts arrivés par le site sur la période */
function tunCrm(N) {
  const from = addDays(today(), -(N - 1)), cs = db.contacts.filter(c => c.source === 'Site web' && (c.created || '').slice(0, 10) >= from), ids = new Set(cs.map(c => c.id));
  const es = db.estimations.filter(e => ids.has(e.contactId)), ms = db.mandats.filter(m => ids.has(m.vendeurId)), vi = db.visites.filter(x => ids.has(x.acquereurId));
  const key = c => String((c && c.canal) || 'Non renseigné').replace(/\s*\(.*\)\s*$/, '');
  const by = {}; const add = (c, k) => { const o = by[key(c)] ||= { c: 0, e: 0, m: 0, v: 0 }; o[k]++; };
  cs.forEach(c => add(c, 'c')); es.forEach(e => add(byId('contacts', e.contactId), 'e')); ms.forEach(m => add(byId('contacts', m.vendeurId), 'm')); vi.forEach(x => add(byId('contacts', x.acquereurId), 'v'));
  const rows = Object.entries(by).sort((a, b) => b[1].m - a[1].m || b[1].c - a[1].c);
  return `<div class="panel mt"><h2>Ce que deviennent les contacts du site</h2><p class="muted" style="margin-top:-6px">Contacts créés dans le CRM avec la source « Site web » sur la période, et la suite de leur parcours.</p>
    ${cs.length ? `<div class="grid g2"><div>${tunBars([['Contacts venus du site', cs.length], ['Estimations', es.length], ['Mandats signés', ms.length]], true)}<p class="muted small-note">Côté acquéreurs : ${nfr(vi.length)} visite(s) organisée(s) pour ${nfr(cs.filter(c => ['Acquéreur', 'Investisseur'].includes(c.type)).length)} acquéreur(s) venus du site.</p></div>
      <div class="table-wrap"><table class="tun-t"><thead><tr><th>Arrivés via</th><th class="right">Contacts</th><th class="right">Estimations</th><th class="right">Mandats</th></tr></thead><tbody>${rows.map(([k, o]) => `<tr><td>${esc(k)}</td><td class="right">${o.c}</td><td class="right">${o.e}</td><td class="right"><b>${o.m}</b></td></tr>`).join('')}</tbody></table></div></div>`
      : '<p class="muted">Aucun contact créé depuis les demandes du site sur cette période. Les demandes se traitent dans « Demandes web » (bouton Traiter).</p>'}</div>`;
}
async function renderTunnel(v) {
  const st = viewState.tunnel ||= { days: 30 }, N = st.days, tok = st.tok = (st.tok || 0) + 1;
  const old = $('#tun-body', v);
  if (old) old.style.opacity = '.45'; // nouvelle période : l'affichage précédent reste visible pendant le chargement
  else v.innerHTML = `<div class="page-head"><div><h1>${NAV.find(x => x[0] === 'tunnel')[1]} Tunnel du site</h1><p>D'où viennent vos visiteurs, où ils s'arrêtent, et combien deviennent des clients.</p></div>
      <div class="seg" id="tun-p" role="group" aria-label="Période">${TUN_PERIODS.map(([d, l]) => `<button data-d="${d}" aria-pressed="${d === N}" class="${d === N ? 'on' : ''}">${l}</button>`).join('')}</div></div><div id="tun-body"><div class="panel muted">Chargement…</div></div>`;
  $$('#tun-p button', v).forEach(b => { b.classList.toggle('on', +b.dataset.d === N); b.setAttribute('aria-pressed', String(+b.dataset.d === N)); b.onclick = () => { st.days = +b.dataset.d; renderTunnel(v); }; });
  let data = null;
  if (MODE === 'server') { try { const r = await fetch('/api/stats?days=' + 2 * N, { cache: 'no-store' }); if (r.status === 401) return sessionExpired(); if (r.ok) data = await r.json(); } catch (_) {} }
  if (tok !== st.tok || current !== 'tunnel') return;
  const body = $('#tun-body', v); if (!body) return;
  body.style.opacity = '';
  let self = true; try { self = localStorage.getItem('io_nostat') !== '0'; } catch (_) {}
  const note = `<div class="panel mt tun-note"><label class="tun-sw"><input type="checkbox" id="tun-self" ${self ? 'checked' : ''}> Ne pas compter mes propres visites du site sur cet appareil</label>
    <p class="muted">Mesure anonyme et sans cookie : aucune adresse IP ni aucun identifiant n'est enregistré, seuls des totaux par jour sont conservés (25 mois). Les robots ne sont pas comptés. Une « visite » commence quand quelqu'un arrive sur le site depuis l'extérieur ; les chiffres restent indicatifs (un même visiteur qui revient le lendemain compte deux fois, certains bloqueurs empêchent la mesure).</p></div>`;
  const bindNote = () => { const cb = $('#tun-self', body); if (cb) cb.onchange = () => { try { localStorage.setItem('io_nostat', cb.checked ? '1' : '0'); } catch (_) {} toast(cb.checked ? 'Vos visites ne sont pas comptées' : 'Vos visites sont comptées'); }; };
  if (!data || !Array.isArray(data.days)) {
    body.innerHTML = `<div class="panel" style="background:var(--blue-l);border-color:#c9dcf0"><b>Statistiques du site indisponibles ici.</b> Elles s'affichent quand le CRM est connecté au site en ligne : sur Netlify (une fois le mot de passe ADMIN_PASSWORD défini), avec l'extension WordPress ou avec le serveur (node server.js). Les compteurs démarrent dès la mise en ligne.</div>${tunCrm(N)}${note}`;
    return bindNote();
  }
  const all = data.days, cur = tunSum(all.slice(-N)), prev = tunSum(all.slice(0, Math.max(0, all.length - N))), f = cur.f, F = k => f[k] || 0;
  const kpi = (lbl, val, d, sub) => `<div class="panel kpi"><div class="lbl">${lbl}</div><div class="val">${val}${d}</div><div class="sub">${sub}</div></div>`;
  const rate = cur.visits ? cur.leads / cur.visits * 100 : 0, prate = prev.visits ? prev.leads / prev.visits * 100 : 0;
  const seller = [['Visites du site', cur.visits], ['Affichages de la page Estimation', cur.v.estimation || 0], ['Estimations commencées', F('est_start')], ['Fourchettes de prix affichées', F('est_result')], ['Demandes de vendeurs', F('seg:v')], ['dont rendez-vous d\'estimation', F('lead:rdv-estimation')]];
  const buyer = [['Visites du site', cur.visits], ['Fiches de biens consultées', cur.v.annonce || 0], ['Biens ajoutés aux favoris', F('fav')], ['Demandes d\'acquéreurs', F('seg:a')], ['dont visites réservées', F('lead:rdv-visite') + F('lead:rdv-visio')]];
  /* à retenir : le plus gros décrochage côté vendeurs, la meilleure source, la part de l'anglais */
  const tips = [];
  const drop = seller.slice(2).map((r, i) => [seller[i + 1], r]).filter(([a]) => a[1] >= 10).map(([a, b]) => [a[0], b[0], b[1] / a[1]]).sort((x, y) => x[2] - y[2])[0];
  if (drop) tips.push(`Plus gros décrochage côté vendeurs : de « ${drop[0]} » à « ${drop[1]} » (${pct(drop[2] * 100)} seulement passent l'étape).`);
  const best = Object.keys(cur.e).filter(s => cur.e[s] >= 10).map(s => [s, (cur.c[s] || 0) / cur.e[s]]).sort((a, b) => b[1] - a[1])[0];
  if (best && best[1] > 0) tips.push(`Source qui convertit le mieux : ${best[0]}, ${pct(best[1] * 100)} des visites se terminent par une demande.`);
  if (cur.pv >= 20 && cur.en) tips.push(`${pct(cur.en / cur.pv * 100)} des pages vues le sont en anglais (clientèle britannique).`);
  if (F('nudge_show') >= 10) tips.push(`L'invitation discrète (estimation ou alerte) a été vue ${nfr(F('nudge_show'))} fois et cliquée dans ${tunRate(F('nudge_click:vendre') + F('nudge_click:acheter'), F('nudge_show:vendre') + F('nudge_show:acheter'))} des cas.`);
  const srcs = [...new Set([...Object.keys(cur.e), ...Object.keys(cur.c), ...Object.keys(cur.dc)])].map(s => [s, cur.e[s] || 0, cur.c[s] || 0, cur.dc[s] || 0]).sort((a, b) => b[1] - a[1] || b[2] - a[2]);
  const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
  const types = TUN_LEADS.map(([k, l]) => [l, F('lead:' + k)]).filter(x => x[1]);
  const wz = Object.keys(TUN_WZ).map(k => [TUN_WZ[k], F('wz_start:' + k), F('wz_done:' + k)]).filter(x => x[1]);
  const nud = [['Invitation « Estimer mon bien »', F('nudge_show:vendre'), F('nudge_click:vendre')], ['Invitation « Créer une alerte »', F('nudge_show:acheter'), F('nudge_click:acheter')]].filter(x => x[1]);
  const bk = tunBuckets(all.slice(-N));
  body.innerHTML = `<div class="grid g4">
      ${kpi('Visites', nfr(cur.visits), tunDelta(cur.visits, prev.visits), `${npl(cur.pv, 'page vue', 'pages vues')}`)}
      ${kpi('Demandes reçues', nfr(cur.leads), tunDelta(cur.leads, prev.leads), `${npl(F('seg:v'), 'vendeur')} · ${npl(F('seg:a'), 'acquéreur')}`)}
      ${kpi('Taux de demande', cur.visits ? pct(rate) : '—', prev.visits && cur.visits ? `<span class="delta ${rate >= prate ? 'up' : 'down'}" title="Par rapport à la période précédente">${rate >= prate ? '+' : '−'}${Math.abs(rate - prate).toFixed(1).replace('.', ',')} pt</span>` : '', 'part des visites qui envoient une demande')}
      ${kpi('Appels, WhatsApp, e-mails', nfr(cur.direct), tunDelta(cur.direct, prev.direct), `${npl(F('tel'), 'appel')} · <span class="nw">${nfr(F('wa'))} WhatsApp</span> · ${npl(F('mail'), 'e-mail')}`)}
    </div>
    ${tips.length ? `<div class="panel mt tun-tips"><h2>À retenir</h2><ul>${tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}
    <div class="grid g2 mt">
      <div class="panel"><h2>Parcours vendeur</h2>${tunBars(seller, true)}</div>
      <div class="panel"><h2>Parcours acquéreur</h2>${tunBars(buyer, true)}</div>
    </div>
    <div class="panel mt tun-ev"><h2>Évolution</h2>${tunColumns(bk, 'visits', 'Visites')}${tunColumns(bk, 'leads', 'Demandes reçues')}<div class="tch-tip" role="tooltip" hidden></div>
      <details class="tun-det"><summary>Voir les chiffres</summary><div class="table-wrap"><table class="tun-t"><thead><tr><th>Période</th><th class="right">Visites</th><th class="right">Demandes</th></tr></thead><tbody>${bk.map(b => `<tr><td>${esc(tunLabel(b))}</td><td class="right">${nfr(b.visits)}</td><td class="right">${nfr(b.leads)}</td></tr>`).join('')}</tbody></table></div></details></div>
    <div class="panel mt"><h2>D'où viennent les visiteurs</h2>
      ${srcs.length ? `<div class="table-wrap"><table class="tun-t"><thead><tr><th>Source</th><th class="right">Visites</th><th class="right">Demandes</th><th class="right">Appels, WhatsApp, e-mails</th><th class="right">Taux de demande</th></tr></thead><tbody>
      ${srcs.map(([s, e, c, dc]) => `<tr><td>${esc(s)}</td><td class="right">${nfr(e)}</td><td class="right">${nfr(c)}</td><td class="right">${nfr(dc)}</td><td class="right">${tunRate(c, e)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Pas encore de visites sur cette période.</p>'}
      ${Object.keys(cur.rf).length ? `<p class="muted small-note">Autres sites qui vous envoient des visiteurs : ${top(cur.rf, 8).map(([h, n]) => `${esc(h)} (${n})`).join(', ')}.</p>` : ''}</div>
    <div class="grid g2 mt">
      <div class="panel"><h2>Pages d'arrivée</h2>${Object.keys(cur.lp).length ? tunBars(top(cur.lp, 8).map(([p, n]) => [p, n])) : '<p class="muted">Pas encore de données.</p>'}</div>
      <div class="panel"><h2>Pages vues par rubrique</h2>${Object.keys(cur.v).length ? tunBars(top(cur.v, 10).map(([g, n]) => [TUN_PAGES[g] || g, n])) : '<p class="muted">Pas encore de données.</p>'}</div>
    </div>
    <div class="grid g2 mt">
      <div class="panel"><h2>Demandes par type</h2>${types.length ? tunBars(types) : '<p class="muted">Aucune demande sur cette période.</p>'}</div>
      <div class="panel"><h2>Parcours guidés et invitations</h2>${wz.length || nud.length ? `<div class="table-wrap"><table class="tun-t"><thead><tr><th></th><th class="right">Ouverts</th><th class="right">Terminés</th><th class="right">Taux</th></tr></thead><tbody>
        ${wz.map(([l, a, b]) => `<tr><td>Parcours « ${esc(l)} »</td><td class="right">${nfr(a)}</td><td class="right">${nfr(b)}</td><td class="right">${tunRate(b, a)}</td></tr>`).join('')}
        ${nud.map(([l, a, b]) => `<tr><td>${esc(l)}</td><td class="right">${nfr(a)} vues</td><td class="right">${nfr(b)} clics</td><td class="right">${tunRate(b, a)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Pas encore de données.</p>'}</div>
    </div>
    ${tunCrm(N)}${note}`;
  bindNote();
  /* infobulle des colonnes (souris et clavier) */
  const tip = $('.tch-tip', body), panel = tip.parentElement;
  const showTip = el => { const b = bk[+el.dataset.i]; tip.innerHTML = `<b>${nfr(b.visits)}</b> visite(s)<br><b>${nfr(b.leads)}</b> demande(s)<br><small>${esc(tunLabel(b))}</small>`; tip.hidden = false;
    const r = el.getBoundingClientRect(), p = panel.getBoundingClientRect(); tip.style.left = Math.min(p.width - tip.offsetWidth - 8, Math.max(8, r.left - p.left + r.width / 2 - tip.offsetWidth / 2)) + 'px'; tip.style.top = (r.top - p.top - tip.offsetHeight - 8) + 'px'; $$('.tch-c', body).forEach(c => c.classList.toggle('hov', +c.dataset.i === +el.dataset.i)); };
  const hideTip = () => { tip.hidden = true; $$('.tch-c.hov', body).forEach(c => c.classList.remove('hov')); };
  $$('.tch-c', body).forEach(c => { c.addEventListener('pointerenter', () => showTip(c)); c.addEventListener('focus', () => showTip(c)); c.addEventListener('pointerleave', hideTip); c.addEventListener('blur', hideTip); });
}

/* ---------- Demandes web ---------- */
function inbox() { if (MODE === 'server') return serverInbox; try { return JSON.parse(localStorage.getItem('cci_inbox') || '[]'); } catch (_) { return []; } }
async function removeInbox(i) {
  const all = inbox(), l = all[i];
  if (MODE === 'server') { await fetch('/api/inbox/' + encodeURIComponent(l.id), { method: 'DELETE' }); serverInbox = serverInbox.filter(x => x !== l); }
  else { all.splice(i, 1); localStorage.setItem('cci_inbox', JSON.stringify(all)); }
  updateCounts();
}
const leadKind = l => l.demande === 'estimation-email' ? 'Estimation par e-mail' : l.demande === 'rappel' ? 'Rappel demandé' : l.demande === 'recherche' ? 'Recherche sur mesure' : l.kind === 'rdv' ? ({ estimation: 'RDV estimation', visite: 'RDV visite', visio: 'RDV visio', appel: 'RDV appel' }[l.rdv_type] || 'Rendez-vous') : l.kind === 'alerte' ? 'Alerte e-mail' : l.type === 'vendeur' ? (/estimation/i.test(l.message || '') ? 'Estimation en ligne' : 'Vendeur') : l.annonce_id || l.annonce_ref ? (/visite/i.test(l.message || '') ? 'Demande de visite' : 'Question sur un bien') : l.type === 'investisseur' ? 'Investisseur' : /alerte/i.test(l.message || '') ? 'Alerte e-mail' : 'Acquéreur';
async function renderInbox(v) {
  await refreshInbox();
  const list = inbox();
  v.innerHTML = `<div class="page-head"><div><h1>Demandes web</h1><p>Formulaires du site : un clic crée le contact et la suite logique (estimation, visite ou recherche) avec une tâche de rappel.</p></div>
    <button class="btn" id="manual">Saisir une demande reçue autrement</button></div>
    ${MODE === 'server' ? '' : `<div class="panel" style="margin-bottom:18px;background:var(--blue-l);border-color:#c9dcf0"><b>Mode local :</b> seules les demandes envoyées depuis ce navigateur apparaissent ici. Les autres arrivent par e-mail (Netlify Forms). Lancez le CRM avec le serveur (<code>node server.js</code>, voir README) pour tout recevoir en direct.</div>`}
    ${list.length ? `<div class="table-wrap"><table><thead><tr><th>Reçu le</th><th>Nature</th><th>Nom</th><th>Coordonnées</th><th>Détail</th><th></th></tr></thead><tbody>
    ${list.map((l, i) => `<tr><td>${new Date(l.recu).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</td><td>${pill(leadKind(l))}${l.langue === 'en' ? ' <span class="pill blue" title="Demande envoyée depuis le site anglais">EN</span>' : ''}</td><td><b>${esc(l.prenom)} ${esc(l.nom)}</b></td><td>${esc(l.email)}<br>${telLink(l.telephone)}</td>
    <td>${l.annonce_ref ? `<span class="pill blue">Bien ${esc(l.annonce_ref)}</span><br>` : ''}${l.budget ? esc(l.budget) + ' · ' : ''}${esc([l.type_bien, l.commune_bien, l.surface && l.surface + ' m²', l.secteurs].filter(Boolean).join(' · '))}<br><small class="muted">${esc(l.message || '')}</small>${l.canal || l.page ? `<br><small class="muted">Arrivé via <b>${esc(l.canal || 'inconnu')}</b>${l.page ? ' · envoyé depuis ' + esc(l.page) : ''}</small>` : ''}</td>
    <td class="right" style="white-space:nowrap"><button class="btn sm primary" data-imp="${i}">Traiter</button> <button class="btn sm danger" data-rm="${i}">✕</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="panel empty">Aucune nouvelle demande.</div>'}`;
  $$('[data-imp]', v).forEach(b => b.onclick = async () => {
    const all = inbox(), l = all[+b.dataset.imp], kind = leadKind(l), now = new Date().toISOString();
    const type = l.type === 'vendeur' ? 'Vendeur' : l.type === 'investisseur' ? 'Investisseur' : 'Acquéreur';
    const bien = (l.annonce_id && byId('biens', l.annonce_id)) || (l.annonce_ref && db.biens.find(x => x.ref === l.annonce_ref));
    let c = db.contacts.find(x => (l.email && x.email === l.email) || (l.telephone && x.telephone && x.telephone.replace(/\D/g, '') === String(l.telephone).replace(/\D/g, '')));
    if (c && !confirm(`${cName(c)} existe déjà avec ces coordonnées. Rattacher la demande à sa fiche (OK) ou créer un nouveau contact (Annuler) ?`)) c = null;
    if (c && l.langue === 'en' && c.langue !== 'Anglais') c.langue = 'Anglais';
    if (c && !c.canal && l.canal) c.canal = l.canal;
    if (!c) { c = { id: uid(), created: now, type, statut: 'Nouveau', source: 'Site web', prenom: l.prenom, nom: l.nom, email: l.email, telephone: l.telephone, rgpd: 'Oui', langue: l.langue === 'en' ? 'Anglais' : 'Français', projet: type === 'Investisseur' ? 'Investissement locatif' : type === 'Acquéreur' ? 'Résidence principale' : '', budget: num(String(l.budget || '').replace(/\s/g, '')) || '' }; db.contacts.push(c); }
    if (!c.canal && l.canal) c.canal = l.canal;
    c.relance = today(); log(c.id, 'Note', `Demande web (${kind}) : ${l.message || ''}`); webOrigin(c, l);
    let next = null;
    if (type === 'Vendeur') { const e = { id: uid(), created: now, ...ENT.estimations.defaults(), contactId: c.id, type: l.type_bien || 'Maison', commune: l.commune_bien || '', surface: l.surface || '', titre: `${l.type_bien || 'Bien'} — ${l.commune_bien || ''} (${cName(c)})`, notes: l.message || '' };
      const m = /Fourchette indicative affichée : ([^.]+)/.exec(l.message || ''); if (m) e.notes += '\nFourchette vue en ligne : ' + m[1];
      db.estimations.push(e); next = ['estimations', e]; }
    else if (bien) { const dm = /créneau souhaité : (.+)$/.exec(l.message || ''); const vi = { id: uid(), created: now, ...ENT.visites.defaults(), bienId: bien.id, acquereurId: c.id, date: addDays(today(), 1), retour: dm ? 'Créneau demandé en ligne : ' + dm[1] : '' }; db.visites.push(vi); next = ['visites', vi]; }
    else if (!/alerte/i.test(l.message || '')) { const r = { id: uid(), created: now, ...ENT.recherches.defaults(), contactId: c.id, titre: 'Recherche ' + cName(c), typeBien: TYPES_BIEN.includes(l.type_bien) ? l.type_bien : 'Indifférent', budgetMax: num(String(l.budget || '').replace(/\s/g, '')) || '', secteurs: l.secteurs || '', criteres: l.message || '', projet: type === 'Investisseur' ? 'Investissement locatif' : 'Résidence principale' }; db.recherches.push(r); next = ['recherches', r]; }
    const tache = l.demande === 'estimation-email' ? { titre: `Envoyer l'estimation affinée par e-mail à ${cName(c)}${l.email ? ' (' + l.email + ')' : ''}`, type: 'Estimation', notes: 'Promis sur le site : sous 24 h (jours ouvrés). Proposer ensuite la visite d\'estimation.' }
      : l.demande === 'rappel' ? { titre: `Rappeler ${cName(c)}${l.creneau ? ' (créneau : ' + String(l.creneau).toLowerCase() + ')' : ''}`, type: 'Appel', notes: 'Rappel demandé depuis le résultat de l\'estimation en ligne (promis sous 24 h).' }
      : { titre: `Rappeler ${cName(c)} — ${kind}`, type: 'Appel' };
    db.taches.push({ id: uid(), created: now, ...tache, fait: 'À faire', date: today(), contactId: c.id, bienId: bien?.id });
    await removeInbox(+b.dataset.imp); save(); toast('Contact + ' + (next ? ENT[next[0]].one : 'tâche') + ' créés'); renderInbox(v);
    if (next) openForm(next[0], next[1]);
  });
  $$('[data-rm]', v).forEach(b => b.onclick = async () => { if (!confirm('Supprimer cette demande ?')) return; await removeInbox(+b.dataset.rm); renderInbox(v); });
  $('#manual', v).onclick = () => openForm('contacts', null, { source: 'Site web' });
}
/* ---------- Rendez-vous et alertes pris sur le site ----------
   Ajoutés automatiquement à l'agenda (tâche + estimation ou visite) et aux acquéreurs (recherche active),
   une seule fois grâce à l'identifiant de la demande (webId). */
const RDV_LABEL = { estimation: 'Estimation', visite: 'Visite', visio: 'Visite en visio', appel: 'Appel' };
const endTime = (h, d) => { const [a, b] = String(h || '').split(':').map(Number); if (Number.isNaN(a) || !num(d)) return ''; const t = a * 60 + (b || 0) + num(d); return String(Math.floor(t / 60) % 24).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
function findContact(l) {
  const tel = String(l.telephone || '').replace(/\D/g, ''), em = String(l.email || '').toLowerCase();
  return db.contacts.find(x => (em && (x.email || '').toLowerCase() === em) || (tel.length >= 9 && x.telephone && x.telephone.replace(/\D/g, '').slice(-9) === tel.slice(-9)));
}
/* origine de la visite (Google, Facebook…) et page d'envoi, notées dans l'historique du contact */
function webOrigin(c, l) { if (c && (l.canal || l.page)) log(c.id, 'Note', `Arrivé sur le site via ${l.canal || 'origine inconnue'}${l.page ? ' (demande envoyée depuis ' + l.page + ')' : ''}`); }
function contactFor(l, type) {
  let c = findContact(l);
  if (!c) { c = { id: uid(), created: new Date().toISOString(), type, statut: 'Nouveau', source: 'Site web', canal: l.canal || '', prenom: l.prenom || '', nom: l.nom || '', email: l.email || '', telephone: l.telephone || '', adresse: l.adresse || '', rgpd: 'Oui', langue: l.langue === 'en' ? 'Anglais' : 'Français',
    projet: type === 'Investisseur' ? 'Investissement locatif' : type === 'Acquéreur' ? 'Résidence principale' : '', budget: num(String(l.budget || '').replace(/\s/g, '')) || '' }; db.contacts.push(c); }
  else { ['prenom', 'nom', 'email', 'telephone', 'adresse', 'canal'].forEach(k => { if (!c[k] && l[k]) c[k] = l[k]; }); if (l.langue === 'en') c.langue = 'Anglais'; }
  webOrigin(c, l);
  return c;
}
function importRdv(l) {
  if (db.taches.some(t => t.webId === l.id)) return false;
  const now = new Date().toISOString(), kind = l.rdv_type;
  const type = kind === 'estimation' || l.type === 'vendeur' ? 'Vendeur' : l.type === 'investisseur' ? 'Investisseur' : 'Acquéreur';
  const c = contactFor(l, type); if (!['Client', 'En cours'].includes(c.statut)) c.statut = 'RDV fixé';
  const bien = (l.annonce_id && byId('biens', l.annonce_id)) || (l.annonce_ref && db.biens.find(x => x.ref === l.annonce_ref)) || null;
  const en = l.langue === 'en', t = { id: uid(), created: now, webId: l.id, fait: 'À faire', date: l.rdv_date, heure: l.rdv_heure, duree: num(l.rdv_duree) || { estimation: 60, visite: 45, visio: 30, appel: 30 }[kind] || 45, contactId: c.id,
    notes: (en ? 'Contact anglophone (réservé sur le site anglais) : échanger en anglais.\n' : '') + (l.message || '') };
  if (kind === 'estimation') {
    const e = { id: uid(), created: now, ...ENT.estimations.defaults(), statut: 'RDV fixé', webId: l.id, contactId: c.id, dateRdv: l.rdv_date, heure: l.rdv_heure, adresse: l.adresse || '',
      type: TYPES_BIEN.includes(l.type_bien) ? l.type_bien : 'Maison', commune: l.commune_bien || ENT.estimations.defaults().commune, surface: l.surface || '',
      titre: `${l.type_bien || 'Bien'} — ${l.commune_bien || l.adresse || 'adresse à préciser'} (${cName(c)})`, notes: (l.message || '') + (l.estimation_basse ? `\nFourchette vue en ligne : ${eur(l.estimation_basse)} – ${eur(l.estimation_haute)}` : '') };
    db.estimations.push(e);
    Object.assign(t, { titre: `Estimation — ${cName(c)}`, type: 'Estimation', estimationId: e.id, lieu: [l.adresse, l.commune_bien].filter(Boolean).join(', ') });
  } else if (kind === 'visite' || kind === 'visio') {
    const vis = kind === 'visio';
    db.visites.push({ id: uid(), created: now, ...ENT.visites.defaults(), webId: l.id, statut: 'Planifiée', bienId: bien ? bien.id : '', acquereurId: c.id, date: l.rdv_date, heure: l.rdv_heure,
      ...(vis ? { type: 'Visite virtuelle', duree: t.duree, retour: 'Visite en visio réservée sur le site (appel vidéo WhatsApp).' } : {}) });
    Object.assign(t, { titre: `${vis ? 'Visite en visio' : 'Visite'} — ${bien ? LABEL.biens(bien) : 'bien ' + (l.annonce_ref || '')} — ${cName(c)}`, type: 'Visite', bienId: bien ? bien.id : '',
      lieu: vis ? 'Visio (WhatsApp vidéo)' + (l.telephone ? ' · ' + l.telephone : '') : bien ? [bien.adresse, bien.commune].filter(Boolean).join(', ') : '' });
  } else Object.assign(t, { titre: `Appel — ${cName(c)}`, type: 'Appel', lieu: l.telephone ? 'Tél. ' + l.telephone : '' });
  if (en) t.titre += ' (EN)';
  db.taches.push(t);
  log(c.id, 'RDV', `Rendez-vous réservé sur le site${en ? ' anglais' : ''} : ${RDV_LABEL[kind] || 'RDV'} le ${fdate(l.rdv_date)} à ${String(l.rdv_heure).replace(':', 'h')}${bien ? ' — ' + LABEL.biens(bien) : ''}`);
  return true;
}
const ALERT_TAGS = { jardin: 'Jardin ou extérieur', garage: 'Garage ou stationnement', mer: 'Proche de la mer', pp: 'Plain-pied', invest: 'Potentiel locatif', '3ch': '3 chambres et plus' };
function importAlerte(l) {
  if (db.recherches.some(r => r.webId === l.id)) return false;
  let k = {}; try { k = JSON.parse(l.criteres || '{}') || {}; } catch (_) {}
  const now = new Date().toISOString(), c = contactFor(l, l.type === 'investisseur' ? 'Investisseur' : 'Acquéreur');
  const communes = Array.isArray(k.communes) && k.communes.length ? k.communes : String(l.secteurs || '').split(/[,;]/).map(x => x.trim()).filter(Boolean);
  const typ = k.type || l.type_bien, zones = Array.isArray(k.zones) ? k.zones : [];
  const r = { id: uid(), created: now, ...ENT.recherches.defaults(), webId: l.id, alerte: 'Oui', contactId: c.id, titre: `Alerte e-mail — ${cName(c) !== '(sans nom)' ? cName(c) : l.email}`,
    typeBien: TYPES_BIEN.includes(typ) ? typ : 'Indifférent', budgetMin: num(k.budgetMin) || '', budgetMax: num(k.budgetMax) || num(l.budget) || '', surfaceMin: num(k.surfaceMin) || '', piecesMin: num(k.piecesMin) || '',
    secteurs: communes.join(', '), criteres: [zones.length && zones.join(', ') !== communes.join(', ') ? 'Secteur choisi sur le site : ' + zones.join(', ') : '', k.chambresMin ? k.chambresMin + ' chambres minimum' : '', ...(k.tags || []).map(t => ALERT_TAGS[t] || t), k.texte ? `Recherche saisie : « ${k.texte} »` : ''].filter(Boolean).join('\n'),
    notes: (l.message || '') + (l.annonce_id ? `\nCréée depuis l'annonce ${l.annonce_ref || l.annonce_id}.` : '') };
  db.recherches.push(r);
  const n = db.biens.filter(b => matches(r, b)).length;
  db.taches.push({ id: uid(), created: now, webId: l.id, titre: `Envoyer une sélection à ${cName(c) !== '(sans nom)' ? cName(c) : l.email}${n ? ` (${n} bien${n > 1 ? 's' : ''} compatible${n > 1 ? 's' : ''})` : ''}`, type: 'Relance', fait: 'À faire', date: today(), contactId: c.id, rechercheId: r.id });
  log(c.id, 'Note', 'Alerte e-mail créée sur le site : ' + (l.message || ''));
  return true;
}
let autoBusy = false;
async function flushServer() { clearTimeout(saveTimer); for (let i = 0; i < 40; i++) { if (!saving) { await pushServer(); if (!dirty) return true; } await new Promise(r => setTimeout(r, 300)); } return false; }
async function autoInbox() {
  if (autoBusy || !db) return 0; autoBusy = true;
  try {
    const all = inbox(), done = []; let n = 0;
    for (const l of all) {
      if (l.kind === 'rdv' && l.rdv_date && l.rdv_heure) { if (importRdv(l)) n++; done.push(l); }
      else if (l.kind === 'alerte' && (l.email || l.telephone)) { if (importAlerte(l)) n++; done.push(l); }
    }
    if (!done.length) return 0;
    if (MODE === 'server') {
      dirty = true; if (!(await flushServer())) return 0; // pas encore enregistré : nouvel essai au prochain rafraîchissement, sans doublon
      for (const l of done) { try { await fetch('/api/inbox/' + encodeURIComponent(l.id), { method: 'DELETE' }); } catch (_) {} }
      serverInbox = serverInbox.filter(x => !done.includes(x));
    } else { save(); const ids = new Set(done.map(x => x.id)); localStorage.setItem('cci_inbox', JSON.stringify(inbox().filter(x => !ids.has(x.id)))); }
    updateCounts();
    if (n) { toast(n > 1 ? `${n} demandes du site ajoutées à l'agenda et aux acquéreurs` : 'Nouvelle demande du site ajoutée à l\'agenda'); if (['dashboard', 'taches', 'recherches', 'inbox'].includes(current) && $('#modal').hidden) route(); }
    return n;
  } finally { autoBusy = false; }
}
/* ---------- Réglages ---------- */
const DISPO_JOURS = [[1, 'Lundi'], [2, 'Mardi'], [3, 'Mercredi'], [4, 'Jeudi'], [5, 'Vendredi'], [6, 'Samedi'], [0, 'Dimanche']];
const DISPO_TYPES = [['estimation', 'Estimation à domicile'], ['visite', 'Visite d\'un bien'], ['visio', 'Visite en visio (acquéreurs à distance)'], ['appel', 'Appel ou visio']];
function renderSettings(v) {
  const s = db.settings;
  const F = [['societe', 'Nom commercial'], ['nom', 'Votre nom'], ['statut', 'Statut'], ['rsac', 'RSAC'], ['reseau', 'Réseau (mandant)'], ['adresse', 'Adresse'], ['tel', 'Téléphone'], ['email', 'E-mail'], ['siret', 'SIRET'], ['carteT', 'Carte professionnelle du réseau n°'], ['garantie', 'Garantie financière (réseau)'], ['rcp', 'Assurance RCP']];
  const H = [['pctHono', 'Honoraires par défaut (% du prix FAI)'], ['minHono', 'Honoraires minimum (€ TTC)'], ['tauxReversion', 'Part des honoraires HT reversée par le réseau (%)'], ['tvaAgent', 'Votre TVA sur commissions (%) — 0 si franchise'], ['dureeMandat', 'Durée de mandat par défaut (mois)'], ['crJours', 'Compte-rendu vendeur tous les … jours'], ['objectifMandats', 'Objectif mandats / mois'], ['objectifCA', 'Objectif commissions / an (€ HT)']];
  v.innerHTML = `<div class="page-head"><div><h1>Réglages</h1><p>Identité, barème, sécurité et sauvegardes</p></div></div>
  <div class="grid g2" style="align-items:start">
    <div class="panel"><h2>Identité (apparaît sur les documents)</h2><form class="form" id="sf">${F.map(([k, l]) => `<label>${l}<input name="${k}" value="${esc(s[k])}"></label>`).join('')}</form>
    <h2 class="mt">Honoraires, commissions et objectifs</h2><p class="muted small">Vérifiez la part de reversion et le barème avec votre contrat réseau : les valeurs par défaut sont des exemples.</p><form class="form" id="hf">${H.map(([k, l]) => `<label>${l}<input type="number" step="any" name="${k}" value="${esc(s[k])}"></label>`).join('')}</form>
    <div class="form-actions"><span></span><button class="btn primary" id="s-save">Enregistrer</button></div></div>
    <div>
      <div class="panel" style="margin-bottom:18px" id="dispo"><h2>Rendez-vous en ligne</h2>
        <p class="muted">Sur le site, vos visiteurs réservent un créneau libre de votre agenda : le rendez-vous arrive directement dans l'Agenda, avec la fiche contact. Les tâches avec une heure, les visites planifiées et les estimations bloquent les créneaux. Pour vous rendre indisponible, créez une tâche « Indisponible » (sans heure : toute la journée).</p>
        <form class="form" id="dfm">
          <label class="chk"><input type="checkbox" name="actif" ${s.dispo.actif !== false ? 'checked' : ''}> Prise de rendez-vous en ligne activée</label>
          <label class="chk"><input type="checkbox" name="feries" ${s.dispo.feries !== false ? 'checked' : ''}> Fermé les jours fériés</label>
          <p class="sub">Horaires d'ouverture</p>
          ${DISPO_JOURS.map(([n, l]) => `<label>${l}<input name="j${n}" value="${esc((s.dispo.jours[n] || []).map(x => x.join('-')).join(', '))}" placeholder="Fermé"></label>`).join('')}
          <p class="muted small" style="align-self:end;margin:0 0 10px">Format 09:00-12:00, 14:00-19:00. Vide = fermé.</p>
          <p class="sub">Rendez-vous proposés</p>
          <div class="dtypes">${DISPO_TYPES.map(([k, l]) => `<div class="dt"><b>${l}</b><label class="chk"><input type="checkbox" name="ac_${k}" ${s.dispo.types[k].actif !== false ? 'checked' : ''}> Proposé sur le site</label><label class="dur">Durée <input type="number" min="15" step="5" name="du_${k}" value="${esc(s.dispo.types[k].duree)}" aria-label="Durée en minutes : ${l}"> min</label></div>`).join('')}</div>
          <p class="sub">Règles de réservation</p>
          <label>Délai minimum avant un rendez-vous (heures)<input type="number" min="0" name="delaiMin" value="${esc(s.dispo.delaiMin)}"></label>
          <label>Réservable jusqu'à (jours)<input type="number" min="1" max="90" name="horizon" value="${esc(s.dispo.horizon)}"></label>
          <label>Un créneau toutes les (minutes)<input type="number" min="10" step="5" name="pas" value="${esc(s.dispo.pas)}"></label>
          <label>Battement entre deux rendez-vous (minutes)<input type="number" min="0" step="5" name="pause" value="${esc(s.dispo.pause)}"></label>
        </form>
        <div class="form-actions"><span class="muted small" id="d-prev"></span><button class="btn primary" id="d-save">Enregistrer les disponibilités</button></div></div>
      <div class="panel" style="margin-bottom:18px"><h2>Mode de fonctionnement</h2>${MODE === 'server' ? '<p><b>Mode serveur</b> : données partagées entre vos appareils, sauvegarde automatique quotidienne sur le serveur, annonces publiées en direct.</p><button class="btn" id="logout">Se déconnecter</button></div><div class="panel" style="margin-bottom:18px"><h2>Mot de passe</h2><p class="muted">Changer le mot de passe déconnecte vos autres appareils.</p><form class="form" id="pwf" style="grid-template-columns:1fr"><label>Mot de passe actuel<input type="password" name="current" autocomplete="current-password" required></label><label>Nouveau mot de passe (8 caractères min.)<input type="password" name="next" minlength="8" autocomplete="new-password" required></label></form><div class="form-actions"><span></span><button class="btn primary" id="pw-save">Changer le mot de passe</button></div>' : '<p><b>Mode local</b> : données enregistrées dans ce navigateur uniquement. Pour travailler sur plusieurs appareils et publier les annonces en direct, lancez le serveur (voir README).</p>'}</div>
      ${MODE === 'local' ? `<div class="panel"><h2>Code d'accès</h2><p class="muted">Protège l'ouverture du CRM sur cet appareil. Ce n'est pas un chiffrement : pour plusieurs utilisateurs ou appareils, passez à une base en ligne sécurisée.</p>
        <div class="toolbar"><input type="password" id="pin" placeholder="${s.pin ? 'Nouveau code' : 'Définir un code'}" inputmode="numeric"><button class="btn" id="pin-save">${s.pin ? 'Changer' : 'Activer'}</button>${s.pin ? '<button class="btn danger" id="pin-off">Désactiver</button>' : ''}</div></div>` : ''}
      <div class="panel mt"><h2>Sauvegardes</h2><p class="muted">${MODE === 'server' ? 'Une copie est gardée automatiquement chaque jour (60 jours). Vous pouvez aussi' : 'Les données sont enregistrées dans ce navigateur.'} Exportez une sauvegarde régulièrement (ex. chaque vendredi) et conservez-la en lieu sûr.</p>
        <div class="toolbar"><button class="btn primary" id="exp">Télécharger une sauvegarde (.json)</button><label class="btn">Restaurer…<input type="file" id="imp" accept=".json" hidden></label></div>
        <p class="muted">Dernière sauvegarde : ${s.lastBackup ? new Date(s.lastBackup).toLocaleString('fr-FR') : 'jamais'}</p></div>
      <div class="panel mt"><h2>Exports CSV (Excel)</h2><div class="toolbar">${Object.keys(ENT).map(k => `<button class="btn sm" data-csv="${k}">${ENT[k].title}</button>`).join('')}</div></div>
      <div class="panel mt"><h2>Zone sensible</h2><div class="toolbar"><button class="btn" id="demo">Recharger les données de démo</button><button class="btn danger" id="wipe">Tout effacer</button></div></div>
    </div></div>`;
  const dPrev = async () => { const el = $('#d-prev', v); if (!el) return;
    if (MODE !== 'server') { el.textContent = 'Les créneaux sont proposés en direct une fois le CRM en ligne (mode serveur).'; return; }
    await flushServer();
    try { const j = await (await fetch('/api/slots?type=estimation', { cache: 'no-store' })).json(); const f = (j.jours || []).slice(0, 2).map(x => new Date(x.d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) + ' : ' + x.h.slice(0, 4).join(', ')).join(' · ');
      el.textContent = f ? 'Prochains créneaux d\'estimation : ' + f : 'Aucun créneau libre sur la période.'; } catch (_) { el.textContent = ''; } };
  dPrev();
  $('#d-save', v).onclick = () => {
    const o = formData($('#dfm', v)), bad = [], jours = {};
    const tm = x => { const m = /^(\d{1,2})(?:[:h](\d{2})?)?$/i.exec(String(x || '').trim()); return m && +m[1] < 24 && +(m[2] || 0) < 60 ? m[1].padStart(2, '0') + ':' + (m[2] || '00') : ''; };
    DISPO_JOURS.forEach(([n, l]) => { const raw = String(o['j' + n] || '').trim(); if (!raw) return;
      const r = raw.split(/[,;]+/).map(x => x.trim()).filter(Boolean).map(x => x.split(/\s*[-–]\s*|\s+à\s+/)).map(([a, b]) => [tm(a), tm(b)]);
      if (r.some(([a, b]) => !a || !b || a >= b)) bad.push(l); else jours[n] = r; });
    if (bad.length) return toast('Horaires à corriger : ' + bad.join(', '));
    s.dispo = { actif: !!o.actif, jours, types: Object.fromEntries(DISPO_TYPES.map(([k]) => [k, { actif: !!o['ac_' + k], duree: Math.max(15, num(o['du_' + k]) || 45) }])),
      delaiMin: Math.max(0, num(o.delaiMin)), horizon: Math.min(90, Math.max(1, num(o.horizon) || 21)), pas: Math.max(10, num(o.pas) || 30), pause: Math.max(0, num(o.pause)), feries: !!o.feries };
    save(); toast('Disponibilités enregistrées'); renderSettings(v);
  };
  $('#s-save', v).onclick = () => { Object.assign(s, formData($('#sf', v))); const h = formData($('#hf', v)); for (const k in h) s[k] = num(h[k]); save(); toast('Réglages enregistrés'); };
  const pw = $('#pw-save', v); if (pw) pw.onclick = async () => { const f = formData($('#pwf', v)); if ((f.next || '').length < 8) return toast('8 caractères minimum'); const r = await fetch('/api/password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) }); const j = await r.json().catch(() => ({})); if (!r.ok) return toast(j.error || 'Erreur'); $('#pwf', v).reset(); toast('Mot de passe changé'); };
  const lo = $('#logout', v); if (lo) lo.onclick = async () => { await fetch('/api/logout', { method: 'POST' }); location.reload(); };
  if ($('#pin-save', v)) $('#pin-save', v).onclick = async () => { const p = $('#pin', v).value.trim(); if (p.length < 4) return toast('4 caractères minimum'); s.pin = await hash(p); sessionStorage.setItem('cci_unlocked', '1'); save(); toast('Code activé'); renderSettings(v); };
  const po = $('#pin-off', v); if (po) po.onclick = () => { s.pin = ''; save(); toast('Code désactivé'); renderSettings(v); };
  $('#exp', v).onclick = () => { s.lastBackup = new Date().toISOString(); save(); download(`crm-sauvegarde-${today()}.json`, JSON.stringify({ crm: db, inbox: inbox() }, null, 1), 'application/json'); renderSettings(v); };
  $('#imp', v).onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { const d = JSON.parse(t); if (!d.crm || !d.crm.contacts) throw 0; if (!confirm('Remplacer toutes les données actuelles par cette sauvegarde ?')) return; db = d.crm; if (d.inbox) localStorage.setItem('cci_inbox', JSON.stringify(d.inbox)); save(); toast('Sauvegarde restaurée'); route(); } catch (_) { alert('Fichier de sauvegarde invalide.'); } }); };
  $$('[data-csv]', v).forEach(b => b.onclick = () => exportCSV(b.dataset.csv));
  $('#demo', v).onclick = () => { if (confirm('Remplacer les données par la démo ?')) { const st = db.settings; db = emptyDb(); db.settings = st; seedDemo(); save(); toast('Démo rechargée'); go('dashboard'); importSiteAnnonces(true); pendingImport = false; } };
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
    .head{display:flex;justify-content:space-between;border-bottom:2px solid #26303B;padding-bottom:12px;font-size:12px}.head b{font-size:16px;color:#26303B}
    table{width:100%;border-collapse:collapse;margin:10px 0}td,th{border:1px solid #bbb;padding:6px 8px;text-align:left}.sig{display:flex;justify-content:space-between;margin-top:50px}.sig div{width:45%;border-top:1px solid #999;padding-top:6px;font-size:12px;height:90px}
    .small{font-size:11px;color:#555}.r{text-align:right}@media print{.np{display:none}}</style></head><body>
    <div class="np" style="text-align:right"><button onclick="print()">Imprimer / PDF</button></div>
    <div class="head"><div><b>${esc(s.societe)}</b><br>${esc(s.adresse)}<br>${esc(s.tel)} · ${esc(s.email)}</div><div class="r">${esc(s.statut || '')} · RSAC ${esc(s.rsac || '[à compléter]')}<br>Mandataire de ${esc(s.reseau || '[réseau]')}<br>Carte professionnelle (réseau) n° ${esc(s.carteT || '[à compléter]')}<br>Garantie : ${esc(s.garantie || '[à compléter]')} · RCP : ${esc(s.rcp || '[à compléter]')}</div></div>
    <h1>${esc(title)}</h1>${html}</body></html>`);
  w.document.close();
}
const line = (l, v) => `<tr><th style="width:40%">${esc(l)}</th><td>${v}</td></tr>`;
function docMandat(m) {
  const v = byId('contacts', m.vendeurId) || {}, b = byId('biens', m.bienId) || {}, s = db.settings, c = mandatCalc(m);
  printDoc('Mandat de vente ' + (m.typeMandat || '').toLowerCase(), `
  <p class="small">Modèle de travail pré-rempli : utilisez le modèle officiel fourni par votre réseau pour la signature.</p>
  <p><b>Le mandant :</b> ${esc(cName(v))}, demeurant ${esc(v.adresse || '……………………')}, tél. ${esc(v.telephone || '')}.</p>
  <p><b>Le mandataire :</b> ${esc(s.reseau)}, titulaire de la carte professionnelle n° ${esc(s.carteT || '……')}, représentée par ${esc(s.nom)}, ${esc(s.statut)}, RSAC ${esc(s.rsac)}.</p>
  <h2>1. Bien à vendre</h2><table>${line('Désignation', esc(LABEL.biens(b)))}${line('Adresse', esc([b.adresse, b.commune].filter(Boolean).join(', ')))}${line('Surface / pièces', (b.surface || '–') + ' m² / ' + (b.pieces || '–'))}${line('DPE', esc(b.dpe || '–'))}</table>
  <h2>2. Prix et honoraires</h2><table>${line('Prix de vente honoraires inclus', eur(c.prix))}${line('Honoraires TTC', eur(c.hono) + ' à la charge de l\'' + (m.charge === 'Vendeur' ? 'vendeur' : 'acquéreur') + (m.charge !== 'Vendeur' ? ' (soit ' + pct(c.pctNet) + ' du prix hors honoraires)' : ''))}${line('Net vendeur', eur(c.net))}</table>
  <h2>3. Durée</h2><p>Mandat ${esc((m.typeMandat || '').toLowerCase())} consenti le ${fdate(m.dateSignature)}, irrévocable jusqu'au ${fdate(m.dateEcheance)}, puis reconduit et résiliable à tout moment avec un préavis de 15 jours par lettre recommandée.</p>
  <h2>4. Engagements du mandataire</h2><p>Diffusion de l'annonce, organisation des visites avec bons de visite, compte-rendu au mandant au moins tous les ${s.crJours} jours, transmission écrite de toute offre, assistance jusqu'à l'acte authentique.</p>
  <h2>5. Rétractation</h2><p>Mandat signé hors établissement : délai de rétractation de 14 jours (art. L.221-18 du Code de la consommation), formulaire joint.</p>
  <p class="small">Mandat inscrit au registre des mandats sous le n° ${esc(m.numero || '____')}. Aucune somme n'est due avant la signature de l'acte authentique (loi n° 70-9 du 2 janvier 1970).</p>
  <div class="sig"><div>Le mandant<br><span class="small">« Bon pour mandat »</span></div><div>Le mandataire</div></div>`);
}
function docAvenant(m) {
  const v = byId('contacts', m.vendeurId) || {}, c = mandatCalc(m);
  printDoc('Avenant au mandat n° ' + (m.numero || ''), `<p>Entre ${esc(cName(v))} (le mandant) et ${esc(db.settings.reseau)}, représentée par ${esc(db.settings.nom)}, il est convenu de modifier le mandat n° ${esc(m.numero || '')} du ${fdate(m.dateSignature)} comme suit :</p>
  <table>${line('Nouveau prix de vente honoraires inclus', eur(c.prix))}${line('Honoraires TTC', eur(c.hono))}${line('Net vendeur', eur(c.net))}</table><p>Les autres clauses du mandat demeurent inchangées.</p>
  <p>Fait à Cherbourg-en-Cotentin, le ${fdate(today())}.</p><div class="sig"><div>Le mandant</div><div>Le mandataire</div></div>`);
}
function docAvisValeur(e) {
  const c = byId('contacts', e.contactId) || {}, s = num(e.surface);
  const comps = String(e.comparables || '').split('\n').map(x => x.trim()).filter(Boolean);
  printDoc('Avis de valeur', `<p>À l'attention de <b>${esc(cName(c))}</b> — ${fdate(e.dateRemise || today())}</p>
  <h2>Le bien</h2><table>${line('Type', esc(e.type))}${line('Adresse', esc([e.adresse, e.commune].filter(Boolean).join(', ')))}${line('Surface habitable', (e.surface || '–') + ' m²')}${line('Pièces', e.pieces || '–')}${e.terrain ? line('Terrain', e.terrain + ' m²') : ''}${line('DPE', esc(e.dpe || '–'))}${line('État général', esc(e.etat || '–'))}</table>
  <h2>Analyse</h2><p>${esc(e.arguments || '—').replace(/\n/g, '<br>')}</p>
  ${comps.length ? `<h2>Ventes comparables</h2><table>${comps.map(x => `<tr><td>${esc(x)}</td></tr>`).join('')}</table><p class="small">Sources : base DVF (données publiques des valeurs foncières), ventes du réseau et connaissance du marché local.</p>` : ''}
  <h2>Valeur estimée</h2><table>${line('Fourchette de valeur', eur(e.prixBas) + ' à ' + eur(e.prixHaut) + (s ? ` (${eur(e.prixBas / s)} à ${eur(e.prixHaut / s)} / m²)` : ''))}${line('Prix de présentation conseillé', '<b>' + eur(e.prixConseille) + '</b> honoraires inclus')}</table>
  <p class="small">Le présent avis de valeur ne constitue pas une expertise au sens de la Charte de l'expertise en évaluation immobilière. Il est établi à partir des éléments déclarés et constatés lors de la visite, et de l'état du marché à la date indiquée.</p>
  <div class="sig"><div></div><div>${esc(db.settings.nom)}<br><span class="small">${esc(db.settings.tel)} · ${esc(db.settings.email)}</span></div></div>`);
}
function docRapport(m) {
  const b = byId('biens', m.bienId) || {}, v = byId('contacts', m.vendeurId) || {};
  const vis = db.visites.filter(x => x.bienId === b.id && x.statut === 'Effectuée').sort((a, c) => (a.date || '').localeCompare(c.date || ''));
  const off = db.offres.filter(x => x.bienId === b.id);
  const avis = VISITE_AVIS.slice(1).map(a => [a, vis.filter(x => x.avis === a).length]).filter(x => x[1]);
  printDoc('Rapport d\'activité — ' + LABEL.biens(b), `<p>À l'attention de <b>${esc(cName(v))}</b> — situation au ${fdate(today())}</p>
  <table>${line('Mandat', esc(LABEL.mandats(m)) + ' — ' + esc(m.typeMandat || ''))}${line('Prix affiché', eur(m.prix || b.prix))}${line('En ligne depuis', b.datePublication ? fdate(b.datePublication) + ' (' + daysBetween(b.datePublication, today()) + ' jours)' : '—')}${line('Visites réalisées', vis.length)}${line('Offres reçues', off.length)}</table>
  ${avis.length ? `<h2>Ressenti des visiteurs</h2><table>${avis.map(([a, n]) => line(a, n)).join('')}</table>` : ''}
  <h2>Détail des visites</h2><table><tr><th>Date</th><th>Avis</th><th>Prix jugé</th><th>Commentaire</th></tr>${vis.map(x => `<tr><td>${fdate(x.date)}</td><td>${esc(x.avis || '')}</td><td>${esc(x.prixPercu || '')}</td><td>${esc(x.retour || '')}</td></tr>`).join('') || '<tr><td colspan="4">Aucune visite pour le moment.</td></tr>'}</table>
  ${off.length ? `<h2>Offres</h2><table><tr><th>Date</th><th>Montant</th><th>Financement</th><th>Statut</th></tr>${off.map(o => `<tr><td>${fdate(o.date)}</td><td>${eur(o.montant)}</td><td>${esc(o.financement || '')}</td><td>${esc(o.statut)}</td></tr>`).join('')}</table>` : ''}
  <h2>Analyse et recommandations</h2><p style="min-height:80px">……………………………………………………………………………</p>`);
}
function docBonVisite(x) {
  const b = byId('biens', x.bienId) || {}, c = byId('contacts', x.acquereurId);
  printDoc('Bon de visite', `<p>Je soussigné(e) <b>${esc(c ? cName(c) : '……………………………')}</b>${c?.telephone ? ', tél. ' + esc(c.telephone) : ''}, reconnais avoir visité le ${fdate(x.date || today())}${x.heure ? ' à ' + esc(x.heure) : ''}, par l'intermédiaire de ${esc(db.settings.nom)} (${esc(db.settings.reseau)}), le bien suivant :</p>
  <table>${line('Référence', esc(b.ref || ''))}${line('Bien', esc(LABEL.biens(b)))}${line('Adresse', esc([b.adresse, b.commune].filter(Boolean).join(', ')))}${line('Prix honoraires inclus', eur(b.prix))}</table>
  <p>Je m'engage à ne pas traiter l'acquisition de ce bien directement avec le propriétaire ou par l'intermédiaire d'un tiers, pendant la durée du mandat et ses suites.</p>
  <div class="sig"><div>Le visiteur</div><div>Le conseiller</div></div>`);
}
function docOffre(o) {
  const b = byId('biens', o.bienId) || {}, c = byId('contacts', o.acquereurId);
  printDoc('Offre d\'achat', `<p>Je soussigné(e) <b>${esc(c ? cName(c) : '……………………………')}</b>, demeurant ${esc(c?.adresse || '……………………')},</p>
  <p>déclare faire une offre d'achat pour le bien suivant :</p><table>${line('Référence', esc(b.ref || ''))}${line('Bien', esc(LABEL.biens(b)))}${line('Adresse', esc([b.adresse, b.commune].filter(Boolean).join(', ')))}${line('Prix affiché honoraires inclus', eur(b.prix))}</table>
  <p>au prix de <b>${eur(o.montant)}</b> honoraires inclus (${numToWords(num(o.montant))} euros), frais de notaire en sus.</p>
  <h2>Financement</h2><p>${esc(o.financement || '')}${o.apport ? ' — apport personnel : ' + eur(o.apport) : ''}</p>
  <h2>Conditions</h2><p>${esc(o.conditions || 'Obtention d\'un prêt de ______ € sur ___ ans au taux maximum de ___ %.').replace(/\n/g, '<br>')}</p>
  <p>Offre valable jusqu'au ${fdate(o.validite)} à 18 h. En cas d'acceptation, un compromis sera signé chez le notaire.</p>
  <p class="small">Conformément à l'article 1589-1 du Code civil, aucun versement ne peut être exigé ni effectué à l'occasion de cette offre.</p>
  <div class="sig"><div>L'acquéreur<br><span class="small">Date et signature</span></div><div>Le vendeur — « Bon pour acceptation »</div></div>`);
}
function docFiche(b) {
  const ph0 = photosOf(b)[0];
  printDoc('Fiche — ' + LABEL.biens(b), `${ph0 ? `<img src="${esc(new URL(ph0, location.href).href)}" style="width:100%;max-height:320px;object-fit:cover;border-radius:6px">` : ''}
  <table>${line('Référence', esc(b.ref || ''))}${line('Commune', esc(b.commune))}${line('Type', esc(b.type))}${line('Surface', (b.surface || '–') + ' m²' + (b.terrain ? ' · terrain ' + b.terrain + ' m²' : ''))}${line('Pièces / chambres', (b.pieces || '–') + ' / ' + (b.chambres || '–'))}${line('DPE / GES', esc(b.dpe || '–') + ' / ' + esc(b.ges || '–'))}
  ${line('Prix honoraires inclus', '<b>' + eur(b.prixVente || b.prix) + '</b>')}${line('Honoraires', esc(b.honorairesAnnonce || ''))}${line('Prix au m²', b.surface ? eur(num(b.prixVente || b.prix) / b.surface) : '–')}</table>
  <h2>Description</h2><p>${esc(b.annonceDescription || b.pointsForts || '—').replace(/\n/g, '<br>')}</p>
  <p class="small">${esc(db.settings.nom)} — ${esc(db.settings.tel)} · ${esc(db.settings.email)} · Les informations sur les risques auxquels ce bien est exposé sont disponibles sur georisques.gouv.fr</p>`);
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
  { k: 'photos', l: 'Photos (une URL par ligne — la 1re est la photo principale)', t: 'textarea', full: true },
  { k: 'video', l: 'Vidéo (lien YouTube ou Vimeo)', full: true, ph: 'https://www.youtube.com/watch?v=…' },
  { k: 'visite', l: 'Visite virtuelle (lien Matterport, Nodalview…)', full: true, ph: 'https://my.matterport.com/show/?m=…' }
];
/* Mention légale des honoraires dans l'annonce (arrêté du 10 janvier 2017) */
function annonceHono(b) { const m = byId('mandats', b.mandatId); if (!m) return 'Prix honoraires d\'agence inclus — détail sur demande.'; const c = mandatCalc({ ...m, prix: m.prix || b.prix });
  return m.charge === 'Vendeur' ? 'Honoraires à la charge du vendeur.' : `Prix ${eur(c.prix)} honoraires inclus, dont ${pct(c.pctNet)} TTC à la charge de l'acquéreur (prix hors honoraires : ${eur(c.net)}).`; }
function nextRef() { const n = db.biens.map(b => parseInt(String(b.ref || '').replace(/\D/g, ''), 10)).filter(x => x > 0); return 'IO-' + String((n.length ? Math.max(...n) : 100) + 1); }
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
function siteUrl(b, en) { return new URL((en ? '../en/property/' : '../annonce/') + '?id=' + encodeURIComponent(b.id), location.href).href; }
/* numéro au format WhatsApp : 06… (10 chiffres) = France, 07… (11 chiffres) = Royaume-Uni, 00… = indicatif international */
const waNum = t => { let d = String(t || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); else if (/^0\d{10}$/.test(d)) d = '44' + d.slice(1); else if (/^0\d{9}$/.test(d)) d = '33' + d.slice(1); return d; };
const isEn = c => c && c.langue === 'Anglais';
const TYPE_EN = { Maison: 'House', Appartement: 'Flat', Immeuble: 'Whole building', Terrain: 'Land', Local: 'Commercial premises' };
const enBien = b => `${TYPE_EN[b.type] || 'Property'}${b.chambres ? ', ' + b.chambres + ' bedroom' + (b.chambres > 1 ? 's' : '') : ''} in ${b.commune || 'the Cotentin'}${b.ref ? ' (ref. ' + b.ref + ')' : ''}`;
const eurEn = n => n ? '€' + Math.round(num(n)).toLocaleString('en-GB') : 'price on request';
const telIntl = t => { const d = String(t || '').replace(/\D/g, ''); return /^0\d{9}$/.test(d) ? '+33 ' + d.slice(1).replace(/(\d)(\d{2})(\d{2})(\d{2})(\d{2})/, '$1 $2 $3 $4 $5') : t || ''; };
function renderAnnonceTab(el, b) {
  if (!b.ref) b.ref = nextRef();
  const d = { publie: 'Non', statutAnnonce: 'À vendre', datePublication: today(), honorairesAnnonce: annonceHono(b), exclusiviteAnnonce: (byId('mandats', b.mandatId) || {}).typeMandat === 'Exclusif' ? 'Oui' : 'Non', prixVente: b.prix, annonceTitre: b.titre, photos: b.photo || '', ...b };
  el.innerHTML = `<form class="form" id="af">${ANNONCE_FIELDS.map(f => fieldHtml(f, d[f.k])).join('')}</form>
    <div class="toolbar mt">
      ${MODE === 'server' ? '<label class="btn">Ajouter des photos<input type="file" id="ph-up" accept="image/*" multiple hidden></label>' : '<span class="muted">Mode local : collez des liens d\'images (ou lancez le serveur pour envoyer des photos).</span>'}
      <button class="btn" id="gen">Générer la description</button><button class="btn" id="copy">Copier pour Leboncoin / SeLoger</button><button class="btn" id="fiche">Fiche vitrine</button>
    </div>
    <div id="ph-prev" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"></div>
    <div class="form-actions"><span class="muted" id="pub-state"></span><div style="display:flex;gap:8px"><button class="btn" id="a-save">Enregistrer</button><button class="btn primary" id="a-pub"></button></div></div>`;
  const form = $('#af', el);
  const prev = () => {
    const ph = photosOf({ photos: form.photos.value });
    $('#ph-prev', el).innerHTML = ph.map((u, i) => `<div style="position:relative"><img src="${esc(u)}" style="width:110px;height:80px;object-fit:cover;border-radius:6px;${i ? '' : 'outline:3px solid var(--sea)'}"><button type="button" class="btn sm" data-rmph="${i}" style="position:absolute;top:2px;right:2px;padding:0 6px">✕</button></div>`).join('');
    $$('[data-rmph]', el).forEach(x => x.onclick = () => { const a = photosOf({ photos: form.photos.value }); a.splice(+x.dataset.rmph, 1); form.photos.value = a.join('\n'); prev(); });
    const on = form.publie.value === 'Oui';
    $('#a-pub', el).textContent = on ? 'Retirer du site' : 'Publier sur le site';
    $('#pub-state', el).innerHTML = on ? `<span class="pill green">En ligne</span> — <a href="${siteUrl(b)}" target="_blank">voir l'annonce</a>${MODE === 'local' ? ' (après export annonces.json)' : ''}` : '<span class="pill">Brouillon</span> (non visible sur le site)';
  };
  form.addEventListener('input', prev); prev();
  const commit = () => { Object.assign(b, formData(form)); save(); };
  $('#a-save', el).onclick = () => { commit(); toast('Annonce enregistrée'); };
  $('#a-pub', el).onclick = () => {
    const on = form.publie.value !== 'Oui';
    if (on) { const miss = [!form.annonceTitre.value && 'titre', !form.prixVente.value && 'prix', !photosOf({ photos: form.photos.value }).length && 'photo', !form.annonceDescription.value && 'description', !b.dpe && 'DPE (fiche)'].filter(Boolean); if (miss.length && !confirm('Il manque : ' + miss.join(', ') + '. Publier quand même ?')) return; }
    form.publie.value = on ? 'Oui' : 'Non'; if (on && !form.datePublication.value) form.datePublication.value = today();
    commit(); prev(); toast(on ? (MODE === 'server' ? 'Annonce en ligne ' : 'Publiée — exportez annonces.json depuis « Annonces »') : 'Annonce retirée');
  };
  $('#gen', el).onclick = () => { if (form.annonceDescription.value && !confirm('Remplacer la description actuelle ?')) return; form.annonceDescription.value = genDescription({ ...b, ...formData(form) }); };
  $('#copy', el).onclick = () => { copyText(portalText({ ...b, ...formData(form) })).then(ok => toast(ok ? 'Texte copié — collez-le sur le portail' : 'Copie impossible')); };
  $('#fiche', el).onclick = () => { commit(); docFiche(b); };
  const up = $('#ph-up', el);
  if (up) up.onchange = async () => { for (const f of up.files) { try { toast('Envoi de ' + f.name + '…'); const u = await uploadImage(f); form.photos.value = (form.photos.value.trim() ? form.photos.value.trim() + '\n' : '') + u; prev(); } catch (e) { alert(e.message); } } commit(); toast('Photos ajoutées'); up.value = ''; };
}
function renderAnnonces(v) {
  const st = viewState.annonces ||= { f: 'all' };
  const all = db.biens.filter(b => b.publie === 'Oui' || b.annonceTitre || b.prixVente);
  const list = all.filter(b => st.f === 'all' || (st.f === 'on' ? b.publie === 'Oui' : b.publie !== 'Oui'));
  v.innerHTML = `<div class="page-head"><div><h1>Annonces</h1><p>${all.filter(b => b.publie === 'Oui').length} en ligne · ${all.filter(b => b.publie !== 'Oui').length} brouillon(s)</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><div class="seg">${[['all', 'Toutes'], ['on', 'En ligne'], ['off', 'Brouillons']].map(([k, l]) => `<button data-af="${k}" class="${st.f === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <a class="btn" href="../acheter/" target="_blank">Voir la page du site</a><button class="btn" id="imp-ann">Synchroniser depuis le site</button>${MODE === 'local' ? '<button class="btn" id="exp-ann">Exporter annonces.json</button>' : ''}<button class="btn primary" id="new-ann">+ Nouvelle annonce</button></div></div>
    ${MODE === 'local' ? '<div class="panel" style="margin-bottom:18px;background:var(--amber-l);border-color:#f0d9a8"><b>Mode local :</b> pour mettre les annonces en ligne, cliquez sur « Exporter annonces.json » et déposez le fichier à la racine du site (à côté de index.html). Avec le serveur (<code>node server.js</code>), la publication est instantanée.</div>' : ''}
    <div class="grid g3">${list.map(b => { const ph = photosOf(b)[0]; return `<div class="panel" style="padding:0;overflow:hidden;cursor:pointer" data-b="${b.id}">
      <div style="aspect-ratio:16/10;background:#e3e8ed ${ph ? `url('${esc(ph)}') center/cover` : ''};position:relative">${b.publie === 'Oui' ? '<span class="pill green" style="position:absolute;top:10px;left:10px">En ligne</span>' : '<span class="pill" style="position:absolute;top:10px;left:10px;background:#fff">Brouillon</span>'}<span class="pill navy" style="position:absolute;top:10px;right:10px">${esc(b.statutAnnonce || 'À vendre')}</span></div>
      <div style="padding:14px 16px"><b>${esc(b.annonceTitre || LABEL.biens(b))}</b><br><small class="muted">${esc(b.ref || '')} · ${esc(b.commune || '')} · ${b.surface || '?'} m² · ${photosOf(b).length} photo(s)</small>
      <div style="display:flex;justify-content:space-between;margin-top:8px"><b style="color:var(--sea)">${eur(b.prixVente || b.prix)}</b><small class="muted">${b.datePublication ? 'publiée le ' + fdate(b.datePublication) : ''}</small></div></div></div>`; }).join('') || '<div class="panel empty" style="grid-column:1/-1">Aucune annonce. Créez-en une, ou ouvrez un bien et utilisez l\'onglet « Annonce ».</div>'}</div>`;
  $$('[data-af]', v).forEach(b => b.onclick = () => { st.f = b.dataset.af; renderAnnonces(v); });
  $$('[data-b]', v).forEach(x => x.onclick = () => { openForm('biens', byId('biens', x.dataset.b)); setTimeout(() => $('.tabs-in button[data-t="0"]')?.click(), 0); });
  $('#new-ann', v).onclick = () => {
    const b = { id: uid(), created: new Date().toISOString(), titre: 'Nouveau bien à vendre', etape: 'En vente', type: 'Maison', commune: 'Cherbourg-en-Cotentin', ref: nextRef(), publie: 'Non', statutAnnonce: 'À vendre' };
    db.biens.push(b); save(); openForm('biens', b); setTimeout(() => $('.tabs-in button[data-t="0"]')?.click(), 0); toast('Complétez la fiche puis l\'onglet Annonce');
  };
  const ex = $('#exp-ann', v); if (ex) ex.onclick = exportAnnoncesJSON;
  const ia = $('#imp-ann', v); if (ia) ia.onclick = () => importSiteAnnonces(false);
}
function exportAnnoncesJSON() {
  const out = db.biens.filter(b => b.publie === 'Oui').map(b => ({ id: b.id, ref: b.ref || '', titre: b.annonceTitre || b.titre || '', type: b.type || '', commune: b.commune || '', surface: b.surface || '', pieces: b.pieces || '', chambres: b.chambres || '', terrain: b.terrain || '', dpe: b.dpe || '', ges: b.ges || '', prix: b.prixVente || '', honoraires: b.honorairesAnnonce || '', statut: b.statutAnnonce || 'À vendre', description: b.annonceDescription || '', atouts: b.pointsForts || '', photos: photosOf(b), exclusivite: b.exclusiviteAnnonce || '', datePublication: b.datePublication || '', annee: b.annee || '', chauffage: b.chauffage || '', etage: b.etage || '', charges: b.chargesCopro || '', lots: b.lotsCopro || '', ...pickExtra(b) }));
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
function renderEmails(el, c, lang) {
  const en = (lang || (isEn(c) ? 'en' : 'fr')) === 'en';
  if (en) return renderEmailsEn(el, c);
  const s = db.settings, sig = `\n\nBien cordialement,\n${s.nom || ''}\n${s.societe}\n${s.tel || ''}`;
  const m = db.recherches.find(x => x.contactId === c.id && x.statut === 'Active');
  const proposes = m ? db.biens.filter(b => matches(m, b)) : [];
  const vis = db.visites.filter(x => x.acquereurId === c.id && x.statut === 'Planifiée' && x.date >= today()).sort((a, b) => a.date.localeCompare(b.date))[0], vb = vis && byId('biens', vis.bienId);
  const est = db.estimations.filter(e => e.contactId === c.id).pop(), mv = db.mandats.find(x => x.vendeurId === c.id && x.statut !== 'Vendu');
  const T = [
    ['Accusé de réception', 'Votre projet immobilier dans le Cotentin', `Bonjour${c.prenom ? ' ' + c.prenom : ''},\n\nMerci pour votre demande. Je vous propose un premier échange de 15 minutes pour faire le point sur votre projet (budget, critères, financement, délais).\n\nQuelles sont vos disponibilités cette semaine ?`],
    ['Sélection de biens', 'Des biens pour vous', `Bonjour${c.prenom ? ' ' + c.prenom : ''},\n\nVoici les biens qui correspondent à votre recherche :\n\n${proposes.map(b => `• ${LABEL.biens(b)} — ${b.commune || ''}, ${b.surface ? b.surface + ' m², ' : ''}${eur(b.prix)}${b.publie === 'Oui' ? '\n  ' + siteUrl(b) : ''}`).join('\n') || '• (aucun bien compatible pour le moment — je vous préviens dès qu\'un bien arrive)'}\n\nDites-moi lesquels vous souhaitez visiter.`],
    ['Confirmation de visite', 'Confirmation de votre visite', `Bonjour${c.prenom ? ' ' + c.prenom : ''},\n\nJe vous confirme notre rendez-vous ${vis ? 'le ' + fdate(vis.date) + (vis.heure ? ' à ' + vis.heure : '') : 'le ……'} pour visiter ${vb ? LABEL.biens(vb) + (vb.adresse ? ', ' + vb.adresse : '') + ' à ' + (vb.commune || '') : 'le bien'}.\n\nPensez à apporter une simulation de financement si vous en avez une. À bientôt !`],
    ['Après estimation', 'L\'avis de valeur de votre bien', `Bonjour${c.prenom ? ' ' + c.prenom : ''},\n\nMerci pour votre accueil. Comme convenu, vous trouverez ci-joint l'avis de valeur de votre bien${est && est.prixBas ? ' : fourchette de ' + eur(est.prixBas) + ' à ' + eur(est.prixHaut) + ', avec un prix de présentation conseillé de ' + eur(est.prixConseille) : ''}.\n\nJe reste disponible pour en parler et vous présenter ma stratégie de mise en vente.`],
    ['Mandat signé — merci', 'Merci pour votre confiance', `Bonjour${c.prenom ? ' ' + c.prenom : ''},\n\nMerci pour votre confiance. Prochaines étapes : reportage photo, rédaction de l'annonce, diffusion et premiers contacts avec mes acquéreurs en recherche.\n\nVous recevrez un compte-rendu tous les ${db.settings.crJours} jours${mv ? ' (mandat n° ' + (mv.numero || '') + ')' : ''}.`],
    ['Offre reçue (vendeur)', 'Une offre sur votre bien', `Bonjour${c.prenom ? ' ' + c.prenom : ''},\n\nJ'ai le plaisir de vous transmettre une offre d'achat sur votre bien : ______ € honoraires inclus, financement : ______.\n\nJe vous appelle pour en parler ; l'offre est valable jusqu'au ______.`],
    ['Relance', 'Où en est votre projet ?', `Bonjour${c.prenom ? ' ' + c.prenom : ''},\n\nJe me permets de revenir vers vous au sujet de votre projet immobilier. Je reste à votre disposition pour en parler.`],
    ['Félicitations + avis', 'Félicitations !', `Bonjour${c.prenom ? ' ' + c.prenom : ''},\n\nFélicitations pour cette belle étape ! Ce fut un plaisir de vous accompagner.\n\nSi vous avez été satisfait(e), un avis m'aiderait beaucoup : [lien vers votre fiche d'avis].\n\nEt n'hésitez pas à me recommander autour de vous !`]
  ];
  emailList(el, c, T, sig, 'fr');
}
/* mêmes modèles, en anglais, pour les contacts anglophones (acquéreurs ou vendeurs britanniques) */
function renderEmailsEn(el, c) {
  const s = db.settings, sig = `\n\nKind regards,\n${s.nom || ''}\n${s.societe}\n${telIntl(s.tel)}`, hi = `Hello${c.prenom ? ' ' + c.prenom : ''},\n\n`;
  const m = db.recherches.find(x => x.contactId === c.id && x.statut === 'Active');
  const proposes = m ? db.biens.filter(b => matches(m, b)) : [];
  const vis = db.visites.filter(x => x.acquereurId === c.id && x.statut === 'Planifiée' && x.date >= today()).sort((a, b) => a.date.localeCompare(b.date))[0], vb = vis && byId('biens', vis.bienId);
  const est = db.estimations.filter(e => e.contactId === c.id).pop(), mv = db.mandats.find(x => x.vendeurId === c.id && x.statut !== 'Vendu');
  const when = vis ? new Date(vis.date + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) + (vis.heure ? ' at ' + vis.heure + ' French time' : '') : '……';
  const virt = vis && vis.type === 'Visite virtuelle';
  const T = [
    ['Accusé de réception (EN)', 'Your property plans in the Cotentin', hi + 'Thank you for getting in touch. I suggest a first 15-minute call to talk through your plans (budget, what you are looking for, financing, timing). I speak English, and France is one hour ahead of the UK.\n\nWhen would suit you this week?'],
    ['Sélection de biens (EN)', 'Properties for you', hi + 'Here are the properties that match your search:\n\n' + (proposes.map(b => `• ${enBien(b)}${b.surface ? ', ' + b.surface + ' m² (' + Math.round(b.surface * 10.7639).toLocaleString('en-GB') + ' sq ft)' : ''}, ${eurEn(b.prix)}${b.publie === 'Oui' ? '\n  ' + siteUrl(b, 1) : ''}`).join('\n') || '• (nothing matching at the moment: I will let you know as soon as something comes up)') + '\n\nLet me know which ones you would like to view, in person or by live video call.'],
    ['Confirmation de visite (EN)', virt ? 'Your video viewing is confirmed' : 'Your viewing is confirmed', hi + (virt
      ? `I am pleased to confirm your live video viewing on ${when}${vb ? ' of ' + enBien(vb) : ''}. I will call you on WhatsApp video at that time: have your questions ready, and I will show you every room and the outside.`
      : `I am pleased to confirm our appointment on ${when} to view ${vb ? enBien(vb) + (vb.adresse ? ', ' + vb.adresse : '') : 'the property'}.\n\nIf you have a mortgage agreement in principle, please bring it along. See you soon!`)],
    ['Après estimation (EN)', 'The valuation of your property', hi + `Thank you for having me. As agreed, please find attached the written valuation of your property (avis de valeur)${est && est.prixBas ? ': a range of ' + eurEn(est.prixBas) + ' to ' + eurEn(est.prixHaut) + ', with a recommended asking price of ' + eurEn(est.prixConseille) : ''}.\n\nI am happy to talk it through and present my marketing plan, by phone or video call.`],
    ['Mandat signé — merci (EN)', 'Thank you for your trust', hi + `Thank you for your trust. Next steps: photos, writing the listing, advertising, and first contacts with the buyers I am already working with.\n\nYou will receive a progress report every ${db.settings.crJours} days${mv ? ' (agency agreement no. ' + (mv.numero || '') + ')' : ''}, and I can send you a video of each viewing if you are in the UK.`],
    ['Offre reçue (vendeur, EN)', 'An offer on your property', hi + 'I am pleased to pass on an offer for your property: €______ including agency fees, financing: ______.\n\nI will call you to discuss it; the offer is valid until ______.'],
    ['Relance (EN)', 'How are your plans going?', hi + 'I am getting back in touch about your property plans. I am happy to talk whenever suits you, by phone, WhatsApp or video call.'],
    ['Félicitations + avis (EN)', 'Congratulations!', hi + 'Congratulations on this big step! It was a pleasure to help you.\n\nIf you were happy with my service, a review would help me a lot: [link to your review page].\n\nAnd please do recommend me to friends and family!']
  ];
  emailList(el, c, T, sig, 'en');
}
function emailList(el, c, T, sig, lang) {
  el.innerHTML = `<div class="toolbar" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><span class="muted small">${lang === 'en' ? 'Modèles en anglais' + (isEn(c) ? ' (contact anglophone)' : '') : 'Modèles en français'}</span><button class="btn sm" data-lang="${lang === 'en' ? 'fr' : 'en'}">${lang === 'en' ? 'Voir en français' : 'Voir en anglais'}</button></div>
    ${!c.email ? '<p class="late">Pas d\'e-mail sur cette fiche.</p>' : ''}<ul class="list">${T.map((t, i) => `<li><div class="grow"><b>${t[0]}</b><br><small>${esc(t[1])}</small></div><button class="btn sm" data-cp="${i}">Copier</button>${c.telephone ? `<a class="btn sm" data-mail="${i}" target="_blank" rel="noopener" href="https://wa.me/${esc(waNum(c.telephone))}?text=${encodeURIComponent(t[2] + sig)}">WhatsApp</a>` : ''}<a class="btn sm primary" data-mail="${i}" href="mailto:${encodeURIComponent(c.email || '')}?subject=${encodeURIComponent(t[1])}&body=${encodeURIComponent(t[2] + sig)}">Ouvrir dans ma messagerie</a></li>`).join('')}</ul>
    <p class="muted">L'envoi est noté automatiquement dans l'historique du contact.</p>`;
  $$('[data-cp]', el).forEach(b => b.onclick = () => { const t = T[+b.dataset.cp]; copyText(t[1] + '\n\n' + t[2] + sig).then(ok => toast(ok ? 'Copié' : 'Copie impossible')); });
  $$('[data-mail]', el).forEach(a => a.addEventListener('click', () => { log(c.id, 'E-mail', T[+a.dataset.mail][0]); save(); }));
  $('[data-lang]', el).onclick = e => renderEmails(el, c, e.currentTarget.dataset.lang);
}

/* ---------- Registre des mandats ---------- */
function docRegistre() {
  const rows = db.mandats.slice().sort((a, b) => (parseInt(a.numero, 10) || 0) - (parseInt(b.numero, 10) || 0));
  printDoc('Registre des mandats', `<p class="small">Registre chronologique des mandats (art. 72 du décret n° 72-678 du 20 juillet 1972). Copie de travail : le registre officiel est tenu par le réseau titulaire de la carte professionnelle.</p>
  <table><tr><th>N°</th><th>Date</th><th>Mandant</th><th>Bien</th><th>Type</th><th>Prix</th><th>Échéance</th><th>Issue</th></tr>${rows.map(m => { const c = byId('contacts', m.vendeurId) || {}, b = byId('biens', m.bienId) || {}; return `<tr><td>${esc(m.numero || '')}</td><td>${fdate(m.dateSignature)}</td><td>${esc(cName(c))}<br><span class="small">${esc(c.adresse || '')}</span></td><td>${esc(LABEL.biens(b))}</td><td>${esc(m.typeMandat || '')}</td><td>${eur(m.prix)}</td><td>${fdate(m.dateEcheance)}</td><td>${esc(m.statut)}</td></tr>`; }).join('')}</table>`);
}

/* ---------- Recherche globale ---------- */
function setupSearch() {
  const inp = $('#global-search'), box = $('#search-results');
  inp.oninput = () => {
    const q = inp.value.trim().toLowerCase(); if (q.length < 2) { box.hidden = true; return; }
    const res = [];
    for (const col of ['contacts', 'prospects', 'estimations', 'mandats', 'biens', 'recherches', 'ventes', 'offres', 'factures']) for (const r of db[col]) if ((LABEL[col](r) + ' ' + JSON.stringify(r)).toLowerCase().includes(q)) res.push([col, r]);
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
/* ---------- Annonces du site ↔ portefeuille ---------- */
const EXTRA_KEYS = ['quartier', 'cp', 'chambres', 'sdb', 'salleEau', 'wc', 'garages', 'parkings', 'cuisine', 'etat', 'environnement', 'taxeFonciere', 'disponibilite', 'consoEnergie', 'emissionsGES', 'depensesEnergie', 'refReseau', 'urlReseau', 'lat', 'lng', 'chauffage', 'annee', 'video', 'visite'];
const pickExtra = b => Object.fromEntries(EXTRA_KEYS.filter(k => b[k] !== undefined && b[k] !== '').map(k => [k, b[k]]));
const etapeOfStatut = s => /vendu/i.test(s || '') ? 'Vendu' : /compromis|acte/i.test(s || '') ? 'Compromis' : 'En vente';
function annonceToBien(a, b) {
  const isNew = !b; b = b || { id: a.id, created: new Date().toISOString() };
  Object.assign(b, { ref: b.ref || a.ref, annonceTitre: a.titre, titre: `${a.titre} — ${a.quartier || a.commune}`, type: a.type, commune: a.commune, surface: a.surface || '', pieces: a.pieces || '', terrain: a.terrain || '',
    dpe: a.dpe || '', ges: a.ges || '', prix: num(a.prix), prixVente: num(a.prix), statutAnnonce: a.statut || 'À vendre', exclusiviteAnnonce: a.exclusivite || '', honorairesAnnonce: a.honoraires || b.honorairesAnnonce || '',
    annonceDescription: a.description || '', photos: (a.photos || []).join('\n'), publie: 'Oui', datePublication: b.datePublication || a.datePublication || today() }, pickExtra(a));
  if (isNew) b.etape = etapeOfStatut(a.statut);
  return b;
}
async function importSiteAnnonces(silent) {
  try {
    const r = await fetch('/annonces.json', { cache: 'no-store' }); if (!r.ok) throw 0;
    const list = await r.json(); let added = 0;
    list.forEach(a => { const ex = byId('biens', a.id); if (ex) annonceToBien(a, ex); else { db.biens.push(annonceToBien(a)); added++; } });
    save(); if (!silent) toast(`${list.length} annonce(s) synchronisée(s), ${added} nouveau(x) bien(s)`); route(); return list.length;
  } catch (_) { if (!silent) toast('Fichier annonces.json introuvable'); return 0; }
}
let pendingImport = false;

function seedDemo() {
  pendingImport = true;
  const d = n => addDays(today(), n), now = new Date().toISOString();
  const C = o => { const r = { id: uid(), created: now, rgpd: 'Oui', ...o }; db.contacts.push(r); return r; };
  /* Contacts fictifs (démo) */
  const vLevast = C({ type: 'Vendeur', statut: 'En cours', prenom: 'Bernard', nom: 'Lecoq', telephone: '06 10 00 00 01', email: 'b.lecoq@exemple.fr', source: 'Recommandation', adresse: 'Le Vast' });
  const vMonte = C({ type: 'Vendeur', statut: 'En cours', prenom: 'Sylvie', nom: 'Marie', telephone: '06 10 00 00 02', source: 'Porteclés', adresse: 'Montebourg' });
  const v50130 = C({ type: 'Vendeur', statut: 'En cours', prenom: 'Hervé', nom: 'Postel', telephone: '06 10 00 00 03', email: 'h.postel@exemple.fr', source: 'Ancien client', adresse: 'Cherbourg-en-Cotentin (50130)' });
  const vRozel = C({ type: 'Vendeur', statut: 'En cours', prenom: 'Odile', nom: 'Hamel', telephone: '06 10 00 00 04', source: 'Pige (particulier)', adresse: 'Le Rozel' });
  const v50100 = C({ type: 'Vendeur', statut: 'En cours', prenom: 'Jean', nom: 'Fontaine', telephone: '06 10 00 00 05', source: 'Site web', adresse: 'Cherbourg (50100)' });
  const v50120 = C({ type: 'Vendeur', statut: 'Client', prenom: 'Claire', nom: 'Simon', telephone: '06 10 00 00 06', source: 'Recommandation', adresse: 'Cherbourg (50120)' });
  const aMartin = C({ type: 'Acquéreur', statut: 'En cours', prenom: 'Julie', nom: 'Martin', telephone: '06 20 00 00 01', email: 'julie.martin@exemple.fr', source: 'Site web', projet: 'Résidence principale', budget: 300000, financement: 'Accord de principe bancaire' });
  const aBenali = C({ type: 'Acquéreur', statut: 'Nouveau', prenom: 'Karim', nom: 'Benali', telephone: '06 20 00 00 02', email: 'k.benali@exemple.fr', source: 'Site web', projet: 'Mutation professionnelle', budget: 240000, relance: today() });
  const aLeroy = C({ type: 'Investisseur', statut: 'En cours', prenom: 'Thomas', nom: 'Leroy', telephone: '06 20 00 00 03', email: 't.leroy@exemple.fr', source: 'Google', projet: 'Investissement locatif', budget: 340000, financement: 'Accord de principe bancaire' });
  const aDurand = C({ type: 'Acquéreur', statut: 'Client', prenom: 'Lucas', nom: 'Durand', telephone: '06 20 00 00 04', source: 'Porteclés', projet: 'Primo-accession', budget: 240000, financement: 'Prêt à obtenir' });
  const pDupont = C({ type: 'Vendeur', statut: 'RDV fixé', prenom: 'Monique', nom: 'Dupont', telephone: '02 33 00 00 00', source: 'Notaire', adresse: 'Valognes', notes: 'Succession, maison à rafraîchir.' });
  const notaire = C({ type: 'Notaire', statut: 'Partenaire', prenom: 'Me Anne', nom: 'Lefèvre', societe: 'Étude notariale (exemple)', telephone: '02 33 11 11 11', source: 'Autre' });
  C({ type: 'Courtier', statut: 'Partenaire', prenom: 'Claire', nom: 'Lemoine', societe: 'Courtage crédit (exemple)', telephone: '06 22 33 44 55', source: 'Autre' });
  C({ type: 'Diagnostiqueur', statut: 'Partenaire', prenom: 'Marc', nom: 'Hue', societe: 'Diagnostics Cotentin (exemple)', telephone: '06 00 11 22 33', source: 'Autre' });

  /* Vos 6 biens actuels (repris de votre page conseiller) — compléter surfaces, photos et descriptifs */
  const U = id => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1400&q=70`, P = { a: 'photo-1570129477492-45c003edd2be', b: 'photo-1600585154340-be6161a56a0c', c: 'photo-1568605114967-8130f3a36994', d: 'photo-1560518883-ce09059eeffa', e: 'photo-1512917774080-9991f1c4c750', f: 'photo-1484154218962-a197022b5858', g: 'photo-1502672260266-1c1ef2d93688' };
  const HAI = 'Prix honoraires d\'agence inclus (H.A.I.) — détail des honoraires sur demande et selon le barème.';
  const B = o => { const r = { created: now, honorairesAnnonce: HAI, publie: 'Oui', ...o }; r.annonceTitre ||= r.titre; r.prixVente ||= r.prix; db.biens.push(r); return r; };
  const b1 = B({ id: 'io-levast', ref: 'IO-101', titre: 'Maison 5 pièces — Le Vast', etape: 'En vente', type: 'Maison', commune: 'Le Vast', pieces: 5, prix: 343000, vendeurId: vLevast.id, statutAnnonce: 'À vendre', datePublication: d(-9), photos: [U(P.a), U(P.f), U(P.g)].join('\n'), annonceDescription: 'Au Vast, dans le Val de Saire, maison de 5 pièces.\n\nAnnonce reprise de la page conseiller actuelle : photos, surfaces et descriptif complet à compléter.' });
  const b2 = B({ id: 'io-montebourg', ref: 'IO-102', titre: 'Maison — Montebourg', etape: 'En vente', type: 'Maison', commune: 'Montebourg', prix: 210000, vendeurId: vMonte.id, statutAnnonce: 'À vendre', datePublication: d(-17), photos: [U(P.d), U(P.f)].join('\n'), annonceDescription: 'À Montebourg, maison proche des commerces et des écoles.\n\nAnnonce reprise de la page conseiller actuelle : photos, surfaces et descriptif complet à compléter.' });
  const b3 = B({ id: 'io-cherbourg-50130', ref: 'IO-103', titre: 'Maison 6 pièces — Cherbourg-en-Cotentin', etape: 'Sous offre', type: 'Maison', commune: 'Cherbourg-en-Cotentin', pieces: 6, prix: 280000, vendeurId: v50130.id, statutAnnonce: 'Exclusivité', exclusiviteAnnonce: 'Oui', datePublication: d(-22), photos: [U(P.b), U(P.f), U(P.g)].join('\n'), annonceDescription: 'EXCLUSIVITÉ — À Cherbourg-en-Cotentin (50130), maison de 6 pièces.\n\nAnnonce reprise de la page conseiller actuelle : photos, surfaces et descriptif complet à compléter.' });
  const b4 = B({ id: 'io-lerozel', ref: 'IO-104', titre: 'Immeuble — Le Rozel', etape: 'En vente', type: 'Immeuble', commune: 'Le Rozel', pieces: 4, prix: 325000, vendeurId: vRozel.id, statutAnnonce: 'Exclusivité', exclusiviteAnnonce: 'Oui', datePublication: d(-32), photos: [U(P.e), U(P.g)].join('\n'), annonceDescription: 'EXCLUSIVITÉ — Au Rozel, sur la côte ouest, immeuble de 4 pièces : idéal investissement locatif.\n\nAnnonce reprise de la page conseiller actuelle : photos, surfaces et descriptif complet à compléter.' });
  const b5 = B({ id: 'io-cherbourg-50100', ref: 'IO-105', titre: 'Maison — Cherbourg', etape: 'Compromis', type: 'Maison', commune: 'Cherbourg', prix: 235000, vendeurId: v50100.id, statutAnnonce: 'Sous compromis', datePublication: d(-56), photos: [U(P.c), U(P.f)].join('\n'), annonceDescription: 'À Cherbourg (50100), maison. Acte en cours.\n\nAnnonce reprise de la page conseiller actuelle.' });
  const b6 = B({ id: 'io-cherbourg-50120', ref: 'IO-106', titre: 'Maison 4 pièces — Cherbourg', etape: 'Vendu', type: 'Maison', commune: 'Cherbourg', pieces: 4, prix: 195700, vendeurId: v50120.id, statutAnnonce: 'Vendu', datePublication: d(-97), photos: U(P.f), annonceDescription: 'À Cherbourg (50120), maison de 4 pièces. Vendue.' });

  const M = (b, o) => { const r = { id: uid(), created: now, numero: String(db.mandats.length + 101), typeMandat: 'Simple', charge: 'Acquéreur', vendeurId: b.vendeurId, bienId: b.id, prix: b.prix, titre: b.titre, ...o }; db.mandats.push(r); b.mandatId = r.id; return r; };
  const m1 = M(b1, { statut: 'En cours', dateSignature: d(-12), dateEcheance: d(78) });
  M(b2, { statut: 'En cours', dateSignature: d(-20), dateEcheance: d(70) });
  const m3 = M(b3, { statut: 'Sous offre', typeMandat: 'Exclusif', dateSignature: d(-25), dateEcheance: d(65) });
  M(b4, { statut: 'En cours', typeMandat: 'Exclusif', dateSignature: d(-35), dateEcheance: d(10) });
  const m5 = M(b5, { statut: 'Compromis', dateSignature: d(-60), dateEcheance: d(30) });
  const m6 = M(b6, { statut: 'Vendu', dateSignature: d(-100), dateEcheance: d(-10) });

  const R = o => { const r = { id: uid(), created: now, statut: 'Active', ...o }; db.recherches.push(r); return r; };
  R({ titre: 'Maison familiale 4 ch. — Martin', contactId: aMartin.id, projet: 'Résidence principale', typeBien: 'Maison', budgetMin: 220000, budgetMax: 300000, piecesMin: 5, secteurs: 'Cherbourg, Tourlaville, La Glacerie', financement: 'Accord de principe bancaire' });
  R({ titre: 'Maison avec jardin — Benali (mutation Naval Group)', contactId: aBenali.id, projet: 'Mutation professionnelle', typeBien: 'Maison', budgetMax: 240000, secteurs: 'Cherbourg, Montebourg, Valognes', financement: 'Non vérifié' });
  R({ titre: 'Immeuble de rapport — Leroy', contactId: aLeroy.id, projet: 'Investissement locatif', typeBien: 'Immeuble', budgetMax: 340000, secteurs: 'Le Rozel, Les Pieux, Cherbourg', financement: 'Accord de principe bancaire' });

  const V = o => db.visites.push({ id: uid(), created: now, type: '1re visite', bonSigne: 'Oui', ...o });
  V({ bienId: b3.id, acquereurId: aMartin.id, date: d(-8), statut: 'Effectuée', avis: 'Coup de cœur', prixPercu: 'Cohérent', retour: 'Aime la luminosité et le jardin, demande une contre-visite avec ses parents.', suite: 'Va faire une offre' });
  V({ bienId: b3.id, acquereurId: aMartin.id, date: d(-4), type: 'Contre-visite', statut: 'Effectuée', avis: 'Intéressé', prixPercu: 'Un peu élevé', retour: 'Offre à venir, prévoit de refaire la salle de bain.' });
  V({ bienId: b4.id, acquereurId: aLeroy.id, date: d(-6), statut: 'Effectuée', avis: 'À revoir (contre-visite)', prixPercu: 'Un peu élevé', retour: 'Veut les baux et la taxe foncière avant de se positionner.' });
  V({ bienId: b1.id, acquereurId: aBenali.id, date: d(-2), statut: 'Effectuée', avis: 'Pas intéressé', prixPercu: 'Trop élevé', retour: 'Hors budget, préfère un secteur plus proche de Cherbourg.' });
  V({ bienId: b2.id, acquereurId: aBenali.id, date: d(1), heure: '18:00', statut: 'Planifiée', bonSigne: 'Non' });
  V({ bienId: b4.id, acquereurId: aLeroy.id, date: d(3), heure: '10:30', type: 'Contre-visite', statut: 'Planifiée', bonSigne: 'Non' });

  db.offres.push({ id: uid(), created: now, bienId: b3.id, acquereurId: aMartin.id, montant: 268000, date: d(-2), validite: d(5), statut: 'Transmise au vendeur', financement: 'Accord de principe bancaire', apport: 40000, conditions: 'Condition suspensive d\'obtention de prêt de 245 000 € sur 25 ans.' });
  const oDurand = { id: uid(), created: now, bienId: b5.id, acquereurId: aDurand.id, montant: 235000, date: d(-50), validite: d(-43), statut: 'Acceptée', financement: 'Prêt à obtenir' }; db.offres.push(oDurand);

  db.ventes.push({ id: uid(), created: now, titre: 'Maison — Cherbourg (50100)', statut: 'Conditions suspensives', bienId: b5.id, mandatId: m5.id, vendeurId: v50100.id, acquereurId: aDurand.id, notaireVendeurId: notaire.id, prix: 235000, honoraires: 10000, dateOffre: d(-50), dateCompromis: d(-35), dateNotifSRU: d(-33), dateLimitePret: d(5), dateActe: d(40), sequestre: 11750, docs: DOCS_VENTE.slice(0, 7).join('|') });
  db.ventes.push({ id: uid(), created: now, titre: 'Maison 4 pièces — Cherbourg (50120)', statut: 'Acte signé', bienId: b6.id, mandatId: m6.id, vendeurId: v50120.id, prix: 195700, honoraires: 8700, dateCompromis: d(-80), dateActe: d(-12), docs: DOCS_VENTE.join('|') });

  db.estimations.push({ id: uid(), created: now, titre: 'Maison 5 p. — Valognes (succession Dupont)', statut: 'RDV fixé', contactId: pDupont.id, type: 'Maison', commune: 'Valognes', surface: 105, pieces: 5, terrain: 600, etat: 'Rafraîchissement', motif: 'Succession', dateRdv: d(2), heure: '11:00' });
  db.estimations.push({ id: uid(), created: now, titre: 'Appartement T3 — Tourlaville', statut: 'Avis remis', contactId: C({ type: 'Vendeur', statut: 'RDV fixé', prenom: 'Pierre', nom: 'Gosselin', telephone: '06 10 00 00 09', source: 'Site web' }).id, type: 'Appartement', commune: 'Tourlaville', surface: 68, pieces: 3, dpe: 'D', etat: 'Bon état', prixBas: 132000, prixHaut: 145000, prixConseille: 142000, prixSouhaite: 155000, dateRemise: d(-9), comparables: 'Rue des Algues, Tourlaville — 65 m² — 138 000 € — 2026\nAv. de Normandie — 71 m² — 147 000 € — 2026' });

  const PR = o => db.prospects.push({ id: uid(), created: now, source: 'Pige (particulier)', ...o });
  PR({ nom: 'M. Lebrun', telephone: '06 30 00 00 01', type: 'Maison', commune: 'La Glacerie', prix: 259000, surface: 120, statut: 'À appeler', relance: today(), enLigneDepuis: d(-45), notes: 'Annonce particulier depuis 45 jours, prix élevé.' });
  PR({ nom: 'Mme Vasseur', telephone: '06 30 00 00 02', type: 'Appartement', commune: 'Cherbourg-en-Cotentin', prix: 129000, statut: 'Appelé — à rappeler', relance: d(-1), enLigneDepuis: d(-20), notes: 'Ouverte à une estimation après les fêtes.' });
  PR({ nom: 'Famille Roger', type: 'Maison', commune: 'Les Pieux', source: 'Boîtage / terrain', statut: 'RDV estimation', relance: d(4) });

  const T = o => db.taches.push({ id: uid(), created: now, fait: 'À faire', ...o });
  T({ titre: 'Rappeler Karim Benali (demande web)', type: 'Appel', date: today(), heure: '10:00', contactId: aBenali.id });
  T({ titre: 'Relancer M. Gosselin après avis de valeur', type: 'Relance', date: today(), contactId: db.estimations[1].contactId });
  T({ titre: 'Envoyer baux et taxe foncière à T. Leroy', type: 'Administratif', date: d(1), contactId: aLeroy.id, bienId: b4.id });
  T({ titre: 'Point condition de prêt — dossier Durand', type: 'Relance', date: d(3), contactId: aDurand.id });
  T({ titre: 'Renouvellement mandat Le Rozel', type: 'RDV vendeur', date: d(7), contactId: vRozel.id, mandatId: db.mandats[3].id });

  db.interactions.push({ id: uid(), contactId: vLevast.id, mandatId: m1.id, type: 'Compte-rendu', resume: 'Compte-rendu vendeur envoyé', date: new Date(Date.now() - 3 * 864e5).toISOString() });
  db.interactions.push({ id: uid(), contactId: v50130.id, mandatId: m3.id, type: 'Compte-rendu', resume: 'Compte-rendu vendeur envoyé', date: new Date(Date.now() - 18 * 864e5).toISOString() });
  [[aMartin, 'Appel', 'Offre à 268 000 € — attend la réponse du vendeur'], [aLeroy, 'E-mail', 'Envoi du dossier locatif Le Rozel'], [v50130, 'Appel', 'Offre transmise au vendeur, réfléchit jusqu\'à vendredi'], [aBenali, 'Note', 'Demande reçue via le site']]
    .forEach(([c, t, r], i) => db.interactions.push({ id: uid(), contactId: c.id, type: t, resume: r, date: new Date(Date.now() - i * 864e5).toISOString() }));
  db.factures.push({ id: uid(), created: now, numero: `F-${new Date().getFullYear()}-001`, statut: 'Payée', destinataire: db.settings.reseau, date: d(-10), echeance: d(20), datePaiement: d(-2), libelle: 'Commission sur vente — Maison 4 pièces Cherbourg (50120)', montantTTC: Math.round(commission(8700)), tauxTVA: 0, venteId: db.ventes[1].id });
  db.settings.demo = true;
  ['taches', 'visites', 'estimations'].forEach(k => db[k].forEach(x => { x.demo = 1; })); // fictifs : ne bloquent pas les créneaux réservables sur le site
}
/* ---------- Démarrage ---------- */
function start() {
  try { if (localStorage.getItem('io_nostat') !== '0') localStorage.setItem('io_nostat', '1'); } catch (_) {} // vos propres visites du site ne sont pas comptées (réglable dans Tunnel du site)
  buildNav(); route(); setupSearch();
  if (MODE === 'server') { const sp = document.createElement('span'); sp.id = 'sync'; sp.className = 'muted'; sp.style.fontSize = '.82rem'; $('.top').insertBefore(sp, $('#quick-add')); setSync('✓'); }
  addEventListener('hashchange', route);
  $('#quick-add').onclick = quickAdd;
  $('#menu-btn').onclick = e => { e.stopPropagation(); $('.side').classList.toggle('open'); };
  document.addEventListener('click', e => { const sd = $('.side'); if (sd.classList.contains('open') && !sd.contains(e.target)) sd.classList.remove('open'); });
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.closest('[data-close]')) closeModal(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
  addEventListener('storage', e => { if (e.key === 'cci_inbox') { updateCounts(); if (current === 'inbox') route(); } });
}
async function afterStart() { if (pendingImport) { pendingImport = false; await importSiteAnnonces(true); } await autoInbox(); if (MODE === 'local') setInterval(autoInbox, 30000); }
async function boot() {
  let status = null;
  try { const r = await fetch('/api/status', { cache: 'no-store' }); if (r.ok && (r.headers.get('content-type') || '').includes('json')) status = await r.json(); } catch (_) {}
  if (status && status.server) {
    MODE = 'server';
    if (!status.authed) {
      $('#lock').hidden = false; $('#app').hidden = true;
      $('#lock-pin').type = 'password'; $('#lock-pin').placeholder = 'Mot de passe'; $('#lock-pin').removeAttribute('inputmode');
      $('.lock-box p').textContent = status.configured ? 'Entrez votre mot de passe' : (status.hint || 'Définissez la variable ADMIN_PASSWORD sur le serveur pour activer le CRM.');
      $('#lock-form').onsubmit = async e => { e.preventDefault();
        const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: $('#lock-pin').value }) });
        if (!r.ok) { $('#lock-err').textContent = (await r.json().catch(() => ({}))).error || 'Erreur'; return; }
        $('#lock').hidden = true; $('#app').hidden = false; await loadServer(); start(); afterStart();
      };
      return;
    }
    await loadServer(); start(); afterStart(); setInterval(refreshInbox, 60000); return;
  }
  loadLocal();
  if (db.settings.pin && !sessionStorage.getItem('cci_unlocked')) {
    $('#lock').hidden = false; $('#app').hidden = true;
    $('#lock-form').onsubmit = async e => { e.preventDefault(); if (await hash($('#lock-pin').value) === db.settings.pin) { sessionStorage.setItem('cci_unlocked', '1'); $('#lock').hidden = true; $('#app').hidden = false; start(); afterStart(); } else $('#lock-err').textContent = 'Code incorrect'; };
  } else { start(); afterStart(); }
}
boot();
})();
