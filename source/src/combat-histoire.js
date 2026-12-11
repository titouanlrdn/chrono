// Histoire du combat : à partir des heures de travail de chacun, combien de minutes il avait à n'importe quel instant,
// la part de chacun au fil du temps (courbe, rejeu) et le journal de bataille. Tout reste lié au seul temps de travail.
import { ajouterJours, debutJour, finJour, jourMetier } from './temps.js';

/** Heures de travail à partager : [début, fin, jour] fusionnés, pour la semaine en cours (à partir de `depuis`). */
export function friseDe(segments, depuis) {
  const out = [];
  for (const s of [...segments].filter((x) => x.jour >= depuis).sort((a, b) => a.debut - b.debut)) {
    const der = out.at(-1);
    if (der && s.debut <= der[1] + 1000 && der[2] === s.jour) der[1] = Math.max(der[1], s.fin);
    else out.push([s.debut, s.fin, s.jour]);
  }
  return out.map(([d, f, j]) => [Math.round(d / 1000) * 1000, Math.round(f / 1000) * 1000, j]);
}

/** Minutes par jour, depuis le début. */
export function joursDe(segments) {
  const j = {};
  for (const s of segments) j[s.jour] = Math.round(((j[s.jour] || 0) + (s.fin - s.debut) / 60e3) * 100) / 100;
  return j;
}

/**
 * Fenêtre de la période : { debut, fin (ms), jours: [premier, dernier] }.
 * Pour « total », du premier jour travaillé par quelqu'un jusqu'à maintenant.
 */
export function fenetre(periode, aujourdHui, debutSemaine, maintenant, joueurs = []) {
  if (periode === 'jour') return { debut: debutJour(aujourdHui), fin: maintenant, jours: [aujourdHui, aujourdHui] };
  if (periode === 'semaine') return { debut: debutJour(debutSemaine), fin: maintenant, jours: [debutSemaine, aujourdHui] };
  const premiers = joueurs.flatMap((j) => Object.keys(j.jours || {})).sort();
  const p = premiers[0] || aujourdHui;
  return { debut: debutJour(p), fin: maintenant, jours: [p, aujourdHui] };
}

/**
 * Minutes d'un joueur sur la période, à l'instant t.
 * joueur : { frise: [[d, f, jour]], jours: {jour: min}, min: minutes actuelles sur la période, travaille, maj }.
 * Sans frise (ancienne version de l'appli), on ne connaît que le total actuel : il est compté dès le début.
 */
export function minutesA(joueur, t, periode, f) {
  const frise = joueur.frise;
  if (periode === 'total') {
    // jours d'avant la semaine partagée : au jour près ; ensuite, à la minute près grâce à la frise
    const jt = jourMetier(Math.min(t, f.fin));
    const premierFrise = frise?.length ? frise[0][2] : null;
    let m = 0;
    for (const [j, v] of Object.entries(joueur.jours || {})) {
      if (premierFrise && j >= premierFrise) continue;
      if (j < jt) m += v;
      else if (j === jt) m += v * Math.min(1, Math.max(0, (t - debutJour(j)) / (finJour(j) - debutJour(j))));
    }
    if (frise) m += cumulFrise(frise, t, () => true, joueur);
    else if (!joueur.jours) return t >= f.fin ? joueur.min : joueur.min * ((t - f.debut) / Math.max(1, f.fin - f.debut));
    return m;
  }
  if (!frise) return t >= f.fin ? joueur.min : joueur.min * Math.max(0, (t - f.debut) / Math.max(1, f.fin - f.debut));
  const [j0, j1] = f.jours;
  return cumulFrise(frise, t, (j) => j >= j0 && j <= j1, joueur);
}

