import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arcsJournee, angleHeure } from '../src/horloge.js';

const P = (s) => Date.parse(s);
const seg = (de, a, m = 'macro') => ({ jour: '2026-12-01', matiereId: m, debut: P(de), fin: P(a), blocId: 'x' });

test('angleHeure : 3 h = 90°, 15 h = 90°, 12 h = 0°', () => {
  assert.equal(angleHeure(P('2026-12-01T03:00:00+01:00')), 90);
  assert.equal(angleHeure(P('2026-12-01T15:00:00+01:00')), 90);
  assert.equal(angleHeure(P('2026-12-01T12:00:00+01:00')), 0);
  assert.equal(angleHeure(P('2026-12-01T09:30:00+01:00')), 285);
});

test('arcs : un bloc du matin sur l\'anneau intérieur', () => {
  const a = arcsJournee([seg('2026-12-01T09:00:00+01:00', '2026-12-01T10:30:00+01:00')]);
  assert.deepEqual(a, [{ anneau: 'matin', de: 270, a: 315, matiereId: 'macro' }]);
});

test('arcs : un bloc qui passe midi est coupé entre les deux anneaux', () => {
  const a = arcsJournee([seg('2026-12-01T11:00:00+01:00', '2026-12-01T13:00:00+01:00')]);
  assert.deepEqual(a.map((x) => [x.anneau, x.de, x.a]), [['matin', 330, 360], ['soir', 0, 30]]);
});

test('arcs : après minuit, retour sur l\'anneau du matin', () => {
  const a = arcsJournee([seg('2026-12-01T23:00:00+01:00', '2026-12-02T01:00:00+01:00')]);
  assert.deepEqual(a.map((x) => [x.anneau, x.de, x.a]), [['soir', 330, 360], ['matin', 0, 30]]);
});
