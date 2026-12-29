#!/usr/bin/env node
/*
 * Serveur du site + CRM — aucune dépendance (Node 18+).
 *   ADMIN_PASSWORD=monMotDePasse node server.js
 * Variables : PORT (3000), ADMIN_PASSWORD (obligatoire en production), DATA_DIR (./data)
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const rdv = require('./netlify/rdv.cjs');
const stats = require('./netlify/stats.cjs');

const ROOT = __dirname;
const DATA = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
const UPLOADS = path.join(DATA, 'uploads');
const BACKUPS = path.join(DATA, 'backups');
const STATS = path.join(DATA, 'stats');
const DB_FILE = path.join(DATA, 'db.json');
const INBOX_FILE = path.join(DATA, 'inbox.json');
const PORT = +process.env.PORT || 3000;
const PASSWORD = process.env.ADMIN_PASSWORD || '';
const SESSION_DAYS = 30;

for (const d of [DATA, UPLOADS, BACKUPS, STATS]) fs.mkdirSync(d, { recursive: true });
const secretFile = path.join(DATA, '.secret');
if (!fs.existsSync(secretFile)) fs.writeFileSync(secretFile, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
const SECRET = fs.readFileSync(secretFile, 'utf8').trim();
if (!PASSWORD) console.warn(' ADMIN_PASSWORD non défini : le CRM est inaccessible tant que vous ne le définissez pas.');

/* ---------- utilitaires ---------- */
const readJSON = (f, def) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (_) { return def; } };
function writeJSON(f, data) { const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(data)); fs.renameSync(tmp, f); }
function backup() {
  if (!fs.existsSync(DB_FILE)) return;
  const f = path.join(BACKUPS, `db-${new Date().toISOString().slice(0, 10)}.json`);
  if (!fs.existsSync(f)) {
    fs.copyFileSync(DB_FILE, f);
    const all = fs.readdirSync(BACKUPS).filter(x => x.startsWith('db-')).sort();
    while (all.length > 60) fs.unlinkSync(path.join(BACKUPS, all.shift()));
  }
}
const send = (res, code, body, headers = {}) => {
  const isObj = typeof body === 'object' && !Buffer.isBuffer(body);
  res.writeHead(code, { 'Content-Type': isObj ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(isObj ? JSON.stringify(body) : body);
};
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(Object.assign(new Error('Trop volumineux'), { code: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}
function parseBody(raw, type) {
  if ((type || '').includes('application/json')) return JSON.parse(raw || '{}');
  return Object.fromEntries(new URLSearchParams(raw));
}
const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').map(c => c.trim().split('=').map(decodeURIComponent)).filter(c => c[0]));
const sign = v => crypto.createHmac('sha256', SECRET).update(v).digest('hex');
function makeToken() { const exp = Date.now() + SESSION_DAYS * 864e5; return exp + '.' + sign(String(exp)); }
function authed(req) {
  const t = cookies(req).cci_session; if (!t) return false;
  const [exp, sig] = t.split('.');
  if (!exp || !sig || +exp < Date.now()) return false;
  const good = sign(exp);
  return sig.length === good.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good));
}
const attempts = new Map();
function tooMany(ip) {
  const now = Date.now(), a = (attempts.get(ip) || []).filter(t => now - t < 15 * 60e3);
  attempts.set(ip, a); return a.length >= 8;
}
const leadHits = new Map();
function leadFlood(ip) {
  const now = Date.now(), a = (leadHits.get(ip) || []).filter(t => now - t < 60 * 60e3);
  a.push(now); leadHits.set(ip, a); return a.length > 20;
}
const clip = (v, n = 2000) => String(v ?? '').slice(0, n);

/* ---------- mesure d'audience anonyme (compteurs par jour, un fichier par mois, 25 mois conservés) ---------- */
function addStat(ev) {
  const date = stats.today(), f = path.join(STATS, date.slice(0, 7) + '.json'), fresh = !fs.existsSync(f);
  writeJSON(f, stats.add(readJSON(f, {}), ev, date));
  if (fresh) for (const k of stats.expired(fs.readdirSync(STATS).filter(x => /^\d{4}-\d{2}\.json$/.test(x)).map(x => x.slice(0, 7)))) fs.unlinkSync(path.join(STATS, k + '.json'));
}

/* ---------- annonces publiques ---------- */
const EXTRA = ['video', 'visite', 'quartier', 'cp', 'chambres', 'sdb', 'salleEau', 'wc', 'garages', 'parkings', 'cuisine', 'etat', 'environnement', 'taxeFonciere', 'disponibilite', 'consoEnergie', 'emissionsGES', 'depensesEnergie', 'refReseau', 'urlReseau', 'lat', 'lng', 'chauffage', 'annee'];
function publicAnnonces() {
  const db = readJSON(DB_FILE, null);
  if (!db || !Array.isArray(db.biens)) return [];
  return db.biens.filter(b => b.publie === 'Oui').map(b => ({
    id: b.id, ref: b.ref || '', titre: b.annonceTitre || b.titre || '', type: b.type || '', commune: b.commune || '',
    surface: b.surface || '', pieces: b.pieces || '', chambres: b.chambres || '', terrain: b.terrain || '', dpe: b.dpe || '', ges: b.ges || '',
    prix: b.prixVente || b.prix || '', honoraires: b.honorairesAnnonce || '', statut: b.statutAnnonce || 'À vendre', description: b.annonceDescription || '',
    atouts: b.pointsForts || '', photos: String(b.photos || '').split(/\n+/).map(s => s.trim()).filter(Boolean), exclusivite: b.exclusiviteAnnonce || '',
    datePublication: b.datePublication || '', annee: b.annee || '', chauffage: b.chauffage || '', etage: b.etage || '', charges: b.chargesCopro || '', lots: b.lotsCopro || '',
    lat: b.lat || '', lng: b.lng || '',
    ...Object.fromEntries(EXTRA.filter(k => b[k] !== undefined && b[k] !== '').map(k => [k, b[k]]))
  })).sort((a, b) => (b.datePublication || '').localeCompare(a.datePublication || ''));
}

/* ---------- API ---------- */
async function api(req, res, url) {
  const p = url.pathname, m = req.method;
  const ip = req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress;

  if (p === '/api/status' && m === 'GET') return send(res, 200, { server: true, authed: authed(req), configured: !!PASSWORD });

  if (p === '/api/annonces' && m === 'GET') return send(res, 200, publicAnnonces(), { 'Cache-Control': 'public, max-age=60' });

  /* créneaux libres pour la prise de rendez-vous en ligne (calculés depuis l'agenda du CRM) */
  if (p === '/api/slots' && m === 'GET') {
    const type = url.searchParams.get('type') || 'estimation';
    if (!rdv.TYPES[type]) return send(res, 400, { error: 'Type de rendez-vous inconnu' });
    return send(res, 200, rdv.slots(readJSON(DB_FILE, null), readJSON(INBOX_FILE, []), type));
  }

  /* mesure d'audience : réponse vide dans tous les cas */
  if (p === '/api/events' && m === 'POST') {
    let b = null;
    try { b = JSON.parse(await readBody(req, 4e3)); } catch (_) { /* événement illisible : ignoré */ }
    const ev = stats.clean(b, req.headers['user-agent']);
    if (ev) addStat(ev);
    res.writeHead(204, { 'Cache-Control': 'no-store' }); return res.end();
  }

  if (p === '/api/leads' && m === 'POST') {
    if (leadFlood(ip)) return send(res, 429, { error: 'Trop de demandes' });
    const b = parseBody(await readBody(req, 50e3), req.headers['content-type']);
    if (b['bot-field']) return send(res, 200, { ok: true });
    if (!b.email && !b.telephone) return send(res, 400, { error: 'Coordonnées manquantes' });
    const keep = ['kind', 'type', 'prenom', 'nom', 'email', 'telephone', 'budget', 'type_bien', 'secteurs', 'commune_bien', 'surface', 'message', 'annonce_ref', 'annonce_id', 'adresse', 'delai', 'pieces', 'etat', 'atouts', 'estimation_basse', 'estimation_haute', 'creneau', 'projet', 'financement', 'langue', 'demande', 'canal', 'page'];
    const lead = { id: crypto.randomUUID(), recu: new Date().toISOString(), source: 'Site web' };
    for (const k of keep) if (b[k]) lead[k] = clip(b[k]);
    if (lead.kind && !['rdv', 'alerte'].includes(lead.kind)) delete lead.kind;
      if (lead.langue && !['fr', 'en'].includes(lead.langue)) delete lead.langue; // langue du site d'où vient la demande
    if (lead.kind === 'alerte' && b.criteres) { try { lead.criteres = JSON.stringify(JSON.parse(clip(b.criteres, 4000))); } catch (_) { /* critères illisibles : l'alerte garde le message */ } }
    const inbox = readJSON(INBOX_FILE, []);
    if (lead.kind === 'rdv') {
      const type = String(b.rdv_type || ''), date = String(b.rdv_date || ''), heure = String(b.rdv_heure || '');
      if (!rdv.TYPES[type] || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(heure)) return send(res, 400, { error: 'Rendez-vous invalide' });
      const db = readJSON(DB_FILE, null);
      if (!rdv.isFree(db, inbox, type, date, heure)) return send(res, 409, { error: 'Ce créneau n\'est plus disponible' });
      Object.assign(lead, { rdv_type: type, rdv_date: date, rdv_heure: heure, rdv_duree: String(rdv.settings(db).types[type].duree) });
    }
    inbox.push(lead); writeJSON(INBOX_FILE, inbox.slice(-2000));
    return send(res, 200, { ok: true });
  }

  if (p === '/api/login' && m === 'POST') {
    if (!PASSWORD) return send(res, 503, { error: 'ADMIN_PASSWORD non configuré sur le serveur' });
    if (tooMany(ip)) return send(res, 429, { error: 'Trop de tentatives, réessayez dans 15 minutes' });
    const b = parseBody(await readBody(req, 5e3), req.headers['content-type']);
    const ok = typeof b.password === 'string' && b.password.length === PASSWORD.length && crypto.timingSafeEqual(Buffer.from(b.password), Buffer.from(PASSWORD));
    if (!ok) { attempts.get(ip).push(Date.now()); return send(res, 401, { error: 'Mot de passe incorrect' }); }
    const secure = req.headers['x-forwarded-proto'] === 'https' || req.socket.encrypted ? '; Secure' : '';
    return send(res, 200, { ok: true }, { 'Set-Cookie': `cci_session=${makeToken()}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_DAYS * 86400}${secure}` });
  }
  if (p === '/api/logout' && m === 'POST') return send(res, 200, { ok: true }, { 'Set-Cookie': 'cci_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });

  /* --- routes protégées --- */
  if (!authed(req)) return send(res, 401, { error: 'Non connecté' });

  if (p === '/api/db' && m === 'GET') return send(res, 200, readJSON(DB_FILE, null));
  if (p === '/api/db' && m === 'PUT') {
    const raw = await readBody(req, 30e6); const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || !Array.isArray(data.contacts)) return send(res, 400, { error: 'Format invalide' });
    backup(); writeJSON(DB_FILE, data); return send(res, 200, { ok: true, saved: new Date().toISOString() });
  }
  if (p === '/api/inbox' && m === 'GET') return send(res, 200, readJSON(INBOX_FILE, []));
  if (p === '/api/stats' && m === 'GET') {
    const { from, to } = stats.period(url.searchParams.get('days'));
    const months = Object.fromEntries(stats.monthsBetween(from, to).map(k => [k, readJSON(path.join(STATS, k + '.json'), {})]));
    return send(res, 200, { from, to, days: stats.days(months, from, to) });
  }
  if (p.startsWith('/api/inbox/') && m === 'DELETE') {
    const id = decodeURIComponent(p.slice(11)); writeJSON(INBOX_FILE, readJSON(INBOX_FILE, []).filter(l => l.id !== id)); return send(res, 200, { ok: true });
  }
  if (p === '/api/upload' && m === 'POST') {
    const b = JSON.parse(await readBody(req, 15e6));
    const mt = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(b.data || '');
    if (!mt) return send(res, 400, { error: 'Image JPEG, PNG ou WebP attendue' });
    const name = crypto.randomUUID() + '.' + (mt[1] === 'jpeg' ? 'jpg' : mt[1]);
    fs.writeFileSync(path.join(UPLOADS, name), Buffer.from(mt[2], 'base64'));
    return send(res, 200, { url: '/uploads/' + name });
  }
  if (p === '/api/backups' && m === 'GET') return send(res, 200, fs.readdirSync(BACKUPS).filter(x => x.endsWith('.json')).sort().reverse());
  return send(res, 404, { error: 'Introuvable' });
}

/* ---------- fichiers statiques ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
const BLOCKED = /^\/(data|node_modules|\.git|site-src|netlify|wordpress)(\/|$)|^\/(server\.js|package(-lock)?\.json|\.env.*)$/;
function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  let file;
  if (p.startsWith('/uploads/')) file = path.join(UPLOADS, path.basename(p));
  else {
    if (BLOCKED.test(p) || p.split('/').some(s => s.startsWith('.'))) return send(res, 404, 'Introuvable');
    if (p.endsWith('/')) p += 'index.html';
    file = path.join(ROOT, p);
    if (!file.startsWith(ROOT + path.sep)) return send(res, 403, 'Interdit');
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) { res.writeHead(301, { Location: p + '/' }); return res.end(); }
  }
  fs.readFile(file, (err, buf) => {
    if (err) { const nf = path.join(ROOT, /^\/en(\/|$)/.test(p) ? 'en/404.html' : '404.html'); return fs.readFile(nf, (e2, b2) => e2 ? send(res, 404, 'Page introuvable') : (res.writeHead(404, { 'Content-Type': MIME['.html'] }), res.end(b2))); }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
    res.end(buf);
  });
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (url.pathname.startsWith('/crm')) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Méthode non autorisée');
    serveStatic(req, res, url);
  } catch (e) {
    send(res, e.code === 413 ? 413 : e instanceof SyntaxError ? 400 : 500, { error: e.code === 413 ? 'Trop volumineux' : e instanceof SyntaxError ? 'Requête invalide' : 'Erreur serveur' });
    if (!(e instanceof SyntaxError) && e.code !== 413) console.error(e);
  }
}).listen(PORT, () => console.log(`Site : http://localhost:${PORT}  ·  CRM : http://localhost:${PORT}/crm/`));