function cumulFrise(frise, t, garder, joueur) {
  let m = 0;
  for (const [d, fi, j] of frise) {
    if (!garder(j) || d >= t) continue;
    // dernier morceau encore ouvert : il travaille toujours (prolongé jusqu'à t, 12 h au plus)
    const fin = joueur.travaille && fi >= Date.parse(joueur.maj || 0) - 2000 ? Math.max(fi, Math.min(t, fi + 12 * 3600e3)) : fi;
    m += (Math.min(fin, t) - d) / 60e3;
  }
  return Math.max(0, m);
}

/** Parts de chacun (somme 1) à partir de minutes. */
export function parts(minutes) {
  const tot = minutes.reduce((x, m) => x + m, 0);
  return minutes.map((m) => (tot > 0 ? m / tot : 1 / minutes.length));
}

/** Comme parts, mais 0 pour tout le monde quand personne n'a encore travaillé. */
export function partsOuRien(minutes) {
  const tot = minutes.reduce((x, m) => x + m, 0);
  return minutes.map((m) => (tot > 0 ? m / tot : 0));
}

/** Échantillons de la période : [{ t, min: [...], parts: [...] }]. */
export function serie(joueurs, periode, f, n = 120) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = f.debut + ((f.fin - f.debut) * i) / n;
    const min = joueurs.map((j) => minutesA(j, t, periode, f));
    return { t, min, parts: partsOuRien(min) };
  });
}

/** Qui travaillait à l'instant t (d'après sa frise). */
export function travailleA(joueur, t) {
  return (joueur.frise || []).some(([d, fi]) => d <= t && (t < fi || (joueur.travaille && fi >= Date.parse(joueur.maj || 0) - 2000)));
}

/**
 * Journal de bataille de la période : attaques lancées, changements de tête, grosses conquêtes, cap des 50 %.
 * Renvoie [{ t, texte, qui }] du plus récent au plus ancien.
 */
export function journal(joueurs, periode, f, nom = (j) => j.nom) {
  const ev = [];
  if (periode !== 'total') {
    for (const [k, j] of joueurs.entries()) for (const [d, fi, jr] of j.frise || []) {
      if (jr < f.jours[0] || jr > f.jours[1] || fi - d < 5 * 60e3) continue;
      ev.push({ t: d, qui: k, texte: `${nom(j)} lance une attaque` });
    }
  }
  const s = serie(joueurs, periode, f, periode === 'jour' ? 288 : periode === 'semaine' ? 336 : 400);
  let tete = -1, depasse = new Set();
  const heure = periode === 'jour' ? 12 : periode === 'semaine' ? 2 : 1; // pas par heure environ
  for (let i = 1; i < s.length; i++) {
    const m = s[i].min, tot = m.reduce((x, y) => x + y, 0);
    if (tot <= 0) continue;
    const mx = m.indexOf(Math.max(...m));
    if (mx !== tete && m.filter((x) => x === m[mx]).length === 1) {
      if (tete >= 0 || i > 1) ev.push({ t: s[i].t, qui: mx, texte: `${nom(joueurs[mx])} passe en tête` });
      tete = mx;
    }
    s[i].parts.forEach((p, k) => { if (p > 0.5 && !depasse.has(k) && joueurs.length > 2) { depasse.add(k); ev.push({ t: s[i].t, qui: k, texte: `${nom(joueurs[k])} tient plus de la moitié de la carte` }); } });
    if (i >= heure && i % heure === 0) {
      s[i].parts.forEach((p, k) => {
        const gain = p - s[i - heure].parts[k];
        if (gain >= 0.08) ev.push({ t: s[i].t, qui: k, texte: `${nom(joueurs[k])} conquiert ${Math.round(gain * 100)} % de la carte` });
      });
    }
  }
  return ev.sort((a, b) => b.t - a.t).slice(0, 30);
}

/** Dernier moment où le joueur a travaillé (ms), ou null. */
export function derniereAttaque(joueur) {
  if (joueur.travaille) return Date.now();
  const f = joueur.frise || [];
  if (f.length) return f.at(-1)[1];
  const jours = Object.keys(joueur.jours || {}).sort();
  return jours.length ? finJour(jours.at(-1)) : null;
}

export { ajouterJours };
