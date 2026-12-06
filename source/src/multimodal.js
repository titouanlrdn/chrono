// Itinéraire le plus rapide en combinant marche, train, bateau et avion (estimation sur un graphe de pôles).
import { distanceKm, VITESSE_KMH, VITESSE_TRAIN_KMH, VITESSE_BATEAU_KMH, VITESSE_AVION_KMH } from './voyage.js';
import { GARES } from './gares.js';
import { PORTS } from './ports.js';
import { AEROPORTS } from './aeroports.js';

const DETOUR_PIED = 1.3, DETOUR_TRAIN = 1.25, DETOUR_MER = 1.4;
const MARCHE_MAX = 250; // km à pied au plus pour rejoindre un pôle
const CORRESPONDANCE = 40; // km à pied au plus entre deux pôles (gare ↔ aéroport…)

/** Renvoie { heures, etapes: [{ mode, de: {nom, pos}, a: {nom, pos} }] }. */
export function planifier(depart, arrivee) {
  const noeuds = [
    { nom: 'départ', pos: depart, type: 'depart' },
    { nom: 'arrivée', pos: arrivee, type: 'arrivee' },
    ...GARES.map((g) => ({ ...g, type: 'gare' })),
    ...PORTS.map((g) => ({ ...g, type: 'port' })),
    ...AEROPORTS.map((g) => ({ ...g, type: 'aeroport' })),
  ];
  const n = noeuds.length;
  const D = (i, j) => distanceKm(noeuds[i].pos, noeuds[j].pos);
  const aretes = (i) => {
    const out = [], a = noeuds[i];
    for (let j = 0; j < n; j++) {
      if (j === i || j === 0) continue;
      const b = noeuds[j], d = D(i, j);
      const limite = a.type === 'depart' || b.type === 'arrivee' ? MARCHE_MAX : CORRESPONDANCE;
      if (d <= limite) out.push([j, (d * DETOUR_PIED) / VITESSE_KMH, 'pied']);
      if (a.type === 'gare' && b.type === 'gare' && d > 5 && d < 1800) out.push([j, (d * DETOUR_TRAIN) / VITESSE_TRAIN_KMH, 'train']);
      if (a.type === 'port' && b.type === 'port' && d > 20 && d < 700) out.push([j, (d * DETOUR_MER) / VITESSE_BATEAU_KMH, 'bateau']);
      if (a.type === 'aeroport' && b.type === 'aeroport' && d > 150) out.push([j, d / VITESSE_AVION_KMH, 'avion']);
    }
    return out;
  };
  const dist = new Array(n).fill(Infinity), prec = new Array(n).fill(null), fait = new Array(n).fill(false);
  dist[0] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!fait[i] && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || !isFinite(dist[u])) break;
    if (u === 1) break;
    fait[u] = true;
    for (const [v, c, mode] of aretes(u)) if (dist[u] + c < dist[v]) { dist[v] = dist[u] + c; prec[v] = [u, mode]; }
  }
  if (!isFinite(dist[1])) return null;
  const etapes = [];
  for (let v = 1; prec[v]; v = prec[v][0]) etapes.unshift({ mode: prec[v][1], de: noeuds[prec[v][0]], a: noeuds[v] });
  // fusionne les marches consécutives
  const fus = [];
  for (const e of etapes) {
    const d = fus.at(-1);
    if (d && d.mode === e.mode && (e.mode === 'pied' || e.mode === 'train')) d.a = e.a; else fus.push({ ...e });
  }
  return { heures: dist[1], etapes: fus };
}
