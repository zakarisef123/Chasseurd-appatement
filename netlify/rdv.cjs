'use strict';
/*
 * Rendez-vous en ligne : calcul des créneaux libres à partir de l'agenda du CRM.
 * Partagé par netlify/functions/api.mjs (Netlify) et server.js (serveur Node).
 * Toutes les heures sont des heures de Paris ; elles sont manipulées comme des « heures murales »
 * (Date.UTC sur les chiffres de l'heure de Paris), ce qui évite toute bibliothèque de fuseaux.
 */

const TYPES = { estimation: 60, visite: 45, visio: 30, appel: 30 };
const DEFAULTS = {
  actif: true,
  jours: { 1: [['09:00', '12:00'], ['14:00', '19:00']], 2: [['09:00', '12:00'], ['14:00', '19:00']], 3: [['09:00', '12:00'], ['14:00', '19:00']],
           4: [['09:00', '12:00'], ['14:00', '19:00']], 5: [['09:00', '12:00'], ['14:00', '19:00']], 6: [['09:00', '12:00']] },
  types: { estimation: { actif: true, duree: 60 }, visite: { actif: true, duree: 45 }, visio: { actif: true, duree: 30 }, appel: { actif: true, duree: 30 } },
  delaiMin: 24, horizon: 21, pas: 30, pause: 15, feries: true, maxJours: 14
};
/* durée par défaut d'une tâche de l'agenda selon son type (minutes) */
const TASK_DUR = { 'Visite': 45, 'Estimation': 60, 'RDV vendeur': 60, 'RDV acquéreur': 45, 'Signature': 90, 'Appel': 30 };

const toMin = s => { const m = /^(\d{1,2}):(\d{2})/.exec(String(s || '')); return m ? +m[1] * 60 + +m[2] : NaN; };
const hm = t => String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
/* jours fériés en France métropolitaine (fêtes fixes + lundi de Pâques, Ascension, lundi de Pentecôte) */
const FERIES = {};
function isFerie(ds) {
  const y = +ds.slice(0, 4);
  if (!FERIES[y]) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1, paques = Date.UTC(y, mo - 1, da);
    FERIES[y] = new Set(['01-01', '05-01', '05-08', '07-14', '08-15', '11-01', '11-11', '12-25'].map(x => y + '-' + x)
      .concat([1, 39, 50].map(n => new Date(paques + n * 864e5).toISOString().slice(0, 10))));
  }
  return FERIES[y].has(ds);
}
const wall = (d, t) => { const [y, m, j] = d.split('-').map(Number); return Date.UTC(y, m - 1, j) + t * 60e3; };

function settings(db) {
  const d = (db && db.settings && db.settings.dispo) || {};
  const types = {};
  for (const k of Object.keys(TYPES)) types[k] = { ...DEFAULTS.types[k], ...((d.types || {})[k] || {}) };
  const n = (v, def, lo, hi) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def; };
  return {
    actif: d.actif !== false,
    jours: d.jours && typeof d.jours === 'object' ? d.jours : DEFAULTS.jours,
    types,
    delaiMin: n(d.delaiMin, DEFAULTS.delaiMin, 0, 24 * 14),
    horizon: n(d.horizon, DEFAULTS.horizon, 1, 90),
    pas: n(d.pas, DEFAULTS.pas, 10, 120),
    pause: n(d.pause, DEFAULTS.pause, 0, 120),
    feries: d.feries !== false,
    maxJours: DEFAULTS.maxJours
  };
}

/* « maintenant » à Paris, en heure murale */
function parisNow(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(now).filter(x => x.type !== 'literal').map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, wall: Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) };
}

/* plages occupées de l'agenda : [début, fin] en heure murale ; une tâche « Indisponible » sans heure bloque la journée.
   Les éléments de la démonstration du CRM (demo: 1) sont ignorés. */
function busy(db, inbox) {
  const out = [], add = (d, h, dur) => { if (!isDate(d)) return; const t = toMin(h); if (Number.isNaN(t)) return; const a = wall(d, t); out.push([a, a + (Number(dur) || 45) * 60e3]); };
  for (const t of (db && db.taches) || []) {
    if (t.fait === 'Fait' || t.demo || !isDate(t.date)) continue;
    if (!t.heure) { if (t.type === 'Indisponible') out.push([wall(t.date, 0), wall(t.date, 24 * 60)]); continue; }
    add(t.date, t.heure, t.duree || TASK_DUR[t.type] || 30);
  }
  for (const v of (db && db.visites) || []) if (v.statut === 'Planifiée' && !v.demo) add(v.date, v.heure, v.duree || 45);
  for (const e of (db && db.estimations) || []) if (e.dateRdv && e.heure && !e.demo && !['Perdu', 'Avis remis', 'Mandat signé'].includes(e.statut)) add(e.dateRdv, e.heure, e.duree || 60);
  for (const l of inbox || []) if (l.kind === 'rdv') add(l.rdv_date, l.rdv_heure, l.rdv_duree);
  return out;
}

function slots(db, inbox, type, now = new Date()) {
  const S = settings(db), T = S.types[type];
  if (!TYPES[type]) return { type, jours: [], error: 'type' };
  const dur = Number(T.duree) || TYPES[type];
  const res = { type, duree: dur, tz: 'Europe/Paris', jours: [] };
  if (!S.actif || !T.actif) return res;
  const P = parisNow(now), min = P.wall + S.delaiMin * 3600e3, occ = busy(db, inbox), gap = S.pause * 60e3;
  const [y, m, d] = P.date.split('-').map(Number);
  for (let i = 0; i <= S.horizon && res.jours.length < S.maxJours; i++) {
    const day = new Date(Date.UTC(y, m - 1, d + i)), ds = day.toISOString().slice(0, 10), dow = day.getUTCDay();
    if (S.feries && isFerie(ds)) continue;
    const h = [];
    for (const r of S.jours[dow] || S.jours[String(dow)] || []) {
      const a = toMin(r[0]), b = toMin(r[1]); if (Number.isNaN(a) || Number.isNaN(b)) continue;
      for (let t = a; t + dur <= b; t += S.pas) {
        const s = wall(ds, t), e = s + dur * 60e3;
        if (s < min) continue;
        if (occ.some(([x, z]) => s < z + gap && x < e + gap)) continue;
        if (!h.includes(hm(t))) h.push(hm(t));
      }
    }
    h.sort();
    if (h.length) res.jours.push({ d: ds, h });
  }
  return res;
}

const isFree = (db, inbox, type, date, heure, now) => {
  const r = slots(db, inbox, type, now);
  return !!r.jours.find(j => j.d === date && j.h.includes(heure));
};

module.exports = { TYPES, DEFAULTS, settings, slots, isFree, busy, parisNow, isFerie };
