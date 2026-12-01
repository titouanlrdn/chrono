import { esc, nomJour } from '../defauts.js';
import { formatHeure } from '../temps.js';
import { segmentsParJour, formatDuree, bornesPeriode, ajouterJours, periodePrecedente, jourSemaine } from '../temps.js';
import { couleurCalendrier, PALIERS_CALENDRIER, lignesJours, statsPeriode, statsTout, minutesParJour, serieActuelle, meilleureSerie, calendrier, progressionObjectifs, matieresDelaissees } from '../stats.js';
import { calculerTrophees } from '../trophees.js';
import { construireLivres } from '../livres.js';

const PERIODES = [['semaine', 'Semaine'], ['mois', 'Mois'], ['annee', 'Année'], ['tout', 'Tout']];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

function libelle(type, b, aujourdHui) {
  const [y, m] = b.debut.split('-').map(Number);
  const courant = aujourdHui >= b.debut && aujourdHui <= b.fin;
  if (type === 'semaine') return courant ? 'Cette semaine' : `Semaine du ${nomJour(b.debut, false).toLowerCase()}`;
  if (type === 'mois') return courant ? 'Ce mois-ci' : `${MOIS[m - 1].replace(/^./, (c) => c.toUpperCase())} ${y}`;
  return courant ? 'Cette année scolaire' : `Année ${y}–${y + 1}`;
}

