// Défi « toutes les rues » : on télécharge les rues (OpenStreetMap), puis on calcule le circuit le plus court
// qui passe au moins une fois dans chacune (problème du postier chinois), et on le découpe en étapes à pied.
import { distanceKm, etapeMarche, simplifier } from './voyage.js';

const ROUTES = 'primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|unclassified|residential|living_street|pedestrian|road';
const CHEMINS = 'footway|path|track|pedestrian|bridleway|cycleway|service|residential|unclassified|living_street|road';

/** Défis connus : commune (code INSEE), contour du parc ajouté, point de départ. */
export const DEFIS = {
  'rues-versailles': {
    nom: 'Toutes les rues de Versailles (et le parc du château)',
    insee: '78646',
    depart: { nom: 'Château de Versailles (place d’Armes)', pos: [48.8049, 2.1232] },
    // Petit Parc du château : jardins, Grand Canal, Trianon (contour approximatif)
    parc: [[48.8057, 2.123], [48.809, 2.1215], [48.8125, 2.1185], [48.8175, 2.1135], [48.8195, 2.108], [48.818, 2.096], [48.812, 2.088], [48.806, 2.085], [48.8, 2.09], [48.799, 2.104], [48.7955, 2.115], [48.796, 2.125], [48.801, 2.1255]],
  },
};

export function requeteOverpass(id) {
  const d = DEFIS[id];
  const sansAcces = '["access"!~"^(private|no)$"]["foot"!~"^(no|private)$"]["area"!="yes"]';
  const poly = d.parc ? d.parc.map(([la, lo]) => `${la} ${lo}`).join(' ') : null;
  return `[out:json][timeout:120];
area["ref:INSEE"="${d.insee}"]["boundary"="administrative"]->.c;
(
  way(area.c)["highway"~"^(${ROUTES})$"]${sansAcces};
  ${poly ? `way(poly:"${poly}")["highway"~"^(${CHEMINS})$"]${sansAcces};` : ''}
);
out body;
>;
out skel qt;`;
}

const SERVEURS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

/** Télécharge les rues du défi (plusieurs serveurs essayés). */
export async function telechargerRues(id, f = fetch) {
  const corps = `data=${encodeURIComponent(requeteOverpass(id))}`;
  let derniere;
  for (const s of SERVEURS) {
    try {
      const r = await f(s, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: corps });
      if (!r.ok) { derniere = new Error(`serveur ${r.status}`); continue; }
      const j = await r.json();
      if (j.elements?.length) return j;
    } catch (e) { derniere = e; }
  }
  throw derniere || new Error('Téléchargement des rues impossible');
}

/**
 * Graphe des rues : sommets = intersections et bouts de rue, arêtes = tronçons entre deux sommets
 * (avec leur géométrie, leur nom et leur longueur). Seul le plus grand morceau connexe est gardé.
 */
