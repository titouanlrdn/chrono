const H = 3600e3;
const fmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Paris', hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});

export function partiesParis(ms) {
  const o = {};
  for (const p of fmt.formatToParts(new Date(ms))) if (p.type !== 'literal') o[p.type] = +p.value;
  return { y: o.year, m: o.month, d: o.day, h: o.hour, min: o.minute };
}

function parisVersMs(y, m, d, h, min = 0) {
  const cible = Date.UTC(y, m - 1, d, h, min);
  let guess = cible;
  for (let i = 0; i < 3; i++) {
    const p = partiesParis(guess);
    guess += cible - Date.UTC(p.y, p.m - 1, p.d, p.h, p.min);
  }
  return guess;
}

const pad = (n) => String(n).padStart(2, '0');
const versJour = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const lire = (jour) => jour.split('-').map(Number);

export function jourMetier(ms) {
  const p = partiesParis(ms);
  const j = versJour(p.y, p.m, p.d);
  return p.h < 4 ? ajouterJours(j, -1) : j;
}

export function ajouterJours(jour, n) {
  const [y, m, d] = lire(jour);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return versJour(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

export function debutJour(jour) {
  const [y, m, d] = lire(jour);
  return parisVersMs(y, m, d, 4);
}

export function finJour(jour) { return debutJour(ajouterJours(jour, 1)); }

export function jourSemaine(jour) {
  const [y, m, d] = lire(jour);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; // 0 = lundi
}

function dernierJourMois(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }

export function bornesPeriode(type, jour) {
  const [y, m] = lire(jour);
  if (type === 'jour') return { debut: jour, fin: jour };
  if (type === 'semaine') {
    const debut = ajouterJours(jour, -jourSemaine(jour));
    return { debut, fin: ajouterJours(debut, 6) };
  }
  if (type === 'mois') return { debut: versJour(y, m, 1), fin: versJour(y, m, dernierJourMois(y, m)) };
  if (type === 'annee') {
    const a = m >= 9 ? y : y - 1;
    return { debut: versJour(a, 9, 1), fin: versJour(a + 1, 8, 31) };
  }
  throw new Error('période inconnue : ' + type);
}

export function periodePrecedente(type, jour) {
  const { debut } = bornesPeriode(type, jour);
  return bornesPeriode(type, ajouterJours(debut, -1));
}

export function segmentsParJour(blocs, enCours = null, maintenant = Date.now()) {
  const tous = blocs.map(b => ({ id: b.id, matiereId: b.matiereId, debut: b.debut, fin: b.fin }));
  if (enCours && maintenant > enCours.debut) tous.push({ id: enCours.id, matiereId: enCours.matiereId, debut: enCours.debut, fin: maintenant });
  const out = [];
  for (const b of tous) {
    if (!(b.fin > b.debut)) continue;
    let d = b.debut;
    while (d < b.fin) {
      const jour = jourMetier(d);
      const f = Math.min(b.fin, finJour(jour));
      out.push({ jour, matiereId: b.matiereId, debut: d, fin: f, blocId: b.id });
      d = f;
    }
  }
  return out.sort((a, b) => a.debut - b.debut);
}

export function dureeMin(segments) {
  return segments.reduce((s, x) => s + (x.fin - x.debut), 0) / 60e3;
}

export function formatDuree(min) {
  const t = Math.round(min);
  if (t < 60) return `${t} min`;
  return `${Math.floor(t / 60)} h ${pad(t % 60)}`;
}

export function formatHeure(ms) {
  const p = partiesParis(ms);
  return `${pad(p.h)} h ${pad(p.min)}`;
}

export function instantMetier(jour, hhmm) {
  const [h, min] = hhmm.split(':').map(Number);
  const [y, m, d] = lire(h < 4 ? ajouterJours(jour, 1) : jour);
  return parisVersMs(y, m, d, h, min);
}

export function intervalleSaisi(jour, hDebut, hFin) {
  const debut = instantMetier(jour, hDebut);
  let fin = instantMetier(jour, hFin);
  const hf = +hFin.split(':')[0];
  if (fin <= debut && hf >= 4 && +hDebut.split(':')[0] < 4) fin = instantMetier(ajouterJours(jour, 1), hFin);
  return { debut, fin };
}

export function heureSaisie(ms) {
  const p = partiesParis(ms);
  return `${pad(p.h)}:${pad(p.min)}`;
}

export { H };
