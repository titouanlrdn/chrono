import { test } from 'node:test';
import assert from 'node:assert/strict';
import { positionProgramme, blocsProgramme, lancerProgramme, pauseProgramme, reprendreProgramme, terminerProgramme } from '../src/programme.js';

const M = 60e3, T = Date.parse('2026-12-01T14:00:00+01:00');
const ETAPES = [{ type: 'matiere', matiereId: 'macro', min: 60 }, { type: 'pause', min: 10 }, { type: 'matiere', matiereId: 'maths', min: 45 }];
const prog = (pauses = []) => ({ id: 'p1', debut: T, etapes: ETAPES, pauses });

test('position : étape en cours, restes et pourcentage', () => {
  const p = positionProgramme(prog(), T + 30 * M);
  assert.equal(p.index, 0);
  assert.equal(p.resteEtapeMs, 30 * M);
  assert.equal(p.resteTotalMs, 85 * M);
  assert.equal(Math.round(p.fait * 1000), Math.round((30 / 115) * 1000));
  assert.equal(p.termine, false);
  assert.equal(positionProgramme(prog(), T + 65 * M).etape.type, 'pause');
  assert.equal(positionProgramme(prog(), T + 80 * M).index, 2);
});

test('fin du programme', () => {
  const p = positionProgramme(prog(), T + 200 * M);
  assert.equal(p.termine, true);
  assert.equal(p.fait, 1);
  assert.equal(p.resteTotalMs, 0);
});

test('pause manuelle : décale la suite', () => {
  const pr = prog([{ de: T + 20 * M, a: T + 35 * M }]);
  const p = positionProgramme(pr, T + 50 * M);
  assert.equal(p.ecouleMs, 35 * M);
  assert.equal(p.index, 0);
  const enPause = positionProgramme(prog([{ de: T + 20 * M, a: null }]), T + 50 * M);
  assert.equal(enPause.enPause, true);
  assert.equal(enPause.ecouleMs, 20 * M);
});

test('blocs : étapes matière seulement, découpées par les pauses manuelles', () => {
  const b = blocsProgramme(prog([{ de: T + 20 * M, a: T + 35 * M }]), T + 200 * M);
  assert.deepEqual(b.map((x) => [x.matiereId, (x.debut - T) / M, (x.fin - T) / M]), [['macro', 0, 20], ['macro', 35, 75], ['maths', 85, 130]]);
  assert.equal(b[0].kind, 'bloc');
  assert.deepEqual(b.map((x) => x.id), ['p1-0-0', 'p1-0-1', 'p1-2-0']);
});

test('blocs jusqu\'à maintenant pendant le programme', () => {
  const b = blocsProgramme(prog(), T + 30 * M);
  assert.deepEqual(b.map((x) => [x.matiereId, (x.fin - x.debut) / M]), [['macro', 30]]);
});

test('lancer pendant un chrono en cours : ferme le bloc et démarre le programme', () => {
  const r = lancerProgramme({ enCours: { id: 'c', matiereId: 'anglais', debut: T - 20 * M } }, ETAPES, T, 'p1');
  assert.equal(r.ecritures[0].cle, 'b_c');
  assert.equal(r.etat.enCours, null);
  assert.equal(r.etat.programme.id, 'p1');
  assert.deepEqual(r.ecritures.at(-1), { op: 'set', cle: 'etat', valeur: r.etat });
});

test('pause puis reprise', () => {
  let e = lancerProgramme({ enCours: null }, ETAPES, T, 'p1').etat;
  e = pauseProgramme(e, T + 10 * M).etat;
  assert.deepEqual(e.programme.pauses, [{ de: T + 10 * M, a: null }]);
  assert.equal(pauseProgramme(e, T + 11 * M).ecritures.length, 0, 'déjà en pause');
  e = reprendreProgramme(e, T + 15 * M).etat;
  assert.deepEqual(e.programme.pauses, [{ de: T + 10 * M, a: T + 15 * M }]);
});

test('terminer : écrit les blocs faits et efface le programme', () => {
  const e = lancerProgramme({ enCours: null }, ETAPES, T, 'p1').etat;
  const r = terminerProgramme(e, T + 90 * M);
  const blocs = r.ecritures.filter((w) => w.cle.startsWith('b_')).map((w) => w.valeur);
  assert.deepEqual(blocs.map((b) => [b.matiereId, (b.fin - b.debut) / M]), [['macro', 60], ['maths', 20]]);
  assert.deepEqual(r.ecritures.at(-1), { op: 'set', cle: 'etat', valeur: { enCours: null } });
  assert.equal(r.etat.programme, undefined);
});

import { travailRestantMin } from '../src/programme.js';
test('travail restant dans le minuteur : seulement les étapes de matière', () => {
  const prog = { id: 'p', debut: 0, pauses: [], etapes: [{ type: 'matiere', matiereId: 'a', min: 50 }, { type: 'pause', min: 10 }, { type: 'matiere', matiereId: 'b', min: 40 }] };
  assert.equal(travailRestantMin(prog, 0), 90);
  assert.equal(travailRestantMin(prog, 20 * 60e3), 70);
  assert.equal(travailRestantMin(prog, 55 * 60e3), 40);
  assert.equal(travailRestantMin(prog, 200 * 60e3), 0);
  // en pause manuelle : le reste ne bouge pas
  const pz = { ...prog, pauses: [{ de: 20 * 60e3, a: null }] };
  assert.equal(travailRestantMin(pz, 80 * 60e3), 70);
});
