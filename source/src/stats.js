import { bornesPeriode, periodePrecedente, ajouterJours, debutJour, finJour, partiesParis } from './temps.js';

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
    const parMatiere = {};
    for (const s of segments) if (s.jour.startsWith(cle)) { t += min(s); parMatiere[s.matiereId] = (parMatiere[s.matiereId] || 0) + min(s); }
    out.push({ label: MOIS[m] + (avecAnnee ? ' ' + String(y).slice(2) : ''), min: t, parMatiere });
    if (++m === 12) { m = 0; y++; }
  }
  return out;
}

function extras(segments, debut, fin, debutCompte = debut) {
  const pj = minutesParJour(segments.filter((x) => x.jour >= debut && x.jour <= fin));
  let meilleurJour = null;
  for (const [j, m] of pj) if (!meilleurJour || m > meilleurJour.min) meilleurJour = { jour: j, min: m };
  return { meilleurJour, joursTravailles: { n: [...pj.values()].filter((m) => m >= 30).length, sur: debutCompte > fin ? 0 : nbJours(debutCompte, fin) } };
}

export function statsPeriode(segments, type, jour, aujourdHui) {
  const { debut, fin } = bornesPeriode(type, jour);
  const enCours = aujourdHui >= debut && aujourdHui <= fin;
  const finEff = enCours ? aujourdHui : fin;
  const totalMin = somme(segments, debut, finEff);
  const jours = nbJours(debut, finEff);
  // les moyennes ne commencent qu'au premier jour travaillé du compte
  const premier = segments.reduce((a, x) => (a === null || x.jour < a ? x.jour : a), null);
  const debutCompte = premier && premier > debut ? premier : debut;
  const joursCompte = debutCompte > finEff ? 0 : nbJours(debutCompte, finEff);
  const prec = type === 'jour' ? { debut: ajouterJours(jour, -7), fin: ajouterJours(jour, -7) } : periodePrecedente(type, jour);
  const finPrec = enCours ? ajouterJours(prec.debut, Math.min(jours, nbJours(prec.debut, prec.fin)) - 1) : prec.fin;
  const totalPrec = somme(segments, prec.debut, finPrec);
  let histogramme;
  if (type === 'jour') {
    const d0 = debutJour(debut), n = Math.round((finJour(debut) - d0) / 3600e3);
    histogramme = Array.from({ length: n }, (_, k) => {
      const a = d0 + k * 3600e3, b = a + 3600e3, parMatiere = {};
      let t = 0;
      for (const x of segments) {
        const o = (Math.min(b, x.fin) - Math.max(a, x.debut)) / 60e3;
        if (o > 0) { parMatiere[x.matiereId] = (parMatiere[x.matiereId] || 0) + o; t += o; }
      }
      return { label: partiesParis(a).h + 'h', min: t, parMatiere };
    });
  } else if (type === 'annee') histogramme = histoMois(segments, debut, fin, false);
  else {
    const n = nbJours(debut, fin);
    const pj = minutesParJour(segments);
    histogramme = Array.from({ length: n }, (_, i) => {
      const j = ajouterJours(debut, i);
      return { label: type === 'semaine' ? JOURS[i] : String(+j.slice(8)), min: pj.get(j) || 0, jour: j, parMatiere: repartition(segments, j, j) };
    });
  }
  return {
    ...extras(segments, debut, finEff, debutCompte),
    debut, fin, totalMin, moyenneJourMin: joursCompte ? totalMin / joursCompte : 0,
    parMatiere: repartition(segments, debut, finEff), histogramme,
    comparaisonPct: totalPrec > 0 ? Math.round(((totalMin - totalPrec) / totalPrec) * 100) : null,
  };
}

export function statsTout(segments, aujourdHui) {
  if (!segments.length) return { debut: aujourdHui, fin: aujourdHui, totalMin: 0, moyenneJourMin: 0, parMatiere: {}, histogramme: [], comparaisonPct: null, meilleurJour: null, joursTravailles: { n: 0, sur: 1 } };
  const debut = segments.reduce((a, s) => (s.jour < a ? s.jour : a), aujourdHui);
  const totalMin = somme(segments, debut, aujourdHui);
  return {
    ...extras(segments, debut, aujourdHui),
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

export function calendrier(pj, aujourdHui, depuis = null) {
  const finSem = bornesPeriode('semaine', aujourdHui).fin;
  const debut = bornesPeriode('semaine', depuis && depuis < aujourdHui ? depuis : aujourdHui).debut;
  const out = [];
  for (let jour = debut; jour <= finSem; jour = ajouterJours(jour, 1)) {
    const m = pj.get(jour) || 0;
    out.push({ jour, min: m, avant: !!depuis && jour < depuis, futur: jour > aujourdHui });
  }
  return out;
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

/** Repères du dégradé du calendrier (minutes -> couleur). Entre deux repères, la couleur est interpolée. */
export const PALIERS_CALENDRIER = [
  { min: 0, nom: 'noir', couleur: 'rgb(17,17,17)', label: '0' },
  { min: 60, nom: 'rouge', couleur: 'rgb(217,59,48)', label: '1 h' },
  { min: 150, nom: 'orange', couleur: 'rgb(240,138,36)', label: '2 h 30' },
  { min: 240, nom: 'jaune', couleur: 'rgb(242,203,46)', label: '4 h' },
  { min: 300, nom: 'vert', couleur: 'rgb(63,163,77)', label: '5 h' },
  { min: 360, nom: 'bleu clair', couleur: 'rgb(91,184,240)', label: '6 h' },
  { min: 420, nom: 'bleu foncé', couleur: 'rgb(31,79,168)', label: '7 h' },
  { min: 480, nom: 'violet clair', couleur: 'rgb(180,138,230)', label: '8 h' },
  { min: 540, nom: 'violet foncé', couleur: 'rgb(91,42,145)', label: '9 h' },
  { min: 600, nom: 'rose foncé', couleur: 'rgb(196,30,110)', label: '10 h' },
  { min: 660, nom: 'rose clair', couleur: 'rgb(246,160,200)', label: '11 h' },
  { min: 720, nom: 'blanc', couleur: 'rgb(255,255,255)', label: '12 h +' },
];
const rgb = (c) => c.match(/\d+/g).map(Number);
export function couleurCalendrier(min) {
  if (!(min > 0)) return null;
  const P = PALIERS_CALENDRIER;
  if (min >= P.at(-1).min) return P.at(-1).couleur;
  const i = P.findIndex((p) => p.min > min);
  const a = P[i - 1], b = P[i], t = (min - a.min) / (b.min - a.min);
  const [x, y] = [rgb(a.couleur), rgb(b.couleur)];
  return `rgb(${x.map((v, k) => Math.round(v + t * (y[k] - v))).join(',')})`;
}

/** Chiffres partagés pour le combat : minutes du jour, de la semaine en cours et au total. */
export function statsCombat(segments, aujourdHui) {
  const b = bornesPeriode('semaine', aujourdHui);
  let jour = 0, semaine = 0, total = 0;
  for (const s of segments) {
    const m = min(s);
    total += m;
    if (s.jour === aujourdHui) jour += m;
    if (s.jour >= b.debut && s.jour <= b.fin) semaine += m;
  }
  return { jour, semaine, total, j: aujourdHui, s: b.debut };
}
