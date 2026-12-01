import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lignesJours, statsPeriode, statsTout, minutesParJour, serieActuelle, meilleureSerie, calendrier, progressionObjectifs, matieresDelaissees } from '../src/stats.js';
import { debutJour } from '../src/temps.js';

const seg = (jour, matiereId, min, heure = 10) => { const d = debutJour(jour) + (heure - 4) * 3600e3; return { jour, matiereId, debut: d, fin: d + min * 60e3, blocId: jour + matiereId + heure }; };

test('statsPeriode semaine : totaux, répartition, moyenne sur jours écoulés', () => {
  const s = [seg('2026-11-23', 'eco', 120), seg('2026-11-24', 'maths', 60), seg('2026-11-25', 'eco', 30)];
  const r = statsPeriode(s, 'semaine', '2026-11-25', '2026-11-25');
  assert.equal(r.totalMin, 210);
  assert.deepEqual(r.parMatiere, { eco: 150, maths: 60 });
  assert.equal(r.moyenneJourMin, 70);
  assert.equal(r.histogramme.length, 7);
  assert.equal(r.histogramme[0].min, 120);
});

test('comparaison sur la même portion de la période précédente', () => {
  const s = [seg('2026-11-16', 'eco', 60), seg('2026-11-18', 'eco', 40), seg('2026-11-20', 'eco', 500), seg('2026-11-23', 'eco', 150)];
  const r = statsPeriode(s, 'semaine', '2026-11-25', '2026-11-25');
  assert.equal(r.comparaisonPct, 50);
});

test('comparaison nulle si la période précédente vaut 0', () => {
  const r = statsPeriode([seg('2026-11-23', 'eco', 60)], 'semaine', '2026-11-25', '2026-11-25');
  assert.equal(r.comparaisonPct, null);
});

test('période passée complète : moyenne sur tous ses jours', () => {
  const r = statsPeriode([seg('2026-10-05', 'eco', 310)], 'mois', '2026-10-15', '2026-11-28');
  assert.equal(r.moyenneJourMin, 10);
});

test('année : histogramme par mois de septembre à août', () => {
  const r = statsPeriode([seg('2026-10-05', 'eco', 60)], 'annee', '2026-11-28', '2026-11-28');
  assert.equal(r.histogramme.length, 12);
  assert.equal(r.histogramme[1].min, 60);
  assert.equal(r.histogramme[0].label, 'sept.');
});

test('statsTout depuis le premier jour', () => {
  const r = statsTout([seg('2026-11-27', 'eco', 60), seg('2026-11-28', 'maths', 30)], '2026-11-28');
  assert.equal(r.totalMin, 90);
  assert.equal(r.moyenneJourMin, 45);
  assert.equal(r.comparaisonPct, null);
});

test('séries : jour compté à partir de 30 min, aujourd\'hui ne casse pas', () => {
  const p = minutesParJour([seg('2026-11-20', 'e', 40), seg('2026-11-21', 'e', 30), seg('2026-11-22', 'e', 60), seg('2026-11-23', 'e', 20)]);
  assert.equal(serieActuelle(p, '2026-11-24'), 0);
  assert.equal(meilleureSerie(p), 3);
  const q = minutesParJour([seg('2026-11-26', 'e', 40), seg('2026-11-27', 'e', 40), seg('2026-11-28', 'e', 10)]);
  assert.equal(serieActuelle(q, '2026-11-28'), 2);
  assert.equal(serieActuelle(minutesParJour([...[seg('2026-11-26', 'e', 40), seg('2026-11-27', 'e', 40), seg('2026-11-28', 'e', 40)]]), '2026-11-28'), 3);
});

test('calendrier : commence à la semaine du premier jour enregistré', () => {
  const p = minutesParJour([seg('2026-11-26', 'e', 59), seg('2026-11-28', 'e', 60)]);
  const c = calendrier(p, '2026-12-02', '2026-11-26');
  assert.equal(c[0].jour, '2026-11-23', 'lundi de la première semaine');
  assert.equal(c.at(-1).jour, '2026-12-06', 'dimanche de la semaine en cours');
  assert.equal(c.length, 14);
  const j = Object.fromEntries(c.map((x) => [x.jour, x]));
  assert.equal(j['2026-11-24'].avant, true, 'avant le lancement : caché');
  assert.equal(j['2026-11-27'].min, 0);
  assert.equal(j['2026-11-27'].avant, false);
  assert.equal(j['2026-12-04'].futur, true);
});