export function grapheDepuisOverpass(json) {
  const noeuds = new Map(), ways = [];
  for (const e of json.elements || []) {
    if (e.type === 'node') noeuds.set(e.id, [e.lat, e.lon]);
    else if (e.type === 'way' && e.nodes?.length >= 2) ways.push(e);
  }
  const usage = new Map();
  for (const w of ways) w.nodes.forEach((n, i) => usage.set(n, (usage.get(n) || 0) + (i === 0 || i === w.nodes.length - 1 ? 2 : 1)));
  const sommetDe = new Map(), sommets = [];
  const sommet = (n) => { if (!sommetDe.has(n)) { sommetDe.set(n, sommets.length); sommets.push(noeuds.get(n)); } return sommetDe.get(n); };
  let aretes = [];
  for (const w of ways) {
    const nom = w.tags?.name || '';
    let geo = [], debut = null;
    for (let i = 0; i < w.nodes.length; i++) {
      const n = w.nodes[i], p = noeuds.get(n);
      if (!p) { geo = []; debut = null; continue; }
      if (debut == null) { debut = n; geo = [p]; continue; }
      geo.push(p);
      const bout = i === w.nodes.length - 1 || (usage.get(n) || 0) > 1;
      if (bout && (n !== debut || geo.length > 2)) {
        let km = 0;
        for (let k = 1; k < geo.length; k++) km += distanceKm(geo[k - 1], geo[k]);
        if (km > 0) aretes.push({ a: sommet(debut), b: sommet(n), geo, km, nom });
        debut = n; geo = [p];
      }
    }
  }
  // plus grand morceau connexe (en km)
  const parent = sommets.map((_, i) => i);
  const racine = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  for (const e of aretes) parent[racine(e.a)] = racine(e.b);
  const kmPar = new Map();
  for (const e of aretes) { const r = racine(e.a); kmPar.set(r, (kmPar.get(r) || 0) + e.km); }
  let meilleur = null;
  for (const [r, km] of kmPar) if (meilleur == null || km > kmPar.get(meilleur)) meilleur = r;
  // les morceaux proches (moins de 400 m : allées d'un parc mal raccordées, etc.) sont reliés au reste par une liaison droite
  const membres = new Map();
  for (const e of aretes) for (const x of [e.a, e.b]) { const r = racine(x); if (!membres.has(r)) membres.set(r, new Set()); membres.get(r).add(x); }
  const CASE = 0.006, cleCase = (p) => `${Math.floor(p[0] / CASE)},${Math.floor(p[1] / CASE)}`;
  const grille = new Map();
  const ranger = (x) => { const k = cleCase(sommets[x]); if (!grille.has(k)) grille.set(k, []); grille.get(k).push(x); };
  for (const x of membres.get(racine(meilleur)) || []) ranger(x);
  for (let fusion = true; fusion;) {
    fusion = false;
    for (const [r, ens] of [...membres]) {
      const rm = racine(meilleur);
      if (r === rm || !membres.has(r)) continue;
      let best = null;
      for (const u of ens) {
        const [ci, cj] = cleCase(sommets[u]).split(',').map(Number);
        for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
          for (const v of grille.get(`${ci + di},${cj + dj}`) || []) { const d = distanceKm(sommets[u], sommets[v]); if (d < 0.4 && (!best || d < best[0])) best = [d, u, v]; }
        }
      }
      if (!best) continue;
      const [d, u, v] = best;
      if (d > 0) aretes.push({ a: u, b: v, geo: [sommets[u], sommets[v]], km: d, nom: '' });
      parent[r] = rm;
      for (const x of ens) { membres.get(rm).add(x); ranger(x); }
      membres.delete(r);
      kmPar.set(rm, (kmPar.get(rm) || 0) + (kmPar.get(r) || 0) + d);
      kmPar.delete(r);
      fusion = true;
    }
  }
  meilleur = racine(meilleur);
  const kmEcarte = [...kmPar].reduce((x, [r, km]) => x + (racine(r) === meilleur ? 0 : km), 0);
  aretes = aretes.filter((e) => racine(e.a) === meilleur);
  // renumérotation compacte des sommets
  const nouveau = new Map(), pts = [];
  const num = (s) => { if (!nouveau.has(s)) { nouveau.set(s, pts.length); pts.push(sommets[s]); } return nouveau.get(s); };
  aretes = aretes.map((e) => ({ ...e, a: num(e.a), b: num(e.b) }));
  return { sommets: pts, aretes, kmTotal: aretes.reduce((x, e) => x + e.km, 0), kmEcarte };
}

// Tas binaire minimal pour Dijkstra.
class Tas {
  constructor() { this.v = []; }
  get taille() { return this.v.length; }
  push(d, x) { const v = this.v; v.push([d, x]); let i = v.length - 1; while (i) { const p = (i - 1) >> 1; if (v[p][0] <= v[i][0]) break; [v[p], v[i]] = [v[i], v[p]]; i = p; } }
  pop() {
    const v = this.v, h = v[0], b = v.pop();
    if (v.length) { v[0] = b; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < v.length && v[l][0] < v[m][0]) m = l; if (r < v.length && v[r][0] < v[m][0]) m = r; if (m === i) break; [v[m], v[i]] = [v[i], v[m]]; i = m; } }
    return h;
  }
}

