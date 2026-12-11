// Résultats du matin : à la première ouverture de la journée, qui a gagné hier
// (et la semaine si elle vient de finir, et le mois s'il vient de finir).
import { esc } from '../defauts.js';
import { segmentsParJour, ajouterJours, debutJour, finJour, jourSemaine } from '../temps.js';
import { friseDe, joursDe, classement } from '../combat-histoire.js';
import { couleurTrace } from './apparence.js';

const CLE = 'chrono.resultatsVus';
const PALETTE = ['#3b6fd8', '#2f9e44', '#f08c00', '#7048e8', '#0c8599', '#e64980', '#5c940d', '#c92a2a'];

/** Les fenêtres à annoncer ce matin : la veille, plus la semaine ou le mois qui viennent de finir. */
export function periodesAAnnoncer(aujourdHui) {
  const hier = ajouterJours(aujourdHui, -1), out = [];
  out.push({ cle: 'jour', titre: 'La journée d\'hier', seuil: 2, f: { debut: debutJour(hier), fin: finJour(hier), jours: [hier, hier] } });
  if (jourSemaine(hier) === 6) {
    const lundi = ajouterJours(hier, -6);
    out.push({ cle: 'semaine', titre: 'La semaine', seuil: 10, f: { debut: debutJour(lundi), fin: finJour(hier), jours: [lundi, hier] } });
  }
  if (ajouterJours(hier, 1).slice(0, 7) !== hier.slice(0, 7)) {
    const premier = hier.slice(0, 8) + '01';
    out.push({ cle: 'mois', titre: 'Le mois', seuil: 50, f: { debut: debutJour(premier), fin: finJour(hier), jours: [premier, hier] } });
  }
  return out;
}

function joueursDe(ctx, autres) {
  const segs = segmentsParJour(ctx.blocs, ctx.enCours, Date.now());
  const moi = { id: 'moi', nom: ctx.reglages.nomPersonnage || 'Toi', couleur: couleurTrace(ctx.boutique?.porte), frise: friseDe(segs, '0000-00-00'), jours: joursDe(segs) };
  const prises = new Set([moi.couleur]);
  const eux = autres.filter((a) => a.stats?.jours || a.stats?.frise).map((a, i) => {
    let c = couleurTrace(a.look, true);
    if (prises.has(c)) c = PALETTE.find((x) => !prises.has(x)) || PALETTE[i % PALETTE.length];
    prises.add(c);
    return { id: a.user_id, nom: a.nom, couleur: c, frise: a.stats.frise || null, jours: a.stats.jours || null, travaille: false };
  });
  return [moi, ...eux];
}

const duree = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, '0')}` : `${Math.round(m)} min`);
const pc = (x) => `${(x * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;

/** Montre les résultats une fois par jour, si quelqu'un a travaillé. lireAutres : () => Promise<liste des voyageurs>. */
export async function annoncerResultats(ctx, lireAutres, voirBataille) {
  let vu = null;
  try { vu = localStorage.getItem(CLE); } catch { /* stockage indisponible */ }
  if (vu === ctx.aujourdHui) return;
  let autres = [];
  try { autres = await lireAutres(); } catch { return; } // on réessaiera à la prochaine ouverture
  const js = joueursDe(ctx, autres);
  const blocs = periodesAAnnoncer(ctx.aujourdHui).map((p) => ({ ...p, rang: classement(js, p.f, p.seuil) })).filter((p) => p.rang.some((j) => j.min > 0.5));
  try { localStorage.setItem(CLE, ctx.aujourdHui); } catch { /* stockage indisponible */ }
  if (!blocs.length || document.getElementById('resultats-r')) return;

  const el = document.createElement('div');
  el.id = 'resultats-r';
  el.className = 'voile';
  el.innerHTML = `<div class="feuille resultats-f" role="dialog" aria-modal="true" aria-labelledby="res-t">
    <h2 id="res-t">Résultats</h2>
    ${blocs.map((b) => {
      const g = b.rang[0], moi = g.id === 'moi';
      return `<section class="res-bloc res-${b.cle}">
        <div class="res-titre">${esc(b.titre)}</div>
        <div class="res-gagnant" style="--c:${g.couleur}"><span class="res-coupe" aria-hidden="true"></span><div><b>${moi ? 'Tu as gagné !' : `${esc(g.nom)} a gagné`}</b><span>${pc(g.part)} de l'île · ${duree(g.min)} de travail</span></div></div>
        <ol class="res-rang">${b.rang.map((j, i) => `<li><span class="res-n">${i + 1}</span><span class="cj-pt" style="background:${j.couleur}"></span><span class="res-nom">${esc(j.id === 'moi' ? `${j.nom} (toi)` : j.nom)}</span><span class="res-v">${pc(j.part)}<small>${duree(j.min)}</small></span></li>`).join('')}</ol>
      </section>`;
    }).join('')}
    <div class="boutons"><button class="principal" data-r="voir">Revoir la bataille d'hier</button><button data-r="fermer">Fermer</button></div>
  </div>`;
  document.body.appendChild(el);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-r]');
    if (e.target === el || b?.dataset.r === 'fermer') el.remove();
    else if (b?.dataset.r === 'voir') { el.remove(); voirBataille(); }
  });
}
