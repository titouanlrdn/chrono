// Succès : des paliers calculés à partir de l'historique de travail.
// Chaque succès donne une récompense à récupérer : des pièces, un objet ultra-rare (introuvable en boutique) ou une emote pour la discussion.
import { minutesParJour, meilleureSerie } from './stats.js';
import { partiesParis } from './temps.js';

const de = (nom) => (/^[aeiouyéèêàâîôûh]/i.test(nom) ? "d'" : 'de ') + nom;
const nb = (n) => n.toLocaleString('fr-FR').replace(/ | /g, ' ');

/** Emotes offertes à tout le monde. */
export const EMOTES_GRATUITES = ['pouce', 'coeur', 'salut'];

const P = (n) => ({ type: 'pieces', n });
const O = (id) => ({ type: 'objet', id });
const E = (id) => ({ type: 'emote', id });

/** Plus longue période de travail sans pause (en heures). Deux blocs collés (moins d'une minute d'écart) comptent ensemble. */
export function plusLongueSession(segments, matiereId = null) {
  const s = segments.filter((x) => !matiereId || x.matiereId === matiereId).slice().sort((a, b) => a.debut - b.debut);
  let best = 0, deb = null, fin = null;
  for (const x of s) {
    if (fin !== null && x.debut - fin <= 60e3) fin = Math.max(fin, x.fin);
    else { deb = x.debut; fin = x.fin; }
    best = Math.max(best, fin - deb);
  }
  return best / 3600e3;
}

export function calculerSucces({ segments, matieres }) {
  const pj = minutesParJour(segments);
  const totalH = [...pj.values()].reduce((a, b) => a + b, 0) / 60;
  const maxJourH = Math.max(0, ...pj.values()) / 60;
  const serie = meilleureSerie(pj);
  const affilee = plusLongueSession(segments);
  const parMat = {}, parMatJour = {}, matsJour = {};
  let tot = 0, tard = 0;
  for (const s of segments) {
    const h = (s.fin - s.debut) / 3600e3;
    parMat[s.matiereId] = (parMat[s.matiereId] || 0) + h;
    const k = s.matiereId + '|' + s.jour;
    parMatJour[k] = (parMatJour[k] || 0) + h;
    (matsJour[s.jour] ||= new Set()).add(s.matiereId);
    const hd = partiesParis(s.debut).h;
    if (hd >= 4 && hd < 7) tot = 1;
    const hf = partiesParis(s.fin - 1).h;
    if (hf >= 23 || hf < 4) tard = 1;
  }
  const maxMatsJour = Math.max(0, ...Object.values(matsJour).map((x) => x.size));

  const out = [];
  const ajout = (id, famille, titre, description, actuel, cible, recompense, unite = 'h') =>
    out.push({ id, famille, titre, description, actuel, cible, unite, recompense, debloque: actuel >= cible - 1e-9 });

  ajout('debut-1', 'Premiers pas', 'Première heure', 'Travailler 1 h au total', totalH, 1, P(10));
  const totaux = { 10: P(30), 25: P(50), 50: E('cafe'), 100: E('trophee'), 250: O('aura-etoiles'), 500: O('effet-dore'), 1000: O('effet-arcenciel') };
  for (const [c, r] of Object.entries(totaux)) ajout('total-' + c, 'Heures de travail', `${nb(+c)} heures`, `Travailler ${nb(+c)} h au total`, totalH, +c, r);

  const affilees = { 2: P(20), 3: E('feu'), 4: P(60), 5: E('cerveau'), 6: O('aura-arcenciel'), 8: O('trainee-galaxie') };
  for (const [c, r] of Object.entries(affilees)) ajout('affilee-' + c, "D'affilée", `${c} h d'affilée`, `Travailler ${c} h sans pause (changer de matière ne coupe pas)`, affilee, +c, r);

  const journees = { 6: P(40), 8: E('fusee'), 10: E('dodo'), 12: P(250) };
  for (const [c, r] of Object.entries(journees)) ajout('journee-' + c, 'Grosses journées', `Journée de ${c} h`, `Travailler ${c} h dans la même journée`, maxJourH, +c, r);

  const series = { 3: E('poulet'), 7: O('poule'), 14: E('danse'), 30: O('laurier'), 60: E('arcenciel') };
  for (const [c, r] of Object.entries(series)) ajout('serie-' + c, 'Régularité', `${c} jours de suite`, `Travailler au moins 30 min par jour, ${c} jours d'affilée`, serie, +c, r, 'j');

  ajout('leve-tot', 'Défis', 'Lève-tôt', 'Commencer à travailler avant 7 h du matin', tot, 1, E('soleil'), '');
  ajout('nuit', 'Défis', 'Oiseau de nuit', 'Travailler après 23 h', tard, 1, E('chouette'), '');
  ajout('touche-a-tout', 'Défis', 'Touche-à-tout', 'Travailler 4 matières différentes dans la même journée', maxMatsJour, 4, E('escargot'), '');

  const parMatiere = { 3: P(15), 5: P(20), 10: P(40), 25: P(80), 50: P(150), 100: P(300) };
  for (const m of matieres) {
    const h = parMat[m.id] || 0;
    if (m.archivee && h < 3) continue;
    for (const [c, r] of Object.entries(parMatiere)) ajout(`mat-${m.id}-${c}`, m.nom, `${c} h ${de(m.nom)}`, `Travailler ${c} h ${de(m.nom)} au total`, h, +c, r);
    ajout(`mat-${m.id}-aff3`, m.nom, `3 h ${de(m.nom)} d'affilée`, `Travailler 3 h ${de(m.nom)} sans pause`, plusLongueSession(segments, m.id), 3, P(40));
    const maxJ = Math.max(0, ...Object.entries(parMatJour).filter(([k]) => k.startsWith(m.id + '|')).map(([, v]) => v));
    ajout(`mat-${m.id}-jour5`, m.nom, `5 h ${de(m.nom)} en un jour`, `Travailler 5 h ${de(m.nom)} dans la même journée`, maxJ, 5, P(50));
  }
  return out;
}

