import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appliquerChangement, creerDbSupabase } from '../src/supabase-db.js';

test('appliquerChangement : insert, update, delete', () => {
  const m = new Map();
  appliquerChangement(m, { eventType: 'INSERT', new: { cle: 'b_1', valeur: { a: 1 } } });
  appliquerChangement(m, { eventType: 'UPDATE', new: { cle: 'b_1', valeur: { a: 2 } } });
  assert.deepEqual(m.get('b_1'), { a: 2 });
  appliquerChangement(m, { eventType: 'DELETE', old: { user_id: 'u', cle: 'b_1' } });
  assert.equal(m.has('b_1'), false);
});

function fauxClient(lignes) {
  const appels = [];
  const requete = () => {
    const q = { filtres: {}, rangee: null };
    const api = {
      select() { return api; },
      eq(c, v) { q.filtres[c] = v; return api; },
      order() { return api; },
      range(a, b) { q.rangee = [a, b]; return api; },
      maybeSingle() { const l = lignes.find((x) => x.cle === q.filtres.cle); return Promise.resolve({ data: l ? { valeur: l.valeur } : null, error: null }); },
      then(ok, ko) { const [a, b] = q.rangee || [0, 999]; return Promise.resolve({ data: lignes.slice(a, b + 1), error: null }).then(ok, ko); },
      upsert(row) { appels.push(['upsert', row]); return Promise.resolve({ error: null }); },
      delete() { const d = { eq(c, v) { q.filtres[c] = v; return d; }, then(ok, ko) { appels.push(['delete', { ...q.filtres }]); return Promise.resolve({ error: null }).then(ok, ko); } }; return d; },
    };
    return api;
  };
  return {
    appels,
    from: () => requete(),
    channel: () => { const ch = { on() { return ch; }, subscribe() { return ch; } }; return ch; },
    removeChannel() {},
  };
}

test('onSnapshot lit toutes les pages (plus de 1000 lignes)', async () => {
  const lignes = Array.from({ length: 1500 }, (_, i) => ({ cle: 'b_' + i, valeur: { i } }));
  const db = creerDbSupabase(fauxClient(lignes), 'u', { stockage: null, intervalle: 0 });
  const snap = await new Promise((r) => db.collection('x').onSnapshot((s) => { if (!s.metadata.fromCache) r(s); }));
  assert.equal(snap.docs.length, 1500);
  assert.equal(snap.docs[0].data().i, 0);
});

test('set fait un upsert avec user_id, delete filtre par user et clé, get lit la valeur', async () => {
  const c = fauxClient([{ cle: 'etat', valeur: { enCours: null } }]);
  const db = creerDbSupabase(c, 'u', { stockage: null, intervalle: 0 });
  await db.collection('x').doc('b_1').set({ a: 1 });
  await db.collection('x').doc('b_1').delete();
  assert.deepEqual(c.appels[0], ['upsert', { user_id: 'u', cle: 'b_1', valeur: { a: 1 } }]);
  assert.deepEqual(c.appels[1], ['delete', { user_id: 'u', cle: 'b_1' }]);
  const g = await db.collection('x').doc('etat').get();
  assert.equal(g.exists, true);
  assert.deepEqual(g.data(), { enCours: null });
});

test('instantané en cache livré d\'abord avec fromCache', async () => {
  const st = { v: JSON.stringify({ b_9: { z: 1 } }), getItem() { return this.v; }, setItem(k, v) { this.v = v; } };
  const db = creerDbSupabase(fauxClient([]), 'u', { stockage: st, intervalle: 0 });
  const premiers = [];
  await new Promise((r) => db.collection('x').onSnapshot((s) => { premiers.push(s); if (premiers.length === 2) r(); }));
  assert.equal(premiers[0].metadata.fromCache, true);
  assert.equal(premiers[0].docs[0].id, 'b_9');
  assert.equal(premiers[1].metadata.fromCache, false);
});
