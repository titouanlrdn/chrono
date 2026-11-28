import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculerTrophees } from '../src/trophees.js';
import { debutJour, ajouterJours } from '../src/temps.js';

const seg = (jour, matiereId, min) => { const d = debutJour(jour) + 6 * 3600e3; return { jour, matiereId, debut: d, fin: d + min * 60e3, blocId: jour + matiereId }; };
const mats = [{ id: 'macro', nom: 'Macroéconomie', archivee: false }, { id: 'vieux', nom: 'Vieux', archivee: true }];
const t = (liste, id) => liste.find((x) => x.id === id);

test('paliers d\'heures', () => {
  const segs = Array.from({ length: 102 }, (_, i) => seg(ajouterJours('2026-09-01', i), 'macro', 360));
  const r = calculerTrophees({ segments: segs, matieres: mats, nbLivres: 0 });
  assert.equal(t(r, 'heures-500').debloque, true);
  assert.deepEqual([t(r, 'heures-750').debloque, Math.round(t(r, 'heures-750').actuel), t(r, 'heures-750').cible], [false, 612, 750]);
  assert.equal(t(r, 'heures-1000').titre, '1 000 heures');
});

test('régularité sur la meilleure série', () => {
  const segs = [...Array.from({ length: 8 }, (_, i) => seg(ajouterJours('2026-10-01', i), 'macro', 40)), seg('2026-11-20', 'macro', 40)];
  const r = calculerTrophees({ segments: segs, matieres: mats, nbLivres: 0 });
  assert.equal(t(r, 'serie-7').debloque, true);
  assert.equal(t(r, 'serie-7').titre, "7 jours d'affilée");
  assert.equal(t(r, 'serie-14').debloque, false);
});

test('journée de 8 h 05', () => {
  const r = calculerTrophees({ segments: [seg('2026-11-28', 'macro', 485)], matieres: mats, nbLivres: 0 });
  assert.deepEqual(['journee-4', 'journee-6', 'journee-8', 'journee-10'].map((id) => t(r, id).debloque), [true, true, true, false]);
  assert.equal(t(r, 'journee-8').titre, 'Journée de 8 h');
});

test('par matière, sans matière archivée', () => {
  const r = calculerTrophees({ segments: [seg('2026-11-28', 'macro', 30 * 60), seg('2026-11-27', 'vieux', 6000)], matieres: mats, nbLivres: 120 });
  assert.equal(t(r, 'matiere-macro-25').debloque, true);
  assert.equal(t(r, 'matiere-macro-100').titre, '100 h de Macroéconomie');
  assert.equal(r.some((x) => x.id === 'matiere-vieux-200'), false, 'pas de palier verrouillé pour une matière archivée');
  assert.equal(t(r, 'livres-100').debloque, true);
  assert.equal(t(r, 'livres-100').titre, '100 livres');
});

test('matière archivée : les trophées déjà débloqués restent', () => {
  const r = calculerTrophees({ segments: [seg('2026-11-27', 'vieux', 30 * 60)], matieres: mats, nbLivres: 0 });
  assert.equal(t(r, 'matiere-vieux-25').debloque, true);
  assert.equal(r.some((x) => x.id === 'matiere-vieux-50'), false);
});
