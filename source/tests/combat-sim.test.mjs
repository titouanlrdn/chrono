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

test('tant qu\'il reste des terres vierges, on ne prend rien aux autres joueurs', () => {
  // joueur 0 à gauche, joueur 1 au milieu, terres vierges (joueur 2) à droite et sur la ligne du haut
  const e = creerEtat(terres.map((c) => (c < N || c % N >= 12 ? 2 : c % N < 6 ? 0 : 1)), 3, terres);
  const avant = e.cnt[1];
  const geo3 = { ...geo, base: [base[0].map((v) => -v), base[0].map((v) => -v), base[1]], libre: 2 };
  // le joueur 0 doit grandir alors que le joueur 1 est en trop : il ne peut prendre que du vierge, donc rien ici
  ajuster(e, [e.cnt[0] + 20, e.cnt[1] - 20, e.cnt[2]], 1, geo3, [null, null, null]);
  assert.equal(e.cnt[1], avant);
  // avec un point stratégique chez le joueur 1, pareil
  ajuster(e, [e.cnt[0] + 20, e.cnt[1] - 20, e.cnt[2]], 2, geo3, [[0.45, 0.5], null, null]);
  assert.equal(e.cnt[1], avant);
});

test('une fois l\'île prise, les combats commencent', () => {
  const e = creerEtat(terres.map((c) => (c % N < 6 ? 0 : 1)), 3, terres);
  ajuster(e, [e.cnt[0] + 20, e.cnt[1] - 20, 0], 1, { ...geo, base: [base[1], base[0], base[0]], libre: 2 }, [null, null, null]);
  assert.equal(e.cnt[0], 140);
});

test('sans point stratégique, on attaque d\'abord les enclaves ennemies chez soi', () => {
  const enclave = new Set([10 * N + 3, 10 * N + 4, 11 * N + 3, 11 * N + 4]);
  const e = creerEtat(terres.map((c) => (enclave.has(c) ? 1 : c % N < 10 ? 0 : 1)), 2, terres);
  ajuster(e, [e.cnt[0] + 4, e.cnt[1] - 4], 1, geoDroite, [null, null]);
  for (const c of enclave) assert.equal(e.proprio[c], 0, 'l\'enclave devait tomber en premier');
});

test('sauf si l\'adversaire y a posé son point stratégique', () => {
  const enclave = new Set([10 * N + 3, 10 * N + 4, 11 * N + 3, 11 * N + 4]);
  const e = creerEtat(terres.map((c) => (enclave.has(c) ? 1 : c % N < 10 ? 0 : 1)), 2, terres);
  ajuster(e, [e.cnt[0] + 4, e.cnt[1] - 4], 1, geoDroite, [null, [0.2, 0.52]]);
  for (const c of enclave) assert.equal(e.proprio[c], 1);
});

test('encerclé sans terre vierge à portée, on peut attaquer même pendant la trêve', () => {
  // joueur 0 : une case au centre, entourée par le joueur 1 ; terres vierges seulement dans la colonne de droite
  const e = creerEtat(terres.map((c) => (c === 10 * N + 10 ? 0 : c % N === N - 1 ? 2 : 1)), 3, terres);
  ajuster(e, [e.cnt[0] + 10, e.cnt[1] - 10, e.cnt[2]], 1, { ...geo, base: [base[0], base[0], base[0]], libre: 2 }, [null, null, null]);
  assert.equal(e.cnt[0], 11);
});

test('île conquise par le temps : les terres vierges restantes ne restent pas vierges', () => {
  // terres vierges coincées contre le joueur 0 (au-dessus de sa part), le joueur 1 en manque
  const e = creerEtat(terres.map((c) => (c % N === 0 ? 2 : c % N < 10 ? 0 : 1)), 3, terres);
  const avant = e.cnt[0] + e.cnt[2];
  ajuster(e, [avant - 30, e.cnt[1] + 30, 0], 1, { ...geo, libre: 2 }, [null, null, null]);
  assert.equal(e.cnt[2], 0);
  assert.deepEqual(e.cnt, [avant - 30, 230, 0]);
});