export function rendreStats(el, ctx) {
  const ui = ctx.ui;
  ui.periode ||= 'semaine';
  ui.decalage ||= 0;
  const segs = segmentsParJour(ctx.blocs, ctx.enCours, ctx.maintenant);
  const auj = ctx.aujourdHui;

  let jourRef = auj;
  for (let i = 0; i < ui.decalage && ui.periode !== 'tout'; i++) jourRef = periodePrecedente(ui.periode, jourRef).debut;
  const st = ui.periode === 'tout' ? statsTout(segs, auj) : statsPeriode(segs, ui.periode, jourRef, auj);
  const titre = ui.periode === 'tout' ? (segs.length ? `Depuis le ${nomJour(st.debut, false).toLowerCase()}` : 'Depuis le début') : libelle(ui.periode, bornesPeriode(ui.periode, jourRef), auj);

  const parMat = Object.entries(st.parMatiere).sort((a, b) => b[1] - a[1]);
  const total = st.totalMin || 1;
  const repart = parMat.length
    ? `<div class="barre" style="margin-top:14px">${parMat.map(([id, m]) => `<div style="width:${(m / total) * 100}%;background:${esc(ctx.couleur(id))}" title="${esc(ctx.nom(id))}"></div>`).join('')}</div>
       <div class="liste" style="margin-top:10px">${parMat.map(([id, m]) => `<div class="ligne" style="padding:8px 12px"><span class="pastille" style="background:${esc(ctx.couleur(id))}"></span><span class="n">${esc(ctx.nom(id))}</span><span class="h">${Math.round((m / total) * 100)} %</span><span class="d">${formatDuree(m)}</span></div>`).join('')}</div>`
    : '<p class="vide">Rien sur cette période.</p>';

  const maxH = Math.max(60, ...st.histogramme.map((h) => h.min));
  const peu = st.histogramme.length > 14;
  const histo = st.histogramme.length ? `<div class="histo">${st.histogramme.map((h, i) => `<div class="col" title="${esc(h.label)} · ${formatDuree(h.min)}${Object.entries(h.parMatiere || {}).sort((a, b) => b[1] - a[1]).map(([id, m]) => `\n${esc(ctx.nom(id))} : ${formatDuree(m)}`).join('')}"><div class="b pile" style="height:${(h.min / maxH) * 100}%">${Object.entries(h.parMatiere || {}).sort((a, b) => b[1] - a[1]).map(([id, m]) => `<i style="flex:${m} 0 0;background:${esc(ctx.couleur(id))}" title="${esc(ctx.nom(id))} · ${formatDuree(m)}"></i>`).join('')}</div><span>${!peu || i % 5 === 0 ? esc(h.label) : ''}</span></div>`).join('')}</div>` : '';

  let journees = '';
  if (ui.periode === 'semaine' || ui.periode === 'mois') {
    const finVue = st.fin > auj ? auj : st.fin;
    const lignes = st.debut <= finVue ? lignesJours(segs, st.debut, finVue).reverse() : [];
    const JS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
    const nomCourt = (j) => { const [y, m, d] = j.split('-').map(Number); return `${JS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d}`; };
    const reperes = [['4 h', 0], ['8 h', 1 / 6], ['12 h', 2 / 6], ['16 h', 3 / 6], ['20 h', 4 / 6], ['0 h', 5 / 6], ['4 h', 1]];
    journees = `<div class="titre">Tes journées</div>
      <div class="journees">
        <div class="jl axe"><span></span><div class="piste">${reperes.map(([t, x]) => `<i style="left:${x * 100}%">${t}</i>`).join('')}</div><span></span></div>
        ${lignes.map((l) => `<div class="jl"><span class="jn">${esc(nomCourt(l.jour))}</span><div class="piste">${l.morceaux.map((m) => `<b style="left:${m.de * 100}%;width:${Math.max((m.a - m.de) * 100, 0.3)}%;background:${esc(ctx.couleur(m.matiereId))}" title="${esc(ctx.nom(m.matiereId))} · ${formatHeure(m.debut)} – ${formatHeure(m.fin)}"></b>`).join('')}</div><span class="jt">${l.totalMin ? formatDuree(l.totalMin) : ''}</span></div>`).join('')}
      </div>`;
  }

  const comp = st.comparaisonPct === null ? '' : ` · ${st.comparaisonPct >= 0 ? '+' : '−'}${Math.abs(st.comparaisonPct)} % par rapport à la période d'avant`;

  const objectifs = progressionObjectifs(segs, ctx.matieres, auj);
  const objHtml = objectifs.length ? `<div class="titre">Objectifs de la semaine</div><div class="liste">${objectifs.map((o) => `<div><div class="row2"><span>${esc(ctx.nom(o.matiereId))}</span><span class="h">${formatDuree(o.faitMin)} / ${formatDuree(o.objectifMin)}</span></div><div class="barre fine"><div style="width:${Math.min(100, (o.faitMin / o.objectifMin) * 100)}%;background:${esc(ctx.couleur(o.matiereId))}"></div></div></div>`).join('')}</div>` : `<div class="titre">Objectifs de la semaine</div><p class="vide" style="text-align:left">Fixe des objectifs par matière dans les réglages (roue en haut à droite).</p>`;

  const pj = minutesParJour(segs);
  const premierJour = segs.length ? segs.reduce((a, x) => (x.jour < a ? x.jour : a), auj) : null;
  const cal = calendrier(pj, auj, premierJour);
  const calHtml = `<div class="titre">Régularité</div>
    <div class="row2" style="margin-bottom:8px"><span>Série actuelle : <strong>${serieActuelle(pj, auj)} j</strong></span><span class="h">Meilleure : ${meilleureSerie(pj)} j</span></div>
    <div class="cal-zone">
      <div class="cal">${cal.map((c) => `<i class="${c.avant ? 'av' : c.futur ? 'fu' : c.min > 0 ? '' : 'rien'}" style="${c.min > 0 ? 'background:' + couleurCalendrier(c.min) : ''}" title="${esc(nomJour(c.jour))} · ${formatDuree(c.min)}"></i>`).join('')}</div>
      <div class="legende-cal" aria-label="Légende : du noir (0) au violet foncé (9 h et plus)">
        <div class="degrade" style="background:linear-gradient(to top,${PALIERS_CALENDRIER.map((p) => `${p.couleur} ${(p.min / 540) * 100}%`).join(',')})"></div>
        <div class="graduations">${[...PALIERS_CALENDRIER].reverse().map((p) => `<span>${p.label}</span>`).join('')}</div>
      </div>
    </div>
    <div class="h" style="font-size:12px;margin-top:6px">Un carré par jour, de lundi (en haut) à dimanche. Noir : aucun travail. Un jour compte dans la série à partir de 30 min.</div>`;

  let bilan = '';
  const js = jourSemaine(auj);
  if (js === 0 || js === 6) {
    const ref = js === 0 ? ajouterJours(auj, -1) : auj;
    const b = statsPeriode(segs, 'semaine', ref, js === 0 ? auj : ajouterJours(auj, 1));
    const top = Object.entries(b.parMatiere).sort((a, c) => c[1] - a[1])[0];
    bilan = `<div class="encart"><strong>Bilan de la semaine${js === 0 ? ' dernière' : ''}</strong><br>${formatDuree(b.totalMin)} de travail${b.comparaisonPct === null ? '' : `, ${b.comparaisonPct >= 0 ? '+' : '−'}${Math.abs(b.comparaisonPct)} % par rapport à la semaine d'avant`}.${top ? ` Matière la plus travaillée : ${esc(ctx.nom(top[0]))} (${formatDuree(top[1])}).` : ''}</div>`;
  }
  const del = matieresDelaissees(segs, ctx.matieres, auj);
  const delHtml = del.length ? `<div class="encart">${del.map((d) => `Pas de ${esc(ctx.nom(d.matiereId))} depuis ${d.jours} jours.`).join('<br>')}</div>` : '';

  const nbLivres = construireLivres(segs).length;
  const tro = calculerTrophees({ segments: segs, matieres: ctx.matieres, nbLivres });
  const FIXES = ['Heures de travail', 'Régularité', 'Grosses journées', 'Bibliothèque'];
  const carte = (f) => {
    const liste = tro.filter((t) => t.famille === f);
    const faits = liste.filter((t) => t.debloque);
    const suivant = liste.find((t) => !t.debloque);
    return `<div class="tro"><div class="f">${esc(f)}</div>${faits.map((t) => `<div class="t ok">${esc(t.titre)}</div>`).join('')}${suivant ? `<div class="t verrou">${esc(suivant.titre)}</div><div class="barre fine"><div style="width:${(suivant.actuel / suivant.cible) * 100}%"></div></div><div class="h">${Math.floor(suivant.actuel)} / ${suivant.cible}</div>` : ''}</div>`;
  };
  const matFam = [...new Set(tro.map((t) => t.famille))].filter((f) => !FIXES.includes(f));
  const carteMatieres = `<div class="tro large"><div class="f">Par matière (25, 50, 100 puis 200 h)</div>${matFam.map((f) => {
    const liste = tro.filter((t) => t.famille === f);
    const n = liste.filter((t) => t.debloque).length;
    const suivant = liste.find((t) => !t.debloque);
    return `<div class="trm"><span class="n"><span style="color:#BA7517">${'★'.repeat(n)}</span><span class="h">${'○'.repeat(liste.length - n)}</span> ${esc(f)}</span><span class="h">${suivant ? `${Math.floor(suivant.actuel)} / ${suivant.cible} h` : 'tout débloqué'}</span></div>`;
  }).join('')}</div>`;
  const troHtml = `<div class="titre">Trophées <span class="h" style="font-family:Inter,sans-serif;font-size:14px;font-weight:400">${tro.filter((t) => t.debloque).length} / ${tro.length}</span></div>
    <div class="trophees">${FIXES.map(carte).join('')}${carteMatieres}</div>`;

  const vide = !segs.length ? '<p class="vide">Lance ton premier chrono pour voir tes statistiques.</p>' : '';

  el.innerHTML = `<div class="stats">
    <div class="seg">${PERIODES.map(([id, t]) => `<button data-p="${id}" class="${ui.periode === id ? 'actif' : ''}">${t}</button>`).join('')}</div>
    ${vide}${bilan}${delHtml}
    <div class="grille">
      <div>
        <div class="top" style="margin-top:14px">
          ${ui.periode === 'tout' ? '<span></span>' : '<button class="icone" data-d="1" aria-label="Période précédente">‹</button>'}
          <span class="date">${esc(titre)}</span>
          ${ui.periode === 'tout' || ui.decalage === 0 ? '<span style="width:44px"></span>' : '<button class="icone" data-d="-1" aria-label="Période suivante">›</button>'}
        </div>
        <div class="total" style="padding-top:0"><div class="v" style="font-size:clamp(44px,12vw,60px)">${formatDuree(st.totalMin)}</div>
          <div class="h" style="font-size:14px">${formatDuree(st.moyenneJourMin)} par jour en moyenne${comp}</div></div>
        ${histo}
        ${repart}
        ${journees}
      </div>
      <div>
        ${objHtml}
        ${calHtml}
      </div>
    </div>
    ${troHtml}
  </div>`;

  const grille = el.querySelector('.cal');
  if (grille) grille.scrollLeft = grille.scrollWidth;
  el.querySelector('.stats').addEventListener('click', (e) => {
    const p = e.target.closest('[data-p]');
    if (p) { ui.periode = p.dataset.p; ui.decalage = 0; ctx.rafraichir(); return; }
    const d = e.target.closest('[data-d]');
    if (d) { ui.decalage = Math.max(0, ui.decalage + +d.dataset.d); ctx.rafraichir(); }
  });
}
