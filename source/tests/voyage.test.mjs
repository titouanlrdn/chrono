import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encoder, decoder, distanceKm, longueurKm, simplifier, etapeMarche, etapeBateau, etatTrajet, minutesTravaillees, trajetActif, debutProchainTrajet, VITESSE_KMH, VOYAGE_OBLIGATOIRE } from '../src/voyage.js';

test('polyline : encodage puis décodage redonne les points (5 décimales)', () => {
  const pts = [[48.84512, 2.30921], [43.11951, 5.93351], [41.92331, 8.73981]];
  assert.deepEqual(decoder(encoder(pts)), pts);
  assert.deepEqual(decoder(''), []);
});

test('distances : Paris – Toulon à vol d\'oiseau ≈ 700 km', () => {
  const d = distanceKm([48.8451, 2.3092], [43.1195, 5.9335]);
  assert.ok(d > 680 && d < 720, String(d));
  assert.equal(longueurKm([[0, 0]]), 0);
});

test('simplifier garde les extrémités et retire les points alignés', () => {
  const pts = [[45, 2], [45, 2.001], [45, 2.002], [45, 2.003], [45.5, 2.003]];
  const s = simplifier(pts, 0.05);
  assert.deepEqual(s[0], pts[0]);
  assert.deepEqual(s.at(-1), pts.at(-1));
  assert.ok(s.length < pts.length);
});

test('marche à 5 km/h, bateau à durée fixe', () => {
  assert.equal(VITESSE_KMH, 5);
  const m = etapeMarche('A', 'B', [[45, 2], [46, 2]]);
  assert.equal(Math.round(m.km), 111);
  assert.equal(Math.round(m.dureeMin), Math.round((m.km / 5) * 60));
  const b = etapeBateau('Toulon', 'Ajaccio', [[43, 6], [42, 8]]);
  assert.equal(b.type, 'bateau');
  assert.equal(Math.round(b.dureeMin), Math.round((b.km / 25) * 60), 'bateau à 25 km/h');
});

test('etatTrajet : position, étape en cours, reste, arrivée', () => {
  const t = {
    id: 't', debutMin: 0,
    etapes: [etapeMarche('A', 'B', [[45, 2], [46, 2]]), etapeBateau('B', 'C', [[46, 2], [46, 4]]), etapeMarche('C', 'D', [[46, 4], [46.1, 4]])],
  };
  const m1 = t.etapes[0].dureeMin;
  const debut = etatTrajet(t, 0);
  assert.equal(debut.etape, 0);
  assert.deepEqual(debut.pos, [45, 2]);
  const mi = etatTrajet(t, m1 / 2);
  assert.equal(mi.etape, 0);
  assert.ok(Math.abs(mi.pos[0] - 45.5) < 0.02);
  const mer = etatTrajet(t, m1 + t.etapes[1].dureeMin / 2);
  assert.equal(mer.etape, 1);
  assert.equal(mer.enMer, true);
  assert.ok(Math.abs(mer.pos[1] - 3) < 0.01, 'moitié de la traversée');
  const fin = etatTrajet(t, 1e7);
  assert.equal(fin.arrive, true);
  assert.deepEqual(fin.pos, [46.1, 4]);
  assert.equal(fin.minRestantes, 0);
  assert.equal(Math.round(fin.pct), 100);
  assert.ok(debut.minRestantes > t.etapes[1].dureeMin);
});

test('etatTrajet : un trajet qui commence après des heures déjà faites', () => {
  const t = { id: 't', debutMin: 1000, etapes: [etapeMarche('A', 'B', [[45, 2], [46, 2]])] };
  assert.deepEqual(etatTrajet(t, 500).pos, [45, 2]);
  assert.equal(etatTrajet(t, 1000).minFaites, 0);
});

test('minutes travaillées : somme de tous les segments', () => {
  assert.equal(minutesTravaillees([{ debut: 0, fin: 60e3 * 30 }, { debut: 0, fin: 60e3 * 90 }]), 120);
  assert.equal(minutesTravaillees([]), 0);
});

