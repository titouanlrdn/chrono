import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lignesJours, statsPeriode, statsTout, minutesParJour, serieActuelle, meilleureSerie, calendrier, progressionObjectifs, matieresDelaissees } from '../src/stats.js';
import { debutJour, bornesPeriode, periodePrecedente } from '../src/temps.js';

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
  const r = statsPeriode([seg('2026-10-01', 'eco', 310)], 'mois', '2026-10-15', '2026-11-28');
  assert.equal(r.moyenneJourMin, 10);
});

test('moyenne et jours travaillés comptés à partir du premier jour travaillé du compte', () => {
  // premier jour travaillé : mercredi 2 décembre ; jeudi 3 sans travail ; vendredi 4 = aujourd'hui
  const s = [seg('2026-12-02', 'eco', 180), seg('2026-12-04', 'maths', 240)];
  const sem = statsPeriode(s, 'semaine', '2026-12-04', '2026-12-04');
  assert.equal(sem.moyenneJourMin, 140, '7 h sur mer, jeu, ven');
  assert.deepEqual(sem.joursTravailles, { n: 2, sur: 3 });
  const mois = statsPeriode(s, 'mois', '2026-12-04', '2026-12-04');
  assert.equal(mois.moyenneJourMin, 140);
  // la semaine suivante n'est pas concernée : tous ses jours comptent
  const s2 = [...s, seg('2026-12-08', 'eco', 60)];
  const sem2 = statsPeriode(s2, 'semaine', '2026-12-08', '2026-12-08');
  assert.equal(sem2.moyenneJourMin, 30, 'lundi 7 à 0, mardi 8 à 1 h');
  // une autre personne qui commence un autre jour a son propre point de départ
  const autre = statsPeriode([seg('2026-12-03', 'eco', 60)], 'semaine', '2026-12-04', '2026-12-04');
  assert.equal(autre.moyenneJourMin, 30);
  assert.deepEqual(autre.joursTravailles, { n: 1, sur: 2 });
  // période entièrement avant le premier jour
  const avant = statsPeriode(s, 'semaine', '2026-11-25', '2026-12-04');
  assert.equal(avant.moyenneJourMin, 0);
  assert.deepEqual(avant.joursTravailles, { n: 0, sur: 0 });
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
test('calendrier : dégradé du noir (0) au blanc (12 h), vert pile à 5 h', () => {
  assert.equal(couleurCalendrier(0), null);
  assert.deepEqual(PALIERS_CALENDRIER.map((p) => p.nom), ['noir', 'rouge', 'orange', 'jaune', 'vert', 'bleu clair', 'bleu foncé', 'violet clair', 'violet foncé', 'rose foncé', 'rose clair', 'blanc']);
  assert.equal(PALIERS_CALENDRIER.at(-1).min, 720);
  assert.equal(couleurCalendrier(720), 'rgb(255,255,255)');
  assert.notEqual(couleurCalendrier(550), couleurCalendrier(540), 'au-delà de 9 h ça continue');
  const vert = PALIERS_CALENDRIER.find((p) => p.nom === 'vert');
  assert.equal(vert.min, 300);
  assert.equal(couleurCalendrier(300), vert.couleur);
  assert.equal(couleurCalendrier(540), PALIERS_CALENDRIER.find((p) => p.nom === 'violet foncé').couleur);
  assert.equal(couleurCalendrier(800), PALIERS_CALENDRIER.at(-1).couleur);
  assert.notEqual(couleurCalendrier(270), couleurCalendrier(285), 'nuances intermédiaires');
  assert.match(couleurCalendrier(5), /^rgb\(/);
});

test('histogramme : détail par matière dans chaque bâton (jours et mois)', () => {
  const s = [seg('2026-11-23', 'eco', 120), seg('2026-11-23', 'maths', 30, 15), seg('2026-11-24', 'maths', 60)];
  const r = statsPeriode(s, 'semaine', '2026-11-25', '2026-11-25');
  assert.deepEqual(r.histogramme[0].parMatiere, { eco: 120, maths: 30 });
  assert.deepEqual(r.histogramme[2].parMatiere, {});
  const an = statsPeriode([seg('2026-10-05', 'eco', 60), seg('2026-10-06', 'maths', 30)], 'annee', '2026-11-28', '2026-11-28');
  assert.deepEqual(an.histogramme[1].parMatiere, { eco: 60, maths: 30 });
  const tout = statsTout([seg('2026-11-27', 'eco', 60)], '2026-11-28');
  assert.deepEqual(tout.histogramme[0].parMatiere, { eco: 60 });
});

test('statsPeriode : meilleure journée et jours travaillés', () => {
  const s = [seg('2026-11-23', 'eco', 120), seg('2026-11-23', 'maths', 30, 15), seg('2026-11-24', 'maths', 200), seg('2026-11-25', 'eco', 20)];
  const r = statsPeriode(s, 'semaine', '2026-11-25', '2026-11-25');
  assert.deepEqual(r.meilleurJour, { jour: '2026-11-24', min: 200 });
  assert.deepEqual(r.joursTravailles, { n: 2, sur: 3 }, '20 min ne compte pas (seuil 30 min), 3 jours écoulés');
  const vide = statsPeriode([], 'semaine', '2026-11-25', '2026-11-25');
  assert.equal(vide.meilleurJour, null);
  assert.deepEqual(vide.joursTravailles, { n: 0, sur: 3 });
  const t = statsTout(s, '2026-11-25');
  assert.deepEqual(t.meilleurJour, { jour: '2026-11-24', min: 200 });
  assert.deepEqual(t.joursTravailles, { n: 2, sur: 3 });
});

test('période jour : bornes, veille, et une barre par heure de 4 h à 4 h', () => {
  assert.deepEqual(bornesPeriode('jour', '2026-11-25'), { debut: '2026-11-25', fin: '2026-11-25' });
  assert.deepEqual(periodePrecedente('jour', '2026-11-25'), { debut: '2026-11-24', fin: '2026-11-24' });
  const s = [seg('2026-11-25', 'eco', 90, 10), seg('2026-11-24', 'eco', 200, 9), seg('2026-11-18', 'eco', 60, 9)];
  const r = statsPeriode(s, 'jour', '2026-11-25', '2026-11-26');
  assert.equal(r.histogramme.length, 24);
  assert.equal(r.histogramme[0].label, '4h');
  assert.equal(r.histogramme[6].label, '10h');
  assert.deepEqual(r.histogramme[6].parMatiere, { eco: 60 });
  assert.deepEqual(r.histogramme[7].parMatiere, { eco: 30 });
  assert.equal(r.histogramme[6].min, 60);
  assert.equal(r.totalMin, 90);
  assert.equal(r.comparaisonPct, 50, 'comparé au mercredi 18 (même jour la semaine d\'avant), pas à la veille');
});

test('période jour : changement d\'heure (25 h)', () => {
  assert.equal(statsPeriode([], 'jour', '2026-10-24', '2026-10-30').histogramme.length, 25);
});

test('statsCombat : minutes du jour, de la semaine et au total', async () => {
  const { statsCombat } = await import('../src/stats.js');
  const seg = (jour, m) => ({ jour, debut: 0, fin: m * 60e3, matiereId: 'x' });
  const r = statsCombat([seg('2026-12-10', 30), seg('2026-12-08', 60), seg('2026-12-01', 120)], '2026-12-10');
  assert.equal(r.jour, 30);
  assert.equal(r.semaine, 90);
  assert.equal(r.total, 210);
  assert.equal(r.j, '2026-12-10');
});
