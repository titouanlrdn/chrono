import { esc, nomJour } from '../defauts.js';
import { minutesPerdues, conversions } from '../perdu.js';
import { formatHeure } from '../temps.js';
import { segmentsParJour, formatDuree, bornesPeriode, ajouterJours, periodePrecedente, jourSemaine } from '../temps.js';
import { contenuCombat, brancherCombat } from './ecran-combat.js';
import { couleurCalendrier, PALIERS_CALENDRIER, lignesJours, statsPeriode, statsTout, minutesParJour, serieActuelle, meilleureSerie, calendrier, } from '../stats.js';

const PERIODES = [['jour', 'Jour'], ['semaine', 'Semaine'], ['mois', 'Mois'], ['annee', 'Année'], ['tout', 'Tout']];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

function libelle(type, b, aujourdHui) {
  const [y, m] = b.debut.split('-').map(Number);
  const courant = aujourdHui >= b.debut && aujourdHui <= b.fin;
  if (type === 'jour') return courant ? "Aujourd'hui" : nomJour(b.debut);
  if (type === 'semaine') return courant ? 'Cette semaine' : `Semaine du ${nomJour(b.debut, false).toLowerCase()}`;
  if (type === 'mois') return courant ? 'Ce mois-ci' : `${MOIS[m - 1].replace(/^./, (c) => c.toUpperCase())} ${y}`;
  return courant ? 'Cette année scolaire' : `Année ${y}–${y + 1}`;
}

