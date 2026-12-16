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
  const bonus = Object.values(boutique?.recus || {}).reduce((s, r) => s + (r.pieces || 0), 0);
  return gagnees + bonus - (boutique?.achats || []).reduce((s, a) => s + a.prix, 0);
}
export const possede = (boutique, id) => (boutique?.achats || []).some((a) => a.id === id);

/** Achat : renvoie la nouvelle boutique (l'objet est porté tout de suite) ou une erreur. */
export function acheter(boutique, id, gagnees) {
  const item = ITEMS[id];
  if (!item) return { erreur: 'Objet inconnu.' };
  if (possede(boutique, id)) return { erreur: 'Tu l\'as déjà.' };
  if (item.niveau === 'ultra') return { erreur: 'Celui-là se gagne avec un succès.' };
  if (solde(boutique, gagnees) < item.prix) return { erreur: 'Pas assez de pièces.' };
  // on garde tout le reste (récompenses de succès récupérées, etc.)
  const b = { ...boutique, achats: [...(boutique?.achats || []), { id, prix: item.prix, t: Date.now() }], porte: { ...(boutique?.porte || {}) } };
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
export const NIVEAUX = { commun: 'Commun', rare: 'Rare', epique: 'Épique', legendaire: 'Légendaire', mythique: 'Mythique', ultra: 'Ultra-rare' };
export const FAMILLES = [
  ['ultra', 'Ultra-rares · seulement avec les succès'],
  ['tete', 'Chapeaux'], ['visage', 'Lunettes'], ['cou', 'Cou'], ['dos', 'Dos'], ['jambes', 'Jambes et robes'], ['pieds', 'Pieds'],
  ['haut', 'Hauts'], ['main', 'Dans la main'], ['physique', 'Silhouette'], ['corps', 'Visage et corps'], ['compagnon', 'Compagnons'], ['traineePied', 'Traînées à pied'],
  ['pose', 'Poses au repos'], ['train', 'Train ou voiture'], ['traineeTrain', 'Traînées de train'],
  ['avion', 'Avion, balai, fusée…'], ['traineeAvion', 'Traînées d\'avion'], ['bateau', 'Bateaux'],
];
const I = (id, nom, famille, niveau, prix, emplacement = famille) => ({ id, nom, famille, niveau, prix, emplacement });
export const CATALOGUE = [
  I('casquette', 'Casquette', 'tete', 'commun', 8), I('bandana', 'Bandana', 'tete', 'commun', 6), I('bonnet', 'Bonnet', 'tete', 'commun', 11),
  I('paille', 'Chapeau de paille', 'tete', 'rare', 25), I('voile', 'Voile', 'tete', 'rare', 30), I('beret', 'Béret', 'tete', 'rare', 28), I('hautforme', 'Haut-de-forme', 'tete', 'epique', 80),
  I('fleurs', 'Couronne de fleurs', 'tete', 'epique', 90), I('couronne', 'Couronne dorée', 'tete', 'legendaire', 400), I('aureole', 'Auréole', 'tete', 'mythique', 600),
  I('cowboy', 'Chapeau de cowboy', 'tete', 'rare', 40), I('viking', 'Casque viking', 'tete', 'epique', 110), I('sorcier', 'Chapeau de sorcier', 'tete', 'epique', 120),
  I('mortier', 'Mortier de diplômé', 'tete', 'legendaire', 300), I('gateau', 'Gâteau d\'anniversaire', 'tete', 'epique', 95),
  I('lunettes', 'Lunettes rondes', 'visage', 'commun', 10), I('star', 'Lunettes de star', 'visage', 'epique', 100), I('soleil', 'Lunettes de soleil', 'visage', 'epique', 70),
  I('noeud', 'Nœud papillon', 'cou', 'commun', 9), I('collier', 'Collier de perles', 'cou', 'rare', 40), I('echarpe-fr', 'Écharpe tricolore', 'cou', 'rare', 35), I('chaine', 'Chaîne en or', 'cou', 'legendaire', 300), I('echarpe', 'Écharpe', 'cou', 'commun', 12),
  I('sac', 'Sac à dos', 'dos', 'rare', 35), I('cape', 'Cape', 'dos', 'epique', 100), I('cape-fr', 'Cape tricolore', 'dos', 'epique', 120), I('ailes', 'Ailes', 'dos', 'legendaire', 350),
  I('mariniere', 'Marinière', 'haut', 'rare', 40), I('maillot', 'Maillot des Bleus', 'haut', 'epique', 110), I('smoking', 'Smoking', 'haut', 'legendaire', 250),
  I('baguette', 'Baguette sous le bras', 'main', 'commun', 20), I('montre', 'Montre en or', 'main', 'epique', 140), I('liasse', 'Liasse de billets', 'main', 'legendaire', 280),
  I('short', 'Short', 'jambes', 'rare', 30), I('jean', 'Jean', 'jambes', 'rare', 38), I('jupe', 'Jupe', 'jambes', 'rare', 30), I('robe', 'Robe', 'jambes', 'epique', 110), I('baskets', 'Baskets', 'pieds', 'rare', 42),
  I('muscle', 'Musclé', 'physique', 'epique', 150), I('colosse', 'Colosse', 'physique', 'legendaire', 450),
  I('yeux', 'Yeux', 'corps', 'commun', 4, 'yeux'), I('sourire', 'Sourire', 'corps', 'commun', 6, 'bouche'), I('sourcils', 'Sourcils', 'corps', 'commun', 9, 'sourcils'),
  I('joues', 'Joues roses', 'corps', 'rare', 25, 'joues'), I('nez', 'Nez', 'corps', 'rare', 30, 'nez'), I('oreilles', 'Oreilles', 'corps', 'rare', 35, 'oreilles'),
  I('cheveux', 'Cheveux courts', 'corps', 'epique', 80, 'cheveux'), I('boucles', 'Cheveux bouclés', 'corps', 'epique', 100, 'cheveux'),
  I('cils', 'Cils', 'corps', 'commun', 6, 'cils'), I('moustache', 'Moustache à la française', 'corps', 'commun', 15, 'moustache'), I('barrette', 'Nœud dans les cheveux', 'corps', 'commun', 12, 'barrette'),
  I('levres', 'Rouge à lèvres', 'corps', 'rare', 30, 'levres'), I('bijoux', 'Boucles d\'oreilles', 'corps', 'rare', 35, 'bijoux'),
  I('longs', 'Cheveux longs', 'corps', 'epique', 80, 'cheveux'), I('queue', 'Queue de cheval', 'corps', 'epique', 85, 'cheveux'),
  I('chignon', 'Chignon', 'corps', 'epique', 85, 'cheveux'), I('longsboucles', 'Cheveux longs bouclés', 'corps', 'epique', 100, 'cheveux'), I('nattes', 'Nattes', 'corps', 'epique', 95, 'cheveux'),
  I('rideau', 'Frange rideau, mi-longs', 'corps', 'epique', 90, 'cheveux'), I('ondules', 'Cheveux longs ondulés', 'corps', 'epique', 100, 'cheveux'), I('tresse', 'Tresse sur l\'épaule', 'corps', 'epique', 120, 'cheveux'),
  I('mains', 'Mains à doigts', 'corps', 'epique', 120, 'mains'), I('clin', 'Yeux qui clignent', 'corps', 'legendaire', 250, 'yeux'),
  I('barbe', 'Barbe', 'corps', 'legendaire', 300, 'barbe'), I('expressif', 'Visage expressif', 'corps', 'mythique', 800, 'bouche'),
  I('chat', 'Chat', 'compagnon', 'epique', 120), I('chien', 'Chien', 'compagnon', 'epique', 140), I('renard', 'Renard', 'compagnon', 'legendaire', 250), I('coq', 'Coq gaulois', 'compagnon', 'legendaire', 260),
  I('perroquet', 'Perroquet sur l\'épaule', 'compagnon', 'legendaire', 280), I('dragon', 'Petit dragon', 'compagnon', 'mythique', 900),
  I('empreintes', 'Empreintes', 'traineePied', 'commun', 10), I('poussiere', 'Poussière', 'traineePied', 'rare', 30), I('petales', 'Pétales', 'traineePied', 'epique', 90),
  I('etincelles', 'Étincelles', 'traineePied', 'legendaire', 300), I('billets', 'Pluie de billets', 'traineePied', 'legendaire', 400), I('arcenciel', 'Arc-en-ciel', 'traineePied', 'mythique', 750),
  I('tabouret', 'Tabouret', 'pose', 'commun', 3), I('assis', 'Assis par terre (en tailleur)', 'pose', 'commun', 2), I('livre', 'Lit un livre', 'pose', 'rare', 30), I('fauteuil', 'Fauteuil', 'pose', 'epique', 90),
  I('hamac', 'Hamac sous les palmiers', 'pose', 'epique', 130), I('transat', 'Transat et parasol', 'pose', 'legendaire', 250),
  I('feu', 'Feu de camp et guitare', 'pose', 'legendaire', 320), I('trone', 'Trône', 'pose', 'mythique', 700), I('nuage', 'Sieste dans un nuage', 'pose', 'mythique', 600),
  I('train-rayures', 'Rayures', 'train', 'commun', 15), I('train-flammes', 'Flammes', 'train', 'rare', 45), I('train-tricolore', 'Tricolore', 'train', 'epique', 120),
  I('train-nuit', 'Nuit étoilée', 'train', 'legendaire', 300), I('train-orient', 'Orient-Express doré', 'train', 'mythique', 700),
  I('decapotable', 'Décapotable (au lieu du train)', 'train', 'epique', 150), I('course', 'Voiture de course (au lieu du train)', 'train', 'legendaire', 450),
  I('vapeur', 'Vapeur', 'traineeTrain', 'rare', 25), I('rails', 'Étincelles des rails', 'traineeTrain', 'epique', 120), I('comete', 'Comète', 'traineeTrain', 'legendaire', 400),
  I('avion-damier', 'Damier', 'avion', 'commun', 15), I('avion-eclair', 'Éclair', 'avion', 'rare', 45), I('avion-requin', 'Requin', 'avion', 'epique', 130),
  I('avion-constellation', 'Constellation', 'avion', 'legendaire', 320), I('avion-or', 'Jet doré', 'avion', 'mythique', 750),
  I('balai', 'Balai magique (au lieu de l\'avion)', 'avion', 'legendaire', 450), I('jet', 'Jet privé', 'avion', 'legendaire', 500), I('fusee', 'Fusée', 'avion', 'mythique', 900),
  I('blanche', 'Traînée blanche', 'traineeAvion', 'commun', 20), I('tricolore', 'Fumée tricolore', 'traineeAvion', 'epique', 100), I('etoiles', 'Étoiles filantes', 'traineeAvion', 'mythique', 650),
  I('bateau-rayee', 'Voile rayée', 'bateau', 'commun', 15), I('bateau-pirate', 'Voile de pirate', 'bateau', 'rare', 50), I('bateau-bois', 'Coque en bois verni', 'bateau', 'epique', 110),
  I('bateau-arcenciel', 'Voile arc-en-ciel', 'bateau', 'legendaire', 300), I('bateau-galion', 'Galion doré', 'bateau', 'mythique', 700), I('yacht', 'Yacht de luxe', 'bateau', 'mythique', 850),
  // Ultra-rares : ne s'achètent pas, ils se gagnent avec les succès.
  I('aura-arcenciel', 'Aura arc-en-ciel', 'ultra', 'ultra', 0, 'aura'), I('aura-etoiles', 'Ronde d\'étoiles', 'ultra', 'ultra', 0, 'aura'),
  I('trainee-galaxie', 'Traînée galaxie', 'ultra', 'ultra', 0, 'traineePied'),
  I('laurier', 'Couronne de laurier', 'ultra', 'ultra', 0, 'tete'), I('poule', 'Poule sur la tête', 'ultra', 'ultra', 0, 'tete'),
  I('effet-dore', 'Éclat doré', 'ultra', 'ultra', 0, 'effet'), I('effet-arcenciel', 'Corps arc-en-ciel', 'ultra', 'ultra', 0, 'effet'),
];
export const ITEMS = Object.fromEntries(CATALOGUE.map((x) => [x.id, x]));

/** Couleur du bonhomme ou des cheveux : gratuite, modifiable à volonté. */
export function choisirCouleur(boutique, cle, valeur) {
  const porte = { ...(boutique?.porte || {}) };
  if (valeur) porte[cle] = valeur; else delete porte[cle];
  return { achats: boutique?.achats || [], ...boutique, porte };
}
