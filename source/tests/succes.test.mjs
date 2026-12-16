import test from 'node:test';
import assert from 'node:assert/strict';
import { calculerSucces, aRecuperer, recuperer, bonusPieces, emotesPossedees, plusLongueSession } from '../src/succes.js';

const H = 3600e3;
const t0 = Date.UTC(2026, 10, 2, 8); // 9 h à Paris
const seg = (mat, debH, finH) => ({ matiereId: mat, debut: t0 + debH * H, fin: t0 + finH * H });
const mats = [{ id: 'micro', nom: 'Micro' }, { id: 'maths', nom: 'Maths' }];

test('plus longue session : les blocs collés comptent ensemble, une pause coupe', () => {
  assert.equal(plusLongueSession([seg('micro', 0, 2), seg('maths', 2, 4.5)]), 4.5);
  assert.equal(plusLongueSession([seg('micro', 0, 2), seg('maths', 2.5, 4)]), 2);
  assert.equal(plusLongueSession([seg('micro', 0, 2), seg('maths', 2, 3)], 'micro'), 2);
});

test('4 h d\'affilée et 3 h de micro se débloquent', () => {
  const s = calculerSucces({ segments: [seg('micro', 0, 3), seg('maths', 3, 4.2)], matieres: mats });
  const par = Object.fromEntries(s.map((x) => [x.id, x]));
  assert.equal(par['affilee-4'].debloque, true);
  assert.equal(par['affilee-5'].debloque, false);
  assert.equal(par['mat-micro-3'].debloque, true);
  assert.equal(par['mat-maths-3'].debloque, false);
  assert.match(par['mat-micro-3'].titre, /Micro/);
});

test('récupérer donne les pièces une seule fois, et seulement si débloqué', () => {
  const s = calculerSucces({ segments: [seg('micro', 0, 3)], matieres: mats });
  const dispo = aRecuperer(s, {});
  assert.ok(dispo.some((x) => x.id === 'affilee-2'));
  let b = { achats: [], porte: {} };
  const r1 = recuperer(b, s, 'affilee-2');
  assert.ok(r1.boutique);
  b = r1.boutique;
  assert.ok(bonusPieces(b) > 0);
  assert.ok(recuperer(b, s, 'affilee-2').erreur);
  assert.ok(recuperer(b, s, 'affilee-8').erreur);
});

test('un succès à objet ultra-rare l\'ajoute aux possessions, une emote aux emotes', () => {
  const s = calculerSucces({ segments: [seg('micro', 0, 6.5)], matieres: mats });
  const ultra = s.find((x) => x.id === 'affilee-6');
  assert.equal(ultra.recompense.type, 'objet');
  const b = recuperer({ achats: [], porte: {} }, s, 'affilee-6').boutique;
  assert.ok(b.achats.some((a) => a.id === ultra.recompense.id && a.prix === 0));
  const e = s.find((x) => x.recompense.type === 'emote' && x.debloque);
  const b2 = recuperer(b, s, e.id).boutique;
  assert.ok(emotesPossedees(b2).includes(e.recompense.id));
  assert.ok(emotesPossedees({}).includes('pouce'));
});

test('chaque objet gagnable existe dans le catalogue, en ultra-rare', async () => {
  const { ITEMS, acheter } = await import('../src/boutique.js');
  const s = calculerSucces({ segments: [], matieres: [] });
  for (const x of s.filter((y) => y.recompense.type === 'objet')) {
    assert.equal(ITEMS[x.recompense.id]?.niveau, 'ultra', x.recompense.id);
    assert.ok(acheter({ achats: [] }, x.recompense.id, 1e6).erreur);
  }
});

test('acheter, porter et retirer gardent les récompenses récupérées (et leurs pièces)', async () => {
  const { acheter, porter, retirer, solde, CATALOGUE } = await import('../src/boutique.js');
  const b0 = { achats: [], porte: {}, recus: { 'total-10': { t: 1, pieces: 30 }, 'total-25': { t: 2, pieces: 50 } } };
  const objet = CATALOGUE.find((i) => i.niveau !== 'ultra' && i.prix > 0 && i.prix <= 60);
  const r = acheter(b0, objet.id, 0);
  assert.ok(r.boutique, r.erreur);
  assert.deepEqual(r.boutique.recus, b0.recus);
  assert.equal(solde(r.boutique, 0), 80 - objet.prix);
  assert.deepEqual(porter(r.boutique, objet.id).recus, b0.recus);
  assert.deepEqual(retirer(porter(r.boutique, objet.id), objet.id).recus, b0.recus);
});
