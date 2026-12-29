'use strict';
/*
 * Mesure d'audience du site et de son tunnel de conversion, anonyme et sans cookie.
 * Le site envoie de petits événements (page vue, estimation commencée, demande envoyée…) ;
 * le serveur ne garde que des compteurs par jour (heure de Paris), regroupés par mois :
 * aucune adresse IP, aucun identifiant, aucune donnée personnelle.
 * Même logique dans server.js, la fonction Netlify (api.mjs) et l'extension WordPress (inc/stats.php).
 *
 * Un jour : { pv, en, v:{groupe}, e:{source}, lp:{page d'entrée}, rf:{autre site}, f:{événement}, c:{source}, dc:{source} }
 *   pv : pages vues · en : dont pages anglaises · v : vues par type de page · e : entrées (visites) par source
 *   lp : pages d'entrée · rf : sites référents hors catégories connues · f : étapes du tunnel
 *   c : demandes par source d'arrivée · dc : clics Appeler / WhatsApp / e-mail par source
 */
const { parisNow } = require('./rdv.cjs');

const GROUPS = ['accueil', 'acheter', 'annonce', 'carte', 'conseiller', 'contact', 'estimation', 'faq', 'honoraires', 'investir',
  'mentions-legales', 'recherche-sur-mesure', 'secteurs', 'commune', 'vendre', 'guide', '404'];
const WZ = ['vendre', 'acheter', 'investir'], NUDGE = ['vendre', 'acheter'];
/* événements acceptés et valeurs possibles de leur précision « k » (null : sans précision, 'libre' : [a-z0-9-]) */
const EVENTS = {
  view: null, est_start: null, est_result: null, tel: null, wa: null, mail: null, fav: null,
  wz_start: WZ, wz_done: WZ,
  bk_slot: ['estimation', 'visite', 'visio', 'appel'],
  lead: ['rdv-estimation', 'rdv-visite', 'rdv-visio', 'rdv-appel', 'alerte', 'estimation', 'vendeur', 'acheteur', 'investisseur', 'recherche', 'autre'],
  nudge_show: NUDGE, nudge_click: NUDGE, nudge_close: NUDGE,
  next: 'libre'
};
const SEGMENTS = ['v', 'a', 'o']; // demande vendeur, acquéreur, autre
const BOT = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|headless|lighthouse|pagespeed|preview|monitor|uptime|curl|wget|python|httpclient|java\/|go-http|axios|node-fetch|scrapy/i;
const MAX_KEYS = 300, KEEP_MONTHS = 25, MAX_DAYS = 800;

const source = v => { const s = String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 48); return /^[\p{L}\p{N} .\/:'()+&-]+$/u.test(s) ? s : ''; };
const host = v => { const s = String(v ?? '').toLowerCase().slice(0, 80); return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(s) ? s : ''; };
const path = v => { const s = String(v ?? '').slice(0, 100); return /^\/[a-z0-9\/_.-]*$/i.test(s) ? s.toLowerCase() : ''; };

/* événement reçu du site -> événement propre, ou null (robot, format inconnu) */
function clean(b, ua) {
  if (!b || typeof b !== 'object' || Array.isArray(b) || BOT.test(String(ua || ''))) return null;
  const t = String(b.t ?? '');
  if (!Object.prototype.hasOwnProperty.call(EVENTS, t)) return null;
  const ev = { t }, allowed = EVENTS[t];
  if (allowed) {
    const k = String(b.k ?? '');
    if (allowed === 'libre' ? !/^[a-z0-9-]{1,24}$/.test(k) : !allowed.includes(k)) return null;
    ev.k = k;
  }
  const g = String(b.g ?? '');
  ev.g = GROUPS.includes(g) ? g : 'autre';
  ev.en = b.l === 'en';
  ev.s = source(b.s);
  if (t === 'view' && (b.n === 1 || b.n === '1' || b.n === true)) { ev.n = true; ev.p = path(b.p); ev.r = host(b.r); }
  if (t === 'lead' && SEGMENTS.includes(b.sg)) ev.sg = b.sg;
  return ev;
}

function inc(map, key) {
  if (!key) return;
  if (!Object.prototype.hasOwnProperty.call(map, key) && Object.keys(map).length >= MAX_KEYS) key = '(autres)';
  map[key] = (map[key] || 0) + 1;
}

/* ajoute un événement au mois { 'JJ': jour } ; date au format AAAA-MM-JJ */
function add(month, ev, date) {
  if (!month || typeof month !== 'object' || Array.isArray(month)) month = {};
  const dd = date.slice(8, 10);
  const d = month[dd] && typeof month[dd] === 'object' ? month[dd] : (month[dd] = {});
  const m = k => (d[k] && typeof d[k] === 'object' ? d[k] : (d[k] = {}));
  if (ev.t === 'view') {
    d.pv = (d.pv || 0) + 1;
    if (ev.en) d.en = (d.en || 0) + 1;
    inc(m('v'), ev.g);
    if (ev.n) { inc(m('e'), ev.s || 'Direct'); if (ev.p) inc(m('lp'), ev.p); if (ev.r) inc(m('rf'), ev.r); }
    return month;
  }
  inc(m('f'), ev.k ? ev.t + ':' + ev.k : ev.t);
  if (ev.t === 'lead') { if (ev.sg) inc(m('f'), 'seg:' + ev.sg); inc(m('c'), ev.s || 'Direct'); }
  if (ev.t === 'tel' || ev.t === 'wa' || ev.t === 'mail') inc(m('dc'), ev.s || 'Direct');
  return month;
}

const today = (now = new Date()) => parisNow(now).date;
function shift(date, n) { const d = new Date(date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
/* mois AAAA-MM couverts par la période */
function monthsBetween(from, to) {
  const out = []; let [y, m] = from.slice(0, 7).split('-').map(Number); const [y2, m2] = to.slice(0, 7).split('-').map(Number);
  while (y < y2 || (y === y2 && m <= m2)) { out.push(`${y}-${String(m).padStart(2, '0')}`); if (++m > 12) { m = 1; y++; } }
  return out;
}
/* période demandée : les N derniers jours, aujourd'hui compris */
function period(days, now = new Date()) {
  const n = Math.min(MAX_DAYS, Math.max(1, parseInt(days, 10) || 30)), to = today(now);
  return { from: shift(to, -(n - 1)), to };
}
/* jours de la période, chacun { day, ...compteurs } (jour vide : { day }) */
function days(months, from, to) {
  const out = [];
  for (let d = from; d <= to; d = shift(d, 1)) {
    const mo = months[d.slice(0, 7)], x = mo && typeof mo === 'object' ? mo[d.slice(8, 10)] : null;
    out.push(Object.assign({ day: d }, x && typeof x === 'object' ? x : {}));
  }
  return out;
}
/* mois trop anciens, à supprimer (conservation : 25 mois) */
function expired(keys, now = new Date()) {
  const [y, m] = today(now).slice(0, 7).split('-').map(Number), limit = y * 12 + m - KEEP_MONTHS;
  return keys.filter(k => { const r = /^(\d{4})-(\d{2})$/.exec(k); return r && +r[1] * 12 + +r[2] <= limit; });
}

module.exports = { clean, add, today, shift, monthsBetween, period, days, expired, GROUPS, EVENTS, KEEP_MONTHS, MAX_DAYS };