test('trajet actif et suivant : le suivant part de la fin du précédent', () => {
  const t1 = { id: 'a', debutMin: 0, etapes: [etapeMarche('A', 'B', [[45, 2], [46, 2]])] };
  assert.equal(trajetActif({ trajets: [t1] }).id, 'a');
  assert.equal(trajetActif(null), null);
  assert.equal(Math.round(debutProchainTrajet({ trajets: [t1] })), Math.round(t1.etapes[0].dureeMin));
});

test('voyage obligatoire : Blomet → Toulon à pied, bateau à 25 km/h, Ajaccio → Cargèse', () => {
  const v = VOYAGE_OBLIGATOIRE;
  assert.match(v.depart.adresse, /4 rue Barthélémy/);
  assert.match(v.arrivee.adresse, /Route du Port, 20130 Cargèse/);
  const b = etapeBateau('Toulon', 'Ajaccio', v.mer);
  assert.ok(b.dureeMin > 600 && b.dureeMin < 780, String(b.dureeMin));
});

test('minutes travaillées : somme de tous les segments', () => {
  assert.equal(minutesTravaillees([{ debut: 0, fin: 60e3 * 30 }, { debut: 0, fin: 60e3 * 90 }]), 120);
  assert.equal(minutesTravaillees([]), 0);
});

test('trajet actif et suivant : le suivant part de la fin du précédent', () => {
  const t1 = { id: 'a', debutMin: 0, etapes: [etapeMarche('A', 'B', [[45, 2], [46, 2]])] };
  assert.equal(trajetActif({ trajets: [t1] }).id, 'a');
  assert.equal(trajetActif(null), null);
  assert.equal(Math.round(debutProchainTrajet({ trajets: [t1] })), Math.round(t1.etapes[0].dureeMin));
});

test('couper un tracé à une distance donnée', () => {
  const pts = [[45, 2], [46, 2], [47, 2]];
  const [fait, reste] = couper(pts, longueurKm(pts) / 4);
  assert.equal(fait.length, 2);
  assert.ok(Math.abs(fait[1][0] - 45.5) < 0.02);
  assert.deepEqual(reste[0], fait.at(-1));
  assert.deepEqual(reste.at(-1), [47, 2]);
});

import { mettreANiveauObligatoire, tronquer, couper } from '../src/voyage.js';
test('mise à niveau : on retire séjour et retour par Marseille, bateau recalculé à 25 km/h', () => {
  const pts = [[48.8, 2.3], [43.1, 5.9]];
  const ancien = { id: 'cargese-marseille-v2', debutMin: 0, approx: false, etapes: [
    etapeMarche('ENC Blomet', 'Toulon', pts), { ...etapeBateau('Toulon', 'Ajaccio', [[43, 6], [42, 8]]), dureeMin: 611 }, etapeMarche('Ajaccio', 'Cargèse', pts),
    { type: 'sejour', de: 'Cargèse', a: 'Cargèse', poly: encoder([[42, 8]]), km: 0, dureeMin: 300 },
    etapeMarche('Cargèse', 'Ajaccio', pts), etapeBateau('Ajaccio', 'Marseille', pts), etapeMarche('Marseille', 'X', pts)] };
  const n = mettreANiveauObligatoire(ancien);
  assert.equal(n.id, VOYAGE_OBLIGATOIRE.id);
  assert.deepEqual(n.etapes.map((e) => e.type), ['marche', 'bateau', 'marche']);
  assert.equal(n.etapes[0].poly, ancien.etapes[0].poly);
  assert.equal(Math.round(n.etapes[1].dureeMin), Math.round((n.etapes[1].km / 25) * 60));
  assert.equal(mettreANiveauObligatoire(n), n);
});

