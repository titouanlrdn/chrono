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
        out.push({ p, m: m0 + f * e.dureeMin, type: e.type, k: kc });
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
export function planVideo(chemin, minFin, { intro = 60, suivi = 600, fin = 120, largeur = 720, hauteur = 1280, inclinaison = 55 } = {}) {
  const m0 = chemin[0].m, mF = Math.max(m0, Math.min(minFin, chemin.at(-1).m));
  const ms = Array.from({ length: suivi }, (_, i) => vers(m0, mF, suivi > 1 ? i / (suivi - 1) : 1));
  const tetes = ms.map((m) => teteAuMinute(chemin, m));
  const at = (i) => tetes[Math.max(0, Math.min(suivi - 1, i))];
  const portee = lisser(tetes.map((_, i) => at(i + 75).k - at(i - 45).k), 45);
  const lat = lisser(tetes.map((t) => t.p[0]), 12), lng = lisser(tetes.map((t) => t.p[1]), 12);
  let cap = 0;
  const caps = tetes.map((_, i) => { const a = at(i - 40).p, b = at(i + 40).p; if (distanceKm(a, b) > 0.05) cap = angle(a, b); return cap; });
  const cx = lisser(caps.map((c) => Math.cos((c * Math.PI) / 180)), 40), cy = lisser(caps.map((c) => Math.sin((c * Math.PI) / 180)), 40);
  const suivre = ms.map((m, i) => ({ m, centre: [lat[i], lng[i]], zoom: Math.max(4, Math.min(14.5, zoomPour(Math.max(4, portee[i] * 1.4), lat[i], largeur))), cap: (Math.atan2(cy[i], cx[i]) * 180) / Math.PI, inclinaison }));
  const v = vueEnsemble(chemin.filter((x) => x.m <= mF), largeur, hauteur);
  const ens = (m) => ({ m, centre: v.centre, zoom: v.zoom, cap: 0, inclinaison: 0 });
  const melange = (a, b, f) => ({ m: vers(a.m, b.m, f), centre: [vers(a.centre[0], b.centre[0], f), vers(a.centre[1], b.centre[1], f)], zoom: vers(a.zoom, b.zoom, f), cap: versAngle(a.cap, b.cap, f), inclinaison: vers(a.inclinaison, b.inclinaison, f) });
  const debut = Array.from({ length: intro }, (_, i) => melange(ens(m0), { ...suivre[0], m: m0 }, ease(i / Math.max(1, intro - 1))));
  const finale = Array.from({ length: fin }, (_, i) => melange(suivre.at(-1), { ...ens(mF), inclinaison: 30 }, ease(Math.min(1, i / Math.max(1, fin * 0.7)))));
  return [...debut, ...suivre, ...finale];
}
