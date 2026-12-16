import { esc, nomJour } from '../defauts.js';
import { segmentsParJour, formatDuree, ajouterJours } from '../temps.js';
import { construireLivres, etageres, epaissirSelonPlusRemplie, hash, rangees, LARGEUR_ETAGERE, ESPACE_LIVRES, ESPACE_JOURS, MARGE_ETAGERE } from '../livres.js';

const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

function assombrir(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * f));
  return `rgb(${c.join(',')})`;
}

const LARGEUR = LARGEUR_ETAGERE;

function planche(livres, ctx, livresGlobal, texteVide, etiquette = '') {
  const H = 124, bas = 96;
  let x = MARGE_ETAGERE, jourPrec = null;
  const parts = [];
  for (const l of livres) {
    if (jourPrec && l.jour !== jourPrec) x += ESPACE_JOURS;
    jourPrec = l.jour;
    const i = livresGlobal.push(l) - 1;
    const coul = ctx.couleur(l.matiereId);
    const h = l.brochure ? Math.round(l.hauteur * 0.82) : l.hauteur;
    const w = l.epaisseur, y = bas - h;
    const lab = `${ctx.nom(l.matiereId)} · ${formatDuree(l.minutes)} · ${nomJour(l.jour).toLowerCase()}`;
    const D = Math.min(5, 2 + w * 0.12), dy = D * 0.55;
    let g = `<g class="livre" data-i="${i}" tabindex="0" role="img" aria-label="${esc(lab)}">`;
    g += `<polygon points="${x + w},${y + 2} ${x + w + D + 1.5},${y + 2 - dy} ${x + w + D + 1.5},${bas} ${x + w},${bas}" fill="#000" opacity=".28"/>`;
    g += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${l.brochure ? 0.5 : 1.2}" fill="${esc(coul)}"/>`;
    if (!l.brochure) {
      const fonce = assombrir(coul, 0.55);
      g += `<rect x="${x}" y="${y + 6}" width="${w}" height="2" fill="${fonce}"/><rect x="${x}" y="${y + h - 10}" width="${w}" height="2" fill="${fonce}"/>`;
      if (w >= 12) g += `<rect x="${x + 2.5}" y="${y + h * 0.32}" width="${w - 5}" height="${Math.min(16, h * 0.18)}" rx="1" fill="#f4ead8" opacity=".9"/>`;
    }
    g += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#dos)"/>`;
    const fonceDessus = assombrir(coul, 0.7);
    g += `<polygon points="${x},${y} ${x + w},${y} ${x + w + D},${y - dy} ${x + D},${y - dy}" fill="#efe2c4" stroke="${fonceDessus}" stroke-width=".8" stroke-linejoin="round"/>`;
    if (w >= 6) for (let k = 1; k <= 2; k++) { const t = k / 3; g += `<line x1="${x + 1.2 + D * t}" y1="${y - dy * t}" x2="${x + w - 1.2 + D * t}" y2="${y - dy * t}" stroke="#cdbb95" stroke-width=".5"/>`; }
    parts.push(g + '</g>');
    x += w + ESPACE_LIVRES;
  }
  const vide = !livres.length && texteVide ? `<text x="${LARGEUR / 2}" y="62" text-anchor="middle" font-size="12" fill="#c9a77f">${texteVide}</text>` : '';
  return `<svg viewBox="0 0 ${LARGEUR} ${H}" role="group" aria-label="Étagère">
      <rect x="0" y="0" width="${LARGEUR}" height="${H}" fill="var(--wood2)"/>
      <rect x="0" y="0" width="${LARGEUR}" height="${H}" fill="url(#ombre)"/>
      ${vide}${parts.join('')}
      <rect x="0" y="${bas}" width="${LARGEUR}" height="24" fill="var(--wood)"/>
      <rect x="0" y="${bas}" width="${LARGEUR}" height="2" fill="#a06c3c"/>
      <rect x="0" y="${bas + 22}" width="${LARGEUR}" height="6" fill="#00000055"/>
      ${etiquette ? `<text x="12" y="${bas + 17}" font-size="15" letter-spacing=".3" fill="#f3e2c2" opacity=".9" font-family="Literata, Georgia, serif">${etiquette}</text>` : ''}
    </svg>`;
}

function etagere(sem, ctx, index, livresGlobal) {
  const r = rangees(sem.livres);
  const nom = esc('Semaine du ' + nomJour(sem.debut, false).toLowerCase());
  return `<div class="etagere">${r.map((liv, k) => planche(liv, ctx, livresGlobal, index === 0 ? 'Les livres de cette semaine arriveront ici.' : '', k === 0 ? nom : '')).join('')}</div>`;
}

export function rendreBiblio(el, ctx) {
  const segs = segmentsParJour(ctx.blocs, ctx.enCours, ctx.maintenant);
  const livres = construireLivres(segs);
  const groupes = etageres(livres, ctx.aujourdHui);
  // la semaine la plus remplie fait une planche pleine ; toutes les autres sont à la même échelle
  epaissirSelonPlusRemplie(groupes.flatMap((g) => g.semaines));
  const totalH = segs.reduce((a, s) => a + (s.fin - s.debut), 0) / 60e3;
  const global = [];
  let idx = 0;
  const html = groupes.map((g) => {
    const [y, m] = g.mois.split('-').map(Number);
    return `<div class="plaque-zone"><span class="plaque">${MOIS[m - 1]} ${y}</span></div><div class="meuble">${g.semaines.map((s) => etagere(s, ctx, idx++, global)).join('')}</div>`;
  }).join('');

  el.innerHTML = `<div class="biblio">
    <svg width="0" height="0" style="position:absolute"><defs><linearGradient id="ombre" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset=".25" stop-color="#000" stop-opacity="0"/></linearGradient><linearGradient id="dos" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset=".3" stop-color="#fff" stop-opacity=".16"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient></defs></svg>
    <div class="fronton">
      <div class="plaque grande">Ta bibliothèque</div>
      <div class="compte">${livres.length} livre${livres.length > 1 ? 's' : ''} · ${formatDuree(totalH)} de travail</div>
      <div class="regle">Un livre par matière et par jour · épaisseur proportionnelle au temps · moins de 30 min : brochure · une étagère par semaine</div>
    </div>
    ${!livres.length ? '<p class="regle" style="text-align:center;padding:8px 0">Ta bibliothèque se remplira au fil de ton travail.</p>' : ''}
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
