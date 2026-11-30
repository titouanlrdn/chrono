import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fenetreVue, deplacerVue } from '../src/ui/ecran-forage.js';

test('fenetreVue : zoom fin près de la surface, large en profondeur', () => {
  const a = fenetreVue(0.1), b = fenetreVue(3000);
  assert.ok(a.S < 3 && b.S > 1000);
  assert.ok(a.haut < 0, 'on voit le ciel près de la surface');
});

test('deplacerVue : bornée entre la surface et la limite', () => {
  assert.equal(deplacerVue(5, -10000, 6371), 0);
  assert.equal(deplacerVue(6000, 10000, 6371), 6371);
  assert.ok(deplacerVue(100, 50, 6371) > 100);
});
