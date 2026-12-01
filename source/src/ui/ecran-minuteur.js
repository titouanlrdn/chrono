import { esc } from '../defauts.js';
import { formatDuree } from '../temps.js';
import { resumeJour } from '../chrono.js';
import { zoneProgramme } from './ecran-chrono.js';
import { positionProgramme } from '../programme.js';
import { editeurProgramme } from './dialogues.js';

const fmt = (min) => (min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}` : `${min} min`);

/** Sablier : sable du haut = étapes restantes (l'étape en cours tout en bas), sable du bas = déjà fait. */
function sablier(ctx) {
  const p = ctx.programme, pos = positionProgramme(p, ctx.maintenant);
  const total = p.etapes.reduce((t, e) => t + e.min, 0) * 60e3;
  const H = 122, coul = (e) => (e.type === 'pause' ? '#c9c3b4' : ctx.couleur(e.matiereId));
  let haut = '', bas = '', yH = 160, yB = 298, debut = 0;
  p.etapes.forEach((e) => {
    const d = e.min * 60e3, fait = Math.min(d, Math.max(0, pos.ecouleMs - debut)), reste = d - fait;
    debut += d;
    const hb = (fait / total) * H, hh = (reste / total) * H;
    if (hb > 0.01) { bas += `<rect x="40" y="${(yB - hb).toFixed(2)}" width="140" height="${(hb + 0.3).toFixed(2)}" fill="${esc(coul(e))}"/>`; yB -= hb; }
    if (hh > 0.01) { haut += `<rect x="40" y="${(yH - hh).toFixed(2)}" width="140" height="${(hh + 0.3).toFixed(2)}" fill="${esc(coul(e))}"/>`; yH -= hh; }
  });
  const coule = !pos.termine && !pos.enPause;
  const filet = coule ? `<line class="filet" x1="110" y1="163" x2="110" y2="${yB.toFixed(1)}" stroke="${esc(coul(pos.etape))}" stroke-width="3" stroke-dasharray="3 4"/>` : '';
  const verre = 'M50 30H170C170 95 122 138 115 163C122 188 170 233 170 298H50C50 233 98 188 105 163C98 138 50 95 50 30Z';
  return `<svg viewBox="0 0 220 330" class="sablier" role="img" aria-label="Sablier du programme">
    <defs><clipPath id="clipH"><path d="${verre}"/><rect x="0" y="0" width="220" height="0"/></clipPath>
      <clipPath id="haut"><rect x="0" y="28" width="220" height="135"/></clipPath><clipPath id="bas"><rect x="0" y="163" width="220" height="137"/></clipPath></defs>
    <rect x="26" y="26" width="8" height="278" rx="3" fill="#7a4a22"/><rect x="186" y="26" width="8" height="278" rx="3" fill="#7a4a22"/>
    <path d="${verre}" fill="#eef4f6" opacity=".55"/>
    <g clip-path="url(#clipH)"><g clip-path="url(#haut)">${haut}</g><g clip-path="url(#bas)">${bas}</g></g>
    ${filet}
    <path d="${verre}" fill="none" stroke="#9fb3ba" stroke-width="2.5"/>
    <path d="M62 40C64 80 90 120 104 150" stroke="#fff" stroke-width="3" fill="none" opacity=".6" stroke-linecap="round"/>
    <rect x="14" y="8" width="192" height="22" rx="5" fill="#6b3f1d"/><rect x="14" y="300" width="192" height="24" rx="5" fill="#6b3f1d"/>
    <rect x="70" y="304" width="80" height="16" rx="3" fill="#c79d45"/>
    <text x="110" y="316.5" text-anchor="middle" font-size="11" font-weight="700" fill="#3a2313" font-family="Literata, Georgia, serif" id="sb-pct">${Math.floor(pos.fait * 100)} %</text>
  </svg>`;
}

export function majMinuteur(el, ctx) {
  const sb = el.querySelector('#zp-sablier');
  if (sb && ctx.programme) sb.innerHTML = sablier(ctx);
  const c = el.querySelector('#zp-chrono');
  const z = zoneProgramme(ctx);
  if (!c || !z) return false;
  c.textContent = z.chrono; c.style.color = z.couleur;
  el.querySelector('#zp-reste').innerHTML = z.reste;
  el.querySelector('#zp-pct').textContent = z.pct;
  el.querySelector('#zp-jour').textContent = formatDuree(resumeJour(ctx.blocs, ctx.enCours, ctx.aujourdHui, ctx.maintenant).totalMin);
  return true;
}

export function rendreMinuteur(el, ctx, lancer) {
  const prog = zoneProgramme(ctx);
  if (prog) {
    el.innerHTML = `<div class="minuteur">
      <div class="prog">
        <div id="zp-sablier">${sablier(ctx)}</div>
        <div class="lb">Temps restant du programme</div>
        <div class="prog-chrono" id="zp-chrono" style="color:${esc(prog.couleur)}">${prog.chrono}</div>
        <div class="prog-reste" id="zp-reste">${prog.reste}</div>
        <div class="prog-pct" id="zp-pct">${prog.pct}</div>
      </div>
      <div class="actions"><div class="deux">
        <button data-a="${prog.enPause ? 'prog-reprendre' : 'prog-pause'}" class="gros">${prog.enPause ? 'Reprendre' : 'Pause'}</button>
        <button data-a="prog-arreter">Arrêter</button></div></div>
      <p class="h" style="text-align:center;margin-top:16px">Travail aujourd'hui : <strong id="zp-jour">${formatDuree(resumeJour(ctx.blocs, ctx.enCours, ctx.aujourdHui, ctx.maintenant).totalMin)}</strong></p>
    </div>`;
    return;
  }
  const modeles = ctx.reglages.modeles || [];
  el.innerHTML = `<div class="minuteur">
    ${ctx.enCours ? `<div class="encart">Ton chrono tourne en <strong>${esc(ctx.nom(ctx.enCours.matiereId))}</strong>. Lancer un programme l'arrêtera et enregistrera ce bloc.</div>` : ''}
    <div class="titre">Mes modèles</div>
    ${modeles.length ? `<div class="liste">${modeles.map((m, i) => {
      const total = m.etapes.reduce((t, e) => t + e.min, 0);
      return `<div class="modele">
        <div class="mh"><strong>${esc(m.nom)}</strong><span class="h">${fmt(total)}</span></div>
        <div class="mini-barre">${m.etapes.map((e) => `<i style="flex:${e.min} 0 0;background:${e.type === 'pause' ? '#B4B2A9' : esc(ctx.couleur(e.matiereId))}"></i>`).join('')}</div>
        <div class="h mdet">${m.etapes.map((e) => `${e.type === 'pause' ? 'Pause' : esc(ctx.nom(e.matiereId))} ${fmt(e.min)}`).join(' · ')}</div>
        <button data-lancer="${i}" class="gros">Lancer</button>
      </div>`;
    }).join('')}</div>` : '<p class="h">Aucun modèle pour l\'instant. Prépare un programme ci-dessous et enregistre-le comme modèle.</p>'}
    <div class="carte-editeur" id="editeur"></div>
  </div>`;
  el.querySelectorAll('[data-lancer]').forEach((b) => { b.onclick = () => lancer(structuredClone(modeles[+b.dataset.lancer].etapes)); });
  editeurProgramme(el.querySelector('#editeur'), ctx, lancer);
}
