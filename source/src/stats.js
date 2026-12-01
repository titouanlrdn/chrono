import { bornesPeriode, periodePrecedente, ajouterJours, debutJour, finJour } from './temps.js';

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const JOURS = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];
const min = (s) => (s.fin - s.debut) / 60e3;
const nbJours = (a, b) => Math.round((Date.UTC(...ymd(b)) - Date.UTC(...ymd(a))) / 864e5) + 1;
function ymd(j) { const [y, m, d] = j.split('-').map(Number); return [y, m - 1, d]; }

export function minutesParJour(segments) {
  const m = new Map();
  for (const s of segments) m.set(s.jour, (m.get(s.jour) || 0) + min(s));
  return m;
}

function somme(segments, debut, fin) {
  let t = 0;
  for (const s of segments) if (s.jour >= debut && s.jour <= fin) t += min(s);
  return t;
}

function repartition(segments, debut, fin) {
  const r = {};
  for (const s of segments) if (s.jour >= debut && s.jour <= fin) r[s.matiereId] = (r[s.matiereId] || 0) + min(s);
  return r;
}

function histoMois(segments, debut, fin, avecAnnee) {
  const out = [];
  let [y, m] = ymd(debut);
  const [yf, mf] = ymd(fin);
  while (y < yf || (y === yf && m <= mf)) {
    const cle = `${y}-${String(m + 1).padStart(2, '0')}`;
    let t = 0;
    for (const s of segments) if (s.jour.startsWith(cle)) t += min(s);
    out.push({ label: MOIS[m] + (avecAnnee ? ' ' + String(y).slice(2) : ''), min: t });
    if (++m === 12) { m = 0; y++; }
  }
  return out;
}

export function statsPeriode(segments, type, jour, aujourdHui) {
  const { debut, fin } = bornesPeriode(type, jour);
  const enCours = aujourdHui >= debut && aujourdHui <= fin;
  const finEff = enCours ? aujourdHui : fin;
  const totalMin = somme(segments, debut, finEff);
  const jours = nbJours(debut, finEff);
  const prec = periodePrecedente(type, jour);
  const finPrec = enCours ? ajouterJours(prec.debut, Math.min(jours, nbJours(prec.debut, prec.fin)) - 1) : prec.fin;
  const totalPrec = somme(segments, prec.debut, finPrec);
  let histogramme;
  if (type === 'annee') histogramme = histoMois(segments, debut, fin, false);
  else {
    const n = nbJours(debut, fin);
    const pj = minutesParJour(segments);
    histogramme = Array.from({ length: n }, (_, i) => {
      const j = ajouterJours(debut, i);
      return { label: type === 'semaine' ? JOURS[i] : String(+j.slice(8)), min: pj.get(j) || 0, jour: j };
    });
  }
  return {
    debut, fin, totalMin, moyenneJourMin: totalMin / jours,
    parMatiere: repartition(segments, debut, finEff), histogramme,
    comparaisonPct: totalPrec > 0 ? Math.round(((totalMin - totalPrec) / totalPrec) * 100) : null,
  };
}

export function statsTout(segments, aujourdHui) {
  if (!segments.length) return { debut: aujourdHui, fin: aujourdHui, totalMin: 0, moyenneJourMin: 0, parMatiere: {}, histogramme: [], comparaisonPct: null };
  const debut = segments.reduce((a, s) => (s.jour < a ? s.jour : a), aujourdHui);
  const totalMin = somme(segments, debut, aujourdHui);
  return {
    debut, fin: aujourdHui, totalMin, moyenneJourMin: totalMin / nbJours(debut, aujourdHui),
    parMatiere: repartition(segments, debut, aujourdHui), histogramme: histoMois(segments, debut, aujourdHui, true), comparaisonPct: null,
  };
}

const travaille = (pj, j) => (pj.get(j) || 0) >= 30;

export function serieActuelle(pj, aujourdHui) {
  let j = travaille(pj, aujourdHui) ? aujourdHui : ajouterJours(aujourdHui, -1);
  let n = 0;
  while (travaille(pj, j)) { n++; j = ajouterJours(j, -1); }
  return n;
}