function voisinsDe(g) {
  const adj = g.sommets.map(() => []);
  g.aretes.forEach((e, i) => { adj[e.a].push([e.b, i, e.km]); adj[e.b].push([e.a, i, e.km]); });
  return adj;
}

/** Dijkstra depuis s ; s'arrête quand `arret(sommet)` a renvoyé vrai `max` fois. */
function dijkstra(adj, s, { cibles, max = Infinity } = {}) {
  const dist = new Map([[s, 0]]), prec = new Map(), fait = new Set(), trouves = [];
  const tas = new Tas(); tas.push(0, s);
  while (tas.taille) {
    const [d, u] = tas.pop();
    if (fait.has(u)) continue;
    fait.add(u);
    if (cibles?.has(u) && u !== s) { trouves.push([u, d]); if (trouves.length >= max) break; }
    for (const [v, i, km] of adj[u]) {
      const nd = d + km;
      if (nd < (dist.get(v) ?? Infinity)) { dist.set(v, nd); prec.set(v, [u, i]); tas.push(nd, v); }
    }
  }
  return { dist, prec, trouves };
}

/**
 * Circuit du postier chinois : chaque tronçon parcouru au moins une fois, retour au départ.
 * Les sommets de degré impair sont appariés (glouton sur les plus proches, puis améliorations par échanges),
 * les plus courts chemins entre paires sont doublés, puis on suit un circuit eulérien (Hierholzer).
 * Renvoie { traversees: [{ arete, sens }], km } (sens vrai = de a vers b).
 */
export function circuitPostier(g, depart) {
  const adj = voisinsDe(g);
  const impairs = new Set();
  adj.forEach((v, i) => { if (v.length % 2) impairs.add(i); });
  // distances vers les impairs les plus proches
  const cand = [], dists = new Map();
  const cle = (u, v) => (u < v ? `${u}-${v}` : `${v}-${u}`);
  for (const u of impairs) {
    for (const [v, d] of dijkstra(adj, u, { cibles: impairs, max: 10 }).trouves) { cand.push([d, u, v]); dists.set(cle(u, v), d); }
  }
  cand.sort((x, y) => x[0] - y[0]);
  const partenaire = new Map();
  for (const [, u, v] of cand) if (!partenaire.has(u) && !partenaire.has(v)) { partenaire.set(u, v); partenaire.set(v, u); }
  // restants : le plus proche restant, en cherchant plus loin
  for (const u of impairs) {
    if (partenaire.has(u)) continue;
    const libres = new Set([...impairs].filter((x) => !partenaire.has(x) && x !== u));
    const t = dijkstra(adj, u, { cibles: libres, max: 1 }).trouves[0];
    if (t) { partenaire.set(u, t[0]); partenaire.set(t[0], u); dists.set(cle(u, t[0]), t[1]); }
  }
  // améliorations : pour deux paires voisines (a,b) (c,d), essayer (a,c)(b,d) et (a,d)(b,c)
  const D = (u, v) => dists.get(cle(u, v)) ?? Infinity;
  for (let passe = 0; passe < 4; passe++) {
    let mieux = false;
    for (const [, a, c] of cand) {
      const b = partenaire.get(a), d = partenaire.get(c);
      if (b == null || d == null || b === c || a === d) continue;
      const avant = D(a, b) + D(c, d);
      const s1 = D(a, c) + D(b, d), s2 = D(a, d) + D(b, c);
      if (s1 < avant - 1e-9 && s1 <= s2) { partenaire.set(a, c); partenaire.set(c, a); partenaire.set(b, d); partenaire.set(d, b); mieux = true; }
      else if (s2 < avant - 1e-9) { partenaire.set(a, d); partenaire.set(d, a); partenaire.set(b, c); partenaire.set(c, b); mieux = true; }
    }
    if (!mieux) break;
  }
  // tronçons doublés
  const multi = g.aretes.map(() => 1);
  const vus = new Set();
  for (const [u, v] of partenaire) {
    if (vus.has(u)) continue;
    vus.add(u); vus.add(v);
    const { prec } = dijkstra(adj, u, { cibles: new Set([v]), max: 1 });
    for (let x = v; x !== u;) { const [p, i] = prec.get(x); multi[i]++; x = p; }
  }
  // circuit eulérien (Hierholzer, itératif) depuis le sommet le plus proche du départ
  let s0 = 0, best = Infinity;
  g.sommets.forEach((p, i) => { const d = distanceKm(p, depart); if (d < best && adj[i].length) { best = d; s0 = i; } });
  const restant = multi.slice();
  const ptr = adj.map(() => 0);
  const pile = [[s0, -1, true]], sortie = [];
  while (pile.length) {
    const [u] = pile.at(-1);
    let pris = false;
    while (ptr[u] < adj[u].length) {
      const [v, i] = adj[u][ptr[u]];
      if (restant[i] > 0) { restant[i]--; pile.push([v, i, g.aretes[i].a === u]); pris = true; break; }
      ptr[u]++;
    }
    if (!pris) { const [, i, sens] = pile.pop(); if (i >= 0) sortie.push({ arete: i, sens }); }
  }
  sortie.reverse();
  return { traversees: sortie, km: sortie.reduce((x, t) => x + g.aretes[t.arete].km, 0), depart: g.sommets[s0] };
}

