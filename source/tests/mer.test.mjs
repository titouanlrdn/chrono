import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { creerReseau, deplier, choisirPorts, portsProches } from '../src/mer.js';

const reseau = creerReseau(JSON.parse(readFileSync(new URL('../public/marnet.json', import.meta.url))));

test('route maritime Toulon → Ajaccio : environ 280 km', () => {
  const r = reseau.route([43.119, 5.934], [41.923, 8.740]);
  assert.ok(r.km > 240 && r.km < 380, String(r.km));
});

test('route maritime Le Havre → New York : environ 5 500 à 6 500 km, par l\'Atlantique', () => {
  const r = reseau.route([49.483, 0.107], [40.700, -74.015]);
  assert.ok(r.km > 5300 && r.km < 6800, String(r.km));
});

test('Marseille → New York passe par Gibraltar (plus long que depuis Le Havre)', () => {
  const r = reseau.route([43.307, 5.364], [40.700, -74.015]);
  assert.ok(r.km > 7000 && r.km < 8500, String(r.km));
  assert.ok(r.points.some(([la, ln]) => Math.abs(la - 36) < 0.6 && Math.abs(ln + 5.6) < 1.5), 'détroit de Gibraltar');
});

test('déplier : pas de saut de 360° à l\'antiméridien', () => {
  const d = deplier([[0, 179], [0, -179], [0, -178]]);
  assert.deepEqual(d.map((p) => p[1]), [179, 181, 182]);
});

test('choix des ports : Paris → New York part de la Manche', () => {
  const c = choisirPorts(reseau, [48.845, 2.309], [40.758, -73.985]);
  assert.match(c.p1.nom, /Le Havre|Cherbourg|Calais|Saint-Malo|Douvres|Southampton|Portsmouth/);
  assert.equal(c.p2.nom, 'New York');
  assert.ok(c.heures > 200 && c.heures < 330, String(c.heures));
  assert.equal(portsProches([43.3, 5.37], 1)[0].nom, 'Marseille');
});
