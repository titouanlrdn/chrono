// Données de la vidéo récap : à chaque minute de travail, la date réelle et la position sur le chemin.
import { decoder, densifier, distanceKm } from './voyage.js';

/** Instant (ms) où le cumul de travail atteint `minutes`, d'après les segments triés. */
export function instantAuMinute(segments, minutes) {
  let reste = minutes * 60e3;
  for (const s of segments) {
    const d = s.fin - s.debut;
    if (reste <= d) return s.debut + reste;
    reste -= d;
  }
  return segments.at(-1)?.fin ?? 0;
}

/** Tout le chemin de tous les trajets, point par point, avec la minute de travail où le personnage y passe. */
export function cheminMinute(voyages) {
  const out = [];
  let kc = 0;
  const trajets = [...(voyages?.trajets || [])].sort((a, b) => a.debutMin - b.debutMin);
  for (const t of trajets) {
    let m0 = t.debutMin;
    for (const e of t.etapes) {
      const pts = densifier(decoder(e.poly), 2);
      const kmTot = e.km || 0;
      let km = 0;
      pts.forEach((p, i) => {
        const d = i ? distanceKm(pts[i - 1], p) : 0;
        km += d; kc += d;
        const f = kmTot ? Math.min(1, km / kmTot) : (i ? 1 : 0);
        // longitudes continues : pas de saut de 360° (antiméridien, ou trajet repris sur la carte principale)
        const prev = out.at(-1)?.p;
        const q = prev ? [p[0], p[1] + 360 * Math.round((prev[1] - p[1]) / 360)] : p;
        out.push({ p: q, m: m0 + f * e.dureeMin, type: e.type, k: kc });
      });
      m0 += e.dureeMin;
    }
  }
  return out;
}

function indice(chemin, minutes) {
  let lo = 0, hi = chemin.length - 1;
  if (minutes <= chemin[0].m) return 0;
  if (minutes >= chemin[hi].m) return hi;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (chemin[mid].m <= minutes) lo = mid; else hi = mid; }
  return lo;
}

/** Position de la tête du tracé à `minutes` (interpolée entre deux points). */
export function teteAuMinute(chemin, minutes) {
  const i = indice(chemin, minutes), a = chemin[i], b = chemin[i + 1];
  if (!b || minutes <= a.m) return { p: a.p, type: a.type, i, k: a.k };
  const f = b.m > a.m ? Math.min(1, (minutes - a.m) / (b.m - a.m)) : 1;
  return { p: [a.p[0] + f * (b.p[0] - a.p[0]), a.p[1] + f * (b.p[1] - a.p[1])], type: b.type, i, k: a.k + f * (b.k - a.k) };
}

/** Points déjà parcourus à `minutes`, tête comprise. */
export function cumulJusqua(chemin, minutes) {
  const t = teteAuMinute(chemin, minutes);
  return [...chemin.slice(0, t.i + 1).map((x) => x.p), t.p];
}

const angle = (a, b) => { const c = Math.cos((a[0] * Math.PI) / 180); return (Math.atan2((b[1] - a[1]) * c, b[0] - a[0]) * 180) / Math.PI; };
const lisser = (v, r) => v.map((_, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - r); j <= Math.min(v.length - 1, i + r); j++) { s += v[j]; n++; } return s / n; });
const zoomPour = (km, lat, largeurPx) => Math.log2((78271.517 * Math.cos((lat * Math.PI) / 180) * largeurPx) / (Math.max(km, 0.3) * 1000));
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const vers = (a, b, f) => a + (b - a) * f;
const versAngle = (a, b, f) => { const d = ((((b - a) % 360) + 540) % 360) - 180; return a + d * f; };

/** Vitesse de défilement relative dans la vidéo (la marche vaut 1). */
const VITESSE_VIDEO = { marche: 1, bateau: 3, train: 5, avion: 20 };
const FPS_PLAN = 30;
const zMinSuivi = (hauteur) => Math.log2(hauteur / 512) + 0.6;

