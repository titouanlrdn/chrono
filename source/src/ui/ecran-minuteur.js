import { esc } from '../defauts.js';
import { formatDuree } from '../temps.js';
import { resumeJour } from '../chrono.js';
import { zoneProgramme } from './ecran-chrono.js';
import { editeurProgramme } from './dialogues.js';

const fmt = (min) => (min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}` : `${min} min`);

export function majMinuteur(el, ctx) {
  const c = el.querySelector('#zp-chrono');
  const z = zoneProgramme(ctx);
  if (!c || !z) return false;
  c.textContent = z.chrono; c.style.color = z.couleur;
  el.querySelector('#zp-reste').innerHTML = z.reste;
  el.querySelector('#zp-barre').innerHTML = z.barre;
  el.querySelector('#zp-pct').textContent = z.pct;
  el.querySelector('#zp-jour').textContent = formatDuree(resumeJour(ctx.blocs, ctx.enCours, ctx.aujourdHui, ctx.maintenant).totalMin);
  return true;
}

export function rendreMinuteur(el, ctx, lancer) {
  const prog = zoneProgramme(ctx);
  if (prog) {
    el.innerHTML = `<div class="minuteur">
      <div class="prog">
        <div class="lb">Temps restant du programme</div>
        <div class="prog-chrono" id="zp-chrono" style="color:${esc(prog.couleur)}">${prog.chrono}</div>
        <div class="prog-reste" id="zp-reste">${prog.reste}</div>
        <div class="prog-barre" id="zp-barre">${prog.barre}</div>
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
