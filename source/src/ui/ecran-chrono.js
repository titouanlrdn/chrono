import { esc, nomJour } from '../defauts.js';
import { formatDuree, formatHeure, partiesParis } from '../temps.js';
import { resumeJour } from '../chrono.js';
import { positionProgramme } from '../programme.js';
import { arcsJournee, angleHeure } from '../horloge.js';

export function zonesChrono(ctx) {
  const { jourVu, aujourdHui, enCours, maintenant } = ctx;
  const estAujourdhui = jourVu === aujourdHui;
  const r = resumeJour(ctx.blocs, enCours, jourVu, maintenant);
  const segs = r.segments;

  const barre = horloge(ctx, segs, estAujourdhui);

  const parMat = Object.entries(r.parMatiere).sort((a, b) => b[1] - a[1]);
  const chips = parMat.length ? `<div class="chips">${parMat.map(([id, m]) => `<span class="chip"><span class="pastille" style="background:${esc(ctx.couleur(id))}"></span>${esc(ctx.nom(id))} ${formatDuree(m)}</span>`).join('')}</div>` : '';

  const enCoursHtml = ctx.programme ? '' : estAujourdhui && enCours
    ? `<div><span class="encours"><span class="pastille" style="background:${esc(ctx.couleur(enCours.matiereId))}"></span>${esc(ctx.nom(enCours.matiereId))} · ${chronoBloc(maintenant - enCours.debut)} en cours</span></div>`
    : estAujourdhui ? `<div><span class="encours" style="color:var(--muted)">${segs.length ? 'En pause' : 'Choisis une matière pour commencer'}</span></div>` : '';
  return { estAujourdhui, r, segs, barre, chips, enCoursHtml, prog: zoneProgramme(ctx) };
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
  if (!!z.prog !== !!el.querySelector('#zp-reste')) return false;
  if (z.prog) el.querySelector('#zp-reste').innerHTML = z.prog.reste + ' · ' + z.prog.chrono + ' au total';
  return true;
}

export function rendreChrono(el, ctx) {
  const { jourVu, aujourdHui, enCours } = ctx;
  const { estAujourdhui, r, segs, barre, chips, enCoursHtml, prog } = zonesChrono(ctx);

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
    <div id="z-barre">${barre}</div>
    <div class="total">
      <div class="lb">Total ${estAujourdhui ? "aujourd'hui" : 'ce jour-là'}</div>
      <div class="v" id="z-total">${formatTotal(r.totalMin)}</div>
      <div id="z-encours">${enCoursHtml}</div>
    </div>
    <div id="z-chips">${chips}</div>
    ${actions}
    ${liste}`;
}

function formatTotal(min) {
  const t = Math.floor(min);
  return `${Math.floor(t / 60)} h ${String(t % 60).padStart(2, '0')}`;
}

function chronoBloc(ms) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}

export { partiesParis };

function arc(cx, cy, r, de, a) {
  const rad = (d) => ((d - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(de)), y1 = cy + r * Math.sin(rad(de));
  const fin = Math.min(a, de + 359.99);
  const x2 = cx + r * Math.cos(rad(fin)), y2 = cy + r * Math.sin(rad(fin));
  return `M${x1.toFixed(2)} ${y1.toFixed(2)}A${r} ${r} 0 ${fin - de > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/** Pendule de classe : heure réelle + anneaux de la journée (intérieur = matin, extérieur = après-midi et soir). */
function horloge(ctx, segs, estAujourdhui) {
  const C = 150, R_SOIR = 121, R_MATIN = 108;
  const pistes = `<circle cx="${C}" cy="${C}" r="${R_SOIR}" fill="none" stroke="#e9dfc8" stroke-width="10"/><circle cx="${C}" cy="${C}" r="${R_MATIN}" fill="none" stroke="#efe7d4" stroke-width="10"/>`;
  const arcs = arcsJournee(segs).map((x) => `<path d="${arc(C, C, x.anneau === 'soir' ? R_SOIR : R_MATIN, x.de, x.a)}" stroke="${esc(ctx.couleur(x.matiereId))}" stroke-width="10" fill="none"><title>${esc(ctx.nom(x.matiereId))}</title></path>`).join('');
  let graduations = '';
  for (let i = 0; i < 60; i++) {
    const ang = (i * 6 - 90) * Math.PI / 180, long = i % 5 === 0;
    const r1 = long ? 88 : 93, r2 = 99;
    graduations += `<line x1="${(C + r1 * Math.cos(ang)).toFixed(1)}" y1="${(C + r1 * Math.sin(ang)).toFixed(1)}" x2="${(C + r2 * Math.cos(ang)).toFixed(1)}" y2="${(C + r2 * Math.sin(ang)).toFixed(1)}" stroke="#2b2118" stroke-width="${long ? 3 : 1}"/>`;
  }
  let chiffres = '';
  for (let h = 1; h <= 12; h++) {
    const ang = (h * 30 - 90) * Math.PI / 180;
    chiffres += `<text x="${(C + 74 * Math.cos(ang)).toFixed(1)}" y="${(C + 74 * Math.sin(ang) + 7).toFixed(1)}" text-anchor="middle" font-size="20" font-weight="600" font-family="Literata, Georgia, serif" fill="#2b2118">${h}</text>`;
  }
  let aiguilles = '';
  if (estAujourdhui) {
    const now = ctx.maintenant, p = new Date(now);
    const angH = angleHeure(now), angM = ((angH % 30) / 30) * 360, angS = (Math.floor(now / 1000) % 60) * 6;
    const main = (ang, l, w, c) => `<line x1="${C}" y1="${C}" x2="${(C + l * Math.sin(ang * Math.PI / 180)).toFixed(1)}" y2="${(C - l * Math.cos(ang * Math.PI / 180)).toFixed(1)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
    aiguilles = main(angH, 46, 6, '#2b2118') + main(angM, 66, 4, '#2b2118') + main(angS, 74, 1.5, '#b3261e') + `<circle cx="${C}" cy="${C}" r="5" fill="#2b2118"/><circle cx="${C}" cy="${C}" r="2" fill="#b3261e"/>`;
    void p;
  }
  return `<svg viewBox="0 0 300 300" class="horloge" role="img" aria-label="Pendule de la journée">
    <circle cx="${C}" cy="${C}" r="148" fill="#6b3f1d"/><circle cx="${C}" cy="${C}" r="141" fill="#8a5a2e"/><circle cx="${C}" cy="${C}" r="134" fill="#fbf5e6"/>
    ${pistes}${arcs}${graduations}${chiffres}
    <text x="${C}" y="${C + 34}" text-anchor="middle" font-size="9" letter-spacing="2" fill="#8a7a63" font-family="Literata, Georgia, serif">ÉCOLE</text>
    ${aiguilles}
  </svg>
  <p class="legende-horloge">Anneau intérieur : matin · anneau extérieur : après-midi et soir</p>`;
}