/** Vue d'ensemble : centre et zoom qui montrent tout le chemin. */
export function vueEnsemble(chemin, largeur = 720, hauteur = 1280) {
  let s = 90, n = -90, o = 180, e = -180;
  for (const { p } of chemin) { s = Math.min(s, p[0]); n = Math.max(n, p[0]); o = Math.min(o, p[1]); e = Math.max(e, p[1]); }
  const lat = (s + n) / 2, kmX = (e - o) * 111.32 * Math.cos((lat * Math.PI) / 180), kmY = (n - s) * 110.57;
  const utile = hauteur - 520;
  const zoom = Math.min(13, zoomPour(Math.max(kmX * 1.3, (kmY * 1.25 * largeur) / utile), lat, largeur));
  const kmParPx = (78271.517 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom / 1000;
  return { centre: [lat + ((300 - 220) / 2) * kmParPx / 110.57, (o + e) / 2], zoom };
}

/**
 * Plan de la vidéo, image par image : minute de travail atteinte et caméra (centre, zoom, cap, inclinaison).
 * Intro (vue d'ensemble → caméra qui suit), suivi du tracé, puis retour à la vue d'ensemble.
 */
export function planVideo(chemin, minFin, { intro = 60, suivi, fin = 120, largeur = 720, hauteur = 1280, inclinaison = 55 } = {}) {
  const m0 = chemin[0].m, mF = Math.max(m0, Math.min(minFin, chemin.at(-1).m));
  // « distance vidéo » : chaque km compte selon le transport, pour que l'avion ne passe pas en un éclair
  // ni la marche en une éternité ; la vidéo dure entre 15 s et 1 min au total
  const poids = [0];
  for (let j = 1; j < chemin.length; j++) poids.push(poids[j - 1] + (chemin[j].k - chemin[j - 1].k) / (VITESSE_VIDEO[chemin[j].type] || 1));
  const poidsA = (m) => { const t = teteAuMinute(chemin, m), a = chemin[t.i], b = chemin[t.i + 1]; return !b || b.m <= a.m ? poids[t.i] : poids[t.i] + ((m - a.m) / (b.m - a.m)) * (poids[t.i + 1] - poids[t.i]); };
  const W = poidsA(mF);
  if (suivi == null) suivi = Math.round(FPS_PLAN * Math.max(15 - (intro + fin) / FPS_PLAN, Math.min(60 - (intro + fin) / FPS_PLAN, 6 * Math.sqrt(W))));
  const minuteDuPoids = (w) => {
    let lo = 0, hi = chemin.length - 1;
    if (w <= 0) return chemin[0].m;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (poids[mid] <= w) lo = mid; else hi = mid; }
    const a = chemin[lo], b = chemin[hi], d = poids[hi] - poids[lo];
    return Math.min(mF, d > 0 ? a.m + ((w - poids[lo]) / d) * (b.m - a.m) : b.m);
  };
  const ms = Array.from({ length: suivi }, (_, i) => (W > 0 ? minuteDuPoids((W * i) / Math.max(1, suivi - 1)) : vers(m0, mF, suivi > 1 ? i / (suivi - 1) : 1)));
  const tetes = ms.map((m) => teteAuMinute(chemin, m));
  const at = (i) => tetes[Math.max(0, Math.min(suivi - 1, i))];
  // largeur d'écran ≈ chemin parcouru en ~1,5 s de vidéo : on reste près du personnage
  const portee = lisser(tetes.map((_, i) => at(i + 22).k - at(i - 22).k), 30);
  const lat = lisser(tetes.map((t) => t.p[0]), 12), lng = lisser(tetes.map((t) => t.p[1]), 12);
  let cap = 0;
  const caps = tetes.map((_, i) => { const a = at(i - 40).p, b = at(i + 40).p; if (distanceKm(a, b) > 0.05) cap = angle(a, b); return cap; });
  const cx = lisser(caps.map((c) => Math.cos((c * Math.PI) / 180)), 40), cy = lisser(caps.map((c) => Math.sin((c * Math.PI) / 180)), 40);
  // à petite échelle, on incline moins : sinon on voit le bord de la carte au-dessus des pôles
  const incl = (z, la) => inclinaison * Math.max(0, Math.min(1, (z - 2) / 3)) * (Math.abs(la) > 60 ? 0.6 : 1);
  const suivre = ms.map((m, i) => { const z = Math.max(zMinSuivi(hauteur), Math.min(16.5, zoomPour(Math.max(0.6, portee[i] * 1.1), lat[i], largeur))); return { m, centre: [lat[i], lng[i]], zoom: z, cap: (Math.atan2(cy[i], cx[i]) * 180) / Math.PI, inclinaison: incl(z, lat[i]) }; });
  const v = vueEnsemble(chemin.filter((x) => x.m <= mF), largeur, hauteur);
  // vue trop large pour tenir à l'écran (tour du monde) : on se centre sur l'arrivée, où l'on retrouve le début du chemin
  const zMin = Math.log2(hauteur / 512) + 0.25;
  if (v.zoom < zMin) { v.zoom = zMin; v.centre = teteAuMinute(chemin, mF).p; }
  const ens = (m) => ({ m, centre: v.centre, zoom: v.zoom, cap: 0, inclinaison: 0 });
  const melange = (a, b, f) => ({ m: vers(a.m, b.m, f), centre: [vers(a.centre[0], b.centre[0], f), vers(a.centre[1], b.centre[1], f)], zoom: vers(a.zoom, b.zoom, f), cap: versAngle(a.cap, b.cap, f), inclinaison: vers(a.inclinaison, b.inclinaison, f) });
  const debut = Array.from({ length: intro }, (_, i) => melange(ens(m0), { ...suivre[0], m: m0 }, ease(i / Math.max(1, intro - 1))));
  const finale = Array.from({ length: fin }, (_, i) => melange(suivre.at(-1), { ...ens(mF), inclinaison: Math.min(30, incl(v.zoom, v.centre[0])) }, ease(Math.min(1, i / Math.max(1, fin * 0.7)))));
  return [...debut, ...suivre, ...finale];
}