/**
 * Parcours complet prêt pour le voyage : étapes à pied d'environ `kmEtape` km,
 * et liste des rues nommées avec le km (depuis le début du parcours) où chacune est entièrement faite.
 */
export function construireParcoursRues(json, depart, { kmEtape = 3 } = {}) {
  const g = grapheDepuisOverpass(json);
  const c = circuitPostier(g, depart);
  const etapes = [], finArete = new Map();
  let morceau = [], kmM = 0, noms = [], kmAvant = 0, brutsDebut = [];
  const fermer = () => {
    if (morceau.length < 2) return;
    const pts = simplifier(morceau, 0.004);
    const e = etapeMarche(noms[0] || 'Allée', noms.at(-1) || 'Allée', pts);
    // les km bruts de ce morceau sont recalés sur la longueur de l'étape (géométrie simplifiée)
    const r = kmM ? e.km / kmM : 1;
    for (const [i, k] of brutsDebut) finArete.set(i, kmAvant + k * r);
    kmAvant += e.km;
    etapes.push(e);
    morceau = []; kmM = 0; noms = []; brutsDebut = [];
  };
  for (const t of c.traversees) {
    const e = g.aretes[t.arete];
    const geo = t.sens ? e.geo : [...e.geo].reverse();
    morceau.push(...(morceau.length ? geo.slice(1) : geo));
    kmM += e.km;
    if (e.nom && noms.at(-1) !== e.nom) noms.push(e.nom);
    if (!finArete.has(t.arete) && !brutsDebut.some(([i]) => i === t.arete)) brutsDebut.push([t.arete, kmM]);
    if (kmM >= kmEtape) fermer();
  }
  fermer();
  const parRue = new Map();
  g.aretes.forEach((e, i) => { if (e.nom) parRue.set(e.nom, Math.max(parRue.get(e.nom) || 0, finArete.get(i) || 0)); });
  const rues = [...parRue].sort((x, y) => x[1] - y[1]);
  return { etapes, rues, km: kmAvant, kmRues: g.kmTotal, kmEcarte: g.kmEcarte, depart: c.depart };
}

/** Rues finies à `kmFaits` km du trajet (le parcours commence à `t.rues.debutKm`). */
export function ruesFaites(t, kmFaits) {
  if (!t?.rues?.liste) return null;
  const k = kmFaits - (t.rues.debutKm || 0);
  return { faites: t.rues.liste.filter(([, km]) => km <= k + 1e-9).length, total: t.rues.liste.length };
}
