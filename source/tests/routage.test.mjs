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

test('voyage obligatoire construit : à pied, bateau, à pied', async () => {
  const f = (u) => osrm(/2\.3093,48\.8452/.test(u) ? [[48.8452, 2.3093], [45.76, 4.83], [43.1192, 5.9337]] : [[41.9232, 8.7398], [42.05, 8.7], [42.1322, 8.5963]]);
  const t = await construireVoyageObligatoire(f);
  assert.equal(t.debutMin, 0);
  assert.deepEqual(t.etapes.map((e) => e.type), ['marche', 'bateau', 'marche']);
  assert.ok(t.etapes[0].km > 650);
  assert.deepEqual(decoder(t.etapes[2].poly).at(-1), [42.1322, 8.5963]);
  assert.equal(t.approx, false);
});

test('recherche de lieux et lieu proche (Nominatim)', async () => {
  const l = await chercherLieux('Lyon', () => rep([{ display_name: 'Lyon, Rhône, France', lat: '45.76', lon: '4.83', name: 'Lyon' }]));
  assert.deepEqual(l[0], { nom: 'Lyon', detail: 'Lyon, Rhône, France', pos: [45.76, 4.83] });
  const p = await lieuProche([47.8, 3.57], () => rep({ address: { village: 'Appoigny', county: 'Yonne' } }));
  assert.equal(p, 'Appoigny (Yonne)');
  assert.equal(await lieuProche([47.8, 3.57], () => Promise.reject(new Error('x'))), null);
});

import { routeDetaillee, itineraires } from '../src/routage.js';
import { readFileSync } from 'node:fs';
import { creerReseau } from '../src/mer.js';
const reseauTest = creerReseau(JSON.parse(readFileSync(new URL('../public/marnet.json', import.meta.url))));

const osrmEtapes = (parts) => rep({ code: 'Ok', routes: [{ geometry: encoder(parts.flatMap((p) => p[1])), legs: [{ steps: parts.map(([mode, pts]) => ({ mode, geometry: encoder(pts), name: mode === 'ferry' ? 'Toulon - Ajaccio' : 'rue' })) }] }] });

test('route détaillée : les passages en ferry deviennent des étapes de bateau', async () => {
  const f = () => osrmEtapes([['walking', [[48.8, 2.3], [43.12, 5.93]]], ['ferry', [[43.12, 5.93], [41.92, 8.74]]], ['walking', [[41.92, 8.74], [42.13, 8.6]]]]);
  const r = await routeDetaillee([48.8, 2.3], [42.13, 8.6], f);
  assert.deepEqual(r.parts.map((p) => p.mode), ['pied', 'bateau', 'pied']);
  assert.equal(r.approx, false);
});

test('itinéraires : à pied et en bateau quand les deux existent, bateau seul vers New York', async () => {
  // Paris → Gênes : la marche existe ; le bateau (Marseille → Gênes) est proposé s'il est plus rapide
  const f = (u) => (/foot/.test(u) ? osrmEtapes([['walking', [[48.85, 2.31], [45.76, 4.83], [44.41, 8.93]]]]) : Promise.reject(new Error('x')));
  const opts = await itineraires([48.85, 2.31], { nom: 'Gênes', pos: [44.41, 8.93] }, { f, reseau: reseauTest });
  const aPied = opts.find((o) => o.type === 'pied');
  assert.ok(aPied.heures > 140, String(aPied.heures));
  // vers New York : pas d'itinéraire à pied, seulement le bateau
  const g = (u) => (/40\.7|-73\.9|-74\.0/.test(u) && u.indexOf('2.31,48.85') > -1 ? rep({ code: 'NoRoute', routes: [] }) : osrmEtapes([['walking', [[1, 1], [1.01, 1.01]]]]));
  const ny = await itineraires([48.85, 2.31], { nom: 'New York', pos: [40.758, -73.985] }, { f: g, reseau: reseauTest });
  assert.deepEqual(ny.map((o) => o.type).filter((x) => x !== 'rapide').sort(), ['avion', 'bateau']);
  const bat = ny.find((o) => o.type === 'bateau');
  assert.ok(bat.etapes.some((e) => e.type === 'bateau'));
  assert.match(bat.resume, /New York/);
});

