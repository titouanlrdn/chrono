import { minutesParJour, meilleureSerie } from './stats.js';

const nb = (n) => n.toLocaleString('fr-FR').replace(/ | /g, ' ');
const de = (nom) => (/^[aeiouyéèêàâîôûh]/i.test(nom) ? "d'" : 'de ') + nom;

export function calculerTrophees({ segments, matieres, nbLivres = 0 }) {
  const pj = minutesParJour(segments);
  const totalH = [...pj.values()].reduce((a, b) => a + b, 0) / 60;
  const serie = meilleureSerie(pj);
  const maxJourH = Math.max(0, ...pj.values()) / 60;
  const parMat = {};
  for (const s of segments) parMat[s.matiereId] = (parMat[s.matiereId] || 0) + (s.fin - s.debut) / 3600e3;

  const out = [];
  const ajout = (id, famille, titre, actuel, cible) => out.push({ id, famille, titre, actuel, cible, debloque: actuel >= cible });
  for (const c of [10, 50, 100, 250, 500, 750, 1000, 1500]) ajout('heures-' + c, 'Heures de travail', `${nb(c)} heures`, totalH, c);
  for (const c of [3, 7, 14, 30, 60, 100]) ajout('serie-' + c, 'Régularité', `${c} jours d'affilée`, serie, c);
  for (const c of [4, 6, 8, 10]) ajout('journee-' + c, 'Grosses journées', `Journée de ${c} h`, maxJourH, c);
  for (const m of matieres)
    for (const c of [25, 50, 100, 200]) {
      const h = parMat[m.id] || 0;
      if (m.archivee && h < c) continue;
      ajout(`matiere-${m.id}-${c}`, m.nom, `${c} h ${de(m.nom)}`, h, c);
    }
  for (const c of [10, 50, 100, 250, 500]) ajout('livres-' + c, 'Bibliothèque', `${c} livres`, nbLivres, c);
  return out;
}
