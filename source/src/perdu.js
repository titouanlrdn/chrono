import { segmentsParJour } from './temps.js';
import { pauseProgramme } from './programme.js';

/** Temps moyen passé sur un réel (Influencer Marketing Hub, 2026) et hauteur d'un écran de téléphone. */
export const SECONDES_PAR_REEL = 8.5;
export const CM_PAR_REEL = 14;
export const PAGES_PAR_HEURE = 30;

const etatEcrit = (etat) => ({ op: 'set', cle: 'etat', valeur: etat });

export function lancerPerdu(etat, now, id) {
  if (etat.perdu) return { etat, ecritures: [] };
  const ecritures = [];
  let e = { ...etat };
  if (e.enCours) {
    if (now - e.enCours.debut >= 1000) ecritures.push({ op: 'set', cle: 'b_' + e.enCours.id, valeur: { kind: 'bloc', id: e.enCours.id, matiereId: e.enCours.matiereId, debut: e.enCours.debut, fin: now } });
    e.enCours = null;
  }
  if (e.programme) e = pauseProgramme(e, now).etat;
  e = { ...e, perdu: { id, debut: now } };
  ecritures.push(etatEcrit(e));
  return { etat: e, ecritures };
}

export function arreterPerdu(etat, now) {
  if (!etat.perdu) return { etat, ecritures: [] };
  const p = etat.perdu, ecritures = [];
  if (now - p.debut >= 1000) ecritures.push({ op: 'set', cle: 'p_' + p.id, valeur: { kind: 'perdu', id: p.id, debut: p.debut, fin: now } });
  const e = { ...etat, perdu: null };
  ecritures.push(etatEcrit(e));
  return { etat: e, ecritures };
}

export function minutesPerdues(perdus, enCours, debut, fin, now) {
  const segs = segmentsParJour(perdus.map((p) => ({ ...p, matiereId: 'perdu' })), enCours ? { ...enCours, matiereId: 'perdu' } : null, now);
  return segs.filter((s) => s.jour >= debut && s.jour <= fin).reduce((t, s) => t + (s.fin - s.debut), 0) / 60e3;
}

export function conversions(min) {
  const reels = Math.round((min * 60) / SECONDES_PAR_REEL);
  return { reels, metres: (reels * CM_PAR_REEL) / 100, pages: (min / 60) * PAGES_PAR_HEURE, documentaires: min / 90, kholles: min / 60 };
}
