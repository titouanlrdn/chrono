import test from 'node:test';
import assert from 'node:assert/strict';
import { fileAGarder, creerAdmin, ADMIN_UID } from '../src/admin.js';

test('la file en attente est gardée seulement pour son propriétaire', () => {
  assert.equal(fileAGarder(null, 'a'), true);
  assert.equal(fileAGarder('a', 'a'), true);
  assert.equal(fileAGarder('a', 'b'), false);
});

test('seul le compte admin a les outils', async () => {
  const appels = [];
  const client = { rpc: async (n, a) => { appels.push([n, a]); return { data: n === 'liste_comptes' ? [{ id: ADMIN_UID, email: 'x' }, { id: 'b', email: 'y' }] : null, error: null }; } };
  assert.equal(creerAdmin(client, 'b'), null);
  const ad = creerAdmin(client, ADMIN_UID);
  const c = await ad.comptes();
  assert.deepEqual(c.map((x) => x.moi), [true, false]);
  await ad.expulser('b');
  assert.deepEqual(appels.at(-1), ['expulser', { cible: 'b' }]);
});
