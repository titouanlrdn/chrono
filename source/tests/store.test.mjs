import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creerStore } from '../src/store.js';

function fausseDb({ panne = false, bloque = false, erreurSnap = 0 } = {}) {
  const docs = new Map(); const ecouteurs = []; let ecritures = 0; let abonnements = 0;
  const notifier = () => { const snap = [...docs].map(([id, data]) => Object.freeze({ id, exists: true, data: () => data, metadata: { fromCache: false, hasPendingWrites: false } })); ecouteurs.forEach(cb => cb({ docs: snap, size: snap.length, empty: !snap.length, metadata: { fromCache: false, hasPendingWrites: false } })); };
  const db = {
    panne, bloque, erreurSnap, docs, get ecritures() { return ecritures; }, get abonnements() { return abonnements; },
    collection(p) {
      return {
        doc: (k) => ({
          async set(v) { if (db.bloque) return new Promise(() => {}); if (db.panne) throw new Error('réseau'); ecritures++; docs.set(k, structuredClone(v)); notifier(); },
          async get() { if (db.panne) throw new Error('réseau'); const v = docs.get(k); return { id: k, exists: v !== undefined, data: () => v }; },
          async delete() { if (db.panne) throw new Error('réseau'); ecritures++; docs.delete(k); notifier(); },
        }),
        onSnapshot(cb, err) { abonnements++; if (db.erreurSnap > 0) { db.erreurSnap--; setTimeout(() => err({ code: 'unavailable' }), 0); return () => {}; } ecouteurs.push(cb); setTimeout(notifier, 0); return () => {}; },
      };
    },
  };
  return db;
}
function stockage() { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, m }; }
const bloc = (id) => ({ op: 'set', cle: 'b_' + id, valeur: { kind: 'bloc', id, matiereId: 'eco', debut: 1, fin: 2 } });
const attendre = () => new Promise(r => setTimeout(r, 5));

test('appliquer écrit dans la db', async () => {
  const db = fausseDb(); const st = creerStore({ db, uid: 'u', stockage: stockage(), reessai: false });
  await st.appliquer([bloc('1')]);
  assert.ok(db.docs.has('b_1'));
  assert.equal(st.enAttente, 0);
});

test('db en panne : file conservée', async () => {
  const db = fausseDb({ panne: true }); const s = stockage();
  const st = creerStore({ db, uid: 'u', stockage: s, reessai: false });
  await st.appliquer([bloc('1')]);
  assert.equal(st.enAttente, 1);
  assert.equal(JSON.parse(s.getItem('chrono.file')).length, 1);
});

test('file rejouée après rechargement, une seule fois, dans l\'ordre', async () => {
  const s = stockage();
  const st1 = creerStore({ db: fausseDb({ panne: true }), uid: 'u', stockage: s, reessai: false });
  await st1.appliquer([bloc('1'), { op: 'delete', cle: 'b_1' }, bloc('2')]);
  const db2 = fausseDb();
  const st2 = creerStore({ db: db2, uid: 'u', stockage: s, reessai: false });
  await st2.vider();
  assert.equal(db2.ecritures, 3);
  assert.deepEqual([...db2.docs.keys()], ['b_2']);
  assert.equal(st2.enAttente, 0);
  await st2.vider();
  assert.equal(db2.ecritures, 3);
});

test('ids générés côté client, set idempotent', async () => {
  const db = fausseDb(); const st = creerStore({ db, uid: 'u', stockage: stockage(), reessai: false });
  await st.appliquer([bloc('1')]); await st.appliquer([bloc('1')]);
  assert.equal([...db.docs.keys()].filter(k => k === 'b_1').length, 1);
});

test('affichage optimiste et lecture des données', async () => {
  const db = fausseDb({ panne: true }); const st = creerStore({ db, uid: 'u', stockage: stockage(), reessai: false });
  const recus = [];
  st.ecouter(d => recus.push(d));
  await attendre();
  await st.appliquer([bloc('1'), { op: 'set', cle: 'etat', valeur: { enCours: { id: 'c', matiereId: 'eco', debut: 5 } } }]);
  const dernier = recus.at(-1);
  assert.equal(dernier.blocs.length, 1);
  assert.equal(dernier.etat.enCours.id, 'c');
  assert.equal(dernier.reglages, null);
});

