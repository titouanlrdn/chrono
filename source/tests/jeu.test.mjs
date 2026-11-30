import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simuler, jeuOptimal, abordable, heuresTravail, COUCHES } from '../src/jeu.js';

test('jeu optimal : centre à 1000 h', () => {
  const { achats, etat } = jeuOptimal(1000);
  assert.ok(etat.km >= 6360 && etat.km <= 6371, 'km = ' + etat.km);
  assert.equal(simuler(998, achats).centreAtteint, false);
  assert.equal(simuler(1002, achats).centreAtteint, true);
});

test('jeu optimal : outils aux heures prévues', () => {
  const { achats } = jeuOptimal(1000);
  const h = Object.fromEntries(achats.map((a) => [a.id, a.h]));
  for (const [id, cible] of [['pierre', 10], ['fer', 40], ['acier', 100], ['diamant', 220], ['foreuse', 450], ['tunnelier', 700]])
    assert.ok(Math.abs(h[id] - cible) <= 1, `${id} acheté à ${h[id]}, attendu ${cible}`);
  assert.ok(h.combinaison < 300, 'combinaison ' + h.combinaison);
  assert.ok(h.scaphandre < 750, 'scaphandre ' + h.scaphandre);
});

test('départ lent', () => {
  assert.equal(simuler(0, []).km, 0);
  assert.ok(Math.abs(simuler(1, []).vitesse - 35 / 325) < 1e-3);
  assert.equal(simuler(1, []).couche.id, 'croute');
});

test('bloqué à 200 km sans combinaison', () => {
  const sansCombi = jeuOptimal(1000).achats.filter((a) => a.id !== 'combinaison' && a.id !== 'scaphandre');
  const e = simuler(600, sansCombi);
  assert.equal(e.km, 200);
  assert.equal(e.bloque.equipement, 'combinaison');
});

test('inventaire jamais négatif, achat non abordable ignoré', () => {
  const e = simuler(50, [{ id: 'acier', h: 1 }]);
  assert.equal(e.possede.has('acier'), false);
  for (const v of Object.values(e.inventaire)) assert.ok(v >= 0);
});

test('achat futur ignoré', () => {
  assert.equal(simuler(50, [{ id: 'pierre', h: 80 }]).mult, 1);
});

test('achat en double compté une fois', () => {
  const a = simuler(30, [{ id: 'pierre', h: 10 }]);
  const b = simuler(30, [{ id: 'pierre', h: 10 }, { id: 'pierre', h: 20 }]);
  assert.equal(a.inventaire.charbon, b.inventaire.charbon);
});

test('abordable', () => {
  assert.equal(abordable('pierre', simuler(5, [])), false);
  assert.equal(abordable('pierre', simuler(11, [])), true);
  assert.equal(abordable('pierre', simuler(30, [{ id: 'pierre', h: 10 }])), false, 'déjà possédé');
});

test('Antipodes', () => {
  const e = jeuOptimal(1300).etat;
  assert.ok(e.km > 6371 && e.km < 12742);
  assert.equal(e.antipodes, false);
  assert.equal(e.couche.id, 'manteau', 'couche en miroir : profondeur ' + (12742 - e.km));
  const f = jeuOptimal(1700).etat;
  assert.ok(f.km <= 12742);
  if (f.km === 12742) assert.equal(f.antipodes, true);
});

test('heuresTravail', () => {
  assert.equal(heuresTravail([{ debut: 0, fin: 3600e3 }, { debut: 0, fin: 1800e3 }]), 1.5);
  assert.equal(COUCHES.length, 6);
});

test('simulation rapide', () => {
  const { achats } = jeuOptimal(1000);
  const t = performance.now();
  simuler(1000, achats);
  assert.ok(performance.now() - t < 30, 'durée ' + (performance.now() - t));
});
