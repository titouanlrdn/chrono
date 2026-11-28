import { segmentsParJour, formatHeure } from './temps.js';

const etatEcrit = (enCours) => ({ op: 'set', cle: 'etat', valeur: { enCours } });
const rien = (etat) => ({ etat, ecritures: [] });

function fermer(enCours, fin) {
  if (fin - enCours.debut < 1000) return [];
  return [{ op: 'set', cle: 'b_' + enCours.id, valeur: { kind: 'bloc', id: enCours.id, matiereId: enCours.matiereId, debut: enCours.debut, fin } }];
}

export function lancer(etat, matiereId, maintenant, nouvelId) {
  if (etat.enCours) return rien(etat);
  const enCours = { id: nouvelId, matiereId, debut: maintenant };
  return { etat: { enCours }, ecritures: [etatEcrit(enCours)] };
}

export function pause(etat, maintenant) {
  if (!etat.enCours) return rien(etat);
  return { etat: { enCours: null }, ecritures: [...fermer(etat.enCours, maintenant), etatEcrit(null)] };
}

export function changerMatiere(etat, matiereId, maintenant, nouvelId) {
  if (!etat.enCours) return lancer(etat, matiereId, maintenant, nouvelId);
  if (etat.enCours.matiereId === matiereId) return rien(etat);
  const enCours = { id: nouvelId, matiereId, debut: maintenant };
  return { etat: { enCours }, ecritures: [...fermer(etat.enCours, maintenant), etatEcrit(enCours)] };
}

export function besoinGardeFou(etat, maintenant, seuilMin) {
  return !!etat.enCours && maintenant - etat.enCours.debut > seuilMin * 60e3;
}

export function corrigerArret(etat, heureArret) {
  if (!etat.enCours) return rien(etat);
  return { etat: { enCours: null }, ecritures: [...fermer(etat.enCours, heureArret), etatEcrit(null)] };
}

export function validerBloc(bloc, autresBlocs, enCours, maintenant, nomMatiere = (id) => id) {
  if (!(bloc.fin > bloc.debut)) return 'La fin doit être après le début.';
  if (bloc.fin > maintenant) return 'Ce bloc finit dans le futur.';
  for (const o of autresBlocs) {
    if (o.id === bloc.id) continue;
    if (bloc.debut < o.fin && o.debut < bloc.fin)
      return `Ce bloc chevauche un autre bloc (${nomMatiere(o.matiereId)}, ${formatHeure(o.debut)} – ${formatHeure(o.fin)}).`;
  }
  if (enCours && enCours.id !== bloc.id && bloc.fin > enCours.debut)
    return `Ce bloc chevauche le bloc en cours (${nomMatiere(enCours.matiereId)}, depuis ${formatHeure(enCours.debut)}).`;
  return null;
}

export function resumeJour(blocs, enCours, jour, maintenant) {
  const segments = segmentsParJour(blocs, enCours, maintenant).filter(s => s.jour === jour);
  const parMatiere = {};
  let total = 0;
  for (const s of segments) {
    const m = (s.fin - s.debut) / 60e3;
    parMatiere[s.matiereId] = (parMatiere[s.matiereId] || 0) + m;
    total += m;
  }
  return { totalMin: total, parMatiere, segments };
}
