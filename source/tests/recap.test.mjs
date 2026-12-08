import test from 'node:test';
import assert from 'node:assert/strict';
import { instantAuMinute, cheminMinute, teteAuMinute, cumulJusqua } from '../src/recap.js';
import { encoder, etapeMarche } from '../src/voyage.js';

const H = 3600e3;
const segs = [{ debut: 0, fin: 2 * H }, { debut: 10 * H, fin: 11 * H }];

test('instantAuMinute : moment réel où la minute de travail est atteinte', () => {
  assert.equal(instantAuMinute(segs, 0), 0);
  assert.equal(instantAuMinute(segs, 60), H);
  assert.equal(instantAuMinute(segs, 120), 2 * H);
  assert.equal(instantAuMinute(segs, 150), 10.5 * H);
  assert.equal(instantAuMinute(segs, 999), 11 * H);
});

const t1 = { debutMin: 0, etapes: [etapeMarche('A', 'B', [[48, 2], [48, 2.1]])] };
const voyages = { trajets: [t1] };

test('cheminMinute : points du chemin avec leur minute de passage, croissantes', () => {
  const c = cheminMinute(voyages);
  assert.deepEqual(c[0].p, [48, 2]);
  assert.equal(c[0].m, 0);
  assert.ok(Math.abs(c.at(-1).m - t1.etapes[0].dureeMin) < 1e-9);
  for (let i = 1; i < c.length; i++) assert.ok(c[i].m >= c[i - 1].m);
  assert.equal(c[0].type, 'marche');
});

test('teteAuMinute et cumulJusqua : tête interpolée et chemin parcouru', () => {
  const c = cheminMinute(voyages);
  const mi = t1.etapes[0].dureeMin / 2;
  const tt = teteAuMinute(c, mi);
  assert.ok(Math.abs(tt.p[1] - 2.05) < 1e-3);
  const parc = cumulJusqua(c, mi);
  assert.deepEqual(parc.at(-1), tt.p);
  assert.ok(parc.every(([, lng]) => lng <= 2.0501));
  assert.deepEqual(teteAuMinute(c, 1e9).p, [48, 2.1]);
});

test('planVideo : intro + suivi + fin, minutes croissantes, caméra valide', async () => {
  const { planVideo } = await import('../src/recap.js');
  const c = cheminMinute(voyages);
  const p = planVideo(c, 1e9, { intro: 10, suivi: 50, fin: 20 });
  assert.equal(p.length, 80);
  for (let i = 1; i < p.length; i++) assert.ok(p[i].m >= p[i - 1].m - 1e-9);
  assert.equal(p[0].inclinaison, 0);
  assert.ok(Math.abs(p.at(-1).m - t1.etapes[0].dureeMin) < 1e-9);
  assert.ok(p.every((f) => [f.zoom, f.cap, f.inclinaison, ...f.centre].every(Number.isFinite)));
  assert.ok(Math.abs(p[30].cap - 90) < 1);
});

test('cheminMinute : longitudes continues d’un trajet à l’autre (tour du monde sans saut)', async () => {
  const { etapeAvion, arcGrandCercle } = await import('../src/voyage.js');
  const la = [34, -118], tokyo = [35.7, 139.7], paris = [48.85, 2.35];
  const v = { trajets: [
    { debutMin: 0, etapes: [etapeAvion('LA', 'Tokyo', arcGrandCercle(la, tokyo))] },
    { debutMin: 1000, etapes: [etapeAvion('Tokyo', 'Paris', arcGrandCercle(tokyo, paris))] },
  ] };
  const c = cheminMinute(v);
  for (let i = 1; i < c.length; i++) assert.ok(Math.abs(c[i].p[1] - c[i - 1].p[1]) < 30, `saut en ${i}`);
});
