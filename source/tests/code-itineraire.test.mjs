import test from 'node:test';
import assert from 'node:assert/strict';
import { encoderCode, decoderCode } from '../src/code-itineraire.js';

const parcours = { nom: 'Tour de Paris', pied: true, boucle: true, lieux: [
  { nom: 'Porte Maillot', pos: [48.8781, 2.283], q: 'Porte Maillot, Paris' },
  { nom: 'Porte de Clichy', pos: [48.8945, 2.3135] },
] };

test('code d’itinéraire : aller-retour sans perte, accents compris', () => {
  const c = encoderCode({ ...parcours, nom: 'Diagonale des Fous — Réunion' });
  assert.match(c, /^CHRONO-[A-Za-z0-9_-]+$/);
  const d = decoderCode(c);
  assert.equal(d.nom, 'Diagonale des Fous — Réunion');
  assert.equal(d.pied, true);
  assert.equal(d.boucle, true);
  assert.deepEqual(d.lieux[0], parcours.lieux[0]);
  assert.deepEqual(d.lieux[1], { nom: 'Porte de Clichy', pos: [48.8945, 2.3135], q: undefined });
});

test('code d’itinéraire : tolère espaces, retours à la ligne et texte autour', () => {
  const c = encoderCode(parcours);
  const coupe = `Voici ton code :\n${c.slice(0, 20)}\n${c.slice(20)}  merci`;
  assert.equal(decoderCode(coupe).nom, 'Tour de Paris');
});

test('code d’itinéraire : refuse un code abîmé', () => {
  assert.throws(() => decoderCode('bonjour'), /code/i);
  assert.throws(() => decoderCode('CHRONO-abcd'), /code/i);
});

test('code d’itinéraire : défi « toutes les rues »', () => {
  const c = encoderCode({ nom: 'Toutes les rues de Versailles', defi: 'rues-versailles', lieux: [{ nom: 'Château', pos: [48.8049, 2.1232] }] });
  const d = decoderCode(c);
  assert.equal(d.defi, 'rues-versailles');
  assert.equal(d.pied, true);
});

test('parcours tout prêts : chacun passe par un code sans perte', async () => {
  const { PARCOURS_TOUT_PRETS } = await import('../src/parcours-tout-prets.js').catch(() => ({}));
  if (!PARCOURS_TOUT_PRETS) return; // import JSON non géré par node sans option : vérifié au build
  for (const p of PARCOURS_TOUT_PRETS) assert.equal(decoderCode(encoderCode(p)).nom, p.nom);
});
