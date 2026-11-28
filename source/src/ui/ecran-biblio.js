import { esc, nomJour } from '../defauts.js';
import { segmentsParJour, formatDuree, ajouterJours } from '../temps.js';
import { construireLivres, etageres, hash } from '../livres.js';

const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

function assombrir(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * f));
  return `rgb(${c.join(',')})`;
}

function etagere(sem, ctx, index, livresGlobal) {
  const H = 112, bas = 96;
  let x = 10;
  const parts = [];
  let jourPrec = null;
  for (const l of sem.livres) {
    if (jourPrec && l.jour !== jourPrec) x += 4;
    jourPrec = l.jour;
    const i = livresGlobal.push(l) - 1;
    const coul = ctx.couleur(l.matiereId);
    const h = l.brochure ? Math.round(l.hauteur * 0.82) : l.hauteur;
    const w = l.epaisseur;
    const y = bas - h;
    const lab = `${ctx.nom(l.matiereId)} · ${formatDuree(l.minutes)} · ${nomJour(l.jour).toLowerCase()}`;
    let g = `<g class="livre" data-i="${i}" tabindex="0" role="img" aria-label="${esc(lab)}">`;
    g += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${l.brochure ? 0.5 : 1.2}" fill="${esc(coul)}"/>`;
    if (!l.brochure) {
      const fonce = assombrir(coul, 0.55);
      g += `<rect x="${x}" y="${y + 6}" width="${w}" height="2" fill="${fonce}"/><rect x="${x}" y="${y + h - 10}" width="${w}" height="2" fill="${fonce}"/>`;
      if (w >= 12) g += `<rect x="${x + 2.5}" y="${y + h * 0.32}" width="${w - 5}" height="${Math.min(16, h * 0.18)}" rx="1" fill="#f4ead8" opacity=".9"/>`;
      g += `<rect x="${x}" y="${y}" width="1.2" height="${h}" fill="#fff" opacity=".18"/>`;
    } else {
      g += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" opacity=".12"/>`;
    }
    g += '</g>';
    parts.push(g);
    x += w + 1;
  }
  const largeur = Math.max(340, x + 10);
  const vide = !sem.livres.length ? `<text x="${largeur / 2}" y="62" text-anchor="middle" font-size="12" fill="#c9a77f">${index === 0 ? 'Les livres de cette semaine arriveront ici.' : ''}</text>` : '';
  return `<div class="etagere"><div class="sem">Semaine du ${esc(nomJour(sem.debut, false).toLowerCase())}</div>
    <svg viewBox="0 0 ${largeur} ${H}" preserveAspectRatio="xMinYMax meet" role="group" aria-label="Étagère">
      <rect x="0" y="0" width="${largeur}" height="${H}" fill="var(--wood2)"/>
      <rect x="0" y="0" width="${largeur}" height="${H}" fill="url(#ombre)"/>
      ${vide}${parts.join('')}
      <rect x="0" y="${bas}" width="${largeur}" height="10" fill="var(--wood)"/>
      <rect x="0" y="${bas}" width="${largeur}" height="2" fill="#8a5a31"/>
      <rect x="0" y="${bas + 10}" width="${largeur}" height="6" fill="var(--wood3)"/>
    </svg></div>`;
}

export function rendreBiblio(el, ctx) {
  const segs = segmentsParJour(ctx.blocs, ctx.enCours, ctx.maintenant);
  const livres = construireLivres(segs);
  const groupes = etageres(livres, ctx.aujourdHui);
  const totalH = segs.reduce((a, s) => a + (s.fin - s.debut), 0) / 60e3;
  const global = [];
  let idx = 0;
  const html = groupes.map((g) => {
    const [y, m] = g.mois.split('-').map(Number);
    return `<div class="mois-titre">${MOIS[m - 1]} ${y}</div><div class="meuble">${g.semaines.map((s) => etagere(s, ctx, idx++, global)).join('')}</div>`;
  }).join('');

  el.innerHTML = `<div class="biblio">
    <svg width="0" height="0" style="position:absolute"><defs><linearGradient id="ombre" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset=".25" stop-color="#000" stop-opacity="0"/></linearGradient></defs></svg>
    <div class="row2" style="margin:4px 0 6px"><span class="titre" style="margin:0">Ta bibliothèque</span><span class="h">${livres.length} livre${livres.length > 1 ? 's' : ''} · ${formatDuree(totalH)}</span></div>
    <p class="h" style="font-size:13px;margin:0 0 10px">Un livre par matière et par jour · épaisseur = temps · moins de 30 min = brochure · une étagère par semaine</p>
    ${!livres.length ? '<p class="vide">Ta bibliothèque se remplira au fil de ton travail.</p>' : ''}
    ${html}
    <div class="bulle" hidden></div>
  </div>`;

  const bulle = el.querySelector('.bulle');
  const conteneur = el.querySelector('.biblio');
  const montrer = (g) => {
    const l = global[+g.dataset.i];
    if (!l) return;
    bulle.textContent = `${ctx.nom(l.matiereId)} · ${formatDuree(l.minutes)} · ${nomJour(l.jour).toLowerCase()}`;
    bulle.hidden = false;
    const r = g.getBoundingClientRect(), c = conteneur.getBoundingClientRect();
    const bw = bulle.offsetWidth;
    let left = r.left - c.left + r.width / 2 - bw / 2;
    left = Math.max(0, Math.min(left, c.width - bw));
    bulle.style.left = left + 'px';
    bulle.style.top = (r.top - c.top - bulle.offsetHeight - 8) + 'px';
  };
  conteneur.addEventListener('pointerover', (e) => { const g = e.target.closest('.livre'); if (g && e.pointerType === 'mouse') montrer(g); });
  conteneur.addEventListener('pointerout', (e) => { if (e.pointerType === 'mouse' && e.target.closest('.livre')) bulle.hidden = true; });
  conteneur.addEventListener('click', (e) => { const g = e.target.closest('.livre'); if (g) montrer(g); else bulle.hidden = true; });
  conteneur.addEventListener('focusin', (e) => { const g = e.target.closest('.livre'); if (g) montrer(g); });
}

export { hash, ajouterJours };
