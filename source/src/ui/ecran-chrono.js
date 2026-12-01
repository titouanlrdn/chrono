import { esc, nomJour } from '../defauts.js';
import { formatDuree, formatHeure, partiesParis } from '../temps.js';
import { resumeJour } from '../chrono.js';
import { positionProgramme } from '../programme.js';
import { minutesPerdues } from '../perdu.js';
import { jourMetier as jourDe } from '../temps.js';

export function zonesChrono(ctx) {
  const { jourVu, aujourdHui, enCours, maintenant } = ctx;
  const estAujourdhui = jourVu === aujourdHui;
  const r = resumeJour(ctx.blocs, enCours, jourVu, maintenant);
  const segs = r.segments;

  let barre = '<p class="vide">Pas encore de travail ce jour-là.</p>';
  if (segs.length) {
    const debut = segs[0].debut;
    const fin = Math.max(segs.at(-1).fin, estAujourdhui && enCours ? maintenant : 0);
    const L = Math.max(fin - debut, 60e3);
    const blocs = segs.map((s) => `<div title="${esc(ctx.nom(s.matiereId))}" style="position:absolute;top:0;bottom:0;left:${((s.debut - debut) / L) * 100}%;width:${Math.max(((s.fin - s.debut) / L) * 100, 0.4)}%;background:${esc(ctx.couleur(s.matiereId))}"></div>`).join('');
    const milieu = debut + L / 2;
    barre = `<div class="barre" aria-label="Répartition de la journée">${blocs}</div>
      <div class="reperes"><span>${formatHeure(debut)}</span><span>${formatHeure(milieu)}</span><span>${estAujourdhui && enCours ? 'maintenant' : formatHeure(fin)}</span></div>`;
  }

  const parMat = Object.entries(r.parMatiere).sort((a, b) => b[1] - a[1]);
  const chips = parMat.length ? `<div class="chips">${parMat.map(([id, m]) => `<span class="chip"><span class="pastille" style="background:${esc(ctx.couleur(id))}"></span>${esc(ctx.nom(id))} ${formatDuree(m)}</span>`).join('')}</div>` : '';

  const enCoursHtml = ctx.programme ? '' : estAujourdhui && enCours
    ? `<div><span class="encours"><span class="pastille" style="background:${esc(ctx.couleur(enCours.matiereId))}"></span>${esc(ctx.nom(enCours.matiereId))} · ${chronoBloc(maintenant - enCours.debut)} en cours</span></div>`
    : estAujourdhui ? `<div><span class="encours" style="color:var(--muted)">${segs.length ? 'En pause' : 'Choisis une matière pour commencer'}</span></div>` : '';
  const perduMin = minutesPerdues(ctx.perdus, ctx.perduEnCours, ctx.jourVu, ctx.jourVu, ctx.maintenant);
  return { estAujourdhui, r, segs, barre, chips, enCoursHtml, prog: zoneProgramme(ctx), perduTxt: formatTotal(perduMin), perduCourant: ctx.perduEnCours ? formatTotal((ctx.maintenant - ctx.perduEnCours.debut) / 60e3) : '' };
}

export const hms = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(x).padStart(2, '0'); };

export function zoneProgramme(ctx) {
  const p = ctx.programme;
  if (!p) return null;
  const pos = positionProgramme(p, ctx.maintenant);
  const coul = pos.etape.type === 'pause' || pos.enPause ? '#888780' : ctx.couleur(pos.etape.matiereId);
  const nomEtape = pos.etape.type === 'pause' ? 'Pause' : ctx.nom(pos.etape.matiereId);
  const total = p.etapes.reduce((t, e) => t + e.min, 0);
  let debut = 0;
  const segments = p.etapes.map((e) => {
    const d0 = debut * 60e3, d1 = (debut + e.min) * 60e3;
    debut += e.min;
    const reste = Math.min(1, Math.max(0, (d1 - pos.ecouleMs) / (d1 - d0)));
    const c = e.type === 'pause' ? '#B4B2A9' : ctx.couleur(e.matiereId);
    return `<div class="pseg" style="flex:${e.min} 0 0;background:${esc(c)}33" title="${esc(e.type === 'pause' ? 'Pause' : ctx.nom(e.matiereId))} · ${e.min} min"><div style="width:${reste * 100}%;background:${esc(c)}"></div></div>`;
  }).join('');
  return {
    chrono: hms(pos.resteTotalMs), couleur: coul,
    reste: pos.termine ? 'Programme terminé' : `${esc(nomEtape)} · encore ${hms(pos.resteEtapeMs)}${pos.enPause ? ' · en pause' : ''}`,
    barre: segments, pct: `${Math.floor(pos.fait * 100)} % fait`, enPause: pos.enPause, total,
  };
}

/** Mise à jour légère (chaque seconde) : ne touche pas aux boutons. */
export function majChrono(el, ctx) {
  const t = el.querySelector('#z-total');
  if (!t) return false;
  const z = zonesChrono(ctx);
  t.textContent = formatTotal(z.r.totalMin);
  el.querySelector('#z-encours').innerHTML = z.enCoursHtml;
  el.querySelector('#z-barre').innerHTML = z.barre;
  el.querySelector('#z-chips').innerHTML = z.chips;
  const zp = el.querySelector('#z-perdu'); if (zp) zp.textContent = z.perduTxt;
  const zc = el.querySelector('#z-perdu-cours'); if (zc) zc.textContent = z.perduCourant;
  if (!!z.prog !== !!el.querySelector('#zp-reste')) return false;
  if (z.prog) el.querySelector('#zp-reste').innerHTML = z.prog.reste + ' · ' + z.prog.chrono + ' au total';
  return true;
}