test('calendrier sans données : seulement la semaine en cours', () => {
  const c = calendrier(new Map(), '2026-12-02', null);
  assert.equal(c.length, 7);
  assert.equal(c[0].jour, '2026-11-30');
});

test('objectifs de la semaine', () => {
  const mats = [{ id: 'eco', objectifMin: 480, archivee: false }, { id: 'maths', objectifMin: null, archivee: false }];
  const r = progressionObjectifs([seg('2026-11-23', 'eco', 390), seg('2026-11-16', 'eco', 100)], mats, '2026-11-28');
  assert.deepEqual(r, [{ matiereId: 'eco', faitMin: 390, objectifMin: 480 }]);
});

test('matières délaissées à partir de 4 jours', () => {
  const mats = [{ id: 'a', objectifMin: 60, archivee: false }, { id: 'b', objectifMin: 60, archivee: false }, { id: 'c', objectifMin: null, archivee: false }, { id: 'd', objectifMin: 60, archivee: true }];
  const s = [seg('2026-11-24', 'a', 30), seg('2026-11-25', 'b', 30)];
  assert.deepEqual(matieresDelaissees(s, mats, '2026-11-28'), [{ matiereId: 'a', jours: 4 }]);
});

test('aucune donnée', () => {
  const r = statsPeriode([], 'mois', '2026-11-28', '2026-11-28');
  assert.equal(r.totalMin, 0);
  assert.equal(r.moyenneJourMin, 0);
  assert.equal(statsTout([], '2026-11-28').totalMin, 0);
  assert.equal(meilleureSerie(new Map()), 0);
});

test('lignesJours : une ligne par jour, blocs placés sur l\'axe 4 h → 4 h', () => {
  const l = lignesJours([seg('2026-11-23', 'eco', 120, 10), seg('2026-11-23', 'maths', 60, 16), seg('2026-11-25', 'eco', 30, 4)], '2026-11-23', '2026-11-25');
  assert.deepEqual(l.map((x) => x.jour), ['2026-11-23', '2026-11-24', '2026-11-25']);
  assert.equal(l[0].totalMin, 180);
  assert.equal(l[1].morceaux.length, 0);
  assert.equal(l[0].morceaux[0].matiereId, 'eco');
  assert.equal(l[0].morceaux[0].de, 0.25);
  assert.equal(l[0].morceaux[0].a, 1 / 3);
  assert.equal(l[2].morceaux[0].de, 0);
});

import { couleurCalendrier, PALIERS_CALENDRIER } from '../src/stats.js';
test('calendrier : paliers de couleurs franches, vert à partir de 5 h', () => {
  assert.equal(couleurCalendrier(0), null, 'noir géré par l\'affichage');
  const c = (h) => couleurCalendrier(h * 60);
  assert.equal(c(1), PALIERS_CALENDRIER[0].couleur);
  assert.equal(PALIERS_CALENDRIER[0].nom, 'rouge');
  assert.equal(c(2), PALIERS_CALENDRIER[1].couleur);
  assert.equal(c(3.5), PALIERS_CALENDRIER[2].couleur);
  assert.equal(c(4.99), PALIERS_CALENDRIER[2].couleur, 'encore jaune juste avant 5 h');
  assert.equal(c(5), PALIERS_CALENDRIER[3].couleur);
  assert.equal(PALIERS_CALENDRIER[3].nom, 'vert');
  assert.equal(c(9), PALIERS_CALENDRIER[7].couleur);
  assert.equal(c(14), PALIERS_CALENDRIER[7].couleur);
  assert.deepEqual(PALIERS_CALENDRIER.map((p) => p.nom), ['rouge', 'orange', 'jaune', 'vert', 'bleu clair', 'bleu foncé', 'violet clair', 'violet foncé']);
});
