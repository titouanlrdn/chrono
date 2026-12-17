import test from 'node:test';
import assert from 'node:assert/strict';
import { friseDe, joursDe, fenetre, minutesA, serie, journal, parts } from '../src/combat-histoire.js';
import { debutJour } from '../src/temps.js';

const J = '2026-12-10', LUN = '2026-12-07';
const h = (hh, mm = 0) => debutJour(J) + ((hh - 4) * 60 + mm) * 60e3; // la journée commence à 4 h
const seg = (d, f, jour = J) => ({ debut: d, fin: f, jour });

test('friseDe : fusionne les morceaux contigus de la semaine', () => {
  const fr = friseDe([seg(h(9), h(10)), seg(h(10), h(11)), seg(h(14), h(15)), seg(h(9), h(10), '2026-12-01')], LUN);
  assert.equal(fr.length, 2);
  assert.deepEqual(fr[0].slice(0, 2), [h(9), h(11)]);
});

test('minutesA : minutes à un instant donné, sur la journée', () => {
  const j = { frise: friseDe([seg(h(9), h(11)), seg(h(14), h(15))], LUN), min: 180 };
  const f = fenetre('jour', J, LUN, h(18));
  assert.equal(minutesA(j, h(8), 'jour', f), 0);
  assert.equal(minutesA(j, h(10), 'jour', f), 60);
  assert.equal(minutesA(j, h(12), 'jour', f), 120);
  assert.equal(minutesA(j, h(18), 'jour', f), 180);
});

test('minutesA : total = jours d’avant + frise de la semaine', () => {
  const segs = [seg(h(9), h(10)), seg(debutJour('2026-12-01') + 6 * 3600e3, debutJour('2026-12-01') + 8 * 3600e3, '2026-12-01')];
  const j = { frise: friseDe(segs, LUN), jours: joursDe(segs), min: 180 };
  const f = fenetre('total', J, LUN, h(18), [j]);
  assert.equal(f.jours[0], '2026-12-01');
  assert.equal(Math.round(minutesA(j, h(18), 'total', f)), 180);
  assert.equal(Math.round(minutesA(j, debutJour('2026-12-05'), 'total', f)), 120);
});

test('serie et journal : la tête change quand l’autre rattrape', () => {
  const a = { nom: 'A', frise: friseDe([seg(h(8), h(10))], LUN), min: 120 };
  const b = { nom: 'B', frise: friseDe([seg(h(11), h(15))], LUN), min: 240 };
  const f = fenetre('jour', J, LUN, h(16));
  const s = serie([a, b], 'jour', f, 24);
  assert.ok(s.at(-1).parts[1] > 0.6);
  const ev = journal([a, b], 'jour', f);
  assert.ok(ev.some((e) => e.texte === 'B passe en tête'));
  assert.ok(ev.some((e) => e.texte === 'A lance une attaque'));
  assert.ok(ev[0].t >= ev.at(-1).t);
});

test('parts : égalité quand personne n’a travaillé', () => {
  assert.deepEqual(parts([0, 0]), [0.5, 0.5]);
});

test('ile : puissance 3 (54/46 devient environ 62/38)', async () => {
  const { ile } = await import('../src/combat-histoire.js');
  const p = ile([54, 46]);
  assert.ok(Math.abs(p[0] - 0.618) < 0.005, String(p[0]));
  assert.deepEqual(ile([0, 0]), [0, 0]);
});

test('poidsA : avec l’usure, une heure d’il y a 3 jours compte moitié moins', async () => {
  const { poidsA, USURE_MS } = await import('../src/combat-histoire.js');
  const t = h(12);
  const recent = { frise: [[t - 3600e3, t, J]], min: 60 };
  const vieux = { frise: [[t - 3 * 86400e3 - 3600e3, t - 3 * 86400e3, '2026-12-07']], min: 60 };
  const f = fenetre('semaine', J, LUN, t);
  const a = poidsA(recent, t, 'semaine', f), b = poidsA(vieux, t, 'semaine', f);
  assert.ok(Math.abs(a - 60) < 1, String(a));
  assert.ok(Math.abs(b / a - 0.5) < 0.02, String(b / a));
  assert.equal(USURE_MS, 3 * 86400e3);
});