/** Succès débloqués pas encore récupérés. */
export const aRecuperer = (succes, boutique) => succes.filter((s) => s.debloque && !boutique?.recus?.[s.id]);

/** Récupère la récompense d'un succès : renvoie la nouvelle boutique ou une erreur. */
export function recuperer(boutique, succes, id) {
  const s = succes.find((x) => x.id === id);
  if (!s) return { erreur: 'Succès inconnu.' };
  if (!s.debloque) return { erreur: 'Pas encore débloqué.' };
  if (boutique?.recus?.[id]) return { erreur: 'Déjà récupéré.' };
  const r = s.recompense, t = Date.now();
  const b = { ...boutique, achats: [...(boutique?.achats || [])], porte: { ...(boutique?.porte || {}) } };
  if (r.type === 'objet' && !b.achats.some((a) => a.id === r.id)) b.achats.push({ id: r.id, prix: 0, t, succes: id });
  b.recus = { ...(boutique?.recus || {}), [id]: { t, ...(r.type === 'pieces' ? { pieces: r.n } : r.type === 'emote' ? { emote: r.id } : { objet: r.id }) } };
  return { boutique: b };
}

/** Pièces gagnées grâce aux succès récupérés. */
export const bonusPieces = (boutique) => Object.values(boutique?.recus || {}).reduce((s, r) => s + (r.pieces || 0), 0);

export function emotesPossedees(boutique) {
  const set = new Set(EMOTES_GRATUITES);
  for (const r of Object.values(boutique?.recus || {})) if (r.emote) set.add(r.emote);
  if (boutique?.recus?.['serie-3']) set.add('poulet'); // récupéré pendant la courte période où ce succès donnait des pièces
  return [...set];
}

/** D'où vient chaque objet ultra-rare (pour l'afficher en boutique). */
export const SOURCE_OBJET = {
  'aura-etoiles': '250 heures de travail', 'effet-dore': '500 heures de travail', 'effet-arcenciel': '1 000 heures de travail',
  'aura-arcenciel': "6 h d'affilée", laurier: '30 jours de suite', poule: '7 jours de suite', 'trainee-galaxie': "8 h d'affilée",
};
/** D'où vient chaque emote (pour la discussion). */
export const SOURCE_EMOTE = {
  cafe: '50 heures de travail', trophee: '100 heures de travail', feu: "3 h d'affilée", cerveau: "5 h d'affilée",
  poulet: '3 jours de suite', fusee: 'Journée de 8 h', dodo: 'Journée de 10 h', danse: '14 jours de suite', arcenciel: '60 jours de suite',
  soleil: 'Lève-tôt (avant 7 h)', chouette: 'Oiseau de nuit (après 23 h)', escargot: '4 matières dans une journée',
};
