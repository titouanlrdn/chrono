// Routes maritimes : plus court chemin sur le réseau mondial « marnet » (Eurostat / searoute, licence MIT).
import { distanceKm } from './voyage.js';
import { PORTS } from './ports.js';

/** lignes : [[[lat, lng], ...], ...] */
export function creerReseau(lignes) {
  const id = new Map(), coords = [], adj = [];
  const cle = ([la, ln]) => `${la.toFixed(3)},${(ln === 180 ? -180 : ln).toFixed(3)}`;
  const noeud = (p) => {
    const k = cle(p);
    if (!id.has(k)) { id.set(k, coords.length); coords.push([p[0], p[1] === 180 ? -180 : p[1]]); adj.push([]); }
    return id.get(k);
  };
  for (const l of lignes) {
    for (let i = 1; i < l.length; i++) {
      const a = noeud(l[i - 1]), b = noeud(l[i]);
      if (a === b) continue;
      const d = distanceKm(coords[a], coords[b]);
      adj[a].push([b, d]); adj[b].push([a, d]);
    }
  }
  const proche = (p) => {
    let best = -1, bd = Infinity;
    for (let i = 0; i < coords.length; i++) {
      if (!adj[i].length) continue;
      const d = distanceKm(p, coords[i]);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };
  /** Plus court chemin en mer de a vers b ([lat, lng]) : { points, km } ou null. */
  function route(a, b) {
    const s = proche(a), t = proche(b);
    if (s < 0 || t < 0) return null;
    const dist = new Float64Array(coords.length).fill(Infinity), prec = new Int32Array(coords.length).fill(-1);
    dist[s] = 0;
    const tas = [[0, s]];
    const pousser = (x) => { tas.push(x); let i = tas.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (tas[p][0] <= tas[i][0]) break; [tas[p], tas[i]] = [tas[i], tas[p]]; i = p; } };
    const tirer = () => {
      const top = tas[0], fin = tas.pop();
      if (tas.length) { tas[0] = fin; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < tas.length && tas[l][0] < tas[m][0]) m = l; if (r < tas.length && tas[r][0] < tas[m][0]) m = r; if (m === i) break; [tas[m], tas[i]] = [tas[i], tas[m]]; i = m; } }
      return top;
    };
    while (tas.length) {
      const [d, u] = tirer();
      if (d > dist[u]) continue;
      if (u === t) break;
      for (const [v, w] of adj[u]) if (d + w < dist[v]) { dist[v] = d + w; prec[v] = u; pousser([d + w, v]); }
    }
    if (!isFinite(dist[t])) return null;
    const chemin = [];
    for (let u = t; u !== -1; u = prec[u]) chemin.push(coords[u]);
    chemin.reverse();
    const points = deplier([a, ...chemin, b]);
    let km = 0;
    for (let i = 1; i < points.length; i++) km += distanceKm(points[i - 1], points[i]);
    return { points, km };
  }
  return { route, taille: coords.length };
}

/** Longitudes continues (pas de saut de 360° au passage de l'antiméridien). */
export function deplier(pts) {
  const out = [pts[0].slice()];
  for (let i = 1; i < pts.length; i++) {
    let ln = pts[i][1];
    const prev = out[i - 1][1];
    while (ln - prev > 180) ln -= 360;
    while (ln - prev < -180) ln += 360;
    out.push([pts[i][0], ln]);
  }
  return out;
}

export function portsProches(p, n = 4) {
  return PORTS.map((x) => ({ ...x, d: distanceKm(p, x.pos) })).sort((a, b) => a.d - b.d).slice(0, n);
}

/**
 * Meilleure combinaison port de départ / port d'arrivée, estimée en heures de travail
 * (marche à vol d'oiseau × 1,3 à 5 km/h, mer à 25 km/h).
 */
export function choisirPorts(reseau, depart, arrivee, { pied = 5, mer = 25, n = 4 } = {}) {
  let best = null;
  for (const p1 of portsProches(depart, n)) {
    for (const p2 of portsProches(arrivee, n)) {
      if (p1.nom === p2.nom) continue;
      const r = reseau.route(p1.pos, p2.pos);
      if (!r) continue;
      const h = (p1.d * 1.3) / pied + r.km / mer + (p2.d * 1.3) / pied;
      if (!best || h < best.heures) best = { p1, p2, mer: r, heures: h };
    }
  }
  return best;
}
