import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planifier } from '../src/multimodal.js';

const modes = (p) => p.etapes.map((e) => e.mode).join(' > ');

test('le plus rapide : Paris → New York en avion', () => {
  const p = planifier([48.845, 2.309], [40.758, -73.985]);
  assert.match(modes(p), /avion/);
  assert.ok(p.heures < 15, String(p.heures));
});

test('le plus rapide : Paris → Lyon en train', () => {
  const p = planifier([48.845, 2.309], [45.764, 4.836]);
  assert.match(modes(p), /^pied > train > pied$/);
  assert.match(p.etapes[1].de.nom, /Paris/);
  assert.match(p.etapes[1].a.nom, /Lyon-Part-Dieu/);
});

test('le plus rapide : Paris → Cargèse (avion vers la Corse puis à pied)', () => {
  const p = planifier([48.845, 2.309], [42.1322, 8.5963]);
  assert.match(modes(p), /avion/);
  assert.equal(p.etapes.at(-1).mode, 'pied');
});

test('le plus rapide : Paris → Versailles, train de banlieue ou à pied, jamais l\'avion', () => {
  const p = planifier([48.845, 2.309], [48.80, 2.13]);
  assert.match(modes(p), /^pied( > train > pied)?$/);
  assert.equal(modes(planifier([48.845, 2.309], [48.846, 2.312])), 'pied');
});

test('le plus rapide : combine train puis avion quand c\'est mieux (Tours → Tokyo)', () => {
  const p = planifier([47.39, 0.69], [35.68, 139.76]);
  assert.match(modes(p), /avion/);
  assert.ok(p.heures < 40, String(p.heures));
});
