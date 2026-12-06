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
  const b = etapeBateau('Toulon', 'Ajaccio', [[43, 6], [42, 8]], 611);
  assert.equal(b.type, 'bateau');
  assert.equal(b.dureeMin, 611);
});

test('etatTrajet : position, étape en cours, reste, arrivée', () => {
  const t = {
    id: 't', debutMin: 0,
    etapes: [etapeMarche('A', 'B', [[45, 2], [46, 2]]), etapeBateau('B', 'C', [[46, 2], [46, 4]], 600), etapeMarche('C', 'D', [[46, 4], [46.1, 4]])],
  };
  const m1 = t.etapes[0].dureeMin;
  const debut = etatTrajet(t, 0);
  assert.equal(debut.etape, 0);
  assert.deepEqual(debut.pos, [45, 2]);
  const mi = etatTrajet(t, m1 / 2);
  assert.equal(mi.etape, 0);
  assert.ok(Math.abs(mi.pos[0] - 45.5) < 0.02);
  const mer = etatTrajet(t, m1 + 300);
  assert.equal(mer.etape, 1);
  assert.equal(mer.enMer, true);
  assert.ok(Math.abs(mer.pos[1] - 3) < 0.01, 'moitié de la traversée');
  const fin = etatTrajet(t, 1e7);
  assert.equal(fin.arrive, true);
  assert.deepEqual(fin.pos, [46.1, 4]);
  assert.equal(fin.minRestantes, 0);
  assert.equal(Math.round(fin.pct), 100);
  assert.ok(debut.minRestantes > 600);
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

test('voyage obligatoire : Blomet → Toulon, ferry, Cargèse, retour Ajaccio, ferry, place d\'Estienne-d\'Orves', () => {
  const v = VOYAGE_OBLIGATOIRE;
  assert.match(v.depart.adresse, /4 rue Barthélémy/);
  assert.match(v.cargese.adresse, /Route du Port, 20130 Cargèse/);
  assert.equal(v.etapes[1].dureeMin, 611);
  assert.equal(v.etapes[5].dureeMin, 780);
  assert.match(v.arrivee.nom, /Estienne-d'Orves/);
});

import { couper } from '../src/voyage.js';
test('couper un tracé à une distance donnée', () => {
  const pts = [[45, 2], [46, 2], [47, 2]];
  const [fait, reste] = couper(pts, longueurKm(pts) / 4);
  assert.equal(fait.length, 2);
  assert.ok(Math.abs(fait[1][0] - 45.5) < 0.02);
  assert.deepEqual(reste[0], fait.at(-1));
  assert.deepEqual(reste.at(-1), [47, 2]);
});

import { etapeSejour, mettreANiveauObligatoire } from '../src/voyage.js';
test('séjour de 5 h à Cargèse : le personnage reste sur place', () => {
  assert.deepEqual(VOYAGE_OBLIGATOIRE.etapes.map((e) => e.type), ['marche', 'bateau', 'marche', 'sejour', 'marche', 'bateau', 'marche']);
  assert.equal(VOYAGE_OBLIGATOIRE.etapes[3].dureeMin, 300);
  const s = etapeSejour('Cargèse', [42.1322, 8.5963], 300);
  assert.equal(s.km, 0);
  const t = { id: 't', debutMin: 0, etapes: [etapeMarche('A', 'Cargèse', [[42, 8.6], [42.1322, 8.5963]]), s, etapeMarche('Cargèse', 'B', [[42.1322, 8.5963], [42, 8.6]])] };
  const m = t.etapes[0].dureeMin;
  const pendant = etatTrajet(t, m + 150);
  assert.equal(pendant.etape, 1);
  assert.equal(pendant.immobile, true);
  assert.deepEqual(pendant.pos, [42.1322, 8.5963]);
  assert.equal(etatTrajet(t, m + 301).etape, 2);
});

test('mise à niveau du trajet déjà enregistré : on insère le séjour sans recalculer', () => {
  const pts = [[48.8, 2.3], [43.1, 5.9]];
  const ancien = { id: 'cargese-marseille-v1', debutMin: 0, approx: false, etapes: [
    etapeMarche('ENC Blomet', 'Toulon', pts), etapeBateau('Toulon', 'Ajaccio', pts, 611), etapeMarche('Ajaccio', 'Cargèse', pts),
    etapeMarche('Cargèse', 'Ajaccio', pts), etapeBateau('Ajaccio', 'Marseille', pts, 780), etapeMarche('Marseille', 'X', pts)] };
  const n = mettreANiveauObligatoire(ancien);
  assert.equal(n.id, VOYAGE_OBLIGATOIRE.id);
  assert.deepEqual(n.etapes.map((e) => e.type), ['marche', 'bateau', 'marche', 'sejour', 'marche', 'bateau', 'marche']);
  assert.equal(n.etapes[2].poly, ancien.etapes[2].poly);
  assert.equal(mettreANiveauObligatoire(n), n);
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
  const t = { id: 't', debutMin: 0, etapes: [etapeMarche('A', 'B', [[45, 2], [46, 2]]), etapeBateau('B', 'C', [[46, 2], [46, 4]], 600)] };
  const m1 = t.etapes[0].dureeMin;
  const r = minutesAuPoint(t, [45.5, 2.01]);
  assert.equal(r.etape, 0);
  assert.ok(Math.abs(r.minutes - m1 / 2) < 5, String(r.minutes));
  assert.ok(r.distKm < 1);
  const mer = minutesAuPoint(t, [46.02, 3]);
  assert.equal(mer.etape, 1);
  assert.ok(Math.abs(mer.minutes - (m1 + 300)) < 10, String(mer.minutes));
});

import { densifier } from '../src/voyage.js';
test('densifier : même tracé, points tous les 2 km au plus', () => {
  const d = densifier([[45, 2], [46, 2]]);
  assert.deepEqual(d[0], [45, 2]);
  assert.deepEqual(d.at(-1), [46, 2]);
  assert.ok(d.length >= 56);
  assert.ok(Math.abs(longueurKm(d) - longueurKm([[45, 2], [46, 2]])) < 1e-6);
});
