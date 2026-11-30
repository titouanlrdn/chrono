import { test } from 'node:test';
import assert from 'node:assert/strict';
import { construireLivres, etageres, hash } from '../src/livres.js';
import { debutJour } from '../src/temps.js';

const seg = (jour, matiereId, min, heure = 10) => { const d = debutJour(jour) + (heure - 4) * 3600e3; return { jour, matiereId, debut: d, fin: d + min * 60e3, blocId: jour + matiereId + heure }; };

test('moins de 5 min : pas de livre', () => {
  assert.equal(construireLivres([seg('2026-11-28', 'e', 4)]).length, 0);
});

test('15 min : brochure, épaisseur minimale', () => {
  const [l] = construireLivres([seg('2026-11-28', 'e', 15)]);
  assert.equal(l.brochure, true);
  assert.equal(l.epaisseur, 4, 'minimum visible');
});

test('épaisseur proportionnelle au temps : 4 h = 2 × 2 h, sans plafond', () => {
  const ep = (min) => construireLivres([seg('2026-11-28', 'e', min)])[0].epaisseur;
  assert.equal(ep(120), 20);
  assert.equal(ep(240), 40);
  assert.equal(ep(360), 60);
  assert.equal(ep(600), 100);
  assert.equal(construireLivres([seg('2026-11-28', 'e', 120)])[0].brochure, false);
});

test('deux sessions de la même matière le même jour = un livre', () => {
  const l = construireLivres([seg('2026-11-28', 'e', 30, 9), seg('2026-11-28', 'e', 45, 15)]);
  assert.equal(l.length, 1);
  assert.equal(l[0].minutes, 75);
});

test('hauteur stable et dans [60, 90]', () => {
  const a = construireLivres([seg('2026-11-28', 'e', 60)])[0].hauteur;
  assert.equal(construireLivres([seg('2026-11-28', 'e', 60)])[0].hauteur, a);
  assert.ok(a >= 60 && a <= 90);
  assert.equal(typeof hash('x'), 'number');
});

test('ordre : par jour puis heure de première session', () => {
  const l = construireLivres([seg('2026-11-28', 'b', 60, 8), seg('2026-11-27', 'c', 60, 20), seg('2026-11-28', 'a', 60, 14), seg('2026-11-28', 'b', 60, 16)]);
  assert.deepEqual(l.map((x) => x.jour + x.matiereId), ['2026-11-27c', '2026-11-28b', '2026-11-28a']);
});

test('étagères par semaine, groupées par mois (celui du jeudi), plus récentes en haut', () => {
  const l = construireLivres([seg('2026-11-24', 'a', 60), seg('2026-12-01', 'a', 60)]);
  const e = etageres(l, '2026-12-02');
  assert.deepEqual(e.map((g) => g.mois), ['2026-12', '2026-11']);
  const sem = e.flatMap((g) => g.semaines.map((s) => s.debut));
  assert.deepEqual(sem, ['2026-11-30', '2026-11-23']);
});

test('semaine en cours toujours présente, même vide', () => {
  const e = etageres([], '2026-11-28');
  assert.equal(e.length, 1);
  assert.equal(e[0].semaines[0].debut, '2026-11-23');
  assert.equal(e[0].semaines[0].livres.length, 0);
});