export function rendreStats(el, ctx) {
  const ui = ctx.ui;
  const vues = `<div class="seg vues-stats"><button data-vue="moi" class="${ui.vueStats !== 'combat' ? 'actif' : ''}">Mes stats</button><button data-vue="combat" class="${ui.vueStats === 'combat' ? 'actif' : ''}">Combat</button></div>`;
  const brancherVues = () => el.querySelectorAll('[data-vue]').forEach((b) => b.onclick = () => { ui.vueStats = b.dataset.vue; ctx.rafraichir(); });
  if (ui.vueStats === 'combat') {
    el.innerHTML = `<div class="stats">${vues}${contenuCombat(ctx)}</div>`;
    brancherVues();
    brancherCombat(el, ctx);
    return;
  }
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
  const maxMat = parMat.length ? parMat[0][1] : 1;
  const repart = parMat.length
    ? `<div class="titre">Par matière</div><div class="repart">${parMat.map(([id, m]) => `<div class="rp">
        <div class="rp-tete"><span><span class="pastille" style="background:${esc(ctx.couleur(id))}"></span> ${esc(ctx.nom(id))}</span><span class="h">${Math.round((m / total) * 100)} % · <strong style="color:var(--ink)">${formatDuree(m)}</strong></span></div>
        <div class="rp-barre"><div style="width:${(m / maxMat) * 100}%;background:${esc(ctx.couleur(id))}"></div></div></div>`).join('')}</div>`
    : '<p class="vide">Rien sur cette période.</p>';

  const maxH = Math.max(60, ...st.histogramme.map((h) => h.min));
  const peu = st.histogramme.length > 14;
  const court = (min) => { const t = Math.round(min); return t < 60 ? `${t}m` : `${Math.floor(t / 60)}h${t % 60 ? String(t % 60).padStart(2, '0') : ''}`; };
  const histo = st.histogramme.length ? `<div class="histo">${st.histogramme.map((h, i) => `<div class="col${!peu ? ' avec-val' : ''}" title="${esc(h.label)} · ${formatDuree(h.min)}${Object.entries(h.parMatiere || {}).sort((a, b) => b[1] - a[1]).map(([id, m]) => `\n${esc(ctx.nom(id))} : ${formatDuree(m)}`).join('')}"><div class="zone">${!peu && h.min > 0 ? `<em class="val" style="bottom:${(h.min / maxH) * 100}%">${court(h.min)}</em>` : ''}<div class="b pile" style="height:${(h.min / maxH) * 100}%">${Object.entries(h.parMatiere || {}).sort((a, b) => b[1] - a[1]).map(([id, m]) => `<i style="flex:${m} 0 0;background:${esc(ctx.couleur(id))}" title="${esc(ctx.nom(id))} · ${formatDuree(m)}"></i>`).join('')}</div></div><span>${!peu || i % (ui.periode === 'jour' ? 4 : 5) === 0 ? esc(h.label) : ''}</span></div>`).join('')}</div>` : '';

  let journees = '';
  if (ui.periode === 'jour' || ui.periode === 'semaine' || ui.periode === 'mois') {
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

  const mj = st.meilleurJour;
  const segsJour = ui.periode === 'jour' ? segs.filter((x) => x.jour === st.debut) : [];
  const chiffresJour = `<div class="chiffres">
    <div class="cf"><div class="cf-l">Total</div><div class="cf-v">${formatDuree(st.totalMin)}</div><div class="cf-s">${st.comparaisonPct === null ? '&nbsp;' : `${st.comparaisonPct >= 0 ? '+' : '−'}${Math.abs(st.comparaisonPct)} % vs ${esc(nomJour(st.debut).split(' ')[0].toLowerCase())} dernier`}</div></div>
    <div class="cf"><div class="cf-l">Début</div><div class="cf-v">${segsJour.length ? formatHeure(segsJour[0].debut) : '—'}</div><div class="cf-s">première session</div></div>
    <div class="cf"><div class="cf-l">Fin</div><div class="cf-v">${segsJour.length ? formatHeure(Math.max(...segsJour.map((x) => x.fin))) : '—'}</div><div class="cf-s">dernière session</div></div>
    <div class="cf"><div class="cf-l">Matières</div><div class="cf-v">${new Set(segsJour.map((x) => x.matiereId)).size}</div><div class="cf-s">travaillées ce jour-là</div></div>
  </div>`;
  const chiffres = ui.periode === 'jour' ? chiffresJour : `<div class="chiffres">
    <div class="cf"><div class="cf-l">Total</div><div class="cf-v">${formatDuree(st.totalMin)}</div><div class="cf-s">${st.comparaisonPct === null ? '&nbsp;' : `${st.comparaisonPct >= 0 ? '+' : '−'}${Math.abs(st.comparaisonPct)} % vs avant`}</div></div>
    <div class="cf"><div class="cf-l">Moyenne par jour</div><div class="cf-v">${formatDuree(st.moyenneJourMin)}</div><div class="cf-s">jours sans travail compris</div></div>
    <div class="cf"><div class="cf-l">Meilleure journée</div><div class="cf-v">${mj ? formatDuree(mj.min) : '—'}</div><div class="cf-s">${mj ? esc(nomJour(mj.jour)) : '&nbsp;'}</div></div>
    <div class="cf"><div class="cf-l">Jours travaillés</div><div class="cf-v">${st.joursTravailles.n} <span class="cf-sur">/ ${st.joursTravailles.sur}</span></div><div class="cf-s">au moins 30 min</div></div>
  </div>`;
  const comp = st.comparaisonPct === null ? '' : ` · ${st.comparaisonPct >= 0 ? '+' : '−'}${Math.abs(st.comparaisonPct)} % par rapport à la période d'avant`;


  const pj = minutesParJour(segs);
  const premierJour = segs.length ? segs.reduce((a, x) => (x.jour < a ? x.jour : a), auj) : null;
  const cal = calendrier(pj, auj, premierJour);
  const calHtml = `<div class="titre">Régularité</div>
    <div class="row2" style="margin-bottom:8px"><span>Série actuelle : <strong>${serieActuelle(pj, auj)} j</strong></span><span class="h">Meilleure : ${meilleureSerie(pj)} j</span></div>
    <div class="cal-zone">
      <div class="cal">${cal.map((c) => `<i class="${c.avant ? 'av' : c.futur ? 'fu' : c.min > 0 ? '' : 'rien'}" style="${c.min > 0 ? 'background:' + couleurCalendrier(c.min) : ''}" title="${esc(nomJour(c.jour))} · ${formatDuree(c.min)}"></i>`).join('')}</div>
      <div class="legende-cal" aria-label="Légende : du noir (0) au blanc (12 h et plus)">
        <div class="degrade" style="background:linear-gradient(to top,${PALIERS_CALENDRIER.map((p, i, t) => `${p.couleur} ${(i / (t.length - 1)) * 100}%`).join(',')})"></div>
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

  const vide = !segs.length ? '<p class="vide">Lance ton premier chrono pour voir tes statistiques.</p>' : '';

  const finPerdu = st.fin > auj ? auj : st.fin;
  const perduMin = minutesPerdues(ctx.perdus || [], ctx.perduEnCours, st.debut, finPerdu, ctx.maintenant);
  const cv = conversions(perduMin);
  const nb = (x, d = 0) => x.toLocaleString('fr-FR', { maximumFractionDigits: d });
  const distance = cv.metres >= 1000 ? `${nb(cv.metres / 1000, 2)} km` : `${nb(cv.metres)} m`;
  const perduHtml = `<div class="perdu-stats">
    <div class="titre" style="margin-top:0">Temps perdu</div>
    ${perduMin < 1 ? '<p class="h">Aucun temps perdu sur cette période. Continue comme ça, soldat.</p>' : `
    <div class="pv-grand">${formatDuree(perduMin)}</div>
    <p style="margin:4px 0 12px;font-size:16px">Tu as déroulé <strong>${distance}</strong> de réels, soit environ <strong>${nb(cv.reels)} vidéos</strong>.</p>
    <p class="h" style="margin:0 0 8px">À la place, tu aurais pu :</p>
    <ul class="perdu-liste">
      <li>Lire <strong>${nb(cv.pages)} pages</strong> d'un livre.</li>
      <li>Regarder <strong>${nb(cv.documentaires, 1)} documentaire${cv.documentaires >= 2 ? 's' : ''}</strong> d'une heure et demie.</li>
      <li>Préparer <strong>${nb(cv.kholles, 1)} kholle${cv.kholles >= 2 ? 's' : ''}</strong> d'une heure.</li>
      <li>Ajouter <strong>${nb(perduMin / 60, 1)} h</strong> à ta bibliothèque, soit ${nb((perduMin / 2100) * 100)} % d'une étagère pleine.</li>
    </ul>
    <p class="h" style="font-size:12px;margin-top:8px">Calcul : 8,5 s par réel en moyenne, 14 cm par écran, 30 pages lues par heure.</p>`}
  </div>`;
  el.innerHTML = `<div class="stats">${vues}
    <div class="seg">${PERIODES.map(([id, t]) => `<button data-p="${id}" class="${ui.periode === id ? 'actif' : ''}">${t}</button>`).join('')}</div>
    ${vide}${bilan}
    <div class="grille">
      <div>
        <div class="top" style="margin-top:14px">
          ${ui.periode === 'tout' ? '<span></span>' : '<button class="icone" data-d="1" aria-label="Période précédente">‹</button>'}
          <span class="date">${esc(titre)}</span>
          ${ui.periode === 'tout' || ui.decalage === 0 ? '<span style="width:44px"></span>' : '<button class="icone" data-d="-1" aria-label="Période suivante">›</button>'}
        </div>
        ${chiffres}
        ${histo}
      </div>
      ${journees ? `<div class="g-jours">${journees}</div>` : ''}
      <div class="g-droite">
        ${repart}
        ${calHtml}
      </div>
    </div>
    ${perduHtml}
  </div>`;

  const grille = el.querySelector('.cal');
  if (grille) grille.scrollLeft = grille.scrollWidth;
  brancherVues();
  el.querySelector('.stats').addEventListener('click', (e) => {
    if (e.target.closest('[data-vue]')) return;
    const p = e.target.closest('[data-p]');
    if (p) { ui.periode = p.dataset.p; ui.decalage = 0; ctx.rafraichir(); return; }
    const d = e.target.closest('[data-d]');
    if (d) { ui.decalage = Math.max(0, ui.decalage + +d.dataset.d); ctx.rafraichir(); }
  });
}
