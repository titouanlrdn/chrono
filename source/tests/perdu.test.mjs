import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lancerPerdu, arreterPerdu, conversions, minutesPerdues, SECONDES_PAR_REEL, CM_PAR_REEL } from '../src/perdu.js';

const T = Date.parse('2026-12-01T21:00:00+01:00'), M = 60e3;

test('lancer le temps perdu met en pause le chrono de travail', () => {
  const r = lancerPerdu({ enCours: { id: 'w', matiereId: 'macro', debut: T - 30 * M } }, T, 'p1');
  assert.deepEqual(r.ecritures[0], { op: 'set', cle: 'b_w', valeur: { kind: 'bloc', id: 'w', matiereId: 'macro', debut: T - 30 * M, fin: T } });
  assert.deepEqual(r.etat, { enCours: null, perdu: { id: 'p1', debut: T } });
  assert.deepEqual(r.ecritures.at(-1), { op: 'set', cle: 'etat', valeur: r.etat });
});

test('lancer deux fois ne fait rien', () => {
  const e = { enCours: null, perdu: { id: 'p1', debut: T } };
  assert.equal(lancerPerdu(e, T + M, 'p2').ecritures.length, 0);
});

test('arrêter enregistre un bloc de temps perdu séparé', () => {
  const r = arreterPerdu({ enCours: null, perdu: { id: 'p1', debut: T } }, T + 20 * M);
  assert.deepEqual(r.ecritures[0], { op: 'set', cle: 'p_p1', valeur: { kind: 'perdu', id: 'p1', debut: T, fin: T + 20 * M } });
  assert.equal(r.etat.perdu, null);
  assert.equal(arreterPerdu({ enCours: null }, T).ecritures.length, 0);
});

test('lancer le temps perdu pendant un programme le met en pause', () => {
  const prog = { id: 'pg', debut: T - 10 * M, etapes: [{ type: 'matiere', matiereId: 'm', min: 60 }], pauses: [] };
  const r = lancerPerdu({ enCours: null, programme: prog }, T, 'p1');
  assert.deepEqual(r.etat.programme.pauses, [{ de: T, a: null }]);
  assert.equal(r.etat.perdu.id, 'p1');
});

test('minutes perdues sur une période (bloc en cours compris)', () => {
  const perdus = [{ kind: 'perdu', id: 'a', debut: T - 3 * 3600e3, fin: T - 2 * 3600e3 }];
  assert.equal(minutesPerdues(perdus, { id: 'b', debut: T - 30 * M }, '2026-12-01', '2026-12-01', T), 90);
  assert.equal(minutesPerdues(perdus, null, '2026-11-30', '2026-11-30', T), 0);
});

test('conversions : réels, distance, pages, documentaires', () => {
  assert.equal(SECONDES_PAR_REEL, 8.5);
  assert.equal(CM_PAR_REEL, 14);
  const c = conversions(60);
  assert.equal(c.reels, Math.round(3600 / 8.5));
  assert.equal(Math.round(c.metres), Math.round((3600 / 8.5) * 0.14));
  assert.equal(c.pages, 30);
  assert.equal(c.documentaires, 60 / 90);
});
