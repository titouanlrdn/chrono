// Boutique : pièces gagnées en voyageant, catalogue des cosmétiques, achats et équipement.
import { etatTrajet } from './voyage.js';

export const PIECES_PAR_HEURE = 10;

const fin = (t) => t.debutMin + t.etapes.reduce((s, e) => s + e.dureeMin, 0);

/**
 * Pièces gagnées : on les touche seulement en arrivant à une destination choisie (pas en changeant de destination).
 * Elles comptent tout le temps passé depuis l'arrivée précédente, détours compris.
 */
export function piecesVoyage(voyages, totalMin) {
  let derniere = 0;
  for (const t of voyages?.trajets || []) {
    if (t.interrompu) continue;
    const f = fin(t);
    if (f <= totalMin + 1e-9 && etatTrajet(t, totalMin).arrive) derniere = Math.max(derniere, f);
  }
  const p = (m) => Math.floor((m / 60) * PIECES_PAR_HEURE);
  return { gagnees: p(derniere), enAttente: Math.max(0, p(totalMin) - p(derniere)) };
}

export function solde(boutique, gagnees) {
  return gagnees - (boutique?.achats || []).reduce((s, a) => s + a.prix, 0);
}
export const possede = (boutique, id) => (boutique?.achats || []).some((a) => a.id === id);

/** Achat : renvoie la nouvelle boutique (l'objet est porté tout de suite) ou une erreur. */
export function acheter(boutique, id, gagnees) {
  const item = ITEMS[id];
  if (!item) return { erreur: 'Objet inconnu.' };
  if (possede(boutique, id)) return { erreur: 'Tu l\'as déjà.' };
  if (solde(boutique, gagnees) < item.prix) return { erreur: 'Pas assez de pièces.' };
  const b = { achats: [...(boutique?.achats || []), { id, prix: item.prix, t: Date.now() }], porte: { ...(boutique?.porte || {}) } };
  return { boutique: porter(b, id) };
}

export function porter(boutique, id) {
  const item = ITEMS[id];
  return { ...boutique, porte: { ...(boutique?.porte || {}), [item.emplacement]: id } };
}
export function retirer(boutique, id) {
  const item = ITEMS[id];
  const porte = { ...(boutique?.porte || {}) };
  if (porte[item.emplacement] === id) delete porte[item.emplacement];
  return { ...boutique, porte };
}
export const porte = (boutique) => Object.values(boutique?.porte || {}).filter((id) => ITEMS[id]);