test('changer de destination : le trajet s\'arrête là où est le personnage', () => {
  const t = { id: 't', debutMin: 100, etapes: [etapeMarche('A', 'B', [[45, 2], [46, 2]]), etapeMarche('B', 'C', [[46, 2], [47, 2]])] };
  const m1 = t.etapes[0].dureeMin;
  const cut = tronquer(t, 100 + m1 * 1.5);
  assert.equal(cut.etapes.length, 2);
  assert.ok(Math.abs(cut.etapes[1].dureeMin - t.etapes[1].dureeMin / 2) < 1e-6);
  assert.ok(Math.abs(debutProchainTrajet({ trajets: [cut] }) - (100 + m1 * 1.5)) < 1e-6, 'le suivant part de maintenant');
  const fin = etatTrajet(cut, 1e9);
  const ici = etatTrajet(t, 100 + m1 * 1.5);
  assert.ok(Math.abs(fin.pos[0] - ici.pos[0]) < 1e-4);
  assert.equal(tronquer(t, 0).etapes[0].km, 0, 'pas encore parti');
});

import { minutesDepuis, bornesEtape } from '../src/voyage.js';
test('minutes travaillées sur les dernières 24 h (blocs coupés à la limite)', () => {
  const h = 3600e3, now = 100 * h;
  const segs = [{ debut: now - 30 * h, fin: now - 22 * h }, { debut: now - 3 * h, fin: now - 1 * h }];
  assert.equal(minutesDepuis(segs, now - 24 * h, now), 4 * 60);
});

test('bornes d\'une étape entre deux états : km de début et de fin sur cette étape', () => {
  const t = { id: 't', debutMin: 0, etapes: [etapeMarche('A', 'B', [[45, 2], [46, 2]]), etapeMarche('B', 'C', [[46, 2], [47, 2]])] };
  const m = t.etapes[0].dureeMin;
  const a = etatTrajet(t, m * 0.5), b = etatTrajet(t, m * 1.5);
  const k = t.etapes[0].km;
  assert.equal(Math.round(bornesEtape(t, 0, a)), Math.round(k / 2));
  assert.equal(Math.round(bornesEtape(t, 0, b)), Math.round(k));
  assert.equal(Math.round(bornesEtape(t, 1, a)), 0);
  assert.equal(Math.round(bornesEtape(t, 1, b)), Math.round(t.etapes[1].km / 2));
});

import { minutesAuPoint } from '../src/voyage.js';
test('toucher le chemin : minutes de travail depuis le début du trajet jusqu\'à ce point', () => {
  const t = { id: 't', debutMin: 0, etapes: [etapeMarche('A', 'B', [[45, 2], [46, 2]]), etapeBateau('B', 'C', [[46, 2], [46, 4]])] };
  const m1 = t.etapes[0].dureeMin;
  const r = minutesAuPoint(t, [45.5, 2.01]);
  assert.equal(r.etape, 0);
  assert.ok(Math.abs(r.minutes - m1 / 2) < 5, String(r.minutes));
  assert.ok(r.distKm < 1);
  const mer = minutesAuPoint(t, [46.02, 3]);
  assert.equal(mer.etape, 1);
  assert.ok(Math.abs(mer.minutes - (m1 + t.etapes[1].dureeMin / 2)) < 10, String(mer.minutes));
});

import { densifier } from '../src/voyage.js';
test('densifier : même tracé, points tous les 2 km au plus', () => {
  const d = densifier([[45, 2], [46, 2]]);
  assert.deepEqual(d[0], [45, 2]);
  assert.deepEqual(d.at(-1), [46, 2]);
  assert.ok(d.length >= 56);
  assert.ok(Math.abs(longueurKm(d) - longueurKm([[45, 2], [46, 2]])) < 1e-6);
});

import { kmParType } from '../src/voyage.js';
test('compteur total : km à pied et en bateau, tous trajets confondus', () => {
  const t1 = { id: 'a', debutMin: 0, etapes: [etapeMarche('A', 'B', [[45, 2], [46, 2]]), etapeBateau('B', 'C', [[46, 2], [46, 4]])] };
  const fin1 = t1.etapes.reduce((s, e) => s + e.dureeMin, 0);
  const t2 = { id: 'b', debutMin: fin1, etapes: [etapeMarche('C', 'D', [[46, 4], [47, 4]])] };
  const r = kmParType({ trajets: [t1, t2] }, fin1 + t2.etapes[0].dureeMin / 2);
  assert.equal(Math.round(r.pied), Math.round(t1.etapes[0].km + t2.etapes[0].km / 2));
  assert.equal(Math.round(r.bateau), Math.round(t1.etapes[1].km));
  assert.deepEqual(kmParType(null, 100), { pied: 0, bateau: 0, avion: 0, train: 0 });
});

