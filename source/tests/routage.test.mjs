import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routeAPied, construireVoyageObligatoire, chercherLieux, lieuProche } from '../src/routage.js';
import { encoder, decoder } from '../src/voyage.js';

const rep = (obj, ok = true) => Promise.resolve({ ok, json: () => Promise.resolve(obj) });
const osrm = (pts) => rep({ code: 'Ok', routes: [{ geometry: encoder(pts), distance: 1 }] });

test('route à pied : utilise le serveur piéton et renvoie le tracé', async () => {
  const urls = [];
  const f = (u) => { urls.push(u); return osrm([[48.8, 2.3], [48.0, 3.0], [43.1, 5.9]]); };
  const r = await routeAPied([48.8, 2.3], [43.1, 5.9], f);
  assert.match(urls[0], /routed-foot\/route\/v1\/foot\/2\.3,48\.8;5\.9,43\.1/);
  assert.equal(r.approx, false);
  assert.equal(r.points.length, 3);
});

test('route à pied : repli sur le serveur routier puis sur la ligne droite', async () => {
  let n = 0;
  const f = (u) => { n++; return /foot/.test(u) ? Promise.reject(new Error('panne')) : osrm([[48.8, 2.3], [43.1, 5.9]]); };
  const r = await routeAPied([48.8, 2.3], [43.1, 5.9], f);
  assert.equal(r.approx, false);
  assert.equal(n, 2);
  const r2 = await routeAPied([48.8, 2.3], [43.1, 5.9], () => Promise.reject(new Error('hors ligne')));
  assert.equal(r2.approx, true);
  assert.deepEqual(r2.points.at(-1), [43.1, 5.9]);
});

test('voyage obligatoire construit : 6 étapes, retour Cargèse → Ajaccio par le même chemin', async () => {
  const f = (u) => osrm(/2\.3093,48\.8452/.test(u) ? [[48.8452, 2.3093], [45.76, 4.83], [43.1192, 5.9337]]
    : /8\.7398,41\.9232/.test(u) ? [[41.9232, 8.7398], [42.05, 8.7], [42.1322, 8.5963]]
    : [[43.3075, 5.3645], [43.3, 5.37], [43.2929, 5.3726]]);
  const t = await construireVoyageObligatoire(f);
  assert.equal(t.debutMin, 0);
  assert.deepEqual(t.etapes.map((e) => e.type), ['marche', 'bateau', 'marche', 'sejour', 'marche', 'bateau', 'marche']);
  assert.ok(t.etapes[0].km > 650);
  assert.deepEqual(decoder(t.etapes[2].poly).at(-1), [42.1322, 8.5963]);
  assert.deepEqual(decoder(t.etapes[4].poly), decoder(t.etapes[2].poly).reverse());
  assert.deepEqual(decoder(t.etapes[6].poly).at(-1), [43.2929, 5.3726]);
  assert.equal(t.approx, false);
});

test('recherche de lieux et lieu proche (Nominatim)', async () => {
  const l = await chercherLieux('Lyon', () => rep([{ display_name: 'Lyon, Rhône, France', lat: '45.76', lon: '4.83', name: 'Lyon' }]));
  assert.deepEqual(l[0], { nom: 'Lyon', detail: 'Lyon, Rhône, France', pos: [45.76, 4.83] });
  const p = await lieuProche([47.8, 3.57], () => rep({ address: { village: 'Appoigny', county: 'Yonne' } }));
  assert.equal(p, 'Appoigny (Yonne)');
  assert.equal(await lieuProche([47.8, 3.57], () => Promise.reject(new Error('x'))), null);
});
