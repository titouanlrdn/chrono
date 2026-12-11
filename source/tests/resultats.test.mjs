import test from 'node:test';
import assert from 'node:assert/strict';
import { periodesAAnnoncer } from '../src/ui/resultats.js';

test('le lundi on annonce aussi la semaine, le 1er du mois aussi le mois', () => {
  assert.deepEqual(periodesAAnnoncer('2026-12-08').map((p) => p.cle), ['jour']);
  const lundi = periodesAAnnoncer('2026-12-07');
  assert.deepEqual(lundi.map((p) => p.cle), ['jour', 'semaine']);
  assert.deepEqual(lundi[1].f.jours, ['2026-11-30', '2026-12-06']);
  const premier = periodesAAnnoncer('2026-12-01');
  assert.deepEqual(premier.map((p) => p.cle), ['jour', 'mois']);
  assert.deepEqual(premier[1].f.jours, ['2026-11-01', '2026-11-30']);
  assert.deepEqual(periodesAAnnoncer('2027-02-01').map((p) => p.cle), ['jour', 'semaine', 'mois']);
});