test('lit les snapshots au format réel (docs, sans forEach) et garde le bloc en cours après confirmation', async () => {
  const db = fausseDb(); const st = creerStore({ db, uid: 'u', stockage: stockage(), reessai: false });
  const recus = [];
  st.ecouter(d => recus.push(d));
  await attendre();
  assert.ok(recus.length >= 1, 'le premier snapshot doit être reçu');
  await st.appliquer([{ op: 'set', cle: 'etat', valeur: { enCours: { id: 'c', matiereId: 'eco', debut: 5 } } }]);
  await attendre();
  assert.equal(st.enAttente, 0);
  assert.equal(recus.at(-1).etat.enCours.id, 'c');
});

test('action périmée : ignorée si le bloc en cours a changé sur le serveur', async () => {
  const db = fausseDb(); db.docs.set('etat', { enCours: { id: 'Y', matiereId: 'm', debut: 10 } });
  const st = creerStore({ db, uid: 'u', stockage: stockage(), reessai: false });
  await st.appliquer([{ op: 'set', cle: 'b_X', valeur: { kind: 'bloc', id: 'X', matiereId: 'e', debut: 1, fin: 5 } }, { op: 'set', cle: 'etat', valeur: { enCours: null } }], { enCoursId: 'X' });
  assert.equal(db.docs.has('b_X'), false);
  assert.equal(db.docs.get('etat').enCours.id, 'Y');
  assert.equal(st.enAttente, 0);
});

test('action à jour : appliquée si le bloc en cours correspond', async () => {
  const db = fausseDb(); db.docs.set('etat', { enCours: { id: 'X', matiereId: 'e', debut: 1 } });
  const st = creerStore({ db, uid: 'u', stockage: stockage(), reessai: false });
  await st.appliquer([{ op: 'set', cle: 'b_X', valeur: { kind: 'bloc', id: 'X', matiereId: 'e', debut: 1, fin: 5 } }, { op: 'set', cle: 'etat', valeur: { enCours: null } }], { enCoursId: 'X' });
  assert.equal(db.docs.has('b_X'), true);
  assert.equal(db.docs.get('etat').enCours, null);
});

test('écriture qui ne répond jamais : délai dépassé, gardée en file', async () => {
  const db = fausseDb({ bloque: true });
  const st = creerStore({ db, uid: 'u', stockage: stockage(), reessai: false, delaiEcriture: 30 });
  await st.appliquer([bloc('1')]);
  assert.equal(st.enAttente, 1);
  assert.equal(st.enLigne, false);
});

test('réabonnement après une erreur de snapshot', async () => {
  const db = fausseDb({ erreurSnap: 1 }); db.docs.set('b_1', { kind: 'bloc', id: '1', matiereId: 'e', debut: 1, fin: 2 });
  const st = creerStore({ db, uid: 'u', stockage: stockage(), reessai: false, delaiReabonnement: 10 });
  const recus = []; st.ecouter((d) => recus.push(d));
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(db.abonnements, 2);
  assert.equal(recus.at(-1).blocs.length, 1);
});

test('vue confirmée seulement après un snapshot du serveur', async () => {
  const db = fausseDb(); const st = creerStore({ db, uid: 'u', stockage: stockage(), reessai: false });
  const recus = []; st.ecouter((d) => recus.push(d));
  await st.appliquer([bloc('1')]);
  await attendre();
  assert.equal(recus[0].confirme, false);
  assert.equal(recus.at(-1).confirme, true);
});

test('vue expose le document jeu', async () => {
  const db = fausseDb(); const st = creerStore({ db, uid: 'u', stockage: stockage(), reessai: false });
  const recus = []; st.ecouter((d) => recus.push(d));
  await attendre();
  assert.deepEqual(recus.at(-1).jeu, { achats: [] });
  await st.appliquer([{ op: 'set', cle: 'jeu', valeur: { achats: [{ id: 'pierre', h: 10 }] } }]);
  assert.deepEqual(recus.at(-1).jeu.achats, [{ id: 'pierre', h: 10 }]);
});
