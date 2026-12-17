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
  if (periode === 'hier') { const h = ajouterJours(aujourdHui, -1); return { debut: debutJour(h), fin: finJour(h), jours: [h, h] }; }
  if (periode === 'jour') return { debut: debutJour(aujourdHui), fin: maintenant, jours: [aujourdHui, aujourdHui] };
  if (periode === 'semaine') return { debut: debutJour(debutSemaine), fin: maintenant, jours: [debutSemaine, aujourdHui] };
  if (periode === 'mois') { const p = aujourdHui.slice(0, 8) + '01'; return { debut: debutJour(p), fin: maintenant, jours: [p, aujourdHui] }; }
  const premiers = joueurs.flatMap((j) => Object.keys(j.jours || {})).sort();
  const p = premiers[0] || aujourdHui;
  return { debut: debutJour(p), fin: maintenant, jours: [p, aujourdHui] };
}

/**
 * Minutes d'un joueur sur la période, à l'instant t.
 * joueur : { frise: [[d, f, jour]], jours: {jour: min}, min: minutes actuelles sur la période, travaille, maj }.
 * Sans frise (ancienne version de l'appli), on ne connaît que le total actuel : il est compté dès le début.
 */
/** Périodes comptées au jour près avant la frise (qui ne couvre que la semaine en cours). */
export const LONGUES = new Set(['total', 'mois', 'hier', 'passe']);

export function minutesA(joueur, t, periode, f) {
  const frise = joueur.frise;
  if (LONGUES.has(periode)) {
    // jours d'avant la semaine partagée : au jour près ; ensuite, à la minute près grâce à la frise
    const jt = jourMetier(Math.min(t, f.fin));
    const premierFrise = frise?.length ? frise[0][2] : null;
    let m = 0;
    for (const [j, v] of Object.entries(joueur.jours || {})) {
      if ((premierFrise && j >= premierFrise) || j < f.jours[0] || j > f.jours[1]) continue;
      if (j < jt) m += v;
      else if (j === jt) m += v * Math.min(1, Math.max(0, (t - debutJour(j)) / (finJour(j) - debutJour(j))));
    }
    if (frise) m += cumulFrise(frise, t, (j) => j >= f.jours[0] && j <= f.jours[1], joueur);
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

/** Demi-vie de l'usure : une heure de travail compte moitié moins au bout de 3 jours. */
export const USURE_MS = 3 * 86400e3;
/** Puissance qui amplifie les écarts sur l'île. */
export const PUISSANCE = 3;

/** Parts de l'île : temps (avec usure) élevés à la puissance 3, puis partagés. 0 pour tous si personne n'a travaillé. */
export function ile(poids) {
  const a = poids.map((x) => Math.max(0, x) ** PUISSANCE), tot = a.reduce((x, y) => x + y, 0);
  return a.map((x) => (tot > 0 ? x / tot : 0));
}

/**
 * « Force » d'un joueur à l'instant t : ses minutes de travail sur la période, chacune comptée selon son âge
 * (100 % sur le moment, 50 % trois jours plus tard, 25 % six jours plus tard…).
 */
export function poidsA(joueur, t, periode, f) {
  const k = Math.LN2 / USURE_MS;
  const morceau = (d, e) => (e <= d ? 0 : (Math.exp(-k * (t - e)) - Math.exp(-k * (t - d))) / k / 60e3);
  const frise = joueur.frise;
  let w = 0;
  if (frise) {
    const [j0, j1] = f.jours;
    for (const [d, fi, j] of frise) {
      if (d >= t || j < j0 || j > j1) continue;
      const fin = joueur.travaille && fi >= Date.parse(joueur.maj || 0) - 2000 ? Math.max(fi, Math.min(t, fi + 12 * 3600e3)) : fi;
      w += morceau(d, Math.min(fin, t));
    }
  }
  const long = LONGUES.has(periode);
  if (long && joueur.jours) {
    const premierFrise = frise?.length ? frise[0][2] : null;
    for (const [j, v] of Object.entries(joueur.jours)) {
      if ((premierFrise && j >= premierFrise) || j < f.jours[0] || j > f.jours[1] || debutJour(j) >= t) continue;
      const milieu = Math.min(t, (debutJour(j) + finJour(j)) / 2);
      w += v * Math.exp(-k * (t - milieu));
    }
  }
  if (!frise && !(long && joueur.jours)) return minutesA(joueur, t, periode, f);
  return w;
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
    return { t, min, parts: ile(joueurs.map((j) => poidsA(j, t, periode, f))) };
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

/**
 * Historique des foyers d'un joueur : liste de [x, y, t] (x = −1 : foyer retiré à l'instant t), du plus ancien au plus récent.
 * Renvoie le foyer actif à l'instant t, ou null.
 */
export function foyerA(foyers, t) {
  let actif = null;
  for (const f of foyers || []) {
    if (!Array.isArray(f) || f.length < 3 || !(f[2] <= t)) continue;
    actif = f[0] >= 0 && f[0] <= 1 && f[1] >= 0 && f[1] <= 1 ? [f[0], f[1]] : null;
  }
  return actif;
}
/** Ajoute un foyer (ou un retrait) en gardant au plus 20 entrées sur les 35 derniers jours. */
export function ajouterFoyer(foyers, x, y, t) {
  const l = (Array.isArray(foyers) ? foyers : []).filter((f) => Array.isArray(f) && f.length >= 3 && t - f[2] < 35 * 86400e3);
  return [...l, [x, y, t]].slice(-20);
}

/** Heures de travail cumulées (tous joueurs ensemble) pour conquérir toute l'île. */
export const SEUIL_CONQUETE_H = { hier: 2, jour: 2, semaine: 10, mois: 50, total: 100 };
/** Part de l'île conquise à l'instant t (0 = vierge, 1 = entièrement conquise). */
export function conquis(joueurs, t, periode, f, seuilH = SEUIL_CONQUETE_H[periode] || 2) {
  const tot = joueurs.reduce((x, j) => x + minutesA(j, t, periode, f), 0);
  return Math.min(1, tot / 60 / seuilH);
}

/** Classement à la fin d'une fenêtre passée : [{ ...joueur, min, part }] du plus grand territoire au plus petit. */
export function classement(joueurs, f, seuilH) {
  const t = f.fin, pris = conquis(joueurs, t, 'passe', f, seuilH), pr = ile(joueurs.map((j) => poidsA(j, t, 'passe', f)));
  return joueurs.map((j, k) => ({ ...j, min: minutesA(j, t, 'passe', f), part: pr[k] * pris })).sort((a, b) => b.part - a.part || b.min - a.min);
}

/** Durée (min) de la séance en cours, sans pause de plus de 2 min ; 0 si le joueur ne travaille pas. */
export function seanceEnCours(joueur, now) {
  if (!joueur.travaille || !joueur.frise?.length) return 0;
  const fr = [...joueur.frise].sort((a, b) => a[0] - b[0]);
  let fin = now, debut = now;
  for (let i = fr.length - 1; i >= 0; i--) {
    const [d, f] = fr[i];
    const fi = i === fr.length - 1 ? Math.max(f, now) : f;
    if (fin - fi > 2 * 60e3) break;
    debut = Math.min(debut, d); fin = d;
  }
  return Math.max(0, (now - debut) / 60e3);
}
/** Intensité des combats (0 à 1) : quelques soldats au début, une armée après 5 h d'affilée. */
export const intensite = (minutes) => (minutes <= 0 ? 0 : Math.min(1, 0.04 + Math.sqrt(minutes / 300) * 0.96));
