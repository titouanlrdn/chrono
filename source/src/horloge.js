import { partiesParis } from './temps.js';

const minutesParis = (ms) => { const p = partiesParis(ms); return p.h * 60 + p.min + (Math.floor(ms / 1000) % 60) / 60; };

/** Angle (degrés depuis midi, sens horaire) de l'heure de Paris sur un cadran de 12 h. */
export function angleHeure(ms) {
  return ((minutesParis(ms) % 720) / 720) * 360;
}

/** Découpe les segments en arcs : anneau 'matin' (0 h – 12 h) ou 'soir' (12 h – 24 h), angles 0–360. */
export function arcsJournee(segments) {
  const out = [];
  for (const s of segments) {
    let t = s.debut;
    while (t < s.fin) {
      const m = minutesParis(t);
      const resteDemi = (m < 720 ? 720 - m : 1440 - m) * 60e3;
      const fin = Math.min(s.fin, t + Math.max(resteDemi, 1000));
      const de = ((m % 720) / 720) * 360;
      const a = de + ((fin - t) / 60e3 / 720) * 360;
      out.push({ anneau: m < 720 ? 'matin' : 'soir', de: Math.round(de * 1000) / 1000, a: Math.round(Math.min(a, 360) * 1000) / 1000, matiereId: s.matiereId });
      t = fin;
    }
  }
  return out;
}