export function rendreChrono(el, ctx) {
  const { jourVu, aujourdHui, enCours } = ctx;
  const { estAujourdhui, r, segs, barre, chips, enCoursHtml, prog, perduTxt, perduCourant } = zonesChrono(ctx);
  const perdusJour = ctx.perdus.filter((p) => jourDe(p.debut) === jourVu || jourDe(p.fin - 1) === jourVu).sort((a, b) => b.debut - a.debut);
  const perduListe = `<div class="liste perdu-liste-jour">
      ${perdusJour.map((p) => `<button class="ligne" data-a="perdu-modifier" data-id="${esc(p.id)}"><span class="pastille" style="background:#c0392b"></span><span class="h">${formatHeure(p.debut)} – ${formatHeure(p.fin)}</span><span class="n">Temps perdu</span><span class="d">${formatDuree((p.fin - p.debut) / 60e3)}</span></button>`).join('')}
      <button data-a="perdu-ajouter" class="ajout-perdu">+ Ajouter du temps perdu oublié</button>
    </div>`;
  const perduCarte = !estAujourdhui ? `<div class="titre">Temps perdu</div>${perduListe}` : `<div class="perdu-carte ${ctx.perduEnCours ? 'actif' : ''}">
      <div><div class="lb">${ctx.perduEnCours ? 'Tu procrastines depuis <strong id="z-perdu-cours">' + perduCourant + '</strong>' : "Temps perdu aujourd'hui"}</div><div class="pv" id="z-perdu">${perduTxt}</div></div>
      <button data-a="${ctx.perduEnCours ? 'perdu-arreter' : 'perdu-lancer'}">${ctx.perduEnCours ? "J'arrête, je retourne bosser" : 'Je procrastine'}</button>
    </div>${perduListe}`;

  const actives = ctx.matieres.filter((m) => !m.archivee);
  const actions = !estAujourdhui ? '' : prog ? '' : `<div class="actions">
      ${enCours ? '<button class="gros" data-a="pause">Pause</button>' : ''}
      <div class="lb" style="font-size:13px;color:var(--muted)">${enCours ? 'Changer de matière' : (segs.length ? 'Reprendre avec' : 'Lancer le chrono avec')}</div>
      <div class="matieres">${actives.map((m) => `<button data-a="matiere" data-id="${esc(m.id)}" class="${enCours?.matiereId === m.id ? 'actif' : ''}" style="${enCours?.matiereId === m.id ? 'color:' + esc(m.couleur) : ''}"><span class="pastille" style="background:${esc(m.couleur)}"></span><span style="color:var(--ink)">${esc(m.nom)}</span></button>`).join('')}</div>
    </div>`;

  const blocsJour = ctx.blocs.filter((b) => segs.some((s) => s.blocId === b.id));
  const liste = `<div class="titre">Blocs ${estAujourdhui ? "d'aujourd'hui" : 'du jour'}</div>
    <div class="liste">
      ${estAujourdhui && enCours ? `<div class="ligne" style="cursor:default"><span class="pastille" style="background:${esc(ctx.couleur(enCours.matiereId))}"></span><span class="h">${formatHeure(enCours.debut)} – …</span><span class="n">${esc(ctx.nom(enCours.matiereId))}</span><span class="d">en cours</span></div>` : ''}
      ${blocsJour.slice().reverse().map((b) => b.virtuel ? `<div class="ligne" style="cursor:default"><span class="pastille" style="background:${esc(ctx.couleur(b.matiereId))}"></span><span class="h">${formatHeure(b.debut)} – ${formatHeure(b.fin)}</span><span class="n">${esc(ctx.nom(b.matiereId))}</span><span class="d">programme</span></div>` : `<button class="ligne" data-a="modifier" data-id="${esc(b.id)}"><span class="pastille" style="background:${esc(ctx.couleur(b.matiereId))}"></span><span class="h">${formatHeure(b.debut)} – ${formatHeure(b.fin)}</span><span class="n">${esc(ctx.nom(b.matiereId))}</span><span class="d">${formatDuree((b.fin - b.debut) / 60e3)}</span></button>`).join('')}
      ${!blocsJour.length && !(estAujourdhui && enCours) ? '<p class="vide">Aucun bloc.</p>' : ''}
      <button data-a="ajouter" style="margin-top:4px">+ Ajouter un bloc oublié</button>
    </div>`;

  el.innerHTML = `
    <div class="top">
      <div class="nav">
        <button class="icone" data-a="jour" data-d="-1" aria-label="Jour précédent">‹</button>
        <span class="date">${esc(nomJour(jourVu))}</span>
        ${estAujourdhui ? '' : '<button class="icone" data-a="jour" data-d="1" aria-label="Jour suivant">›</button>'}
      </div>
      ${estAujourdhui ? '' : '<button class="lien" data-a="aujourdhui">Aujourd\'hui</button>'}
    </div>
    ${prog && estAujourdhui ? `<button class="bandeau-prog" data-a="onglet" data-id="minuteur"><span class="pastille" style="background:${esc(prog.couleur)}"></span><span><strong>Programme en cours</strong><br><span id="zp-reste">${prog.reste} · ${prog.chrono} au total</span></span><span class="h">Ouvrir ›</span></button>` : ''}
    <div class="total">
      <div class="lb">Total ${estAujourdhui ? "aujourd'hui" : 'ce jour-là'}</div>
      <div class="v" id="z-total">${formatTotal(r.totalMin)}</div>
      <div id="z-encours">${enCoursHtml}</div>
    </div>
    <div id="z-barre">${barre}</div>
    <div id="z-chips">${chips}</div>
    ${actions}
    ${perduCarte}
    ${liste}`;
}

function formatTotal(min) {
  const t = Math.floor(min * 60 + 1e-6);
  return `${Math.floor(t / 3600)}:${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

function chronoBloc(ms) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}

export { partiesParis };
