import { bornesPeriode, ajouterJours } from './temps.js';

/** Une étagère pleine ≈ 35 h de travail. */
export const LARGEUR_ETAGERE = 560, MARGE_ETAGERE = 10, ESPACE_LIVRES = 0.5, ESPACE_JOURS = 3, PX_PAR_MIN = 0.23;

/** Répartit les livres d'une semaine en rangées de la largeur d'une étagère. */
export function rangees(livres) {
  const out = [[]];
  let x = MARGE_ETAGERE, jourPrec = null;
  for (const l of livres) {
    const pas = (jourPrec && l.jour !== jourPrec ? ESPACE_JOURS : 0) + l.epaisseur + ESPACE_LIVRES;
    if (x + pas > LARGEUR_ETAGERE - MARGE_ETAGERE && out.at(-1).length) { out.push([]); x = MARGE_ETAGERE; jourPrec = null; }
    x += (jourPrec && l.jour !== jourPrec ? ESPACE_JOURS : 0) + l.epaisseur + ESPACE_LIVRES;
    jourPrec = l.jour;
    out.at(-1).push(l);
  }
  return out;
}

export function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

export function construireLivres(segments) {
  const par = new Map();
  for (const s of segments) {
    const k = s.jour + '|' + s.matiereId;
    const l = par.get(k) || { jour: s.jour, matiereId: s.matiereId, minutes: 0, ordre: Infinity };
    l.minutes += (s.fin - s.debut) / 60e3;
    l.ordre = Math.min(l.ordre, s.debut);
    par.set(k, l);
  }
  return [...par.values()]
    .filter((l) => l.minutes >= 5)
    .map((l) => ({ ...l, epaisseur: Math.max(3, Math.round(l.minutes * PX_PAR_MIN * 10) / 10), hauteur: 60 + (hash(l.jour + l.matiereId) % 31), brochure: l.minutes < 30 }))
    .sort((a, b) => (a.jour < b.jour ? -1 : a.jour > b.jour ? 1 : a.ordre - b.ordre));
}

export function etageres(livres, aujourdHui) {
  const sem = new Map();
  sem.set(bornesPeriode('semaine', aujourdHui).debut, []);
  for (const l of livres) {
    const d = bornesPeriode('semaine', l.jour).debut;
    if (!sem.has(d)) sem.set(d, []);
    sem.get(d).push(l);
  }
  const groupes = [];
  for (const debut of [...sem.keys()].sort().reverse()) {
    const mois = ajouterJours(debut, 3).slice(0, 7);
    let g = groupes.at(-1);
    if (!g || g.mois !== mois) groupes.push((g = { mois, semaines: [] }));
    g.semaines.push({ debut, livres: sem.get(debut) });
  }
  return groupes;
}
