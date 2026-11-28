import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jourMetier, debutJour, finJour, ajouterJours, bornesPeriode, periodePrecedente, segmentsParJour, dureeMin, formatDuree } from '../src/temps.js';

const P = (s) => Date.parse(s);

test('jourMetier à 3 h 59 = veille, à 4 h = jour même', () => {
  assert.equal(jourMetier(P('2026-11-28T03:59:00+01:00')), '2026-11-27');
  assert.equal(jourMetier(P('2026-11-28T04:00:00+01:00')), '2026-11-28');
  assert.equal(jourMetier(P('2026-11-28T23:30:00+01:00')), '2026-11-28');
});

test("bornes du jour les jours de changement d'heure", () => {
  assert.equal(finJour('2026-10-24') - debutJour('2026-10-24'), 25 * 3600e3);
  assert.equal(finJour('2027-03-27') - debutJour('2027-03-27'), 23 * 3600e3);
  assert.equal(debutJour('2026-11-28'), P('2026-11-28T04:00:00+01:00'));
  assert.equal(debutJour('2026-07-01'), P('2026-07-01T04:00:00+02:00'));
});

test('ajouterJours traverse les mois et années', () => {
  assert.equal(ajouterJours('2026-12-31', 1), '2027-01-01');
  assert.equal(ajouterJours('2026-03-01', -1), '2026-02-28');
});

test('segmentsParJour coupe à 4 h', () => {
  const b = { id: 'a', kind: 'bloc', matiereId: 'm', debut: P('2026-11-28T03:30:00+01:00'), fin: P('2026-11-28T04:30:00+01:00') };
  const s = segmentsParJour([b]);
  assert.equal(s.length, 2);
  assert.deepEqual(s.map(x => x.jour), ['2026-11-27', '2026-11-28']);
  assert.deepEqual(s.map(x => (x.fin - x.debut) / 60e3), [30, 30]);
  assert.equal(s[0].blocId, 'a');
});

test("bloc en cours compté jusqu'à maintenant", () => {
  const now = P('2026-11-28T15:00:00+01:00');
  const s = segmentsParJour([], { id: 'c', matiereId: 'm', debut: now - 47 * 60e3 }, now);
  assert.equal(s.length, 1);
  assert.equal(dureeMin(s), 47);
});

test('bornesPeriode et periodePrecedente', () => {
  assert.deepEqual(bornesPeriode('semaine', '2026-11-28'), { debut: '2026-11-23', fin: '2026-11-29' });
  assert.deepEqual(bornesPeriode('semaine', '2026-11-23'), { debut: '2026-11-23', fin: '2026-11-29' });
  assert.deepEqual(bornesPeriode('mois', '2026-11-28'), { debut: '2026-11-01', fin: '2026-11-30' });
  assert.deepEqual(bornesPeriode('annee', '2027-02-10'), { debut: '2026-09-01', fin: '2027-08-31' });
  assert.deepEqual(bornesPeriode('annee', '2026-09-01'), { debut: '2026-09-01', fin: '2027-08-31' });
  assert.equal(periodePrecedente('semaine', '2026-11-28').debut, '2026-11-16');
  assert.deepEqual(periodePrecedente('mois', '2026-03-15'), { debut: '2026-02-01', fin: '2026-02-28' });
  assert.deepEqual(periodePrecedente('annee', '2027-02-10'), { debut: '2025-09-01', fin: '2026-08-31' });
});

test('formatDuree', () => {
  assert.equal(formatDuree(342), '5 h 42');
  assert.equal(formatDuree(47), '47 min');
  assert.equal(formatDuree(60), '1 h 00');
  assert.equal(formatDuree(0), '0 min');
  assert.equal(formatDuree(59.6), '1 h 00');
});

import { instantMetier } from '../src/temps.js';
test('instantMetier : heure saisie dans un jour métier', () => {
  assert.equal(instantMetier('2026-11-27', '14:00'), Date.parse('2026-11-27T14:00:00+01:00'));
  assert.equal(instantMetier('2026-11-27', '03:30'), Date.parse('2026-11-28T03:30:00+01:00'));
  assert.equal(instantMetier('2026-11-27', '04:00'), Date.parse('2026-11-27T04:00:00+01:00'));
});

import { intervalleSaisi } from '../src/temps.js';
test('intervalleSaisi : un bloc qui franchit 4 h reste modifiable', () => {
  const r = intervalleSaisi('2026-11-27', '02:00', '05:00');
  assert.equal(r.debut, Date.parse('2026-11-28T02:00:00+01:00'));
  assert.equal(r.fin, Date.parse('2026-11-28T05:00:00+01:00'));
  const n = intervalleSaisi('2026-11-27', '14:00', '15:30');
  assert.equal(n.fin - n.debut, 90 * 60e3);
  const e = intervalleSaisi('2026-11-27', '15:00', '14:00');
  assert.ok(e.fin <= e.debut, 'une fin avant le début dans la même journée reste une erreur');
});
