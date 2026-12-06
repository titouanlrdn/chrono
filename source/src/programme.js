/**
 * Programme de séance : étapes (matière ou pause) enchaînées automatiquement
 * depuis l'heure de départ, avec des pauses manuelles qui décalent la suite.
 * prog = { id, debut, etapes: [{type:'matiere', matiereId, min} | {type:'pause', min}], pauses: [{de, a|null}] }
 */
const MIN = 60e3;
const dureeTotale = (prog) => prog.etapes.reduce((t, e) => t + e.min * MIN, 0);

/** Fenêtres de temps réel où le programme avance : [{de, a, eff}] (eff = temps effectif au début de la fenêtre). */
function fenetres(prog) {
  const out = [];
  let de = prog.debut, eff = 0;
  for (const p of [...prog.pauses].sort((x, y) => x.de - y.de)) {
    if (p.de > de) { out.push({ de, a: p.de, eff }); eff += p.de - de; }
    if (p.a === null) return out;
    de = Math.max(de, p.a);
  }
  out.push({ de, a: Infinity, eff });
  return out;
}

function tempsEffectif(prog, now) {
  let t = 0;
  for (const f of fenetres(prog)) if (now > f.de) t = f.eff + Math.min(now, f.a) - f.de;
  return Math.max(0, t);
}

export function positionProgramme(prog, now) {
  const total = dureeTotale(prog);
  const eff = Math.min(tempsEffectif(prog, now), total);
  let debutEtape = 0, index = prog.etapes.length - 1;
  for (let i = 0; i < prog.etapes.length; i++) {
    const fin = debutEtape + prog.etapes[i].min * MIN;
    if (eff < fin) { index = i; break; }
    debutEtape = fin;
  }
  const finEtape = prog.etapes.slice(0, index + 1).reduce((t, e) => t + e.min * MIN, 0);
  const termine = eff >= total;
  const derniere = prog.pauses.at(-1);
  return {
    index, etape: prog.etapes[index], ecouleMs: eff,
    resteEtapeMs: termine ? 0 : finEtape - eff, resteTotalMs: total - eff,
    fait: total ? eff / total : 1, termine, enPause: !termine && !!derniere && derniere.a === null,
  };
}

export function blocsProgramme(prog, jusqua) {
  const effMax = Math.min(tempsEffectif(prog, jusqua), dureeTotale(prog));
  const fen = fenetres(prog);
  const blocs = [];
  let s = 0;
  prog.etapes.forEach((etape, i) => {
    const e = Math.min(s + etape.min * MIN, effMax);
    if (etape.type === 'matiere' && e > s) {
      let k = 0;
      for (const f of fen) {
        const fFin = f.eff + (f.a - f.de);
        const a = Math.max(s, f.eff), b = Math.min(e, fFin);
        if (b > a) blocs.push({ kind: 'bloc', id: `${prog.id}-${i}-${k++}`, matiereId: etape.matiereId, debut: f.de + (a - f.eff), fin: f.de + (b - f.eff) });
      }
    }
    s += etape.min * MIN;
  });
  return blocs;
}

const etatEcrit = (etat) => ({ op: 'set', cle: 'etat', valeur: etat });
const rien = (etat) => ({ etat, ecritures: [] });

export function lancerProgramme(etat, etapes, now, id) {
  const ecritures = [];
  if (etat.enCours && now - etat.enCours.debut >= 1000)
    ecritures.push({ op: 'set', cle: 'b_' + etat.enCours.id, valeur: { kind: 'bloc', id: etat.enCours.id, matiereId: etat.enCours.matiereId, debut: etat.enCours.debut, fin: now } });
  const nouvel = { enCours: null, programme: { id, debut: now, etapes, pauses: [] } };
  ecritures.push(etatEcrit(nouvel));
  return { etat: nouvel, ecritures };
}

export function pauseProgramme(etat, now) {
  const p = etat.programme;
  if (!p || p.pauses.at(-1)?.a === null) return rien(etat);
  const nouvel = { ...etat, programme: { ...p, pauses: [...p.pauses, { de: now, a: null }] } };
  return { etat: nouvel, ecritures: [etatEcrit(nouvel)] };
}

export function reprendreProgramme(etat, now) {
  const p = etat.programme;
  if (!p || p.pauses.at(-1)?.a !== null || !p.pauses.length) return rien(etat);
  const pauses = p.pauses.map((x, i) => (i === p.pauses.length - 1 ? { ...x, a: now } : x));
  const nouvel = { ...etat, programme: { ...p, pauses } };
  return { etat: nouvel, ecritures: [etatEcrit(nouvel)] };
}

export function terminerProgramme(etat, now) {
  if (!etat.programme) return rien(etat);
  const blocs = blocsProgramme(etat.programme, now);
  return { etat: { enCours: null }, ecritures: [...blocs.map((b) => ({ op: 'set', cle: 'b_' + b.id, valeur: b })), etatEcrit({ enCours: null })] };
}

/** Minutes de travail (étapes de matière) qu'il reste à faire dans le programme. */
export function travailRestantMin(prog, now) {
  const eff = tempsEffectif(prog, now);
  let s = 0, reste = 0;
  for (const e of prog.etapes) {
    const f = s + e.min * MIN;
    if (e.type === 'matiere') reste += Math.max(0, f - Math.max(s, eff));
    s = f;
  }
  return reste / MIN;
}