test('itinéraires : l\'avion est proposé en 3e option (aéroport le plus proche → aéroport d\'arrivée)', async () => {
  const g = (u) => (/-7[34]\.\d/.test(u) && u.indexOf('2.31,48.85') > -1 ? rep({ code: 'NoRoute', routes: [] }) : osrmEtapes([['walking', [[1, 1], [1.01, 1.01]]]]));
  const ny = await itineraires([48.85, 2.31], { nom: 'New York', pos: [40.758, -73.985] }, { f: g, reseau: reseauTest });
  const avion = ny.find((o) => o.type === 'avion');
  assert.ok(avion, 'option avion');
  assert.match(avion.resume, /Paris-(Orly|Charles-de-Gaulle).*New York-JFK|Paris-(Orly|Charles-de-Gaulle).*Newark/);
  assert.ok(avion.heures < 30, String(avion.heures));
  assert.equal(ny.filter((o) => o.type !== 'rapide')[0].type, 'avion', 'le plus rapide en premier');
  // trop près : pas d'avion
  const pres = await itineraires([48.85, 2.31], { nom: 'Versailles', pos: [48.80, 2.13] }, { f: () => osrmEtapes([['walking', [[48.85, 2.31], [48.80, 2.13]]]]), reseau: reseauTest });
  assert.ok(!pres.some((o) => o.type === 'avion'));
});

test('itinéraires : train proposé entre deux gares, sans traversée en ferry', async () => {
  const f = (u) => osrmEtapes([['driving', [[48.84, 2.37], [47, 4], [45.76, 4.86]]]]);
  const opts = await itineraires([48.85, 2.31], { nom: 'Lyon', pos: [45.76, 4.83] }, { f, reseau: reseauTest });
  const train = opts.find((o) => o.type === 'train') || opts.find((o) => o.type === 'rapide');
  assert.ok(train, 'option train (ou « le plus rapide » quand elle est identique)');
  assert.match(train.resume, /Paris-.*Lyon-Part-Dieu/);
  assert.ok(train.etapes.some((e) => e.type === 'train'));
  // vers la Corse : le trajet routier passe par un ferry, donc pas de train
  const g = (u) => (/routed-car/.test(u) ? osrmEtapes([['driving', [[48.84, 2.37], [43.3, 5.38]]], ['ferry', [[43.3, 5.38], [41.92, 8.74]]]]) : osrmEtapes([['walking', [[1, 1], [1.01, 1.01]]]]));
  const corse = await itineraires([48.85, 2.31], { nom: 'Ajaccio', pos: [41.92, 8.74] }, { f: g, reseau: reseauTest });
  assert.ok(!corse.some((o) => o.type === 'train'));
});

test('itinéraires : option « le plus rapide » qui combine les moyens de transport', async () => {
  const f = () => osrmEtapes([['driving', [[48.84, 2.37], [47, 4], [45.76, 4.86]]]]);
  const opts = await itineraires([48.85, 2.31], { nom: 'Cargèse', pos: [42.1322, 8.5963] }, { f, reseau: reseauTest });
  const r = opts.find((o) => o.type === 'rapide');
  assert.ok(r, 'option rapide');
  assert.ok(r.etapes.some((e) => e.type === 'avion'));
  assert.match(r.resume, /avion/i);
  assert.equal(opts[0].type, 'rapide', 'en tête de liste');
});

test('itineraires : un départ sur une copie du monde (-358°) est ramené sur la carte principale', async () => {
  const { itineraires } = await import('../src/routage.js');
  const urls = [];
  const f = async (u) => { urls.push(u); return { ok: true, json: async () => ({ code: 'NoRoute' }) }; };
  await itineraires([48.85, -357.65], { nom: 'X', pos: [48.9, 2.4] }, { f }).catch(() => {});
  assert.ok(urls.length > 0);
  assert.ok(urls.every((u) => !u.includes('-357')), urls[0]);
});