import { etapeAvion, arcGrandCercle, VITESSE_AVION_KMH } from '../src/voyage.js';
test('avion : 800 km/h sur l\'arc de grand cercle', () => {
  assert.equal(VITESSE_AVION_KMH, 800);
  const arc = arcGrandCercle([49.009, 2.548], [40.641, -73.778]);
  assert.ok(arc.length > 50);
  const a = etapeAvion('Paris-CDG', 'New York-JFK', arc);
  assert.equal(a.type, 'avion');
  assert.ok(a.km > 5750 && a.km < 5900, String(a.km));
  assert.ok(Math.abs(a.dureeMin - (a.km / 800) * 60) < 1e-6);
  // l'arc passe au nord (vers l'Irlande / Terre-Neuve), pas en ligne droite sur la carte
  assert.ok(Math.max(...arc.map((p) => p[0])) > 51);
  const t = { id: 't', debutMin: 0, etapes: [a] };
  assert.equal(etatTrajet(t, a.dureeMin / 2).enVol, true);
  const k = kmParType({ trajets: [t] }, a.dureeMin);
  assert.ok(Math.abs(k.avion - a.km) < 1e-6);
});

import { etapeTrain, VITESSE_TRAIN_KMH } from '../src/voyage.js';
test('train : 200 km/h, compté à part', () => {
  assert.equal(VITESSE_TRAIN_KMH, 200);
  const tr = etapeTrain('Paris', 'Lyon', [[48.84, 2.37], [45.76, 4.86]]);
  assert.equal(tr.type, 'train');
  assert.ok(Math.abs(tr.dureeMin - (tr.km / 200) * 60) < 1e-6);
  const t = { id: 't', debutMin: 0, etapes: [tr] };
  assert.equal(etatTrajet(t, tr.dureeMin / 2).enTrain, true);
  assert.ok(Math.abs(kmParType({ trajets: [t] }, 1e9).train - tr.km) < 1e-6);
});

test('toursTerre : distance rapportée à la circonférence équatoriale', async () => {
  const { toursTerre } = await import('../src/voyage.js');
  assert.equal(toursTerre(40075.017), 1);
  assert.equal(toursTerre(0), 0);
  assert.ok(Math.abs(toursTerre(1000) - 0.0249532) < 1e-6);
});

test('morceauxCarte : tout ramené sur la carte principale, coupé à l’antiméridien', async () => {
  const { morceauxCarte, posCarte } = await import('../src/voyage.js');
  assert.deepEqual(posCarte([35, -220]), [35, 140]);
  assert.deepEqual(posCarte([48, -358]), [48, 2]);
  assert.deepEqual(morceauxCarte([[48, 2], [48, 3]]), [[[48, 2], [48, 3]]]);
  // Los Angeles → Tokyo vers l'ouest, longitudes continues (-118 → -220)
  const m = morceauxCarte([[34, -118], [36, -170], [36, -190], [35, -220]]);
  assert.equal(m.length, 2);
  assert.deepEqual(m[0].at(-1), [36, -180]);
  assert.deepEqual(m[1][0], [36, 180]);
  assert.deepEqual(m[1].at(-1), [35, 140]);
  // déjà normalisé mais traversant (179 → -179)
  const n = morceauxCarte([[0, 179], [0, -179]]);
  assert.equal(n.length, 2);
  assert.deepEqual(n[0], [[0, 179], [0, 180]]);
  assert.deepEqual(n[1], [[0, -180], [0, -179]]);
  assert.ok(morceauxCarte([[0, 10]]).length === 1);
});
