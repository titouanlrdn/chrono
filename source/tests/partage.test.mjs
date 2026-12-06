import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creerPartage, ligneVoyageur } from '../src/partage.js';

function fauxClient() {
  const appels = [];
  const chaine = (table) => {
    const q = { table, filtres: [] };
    const api = {
      upsert: (row) => { appels.push(['upsert', table, row]); return Promise.resolve({ error: null }); },
      delete: () => { q.op = 'delete'; return api; },
      select: () => { q.op = 'select'; return api; },
      eq: (c, v) => { q.filtres.push(['eq', c, v]); return api; },
      neq: (c, v) => { q.filtres.push(['neq', c, v]); return api; },
      gt: (c, v) => { q.filtres.push(['gt', c, v]); return api; },
      limit: () => api,
      then: (ok, ko) => { appels.push([q.op, table, q.filtres]); return Promise.resolve(q.op === 'select' ? { data: [{ user_id: 'b', nom: 'Bob', pos: [45, 4], pct: 10 }], error: null } : { error: null }).then(ok, ko); },
    };
    return api;
  };
  return { appels, from: chaine };
}

test('publier, lire les autres, se retirer', async () => {
  const c = fauxClient();
  const p = creerPartage(c, 'a');
  await p.publier({ nom: 'Gaston', pos: [46, 3], pct: 12.5 });
  assert.equal(c.appels[0][0], 'upsert');
  assert.equal(c.appels[0][1], 'voyageurs');
  assert.equal(c.appels[0][2].user_id, 'a');
  const autres = await p.lire();
  assert.equal(autres[0].nom, 'Bob');
  assert.deepEqual(c.appels[1][2][0], ['neq', 'user_id', 'a']);
  await p.retirer();
  assert.deepEqual(c.appels[2], ['delete', 'voyageurs', [['eq', 'user_id', 'a']]]);
});

test('ligne publiée : nom, position arrondie, avancée, km sur 24 h, étape', () => {
  const l = ligneVoyageur({ nom: 'Gaston', trajet: 'Paris → Cargèse', pos: [46.123456, 3.987654], pct: 12.345, km24: 25.04, etape: 'À pied : A → B' });
  assert.deepEqual(l.pos, [46.1235, 3.9877]);
  assert.equal(l.pct, 12.35);
  assert.equal(l.km_24h, 25);
  assert.equal(l.nom, 'Gaston');
  assert.equal(l.trajet, 'Paris → Cargèse');
});

test('le chemin (fait et à venir) est partagé tel quel', () => {
  const l = ligneVoyageur({ nom: 'G', pos: [1, 2], chemin: { fait: ['abc'], reste: 'def' } });
  assert.deepEqual(l.chemin, { fait: ['abc'], reste: 'def' });
});
