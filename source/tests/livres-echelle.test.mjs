import test from 'node:test';
import assert from 'node:assert/strict';
import { construireLivres, etageres, epaissirSelonPlusRemplie, rangees, LARGEUR_ETAGERE, MARGE_ETAGERE, ESPACE_LIVRES, ESPACE_JOURS } from '../src/livres.js';

const H = 3600e3, J = (j, h, mat) => ({ jour: j, matiereId: mat, debut: Date.parse(j + 'T08:00:00Z'), fin: Date.parse(j + 'T08:00:00Z') + h * H });
const largeur = (ls) => { let x = MARGE_ETAGERE, p = null; for (const l of ls) { x += (p && l.jour !== p ? ESPACE_JOURS : 0) + l.epaisseur + ESPACE_LIVRES; p = l.jour; } return x + MARGE_ETAGERE; };

test('la semaine la plus remplie tient sur une seule planche et la remplit ; les autres sont à la même échelle', () => {
  const segs = [];
  for (const j of ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12']) { segs.push(J(j, 6, 'a'), J(j, 4, 'b')); }
  segs.push(J('2026-11-30', 5, 'a'), J('2026-12-01', 2, 'b'));
  const livres = construireLivres(segs);
  const semaines = etageres(livres, '2026-12-12').flatMap((g) => g.semaines);
  epaissirSelonPlusRemplie(semaines);
  const pleine = semaines.find((s) => s.debut === '2026-12-07'), autre = semaines.find((s) => s.debut === '2026-11-30');
  assert.equal(rangees(pleine.livres).length, 1);
  assert.ok(Math.abs(largeur(pleine.livres) - LARGEUR_ETAGERE) < 2, `largeur ${largeur(pleine.livres)}`);
  // même échelle : 5 h d'une semaine = 5 h de l'autre
  const e = (l) => l.epaisseur / l.minutes;
  assert.ok(Math.abs(e(autre.livres[0]) - e(pleine.livres[0])) < 1e-6);
  assert.ok(largeur(autre.livres) < LARGEUR_ETAGERE / 2);
});