test('combinerItineraires : un itinéraire par mode en enchaînant les étapes, et le plus rapide étape par étape', async () => {
  const { combinerItineraires } = await import('../src/routage.js');
  const e = (n) => ({ type: 'marche', de: n, a: n + '2', km: 1, dureeMin: 12 });
  const leg1 = [{ type: 'pied', etapes: [e('a')], heures: 10, resume: 'p1' }, { type: 'train', etapes: [e('b')], heures: 3, resume: 't1' }];
  const leg2 = [{ type: 'pied', etapes: [e('c')], heures: 5, resume: 'p2' }, { type: 'avion', etapes: [e('d')], heures: 2, resume: 'v2', approx: true }];
  const r = combinerItineraires([leg1, leg2], ['Lyon', 'Rome']);
  assert.deepEqual(r.map((o) => o.type), ['rapide', 'pied']);
  assert.equal(r[0].heures, 5);
  assert.deepEqual(r[0].etapes.map((x) => x.de), ['b', 'd']);
  assert.equal(r[0].approx, true);
  assert.equal(r[1].heures, 15);
  assert.match(r[1].resume, /Lyon/);
  assert.deepEqual(combinerItineraires([leg1, []], ['Lyon', 'Rome']), []);
  // une seule étape : les options d'origine, telles quelles
  assert.deepEqual(combinerItineraires([leg1], ['Lyon']), leg1);
});

test('marcheParcours : chemin à pied ; ligne droite si le serveur échoue ou fait un détour énorme', async () => {
  const { marcheParcours } = await import('../src/routage.js');
  const { encoder } = await import('../src/voyage.js');
  const a = [-21.134, 55.471], b = [-21.1, 55.442];
  const ko = async () => ({ ok: false });
  assert.deepEqual((await marcheParcours(a, b, ko)).points, [a, b]);
  assert.equal((await marcheParcours(a, b, ko)).approx, true);
  const detour = async () => ({ ok: true, json: async () => ({ code: 'Ok', routes: [{ geometry: encoder([a, [-20.5, 55.0], b]) }] }) });
  assert.equal((await marcheParcours(a, b, detour)).approx, true);
  const bon = async () => ({ ok: true, json: async () => ({ code: 'Ok', routes: [{ geometry: encoder([a, [-21.12, 55.46], b]) }] }) });
  const r = await marcheParcours(a, b, bon);
  assert.equal(r.approx, false);
  assert.ok(r.points.length >= 3);
});

test('avecParcours : chaque façon d’aller au départ, suivie du parcours à pied', async () => {
  const { avecParcours } = await import('../src/routage.js');
  const e = (n, km) => ({ type: 'marche', de: n, a: n, km, dureeMin: km * 12 });
  const aller = [{ type: 'rapide', etapes: [e('x', 10)], heures: 2, resume: 'Train' }, { type: 'pied', etapes: [e('y', 50)], heures: 10, resume: 'À pied' }];
  const r = avecParcours(aller, [e('p1', 5), e('p2', 5)], 'Tour de Paris');
  assert.equal(r.length, 2);
  assert.equal(r[0].etapes.length, 3);
  assert.equal(r[0].heures, 4);
  assert.match(r[0].resume, /Tour de Paris/);
  const sur = avecParcours(null, [e('p1', 5)], 'Tour de Paris');
  assert.equal(sur.length, 1);
  assert.equal(sur[0].type, 'pied');
});

test('combinerItineraires : option « sans avion » (terre et mer) quand chaque tronçon en a une', async () => {
  const { combinerItineraires } = await import('../src/routage.js');
  const e = (type, n) => ({ type, de: n, a: n, km: 10, dureeMin: 60 });
  const t1 = [{ type: 'rapide', etapes: [e('avion', 'a')], heures: 2, resume: 'Avion' }, { type: 'train', etapes: [e('train', 'b')], heures: 5, resume: 'Train' }];
  const t2 = [{ type: 'avion', etapes: [e('avion', 'c')], heures: 9, resume: 'Avion' }, { type: 'bateau', etapes: [e('marche', 'd'), e('bateau', 'd2')], heures: 200, resume: 'Bateau' }];
  const r = combinerItineraires([t1, t2], ['X', 'Y']);
  const sa = r.find((o) => o.type === 'sansAvion');
  assert.ok(sa);
  assert.equal(sa.heures, 205);
  assert.ok(sa.etapes.every((x) => x.type !== 'avion'));
  // un tronçon sans solution terrestre ni maritime : pas d'option sans avion
  assert.ok(!combinerItineraires([t1, [t2[0]]], ['X', 'Y']).some((o) => o.type === 'sansAvion'));
});
