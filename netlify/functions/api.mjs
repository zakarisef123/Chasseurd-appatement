/*
 * API du CRM sur Netlify (même contrat que server.js) :
 * données dans Netlify Blobs, connexion par mot de passe (variable ADMIN_PASSWORD,
 * ou mot de passe changé depuis le CRM), demandes du site, rendez-vous en ligne, photos, sauvegardes quotidiennes.
 */
import { getStore } from '@netlify/blobs';
import crypto from 'node:crypto';
import rdv from '../rdv.cjs';
import stats from '../stats.cjs';

export const config = { path: ['/api/*', '/uploads/*'] };

const SESSION_DAYS = 30;
const store = () => getStore({ name: 'crm', consistency: 'strong' });
const json = (code, body, headers = {}) => new Response(JSON.stringify(body), { status: code, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });
const clip = (v, n = 2000) => String(v ?? '').slice(0, n);
const today = () => new Date().toISOString().slice(0, 10);

async function secret(s) {
  let v = await s.get('auth/secret');
  if (!v) { v = crypto.randomBytes(32).toString('hex'); await s.set('auth/secret', v); }
  return v;
}
const hmac = (key, v) => crypto.createHmac('sha256', key).update(v).digest('hex');
const cookies = req => Object.fromEntries((req.headers.get('cookie') || '').split(';').map(c => c.trim().split('=').map(x => { try { return decodeURIComponent(x); } catch (_) { return x; } })).filter(c => c[0]));
async function authed(req, s) {
  const t = cookies(req).cci_session; if (!t) return false;
  const [exp, sig] = t.split('.');
  if (!exp || !sig || +exp < Date.now()) return false;
  const good = hmac(await secret(s), exp);
  return sig.length === good.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good));
}
const scrypt = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');
async function checkPassword(s, pw) {
  if (typeof pw !== 'string' || !pw) return false;
  const stored = await s.get('auth/password', { type: 'json' });
  if (stored && stored.salt) { const h = scrypt(pw, stored.salt); return crypto.timingSafeEqual(Buffer.from(h), Buffer.from(stored.hash)); }
  const env = process.env.ADMIN_PASSWORD || '';
  return !!env && pw.length === env.length && crypto.timingSafeEqual(Buffer.from(pw), Buffer.from(env));
}
async function configured(s) { return !!process.env.ADMIN_PASSWORD || !!(await s.get('auth/password')); }

async function tooMany(s, ip) {
  const k = 'auth/fails/' + hmac('ip', ip || '?').slice(0, 24);
  const a = ((await s.get(k, { type: 'json' })) || []).filter(t => Date.now() - t < 15 * 60e3);
  return { blocked: a.length >= 8, fail: async () => { a.push(Date.now()); await s.setJSON(k, a); } };
}

/* anti-abus des formulaires du site : 8 envois par quart d'heure et par adresse IP */
async function leadFlood(s, ip) {
  const k = 'leads/ip/' + hmac('lead', ip || '?').slice(0, 24);
  const a = ((await s.get(k, { type: 'json' })) || []).filter(t => Date.now() - t < 15 * 60e3);
  if (a.length >= 8) return true;
  a.push(Date.now()); await s.setJSON(k, a); return false;
}

