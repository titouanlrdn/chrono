import test from 'node:test';
import assert from 'node:assert/strict';
import { preparerTexte, fusionner, nonLus } from '../src/chat.js';

test('préparer le texte : vide refusé, coupé à 500', () => {
  assert.equal(preparerTexte('   '), null);
  assert.equal(preparerTexte('  salut  '), 'salut');
  assert.equal(preparerTexte('a'.repeat(600)).length, 500);
});
test('fusionner sans doublon et dans l\'ordre', () => {
  const r = fusionner([{ id: 2 }, { id: 1 }], [{ id: 3 }, { id: 2, x: 1 }]);
  assert.deepEqual(r.map((m) => m.id), [1, 2, 3]);
  assert.equal(r[1].x, 1);
});
test('non lus : seulement ceux des autres après le dernier vu', () => {
  const m = [{ id: 1, user_id: 'a' }, { id: 2, user_id: 'b' }, { id: 3, user_id: 'a' }];
  assert.equal(nonLus(m, 'a', 1), 1);
  assert.equal(nonLus(m, 'a', 0), 1);
  assert.equal(nonLus(m, 'c', 0), 3);
});
import { aRepondre } from '../src/chat.js';
test('à répondre : les messages des autres après notre dernier message', () => {
  const m = [{ id: 1, user_id: 'b' }, { id: 2, user_id: 'a' }, { id: 3, user_id: 'b' }, { id: 4, user_id: 'c' }];
  assert.deepEqual(aRepondre(m, 'a', 0).map((x) => x.id), [3, 4]);
  assert.deepEqual(aRepondre(m, 'a', 4), []);
  assert.deepEqual(aRepondre([...m, { id: 5, user_id: 'a' }], 'a', 0), []);
});
import { convDe, messagesDe, conversations } from '../src/chat.js';
test('conversations privées : chacun voit le fil à deux, le général reste à part', () => {
  const m = [
    { id: 1, user_id: 'b', destinataire: null }, { id: 2, user_id: 'b', destinataire: 'a' },
    { id: 3, user_id: 'a', destinataire: 'b' }, { id: 4, user_id: 'c', destinataire: 'a' },
  ];
  assert.equal(convDe(m[1], 'a'), 'b');
  assert.equal(convDe(m[2], 'a'), 'b');
  assert.equal(convDe(m[0], 'a'), 'tous');
  assert.deepEqual(messagesDe(m, 'a', 'b').map((x) => x.id), [2, 3]);
  assert.deepEqual(messagesDe(m, 'a', 'tous').map((x) => x.id), [1]);
  assert.deepEqual(conversations(m, 'a').map((c) => c.id), ['c', 'b', 'tous']);
});
test('à répondre se compte conversation par conversation', () => {
  // répondre dans le fil commun ne compte pas comme réponse au message privé
  const m = [{ id: 1, user_id: 'b', destinataire: 'a' }, { id: 2, user_id: 'c', destinataire: null }, { id: 3, user_id: 'a', destinataire: null }];
  assert.deepEqual(aRepondre(m, 'a', 0).map((x) => x.id), [1]);
});
import { clotDiscussion } from '../src/chat.js';
test('un message qui finit par :poulet: ne demande pas de réponse', () => {
  assert.equal(clotDiscussion(':poulet:'), true);
  assert.equal(clotDiscussion('ok à demain :poulet:  '), true);
  assert.equal(clotDiscussion(':poulet: tu viens ?'), false);
  const m = [{ id: 1, user_id: 'b', texte: 'ça va ?' }, { id: 2, user_id: 'a', texte: 'oui et toi' }, { id: 3, user_id: 'b', texte: 'top :poulet:' }];
  assert.deepEqual(aRepondre(m, 'a', 0), []);
});
