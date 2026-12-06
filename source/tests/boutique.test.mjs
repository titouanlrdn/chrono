import { test } from 'node:test';
import assert from 'node:assert/strict';
import { piecesVoyage, solde, acheter, porter, retirer, porte, CATALOGUE, ITEMS, PIECES_PAR_HEURE } from '../src/boutique.js';
import { etapeMarche, tronquer } from '../src/voyage.js';

const trajet = (id, debutMin, pts) => ({ id, debutMin, etapes: [etapeMarche('A', 'B', pts)] });

test('pièces : rien tant qu\'on n\'est pas arrivé', () => {
  const t = trajet('a', 0, [[45, 2], [46, 2]]);
  const r = piecesVoyage({ trajets: [t] }, 600);
  assert.equal(r.gagnees, 0);
  assert.equal(r.enAttente, 100, '10 h de travail = 100 pièces en attente');
});

test('pièces : à l\'arrivée, tout le temps depuis l\'arrivée précédente, détour compris', () => {
  const t1 = trajet('a', 0, [[45, 2], [46, 2]]); // ~111 km, ~1334 min
  const coupe = tronquer(t1, 600); // changement de destination après 10 h
  const t2 = trajet('b', 600, [[45.45, 2], [45.45, 3]]); // ~78 km
  const fin2 = 600 + t2.etapes[0].dureeMin;
  assert.equal(piecesVoyage({ trajets: [coupe, t2] }, fin2 - 1).gagnees, 0, 'pas encore arrivé');
  const r = piecesVoyage({ trajets: [coupe, t2] }, fin2 + 120);
  assert.equal(r.gagnees, Math.floor((fin2 / 60) * PIECES_PAR_HEURE));
  assert.equal(r.enAttente, Math.floor(((fin2 + 120) / 60) * 10) - r.gagnees, 'les heures après l\'arrivée attendent la prochaine');
});

test('achats : solde, déjà possédé, pas assez de pièces, porté tout de suite', () => {
  let b = { achats: [], porte: {} };
  assert.match(acheter(b, 'couronne', 100).erreur, /Pas assez/);
  const r = acheter(b, 'casquette', 100);
  b = r.boutique;
  assert.equal(solde(b, 100), 100 - ITEMS.casquette.prix);
  assert.equal(b.porte.tete, 'casquette');
  assert.match(acheter(b, 'casquette', 1000).erreur, /déjà/);
  b = acheter(b, 'bonnet', 1000).boutique;
  assert.equal(b.porte.tete, 'bonnet', 'un seul chapeau à la fois');
  b = porter(b, 'casquette');
  assert.equal(b.porte.tete, 'casquette');
  b = retirer(b, 'casquette');
  assert.equal(b.porte.tete, undefined);
});

test('visage et corps : chaque trait a sa place, on les cumule', () => {
  let b = { achats: [], porte: {} };
  for (const id of ['yeux', 'sourire', 'nez', 'barbe']) b = acheter(b, id, 10000).boutique;
  assert.deepEqual(porte(b).sort(), ['barbe', 'nez', 'sourire', 'yeux']);
});

test('catalogue : plus de 70 objets, identifiants uniques, prix croissants par niveau', () => {
  assert.ok(CATALOGUE.length >= 70, String(CATALOGUE.length));
  assert.equal(Object.keys(ITEMS).length, CATALOGUE.length);
  const ordre = ['commun', 'rare', 'epique', 'legendaire', 'mythique'];
  const max = (n) => Math.max(...CATALOGUE.filter((x) => x.niveau === n).map((x) => x.prix));
  const min = (n) => Math.min(...CATALOGUE.filter((x) => x.niveau === n).map((x) => x.prix));
  for (let i = 1; i < ordre.length; i++) assert.ok(min(ordre[i]) > max(ordre[i - 1]) * 0.9, ordre[i]);
});