const EXTRA = ['video', 'visite', 'quartier', 'cp', 'chambres', 'sdb', 'salleEau', 'wc', 'garages', 'parkings', 'cuisine', 'etat', 'environnement', 'taxeFonciere', 'disponibilite', 'consoEnergie', 'emissionsGES', 'depensesEnergie', 'refReseau', 'urlReseau', 'lat', 'lng', 'chauffage', 'annee'];
function publicAnnonces(db) {
  if (!db || !Array.isArray(db.biens)) return [];
  return db.biens.filter(b => b.publie === 'Oui').map(b => ({
    id: b.id, ref: b.ref || '', titre: b.annonceTitre || b.titre || '', type: b.type || '', commune: b.commune || '',
    surface: b.surface || '', pieces: b.pieces || '', chambres: b.chambres || '', terrain: b.terrain || '', dpe: b.dpe || '', ges: b.ges || '',
    prix: b.prixVente || b.prix || '', honoraires: b.honorairesAnnonce || '', statut: b.statutAnnonce || 'À vendre', description: b.annonceDescription || '',
    atouts: b.pointsForts || '', photos: String(b.photos || '').split(/\n+/).map(x => x.trim()).filter(Boolean), exclusivite: b.exclusiviteAnnonce || '',
    datePublication: b.datePublication || '', annee: b.annee || '', chauffage: b.chauffage || '', etage: b.etage || '', charges: b.chargesCopro || '', lots: b.lotsCopro || '',
    lat: b.lat || '', lng: b.lng || '',
    ...Object.fromEntries(EXTRA.filter(k => b[k] !== undefined && b[k] !== '').map(k => [k, b[k]]))
  })).sort((a, b) => (b.datePublication || '').localeCompare(a.datePublication || ''));
}

/* mesure d'audience anonyme : compteurs par jour, une entrée « stats/AAAA-MM » par mois (écriture conditionnelle, 25 mois conservés) */
async function addStat(s, ev) {
  const date = stats.today(), key = 'stats/' + date.slice(0, 7);
  for (let i = 0; i < 10; i++) {
    if (i) await new Promise(r => setTimeout(r, 20 + Math.random() * 60 * i)); // écriture concurrente : on relit et on réessaie
    const cur = await s.getWithMetadata(key, { type: 'json' });
    const month = stats.add(cur ? cur.data : {}, ev, date);
    const r = await s.setJSON(key, month, cur ? (cur.etag ? { onlyIfMatch: cur.etag } : {}) : { onlyIfNew: true });
    if (!r || r.modified !== false) {
      if (!cur) { const { blobs } = await s.list({ prefix: 'stats/' }); for (const k of stats.expired(blobs.map(x => x.key.slice(6)))) await s.delete('stats/' + k); }
      return;
    }
  }
}

async function readBody(req) {
  const type = req.headers.get('content-type') || '';
  const raw = await req.text();
  if (type.includes('application/json')) return JSON.parse(raw || '{}');
  return Object.fromEntries(new URLSearchParams(raw));
}