export function meilleureSerie(pj) {
  const jours = [...pj.keys()].filter((j) => travaille(pj, j)).sort();
  let best = 0, cur = 0, prev = null;
  for (const j of jours) {
    cur = prev && ajouterJours(prev, 1) === j ? cur + 1 : 1;
    best = Math.max(best, cur);
    prev = j;
  }
  return best;
}

export function calendrier(pj, aujourdHui, semaines = 26) {
  const finSem = bornesPeriode('semaine', aujourdHui).fin;
  const debut = ajouterJours(finSem, -(semaines * 7) + 1);
  return Array.from({ length: semaines * 7 }, (_, i) => {
    const jour = ajouterJours(debut, i);
    const m = pj.get(jour) || 0;
    const niveau = m === 0 ? 0 : m < 60 ? 1 : m < 180 ? 2 : m < 300 ? 3 : 4;
    return { jour, min: m, niveau, futur: jour > aujourdHui };
  });
}

export function progressionObjectifs(segments, matieres, jour) {
  const { debut, fin } = bornesPeriode('semaine', jour);
  const r = repartition(segments, debut, fin);
  return matieres.filter((m) => !m.archivee && m.objectifMin).map((m) => ({ matiereId: m.id, faitMin: r[m.id] || 0, objectifMin: m.objectifMin }));
}

export function matieresDelaissees(segments, matieres, aujourdHui) {
  const dernier = {};
  for (const s of segments) if (!dernier[s.matiereId] || s.jour > dernier[s.matiereId]) dernier[s.matiereId] = s.jour;
  const out = [];
  for (const m of matieres) {
    if (m.archivee || !m.objectifMin || !dernier[m.id]) continue;
    const jours = nbJours(dernier[m.id], aujourdHui) - 1;
    if (jours >= 4) out.push({ matiereId: m.id, jours });
  }
  return out;
}

export function lignesJours(segments, debut, fin) {
  const lignes = [];
  for (let j = debut; j <= fin; j = ajouterJours(j, 1)) {
    const d0 = debutJour(j), L = finJour(j) - d0;
    const morceaux = segments.filter((s) => s.jour === j).map((s) => ({ matiereId: s.matiereId, de: (s.debut - d0) / L, a: (s.fin - d0) / L, debut: s.debut, fin: s.fin }));
    lignes.push({ jour: j, totalMin: morceaux.reduce((t, m) => t + (m.fin - m.debut) / 60e3, 0), morceaux });
  }
  return lignes;
}

/** Paliers du calendrier : [minutes, teinte, saturation %, clarté %] — une couleur nette par heure jusqu'à 10 h. */
export const PALIERS_CALENDRIER = [
  [0, -5, 70, 36], [60, 5, 78, 48], [120, 18, 85, 52], [180, 32, 90, 52], [240, 45, 92, 50], [300, 56, 90, 47],
  [360, 82, 68, 44], [420, 128, 52, 40], [480, 172, 62, 36], [540, 212, 70, 48], [600, 268, 58, 52],
];
const interp = (min) => {
  const P = PALIERS_CALENDRIER;
  if (min >= P.at(-1)[0]) return P.at(-1).slice(1);
  for (let i = 1; i < P.length; i++) {
    if (min <= P[i][0]) { const t = (min - P[i - 1][0]) / (P[i][0] - P[i - 1][0]); return [1, 2, 3].map((k) => P[i - 1][k] + t * (P[i][k] - P[i - 1][k])); }
  }
  return P.at(-1).slice(1);
};
/** Teinte (degrés HSL, peut être négative pour le rouge foncé) selon les minutes de travail du jour. */
export function teinteCalendrier(min) { return interp(Math.max(0, min))[0]; }
export function couleurCalendrier(min) {
  if (!(min > 0)) return null;
  const [h, sa, l] = interp(min).map((x) => Math.round(x * 10) / 10);
  return `hsl(${(h + 360) % 360} ${sa}% ${l}%)`;
}
