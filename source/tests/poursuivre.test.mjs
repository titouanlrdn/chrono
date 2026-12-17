import test from 'node:test';
import assert from 'node:assert/strict';
import { poursuivre } from '../src/routage.js';
import { decoder, distanceKm } from '../src/voyage.js';

const suite = async (de, dest, { depNom }) => [{ type: 'pied', etapes: [{ type: 'marche', de: depNom, a: dest.nom, km: distanceKm(de, dest.pos), dureeMin: 60, poly: '' }], heures: 1, resume: 'À pied' }];
const sansReseau = () => Promise.reject(new Error('hors ligne'));

test('en plein vol au-dessus de l\'Atlantique, changer pour New York : l\'avion se déroute, on ne marche pas sur l\'océan', async () => {
  const ici = [45, -30];
  const o = await poursuivre('avion', ici, { nom: 'New York', pos: [40.71, -74.0] }, { f: sansReseau, suite });
  const e0 = o[0].etapes[0];
  assert.equal(e0.type, 'avion');
  const pts = decoder(e0.poly);
  assert.ok(distanceKm(pts[0], ici) < 1, 'le vol part de la position actuelle');
  assert.ok(distanceKm(pts.at(-1), [40.71, -74.0]) < 60, 'il atterrit près de New York');
  assert.match(o[0].resume, /L'avion se déroute/);
});

test('à pied, rien de spécial', async () => {
  assert.equal(await poursuivre('marche', [48.8, 2.3], { nom: 'x', pos: [45, 5] }, { suite }), null);
});

test('en mer, le bateau vire vers un port proche de la destination', async () => {
  const reseau = { route: (a, b) => ({ points: [a, b], km: distanceKm(a, b) }) };
  const ici = [43.0, 6.5]; // au large de Toulon
  const o = await poursuivre('bateau', ici, { nom: 'Ajaccio', pos: [41.92, 8.74] }, { reseau, suite });
  const e0 = o[0].etapes[0];
  assert.equal(e0.type, 'bateau');
  assert.ok(distanceKm(decoder(e0.poly)[0], ici) < 1);
  assert.ok(distanceKm(decoder(e0.poly).at(-1), [41.92, 8.74]) < 80);
});