import { foyerA, ajouterFoyer } from '../src/combat-histoire.js';
import testF from 'node:test';
import assertF from 'node:assert/strict';
testF('foyer actif selon l\'heure, retrait compris', () => {
  const h = [[0.2, 0.3, 100], [0.7, 0.7, 200], [-1, -1, 300]];
  assertF.equal(foyerA(h, 50), null);
  assertF.deepEqual(foyerA(h, 150), [0.2, 0.3]);
  assertF.deepEqual(foyerA(h, 250), [0.7, 0.7]);
  assertF.equal(foyerA(h, 350), null);
  assertF.equal(ajouterFoyer([], 0.1, 0.1, 5).length, 1);
  assertF.equal(ajouterFoyer(Array.from({ length: 30 }, (_, i) => [0, 0, i]), 1, 1, 40).length, 20);
});

import { conquis, fenetre as fen2 } from '../src/combat-histoire.js';
testF('l\'île se conquiert en 2 h cumulées pour la journée, 50 h pour le mois', () => {
  const t0 = Date.UTC(2026, 11, 11, 8), H = 3600e3;
  const f = { debut: t0 - 4 * H, fin: t0 + 10 * H, jours: ['2026-12-11', '2026-12-11'] };
  const a = { frise: [[t0, t0 + H, '2026-12-11']], maj: new Date(t0 + 10 * H).toISOString() };
  const b = { frise: [[t0, t0 + 0.5 * H, '2026-12-11']], maj: new Date(t0 + 10 * H).toISOString() };
  assertF.equal(conquis([a, b], t0, 'jour', f), 0);
  assertF.equal(conquis([a, b], t0 + 0.5 * H, 'jour', f), 0.5);
  assertF.equal(conquis([a, b], t0 + 2 * H, 'jour', f), 0.75);
  assertF.deepEqual(fen2('mois', '2026-12-11', '2026-12-07', t0, []).jours, ['2026-12-01', '2026-12-11']);
});

import { classement } from '../src/combat-histoire.js';
import { debutJour as dj, finJour as fj } from '../src/temps.js';
testF('classement d\'une journée passée, même sans heure exacte', () => {
  const f = { debut: dj('2026-12-06'), fin: fj('2026-12-06'), jours: ['2026-12-06', '2026-12-06'] };
  const r = classement([{ id: 'a', nom: 'A', jours: { '2026-12-06': 60, '2026-12-05': 600 } }, { id: 'b', nom: 'B', jours: { '2026-12-06': 180 } }], f, 2);
  assertF.deepEqual(r.map((x) => x.id), ['b', 'a']);
  assertF.equal(Math.round(r[0].min), 180);
  assertF.ok(Math.abs(r[0].part + r[1].part - 1) < 1e-9); // 4 h cumulées : île pleine
});

import { seanceEnCours, intensite } from '../src/combat-histoire.js';
testF('séance en cours : on additionne les blocs collés, une pause de plus de 2 min coupe', () => {
  const now = 10 * 3600e3, M = 60e3;
  const j = { travaille: true, frise: [[now - 300 * M, now - 200 * M, 'x'], [now - 199 * M, now - 60 * M, 'x'], [now - 59.5 * M, now - 1 * M, 'x']] };
  assertF.equal(Math.round(seanceEnCours(j, now)), 300);
  assertF.equal(Math.round(seanceEnCours({ ...j, frise: [[now - 300 * M, now - 100 * M, 'x'], [now - 90 * M, now, 'x']] }, now)), 90);
  assertF.equal(seanceEnCours({ ...j, travaille: false }, now), 0);
  assertF.ok(intensite(10) < 0.3 && intensite(300) === 1 && intensite(0) === 0);
});
