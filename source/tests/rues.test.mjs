import test from 'node:test';
import assert from 'node:assert/strict';
import { grapheDepuisOverpass, circuitPostier, construireParcoursRues, ruesFaites, requeteOverpass } from '../src/rues.js';
import { distanceKm } from '../src/voyage.js';

// Quartier fictif : grille 4 × 4 (rues horizontales « Rue i », verticales « Avenue j »), une impasse,
// une rue isolée (à écarter), une allée sans nom.
function quartier() {
  const elements = [];
  const id = (i, j) => 1000 + i * 10 + j;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) elements.push({ type: 'node', id: id(i, j), lat: 48.80 + i * 0.002, lon: 2.12 + j * 0.003 });
  let w = 1;
  for (let i = 0; i < 4; i++) elements.push({ type: 'way', id: w++, nodes: [0, 1, 2, 3].map((j) => id(i, j)), tags: { highway: 'residential', name: `Rue ${i}` } });
  for (let j = 0; j < 4; j++) elements.push({ type: 'way', id: w++, nodes: [0, 1, 2, 3].map((i) => id(i, j)), tags: { highway: 'residential', name: `Avenue ${j}` } });
  elements.push({ type: 'node', id: 5000, lat: 48.80 + 0.001, lon: 2.12 - 0.002 }, { type: 'node', id: 5001, lat: 48.80 + 0.001, lon: 2.12 - 0.004 });
  elements.push({ type: 'way', id: w++, nodes: [id(0, 0), 5000, 5001], tags: { highway: 'residential', name: 'Impasse du Puits' } });
  elements.push({ type: 'way', id: w++, nodes: [id(3, 3), 5000 + 50], tags: { highway: 'footway' } });
  elements.push({ type: 'node', id: 5050, lat: 48.808, lon: 2.13 });
  elements.push({ type: 'node', id: 6000, lat: 48.9, lon: 2.3 }, { type: 'node', id: 6001, lat: 48.901, lon: 2.3 });
  elements.push({ type: 'way', id: w++, nodes: [6000, 6001], tags: { highway: 'residential', name: 'Rue Isolée' } });
  return { elements };
}

test('grapheDepuisOverpass : intersections, géométrie, plus grand morceau connexe seulement', () => {
  const g = grapheDepuisOverpass(quartier());
  assert.ok(!g.aretes.some((a) => a.nom === 'Rue Isolée'));
  assert.ok(g.aretes.some((a) => a.nom === 'Impasse du Puits'));
  // l'impasse est découpée en un seul tronçon (le nœud 5000 n'est pas une intersection)
  assert.equal(g.aretes.filter((a) => a.nom === 'Impasse du Puits').length, 1);
  assert.ok(g.kmTotal > 0);
});

test('circuitPostier : passe partout au moins une fois, revient au départ, sans détour absurde', () => {
  const g = grapheDepuisOverpass(quartier());
  const c = circuitPostier(g, [48.80, 2.12]);
  const vus = new Set(c.traversees.map((t) => t.arete));
  assert.equal(vus.size, g.aretes.length);
  const premier = c.traversees[0], dernier = c.traversees.at(-1);
  const debut = premier.sens ? g.aretes[premier.arete].a : g.aretes[premier.arete].b;
  const fin = dernier.sens ? g.aretes[dernier.arete].b : g.aretes[dernier.arete].a;
  assert.equal(debut, fin);
  // chaînage : chaque traversée part d'où finit la précédente
  for (let i = 1; i < c.traversees.length; i++) {
    const p = c.traversees[i - 1], t = c.traversees[i];
    assert.equal(p.sens ? g.aretes[p.arete].b : g.aretes[p.arete].a, t.sens ? g.aretes[t.arete].a : g.aretes[t.arete].b);
  }
  assert.ok(c.km >= g.kmTotal - 1e-9);
  assert.ok(c.km <= g.kmTotal * 1.8, `${c.km} vs ${g.kmTotal}`);
});

test('construireParcoursRues : étapes à pied enchaînées, liste des rues avec le km où chacune est finie', () => {
  const p = construireParcoursRues(quartier(), [48.80, 2.12], { kmEtape: 0.5 });
  assert.ok(p.etapes.length > 1);
  assert.ok(p.etapes.every((e) => e.type === 'marche'));
  const km = p.etapes.reduce((x, e) => x + e.km, 0);
  assert.ok(Math.abs(km - p.km) / p.km < 0.02);
  const noms = p.rues.map(([n]) => n).sort();
  assert.deepEqual(noms, ['Avenue 0', 'Avenue 1', 'Avenue 2', 'Avenue 3', 'Impasse du Puits', 'Rue 0', 'Rue 1', 'Rue 2', 'Rue 3']);
  for (const [, k] of p.rues) assert.ok(k > 0 && k <= km + 1e-6);
  // départ au point demandé (le nœud le plus proche)
  assert.ok(distanceKm(p.depart, [48.80, 2.12]) < 0.01);
});

test('ruesFaites : compte les rues terminées selon les km parcourus dans le parcours', () => {
  const t = { rues: { debutKm: 10, liste: [['A', 1], ['B', 2.5], ['C', 4]] } };
  assert.deepEqual(ruesFaites(t, 5), { faites: 0, total: 3 });
  assert.deepEqual(ruesFaites(t, 12.5), { faites: 2, total: 3 });
  assert.deepEqual(ruesFaites(t, 99), { faites: 3, total: 3 });
  assert.equal(ruesFaites({}, 5), null);
});

test('requeteOverpass : commune par code INSEE et parc du château', () => {
  const q = requeteOverpass('rues-versailles');
  assert.match(q, /78646/);
  assert.match(q, /poly:/);
  assert.match(q, /out body/);
});

test('grapheDepuisOverpass : un morceau proche (allées d’un parc mal raccordées) est relié au reste', () => {
  const q = quartier();
  q.elements.push({ type: 'node', id: 7000, lat: 48.8, lon: 2.12 + 3 * 0.003 + 0.0015 }, { type: 'node', id: 7001, lat: 48.802, lon: 2.12 + 3 * 0.003 + 0.0015 });
  q.elements.push({ type: 'way', id: 900, nodes: [7000, 7001], tags: { highway: 'footway', name: 'Allée du Parc' } });
  const g = grapheDepuisOverpass(q);
  assert.ok(g.aretes.some((a) => a.nom === 'Allée du Parc'));
  assert.ok(!g.aretes.some((a) => a.nom === 'Rue Isolée'));
  const c = circuitPostier(g, [48.8, 2.12]);
  assert.equal(new Set(c.traversees.map((t) => t.arete)).size, g.aretes.length);
});
