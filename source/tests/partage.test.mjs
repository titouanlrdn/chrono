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

import { etatAutre, compacterTrajet } from '../src/partage.js';
import { etapeMarche, etapeBateau } from '../src/voyage.js';
test('position en direct d\'un autre : avance tant qu\'il travaille, s\'arrête sinon', () => {
  const t = { id: 't', debutMin: 0, etapes: [etapeMarche('A', 'B', [[45, 2], [46, 2]]), etapeBateau('B', 'C', [[46, 2], [46, 3]])] };
  const ta = compacterTrajet(t);
  assert.equal(ta.etapes.length, 2);
  const maj = Date.parse('2026-12-06T20:00:00Z');
  const a = { min_total: 60, travaille: true, maj: new Date(maj).toISOString(), trajet_actif: ta };
  const e1 = etatAutre(a, maj), e2 = etatAutre(a, maj + 3600e3);
  assert.ok(e2.kmFaits - e1.kmFaits > 4.9 && e2.kmFaits - e1.kmFaits < 5.1, '5 km de plus en 1 h de travail');
  const repos = etatAutre({ ...a, travaille: false }, maj + 3600e3);
  assert.equal(repos.kmFaits, e1.kmFaits);
  assert.equal(etatAutre({ ...a, trajet_actif: null }, maj), null);
  // au-delà de 12 h sans nouvelles, on n'extrapole plus
  assert.equal(etatAutre(a, maj + 30 * 3600e3).minFaites, etatAutre(a, maj + 12 * 3600e3).minFaites);
});

test('ligne publiée : travaille, minutes totales et trajet actif inclus quand fournis', () => {
  const l = ligneVoyageur({ nom: 'G', pos: [1, 2], travaille: true, minTotal: 123.456, trajetActif: { id: 'x' } });
  assert.equal(l.travaille, true);
  assert.equal(l.min_total, 123.456);
  assert.deepEqual(l.trajet_actif, { id: 'x' });
  assert.equal('trajet_actif' in ligneVoyageur({ nom: 'G', pos: [1, 2] }), false, 'pas renvoyé s\'il ne change pas');
});

test('combatAutre : chiffres de l’autre, prolongés tant qu’il travaille', async () => {
  const { combatAutre } = await import('../src/partage.js');
  const maj = Date.parse('2026-12-10T15:00:00Z');
  const a = { travaille: true, maj: new Date(maj).toISOString(), stats: { jour: 60, semaine: 300, total: 3000, j: '2026-12-10', s: '2026-12-07' } };
  const r = combatAutre(a, maj + 30 * 60e3, '2026-12-10', '2026-12-07');
  assert.deepEqual([r.jour, r.semaine, r.total].map((x) => Math.round(x)), [90, 330, 3030]);
  const repos = combatAutre({ ...a, travaille: false }, maj + 30 * 60e3, '2026-12-10', '2026-12-07');
  assert.equal(repos.jour, 60);
  // le lendemain : sa journée repart de zéro
  const demain = combatAutre({ ...a, travaille: false }, maj + 86400e3, '2026-12-11', '2026-12-07');
  assert.equal(demain.jour, 0);
  assert.equal(demain.semaine, 300);
  assert.equal(combatAutre({}, maj, '2026-12-10', '2026-12-07'), null);
});

import { ligneVoyageur as lv2 } from '../src/partage.js';
import test2 from 'node:test';
import assert2 from 'node:assert/strict';
test2('les foyers du combat sont partagés, arrondis, et les entrées invalides ignorées', () => {
  const base = { nom: 'a', pos: [1, 2], stats: { jour: 1, semaine: 1, total: 1, j: 'x', s: 'y' } };
  assert2.deepEqual(lv2({ ...base, stats: { ...base.stats, foyers: [[0.12345, 0.5, 1765400000123], 'x'] } }).stats.foyers, [[0.123, 0.5, 1765400000123]]);
  assert2.equal(lv2({ ...base, stats: { ...base.stats } }).stats.foyers, undefined);
});