export default async (req, context) => {
  const url = new URL(req.url), p = url.pathname, m = req.method, s = store();
  const ip = context.ip || req.headers.get('x-nf-client-connection-ip') || '';
  try {
    /* photos */
    if (p.startsWith('/uploads/')) {
      const r = await s.getWithMetadata('uploads/' + p.slice(9).replace(/[^\w.-]/g, ''), { type: 'arrayBuffer' });
      if (!r) return new Response('Introuvable', { status: 404 });
      return new Response(r.data, { headers: { 'Content-Type': r.metadata?.type || 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable' } });
    }
    if (p === '/api/status' && m === 'GET') {
      // tant qu'aucun mot de passe n'est défini, le CRM reste en mode local (comme sans serveur)
      if (!(await configured(s))) return json(200, { server: false, configured: false });
      return json(200, { server: true, authed: await authed(req, s), configured: true });
    }
    if (p === '/api/annonces' && m === 'GET') {
      const db = await s.get('db', { type: 'json' });
      if (!db) return json(404, { error: 'CRM pas encore initialisé' }); // le site utilise alors annonces.json
      return json(200, publicAnnonces(db), { 'Cache-Control': 'public, max-age=30' });
    }

    /* créneaux libres pour la prise de rendez-vous en ligne (calculés depuis l'agenda du CRM) */
    if (p === '/api/slots' && m === 'GET') {
      if (!(await configured(s))) return json(503, { error: 'CRM en ligne non activé' }); // le site propose alors des créneaux indicatifs
      const type = url.searchParams.get('type') || 'estimation';
      if (!rdv.TYPES[type]) return json(400, { error: 'Type de rendez-vous inconnu' });
      const [db, inbox] = await Promise.all([s.get('db', { type: 'json' }), s.get('inbox', { type: 'json' })]);
      return json(200, rdv.slots(db, inbox || [], type));
    }

    /* mesure d'audience : enregistrée même avant l'activation du CRM ; réponse vide dans tous les cas */
    if (p === '/api/events' && m === 'POST') {
      let b = null;
      try { const raw = await req.text(); if (raw.length <= 4000) b = JSON.parse(raw); } catch (_) { /* événement illisible : ignoré */ }
      const ev = stats.clean(b, req.headers.get('user-agent'));
      if (ev) await addStat(s, ev);
      return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
    }

    if (p === '/api/leads' && m === 'POST') {
      if (!(await configured(s))) return json(503, { error: 'CRM en ligne non activé' }); // le site bascule sur Netlify Forms
      const b = await readBody(req);
      if (b['bot-field']) return json(200, { ok: true });
      if (!b.email && !b.telephone) return json(400, { error: 'Coordonnées manquantes' });
      if (await leadFlood(s, ip)) return json(429, { error: 'Trop de demandes, merci de réessayer plus tard' });
      const keep = ['kind', 'type', 'prenom', 'nom', 'email', 'telephone', 'budget', 'type_bien', 'secteurs', 'commune_bien', 'surface', 'message', 'annonce_ref', 'annonce_id', 'adresse', 'delai', 'pieces', 'etat', 'atouts', 'estimation_basse', 'estimation_haute', 'creneau', 'projet', 'financement', 'langue', 'demande', 'canal', 'page'];
      const lead = { id: crypto.randomUUID(), recu: new Date().toISOString(), source: 'Site web' };
      for (const k of keep) if (b[k]) lead[k] = clip(b[k]);
      if (lead.kind && !['rdv', 'alerte'].includes(lead.kind)) delete lead.kind;
      if (lead.langue && !['fr', 'en'].includes(lead.langue)) delete lead.langue; // langue du site d'où vient la demande
      if (lead.kind === 'alerte' && b.criteres) { try { lead.criteres = JSON.stringify(JSON.parse(clip(b.criteres, 4000))); } catch (_) { /* critères illisibles : l'alerte garde le message */ } }
      const inbox = (await s.get('inbox', { type: 'json' })) || [];
      if (lead.kind === 'rdv') {
        const type = String(b.rdv_type || ''), date = String(b.rdv_date || ''), heure = String(b.rdv_heure || '');
        if (!rdv.TYPES[type] || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(heure)) return json(400, { error: 'Rendez-vous invalide' });
        const db = await s.get('db', { type: 'json' });
        if (!rdv.isFree(db, inbox, type, date, heure)) return json(409, { error: 'Ce créneau n\'est plus disponible' });
        Object.assign(lead, { rdv_type: type, rdv_date: date, rdv_heure: heure, rdv_duree: String(rdv.settings(db).types[type].duree) });
      }
      inbox.push(lead); await s.setJSON('inbox', inbox.slice(-2000));
      return json(200, { ok: true });
    }

    if (p === '/api/login' && m === 'POST') {
      if (!(await configured(s))) return json(503, { error: 'Mot de passe non configuré (variable ADMIN_PASSWORD sur Netlify).' });
      const lim = await tooMany(s, ip);
      if (lim.blocked) return json(429, { error: 'Trop de tentatives, réessayez dans 15 minutes' });
      const b = await readBody(req);
      if (!(await checkPassword(s, b.password))) { await lim.fail(); return json(401, { error: 'Mot de passe incorrect' }); }
      const exp = String(Date.now() + SESSION_DAYS * 864e5);
      return json(200, { ok: true }, { 'Set-Cookie': `cci_session=${exp}.${hmac(await secret(s), exp)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_DAYS * 86400}` });
    }
    if (p === '/api/logout' && m === 'POST') return json(200, { ok: true }, { 'Set-Cookie': 'cci_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0' });

    /* --- routes protégées --- */
    if (!(await authed(req, s))) return json(401, { error: 'Non connecté' });

    if (p === '/api/password' && m === 'POST') {
      const b = await readBody(req);
      if (!(await checkPassword(s, b.current))) return json(401, { error: 'Mot de passe actuel incorrect' });
      if (typeof b.next !== 'string' || b.next.length < 8) return json(400, { error: '8 caractères minimum' });
      const salt = crypto.randomBytes(16).toString('hex');
      await s.setJSON('auth/password', { salt, hash: scrypt(b.next, salt), changed: new Date().toISOString() });
      await s.set('auth/secret', crypto.randomBytes(32).toString('hex')); // déconnecte les autres appareils
      const exp = String(Date.now() + SESSION_DAYS * 864e5);
      return json(200, { ok: true }, { 'Set-Cookie': `cci_session=${exp}.${hmac(await secret(s), exp)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_DAYS * 86400}` });
    }
    if (p === '/api/db' && m === 'GET') return json(200, (await s.get('db', { type: 'json' })) || null);
    if (p === '/api/db' && m === 'PUT') {
      const data = JSON.parse(await req.text());
      if (!data || typeof data !== 'object' || !Array.isArray(data.contacts)) return json(400, { error: 'Format invalide' });
      const prev = await s.get('db');
      const bk = 'backups/db-' + today() + '.json';
      if (prev && !(await s.get(bk))) {
        await s.set(bk, prev);
        const { blobs } = await s.list({ prefix: 'backups/' });
        const old = blobs.map(x => x.key).sort().slice(0, -60);
        for (const k of old) await s.delete(k);
      }
      await s.setJSON('db', data);
      return json(200, { ok: true, saved: new Date().toISOString() });
    }
    if (p === '/api/inbox' && m === 'GET') return json(200, (await s.get('inbox', { type: 'json' })) || []);
    if (p === '/api/stats' && m === 'GET') {
      const { from, to } = stats.period(url.searchParams.get('days'));
      const keys = stats.monthsBetween(from, to);
      const months = Object.fromEntries(await Promise.all(keys.map(async k => [k, (await s.get('stats/' + k, { type: 'json' })) || {}])));
      return json(200, { from, to, days: stats.days(months, from, to) });
    }
    if (p.startsWith('/api/inbox/') && m === 'DELETE') {
      const id = decodeURIComponent(p.slice(11));
      await s.setJSON('inbox', ((await s.get('inbox', { type: 'json' })) || []).filter(l => l.id !== id));
      return json(200, { ok: true });
    }
    if (p === '/api/upload' && m === 'POST') {
      const b = JSON.parse(await req.text());
      const mt = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(b.data || '');
      if (!mt) return json(400, { error: 'Image JPEG, PNG ou WebP attendue' });
      const name = crypto.randomUUID() + '.' + (mt[1] === 'jpeg' ? 'jpg' : mt[1]);
      const buf = Buffer.from(mt[2], 'base64');
      await s.set('uploads/' + name, buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), { metadata: { type: 'image/' + mt[1] } });
      return json(200, { url: '/uploads/' + name });
    }
    if (p === '/api/backups' && m === 'GET') {
      const { blobs } = await s.list({ prefix: 'backups/' });
      return json(200, blobs.map(x => x.key.slice(8)).sort().reverse());
    }
    if (p.startsWith('/api/backups/') && m === 'GET') {
      const d = await s.get('backups/' + p.slice(13).replace(/[^\w.-]/g, ''), { type: 'json' });
      return d ? json(200, d) : json(404, { error: 'Introuvable' });
    }
    return json(404, { error: 'Introuvable' });
  } catch (e) {
    if (e instanceof SyntaxError) return json(400, { error: 'Requête invalide' });
    console.error(e);
    return json(500, { error: 'Erreur serveur' });
  }
};
