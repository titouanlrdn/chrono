// Parcours tout prêts, proposés directement dans l'appli (mêmes données que les codes d'itinéraire).
import rues from '../parcours/rues-versailles.json';
import diagonale from '../parcours/diagonale-des-fous.json';
import marathon from '../parcours/marathon-paris.json';
import tour from '../parcours/tour-paris.json';

const avec = (p, description) => ({ ...p, pied: !!p.pied || !!p.defi, boucle: !!p.boucle, description });

export const PARCOURS_TOUT_PRETS = [
  avec(rues, 'Toutes les rues de la ville et les allées du parc, environ 270 km'),
  avec(tour, 'La boucle des boulevards des Maréchaux, environ 33 km'),
  avec(marathon, 'Des Champs-Élysées à l’avenue Foch, environ 42 km'),
  avec(diagonale, 'La traversée de La Réunion par Cilaos et Mafate, environ 165 km'),
];
