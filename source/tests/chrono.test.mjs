import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lancer, pause, changerMatiere, besoinGardeFou, corrigerArret, validerBloc, resumeJour } from '../src/chrono.js';

const T = Date.parse('2026-11-28T14:00:00+01:00');
const M = 60e3;

test('lancer puis pause crée un bloc', () => {
  const a = lancer({ enCours: null }, 'eco', T, 'x1');
  assert.deepEqual(a.etat, { enCours: { id: 'x1', matiereId: 'eco', debut: T } });
  assert.deepEqual(a.ecritures, [{ op: 'set', cle: 'etat', valeur: { enCours: { id: 'x1', matiereId: 'eco', debut: T } } }]);
  const b = pause(a.etat, T + 30 * M);
  assert.deepEqual(b.ecritures, [
    { op: 'set', cle: 'b_x1', valeur: { kind: 'bloc', id: 'x1', matiereId: 'eco', debut: T, fin: T + 30 * M } },
    { op: 'set', cle: 'etat', valeur: { enCours: null } },
  ]);
  assert.equal(b.etat.enCours, null);
});

test('lancer alors que ça tourne ne fait rien', () => {
  const e = { enCours: { id: 'a', matiereId: 'eco', debut: T } };
  assert.equal(lancer(e, 'maths', T + M, 'b').ecritures.length, 0);
});

test('pause sans bloc en cours ne fait rien', () => {
  assert.equal(pause({ enCours: null }, T).ecritures.length, 0);
});

test('pause de moins d\'une seconde : pas de bloc', () => {
  const r = pause({ enCours: { id: 'a', matiereId: 'eco', debut: T } }, T + 500);
  assert.deepEqual(r.ecritures, [{ op: 'set', cle: 'etat', valeur: { enCours: null } }]);
});

test('changerMatiere ferme et rouvre', () => {
  const e = { enCours: { id: 'a', matiereId: 'eco', debut: T } };
  const r = changerMatiere(e, 'maths', T + 20 * M, 'b');
  const blocs = r.ecritures.filter(w => w.cle.startsWith('b_')).map(w => w.valeur);
  assert.equal(blocs.length, 1);
  assert.equal(blocs[0].fin, T + 20 * M);
  assert.deepEqual(r.etat.enCours, { id: 'b', matiereId: 'maths', debut: T + 20 * M });
  assert.equal(changerMatiere(e, 'eco', T + M, 'z').ecritures.length, 0);
});

test('changerMatiere en pause = lancer', () => {
  const r = changerMatiere({ enCours: null }, 'maths', T, 'b');
  assert.equal(r.etat.enCours.matiereId, 'maths');
});

test('besoinGardeFou', () => {
  const e = { enCours: { id: 'a', matiereId: 'eco', debut: T } };
  assert.equal(besoinGardeFou(e, T + 181 * M, 180), true);
  assert.equal(besoinGardeFou(e, T + 179 * M, 180), false);
  assert.equal(besoinGardeFou({ enCours: null }, T + 999 * M, 180), false);
});

test('corrigerArret ferme à l\'heure donnée', () => {
  const e = { enCours: { id: 'a', matiereId: 'eco', debut: T } };
  const r = corrigerArret(e, T + 90 * M);
  assert.equal(r.ecritures[0].valeur.fin, T + 90 * M);
  assert.equal(r.etat.enCours, null);
});

test('validerBloc', () => {
  const nom = (id) => ({ eco: 'Éco' }[id] || id);
  const autres = [{ id: 'o', kind: 'bloc', matiereId: 'eco', debut: T, fin: T + 90 * M }];
  const now = T + 10 * 60 * M;
  const b = (d, f, id = 'n') => ({ id, kind: 'bloc', matiereId: 'maths', debut: d, fin: f });
  assert.equal(validerBloc(b(T + 5 * M, T + 5 * M), autres, null, now, nom), 'La fin doit être après le début.');
  assert.equal(validerBloc(b(T + 200 * M, now + M), autres, null, now, nom), 'Ce bloc finit dans le futur.');
  assert.equal(validerBloc(b(T + 60 * M, T + 120 * M), autres, null, now, nom), 'Ce bloc chevauche un autre bloc (Éco, 14 h 00 – 15 h 30).');
  assert.equal(validerBloc(b(T + 90 * M, T + 120 * M), autres, null, now, nom), null);
  assert.equal(validerBloc(b(T - 30 * M, T), autres, null, now, nom), null);
  assert.equal(validerBloc(b(T, T + 90 * M, 'o'), autres, null, now, nom), null, 'un bloc ne se chevauche pas lui-même');
  const enCours = { id: 'c', matiereId: 'eco', debut: T + 5 * 60 * M };
  assert.match(validerBloc(b(T + 4 * 60 * M, T + 6 * 60 * M), autres, enCours, now, nom), /chevauche le bloc en cours/);
});

test('resumeJour inclut le bloc en cours', () => {
  const blocs = [{ id: 'o', kind: 'bloc', matiereId: 'eco', debut: T, fin: T + 60 * M }];
  const enCours = { id: 'c', matiereId: 'maths', debut: T + 2 * 60 * M };
  const r = resumeJour(blocs, enCours, '2026-11-28', T + 150 * M);
  assert.equal(r.totalMin, 90);
  assert.deepEqual(r.parMatiere, { eco: 60, maths: 30 });
  assert.equal(r.segments.length, 2);
});