// ——— Catalogue (prix modifiables ici) ———
export const NIVEAUX = { commun: 'Commun', rare: 'Rare', epique: 'Épique', legendaire: 'Légendaire', mythique: 'Mythique' };
export const FAMILLES = [
  ['tete', 'Chapeaux'], ['visage', 'Lunettes'], ['cou', 'Cou'], ['dos', 'Dos'], ['jambes', 'Jambes'], ['pieds', 'Pieds'],
  ['physique', 'Silhouette'], ['corps', 'Visage et corps'], ['compagnon', 'Compagnons'], ['traineePied', 'Traînées à pied'],
  ['pose', 'Poses au repos'], ['train', 'Décors de train'], ['traineeTrain', 'Traînées de train'],
  ['avion', 'Décors d\'avion'], ['traineeAvion', 'Traînées d\'avion'], ['bateau', 'Décors de bateau'],
];
const I = (id, nom, famille, niveau, prix, emplacement = famille) => ({ id, nom, famille, niveau, prix, emplacement });
export const CATALOGUE = [
  I('casquette', 'Casquette', 'tete', 'commun', 80), I('bandana', 'Bandana', 'tete', 'commun', 60), I('bonnet', 'Bonnet', 'tete', 'commun', 110),
  I('paille', 'Chapeau de paille', 'tete', 'rare', 250), I('beret', 'Béret', 'tete', 'rare', 280), I('hautforme', 'Haut-de-forme', 'tete', 'epique', 800),
  I('fleurs', 'Couronne de fleurs', 'tete', 'epique', 900), I('couronne', 'Couronne dorée', 'tete', 'legendaire', 4000), I('aureole', 'Auréole', 'tete', 'mythique', 6000),
  I('lunettes', 'Lunettes rondes', 'visage', 'commun', 100), I('soleil', 'Lunettes de soleil', 'visage', 'epique', 700),
  I('noeud', 'Nœud papillon', 'cou', 'commun', 90), I('echarpe', 'Écharpe', 'cou', 'commun', 120),
  I('sac', 'Sac à dos', 'dos', 'rare', 350), I('cape', 'Cape', 'dos', 'epique', 1000), I('ailes', 'Ailes', 'dos', 'legendaire', 3500),
  I('short', 'Short', 'jambes', 'rare', 300), I('jean', 'Jean', 'jambes', 'rare', 380), I('baskets', 'Baskets', 'pieds', 'rare', 420),
  I('muscle', 'Musclé', 'physique', 'epique', 1500), I('colosse', 'Colosse', 'physique', 'legendaire', 4500),
  I('yeux', 'Yeux', 'corps', 'commun', 40, 'yeux'), I('sourire', 'Sourire', 'corps', 'commun', 60, 'bouche'), I('sourcils', 'Sourcils', 'corps', 'commun', 90, 'sourcils'),
  I('joues', 'Joues roses', 'corps', 'rare', 250, 'joues'), I('nez', 'Nez', 'corps', 'rare', 300, 'nez'), I('oreilles', 'Oreilles', 'corps', 'rare', 350, 'oreilles'),
  I('cheveux', 'Cheveux courts', 'corps', 'epique', 800, 'cheveux'), I('boucles', 'Cheveux bouclés', 'corps', 'epique', 1000, 'cheveux'),
  I('mains', 'Mains à doigts', 'corps', 'epique', 1200, 'mains'), I('clin', 'Yeux qui clignent', 'corps', 'legendaire', 2500, 'yeux'),
  I('barbe', 'Barbe', 'corps', 'legendaire', 3000, 'barbe'), I('expressif', 'Visage expressif', 'corps', 'mythique', 8000, 'bouche'),
  I('chat', 'Chat', 'compagnon', 'epique', 1200), I('chien', 'Chien', 'compagnon', 'epique', 1400), I('renard', 'Renard', 'compagnon', 'legendaire', 2500),
  I('perroquet', 'Perroquet sur l\'épaule', 'compagnon', 'legendaire', 2800), I('dragon', 'Petit dragon', 'compagnon', 'mythique', 9000),
  I('empreintes', 'Empreintes', 'traineePied', 'commun', 100), I('poussiere', 'Poussière', 'traineePied', 'rare', 300), I('petales', 'Pétales', 'traineePied', 'epique', 900),
  I('etincelles', 'Étincelles', 'traineePied', 'legendaire', 3000), I('arcenciel', 'Arc-en-ciel', 'traineePied', 'mythique', 7500),
  I('assis', 'Assis par terre', 'pose', 'commun', 80), I('livre', 'Lit un livre', 'pose', 'rare', 300), I('fauteuil', 'Fauteuil', 'pose', 'epique', 900),
  I('hamac', 'Hamac sous les palmiers', 'pose', 'epique', 1300), I('transat', 'Transat et parasol', 'pose', 'legendaire', 2500),
  I('feu', 'Feu de camp et guitare', 'pose', 'legendaire', 3200), I('nuage', 'Sieste dans un nuage', 'pose', 'mythique', 6000),
  I('train-rayures', 'Rayures', 'train', 'commun', 150), I('train-flammes', 'Flammes', 'train', 'rare', 450), I('train-tricolore', 'Tricolore', 'train', 'epique', 1200),
  I('train-nuit', 'Nuit étoilée', 'train', 'legendaire', 3000), I('train-orient', 'Orient-Express doré', 'train', 'mythique', 7000),
  I('vapeur', 'Vapeur', 'traineeTrain', 'rare', 250), I('rails', 'Étincelles des rails', 'traineeTrain', 'epique', 1200), I('comete', 'Comète', 'traineeTrain', 'legendaire', 4000),
  I('avion-damier', 'Damier', 'avion', 'commun', 150), I('avion-eclair', 'Éclair', 'avion', 'rare', 450), I('avion-requin', 'Requin', 'avion', 'epique', 1300),
  I('avion-constellation', 'Constellation', 'avion', 'legendaire', 3200), I('avion-or', 'Jet doré', 'avion', 'mythique', 7500),
  I('blanche', 'Traînée blanche', 'traineeAvion', 'commun', 200), I('tricolore', 'Fumée tricolore', 'traineeAvion', 'epique', 1000), I('etoiles', 'Étoiles filantes', 'traineeAvion', 'mythique', 6500),
  I('bateau-rayee', 'Voile rayée', 'bateau', 'commun', 150), I('bateau-pirate', 'Voile de pirate', 'bateau', 'rare', 500), I('bateau-bois', 'Coque en bois verni', 'bateau', 'epique', 1100),
  I('bateau-arcenciel', 'Voile arc-en-ciel', 'bateau', 'legendaire', 3000), I('bateau-galion', 'Galion doré', 'bateau', 'mythique', 7000),
];
export const ITEMS = Object.fromEntries(CATALOGUE.map((x) => [x.id, x]));
