import test from 'node:test';
import assert from 'node:assert/strict';
import { quotas, creerEtat, ajuster, copierEtat } from '../src/combat-sim.js';

// île 20 × 20 toute en terre ; joueur 0 à gauche, joueur 1 à droite
const N = 20, terres = Array.from({ length: N * N }, (_, i) => i);
const voisins = terres.map((c) => { const x = c % N, y = (c / N) | 0; return [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => x + a >= 0 && x + a < N && y + b >= 0 && y + b < N).map(([a, b]) => (y + b) * N + x + a); });
const pos = (c) => [(c % N + 0.5) / N, (((c / N) | 0) + 0.5) / N];
const base = [terres.map((c) => -(c % N) / N), terres.map((c) => (c % N) / N)];
const geo = { terres, voisins, pos, base, bruit: new Float32Array(N * N).fill(0.5) };
const depart = () => creerEtat(terres.map((c) => (c % N < 10 ? 0 : 1)), 2, terres);

test('les quotas font exactement le total', () => {
  assert.deepEqual(quotas([0.333, 0.333, 0.334], 400).reduce((a, b) => a + b), 400);
  assert.deepEqual(quotas([0, 0], 10), [5, 5]);
});

test('sans foyer, on avance sur son front', () => {
  const e = depart();
  ajuster(e, [220, 180], 1, geo, [null, null]);
  assert.equal(e.cnt[0], 220);
  // les cases gagnées sont dans la colonne 10, collée au territoire
  for (const c of terres) if (e.change[c] === 1) assert.equal(c % N, 10);
});

test('avec un foyer, les nouvelles cases naissent autour du point et l\'ancien territoire ne bouge pas', () => {
  const e = depart(), avant = copierEtat(e);
  ajuster(e, [220, 180], 1, geo, [[0.85, 0.5], null]);
  assert.equal(e.cnt[0], 220);
  for (const c of terres) {
    if (avant.proprio[c] === 0) assert.equal(e.proprio[c], 0);
    if (e.change[c] === 1) { const [x, y] = pos(c); assert.ok(Math.hypot(x - 0.85, y - 0.5) < 0.2, `case trop loin du foyer : ${x}, ${y}`); }
  }
});

test('celui qui a un foyer se fait enfoncer sur son front', () => {
  const e = depart();
  ajuster(e, [180, 220], 1, geo, [[0.1, 0.1], null]);
  for (const c of terres) if (e.change[c] === 1) assert.equal(c % N, 9);
});

// joueur 0 attiré vers la droite : sans la règle, il ferait grandir ses poches côté droit
const geoDroite = { ...geo, base: [terres.map((c) => (c % N) / N), base[1]] };
test('une enclave ne grandit pas : on n\'avance que depuis son territoire principal', () => {
  const enclave = new Set([10 * N + 15, 10 * N + 16, 11 * N + 15, 11 * N + 16]);
  const e = creerEtat(terres.map((c) => (c % N < 10 || enclave.has(c) ? 0 : 1)), 2, terres);
  ajuster(e, [e.cnt[0] + 20, e.cnt[1] - 20], 1, geoDroite, [null, null]);
  for (const c of terres) if (e.change[c] === 1) assert.ok(c % N < 13, `case prise hors du front principal : ${c % N}, ${(c / N) | 0}`);
});

test('la poche d\'un foyer retiré ne grandit plus', () => {
  const e = depart();
  ajuster(e, [210, 190], 1, geo, [[0.85, 0.5], null]);
  ajuster(e, [230, 170], 2, geoDroite, [null, null]);
  for (const c of terres) if (e.change[c] === 2) assert.ok(c % N < 13, `la poche a grandi : ${c % N}, ${(c / N) | 0}`);
});
