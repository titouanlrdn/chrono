import { esc } from '../defauts.js';
import { segmentsParJour, formatDuree } from '../temps.js';
import { simuler, abordable, heuresTravail, COUCHES, OUTILS, EQUIPEMENTS, RESSOURCES, RAYON, coucheA } from '../jeu.js';

const COUL = {
  croute: '#8b6b4a', lithosphere: '#5f7f5a', asthenosphere: '#7a3f22', manteau: '#9c2f1c', 'noyau-externe': '#e0861c', 'noyau-interne': '#f3cf55',
};
const REPERES = [
  [4, 'Mine la plus profonde (Mponeng)'], [12.262, 'Forage de Kola : record humain'], [35, 'Moho : fin de la croûte'],
  [150, 'Les diamants commencent'], [200, 'Fin de la lithosphère'], [410, 'Zone de transition'], [660, 'Début du manteau inférieur'],
  [2890, 'Début du noyau'], [5150, 'Noyau interne solide'], [6371, 'CENTRE DE LA TERRE'],
];

const fmtKm = (km) => km < 1 ? `${Math.round(km * 1000)} m` : km < 100 ? `${km.toFixed(1).replace('.', ',')} km` : `${Math.round(km).toLocaleString('fr-FR')} km`;
const fmtV = (v) => v < 1 ? `${Math.round(v * 1000)} m` : `${v.toFixed(v < 10 ? 2 : 1).replace('.', ',')} km`;
const hashN = (n) => { let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };

function etatJeu(ctx) {
  const segs = segmentsParJour(ctx.blocs, ctx.enCours, ctx.maintenant);
  const h = heuresTravail(segs);
  return { h, e: simuler(h, ctx.jeu?.achats || []) };
}

function coupe(e, actif) {
  const W = 220, H = 400;
  const prof = e.km <= RAYON ? e.km : 2 * RAYON - e.km;
  const S = Math.max(1.2, prof * 0.9 + 0.8);
  const haut = Math.max(-0.12 * S, prof - 0.42 * S);
  const y = (d) => ((d - haut) / S) * H;
  let g = `<rect x="0" y="0" width="${W}" height="${H}" fill="#9fd3f0"/>`;
  if (y(0) > 0) g += `<rect x="0" y="${y(0) - 4}" width="${W}" height="4" fill="#5aa13b"/>`;
  for (const c of COUCHES) {
    const y1 = Math.max(0, y(c.de)), y2 = Math.min(H, y(c.a));
    if (y2 > y1) g += `<rect x="0" y="${y1}" width="${W}" height="${y2 - y1}" fill="${COUL[c.id]}"/>`;
  }
  const cellule = 2 ** Math.floor(Math.log2(S / 9));
  const k0 = Math.floor(Math.max(0, haut) / cellule), k1 = Math.ceil((haut + S) / cellule);
  for (let k = k0; k <= k1; k++) {
    for (let j = 0; j < 3; j++) {
      const d = (k + hashN(k * 7 + j)) * cellule;
      if (d < 0 || d > RAYON) continue;
      const x = 12 + hashN(k * 13 + j * 5 + 1) * (W - 24), yy = y(d), c = coucheA(d).id, r = hashN(k * 3 + j);
      if (Math.abs(x - 110) < 14) continue;
      if (c === 'croute') g += d < 0.3 && r < 0.5 ? `<ellipse cx="${x}" cy="${yy}" rx="9" ry="3" fill="#4f8fc0" opacity=".7"/>` : r < 0.15 ? `<path d="M${x - 6} ${yy}q6 -7 12 0q-6 5 -12 0z" fill="#d9c7a3" opacity=".8"/>` : `<ellipse cx="${x}" cy="${yy}" rx="${4 + r * 6}" ry="${3 + r * 3}" fill="#6e5238" opacity=".7"/>`;
      else if (c === 'lithosphere') g += d > 150 && r < 0.45 ? `<path d="M${x} ${yy - 6}l5 6l-5 6l-5 -6z" fill="#dff6ff" stroke="#8fd3ef" stroke-width="1"/>` : `<ellipse cx="${x}" cy="${yy}" rx="${4 + r * 6}" ry="3" fill="#47663f" opacity=".8"/>`;
      else if (c === 'asthenosphere') g += r < 0.5 ? `<ellipse cx="${x}" cy="${yy}" rx="${6 + r * 10}" ry="${4 + r * 4}" fill="#f2641c" opacity=".85"/>` : `<path d="M${x} ${yy - 5}l4 5l-4 5l-4 -5z" fill="#9be15d"/>`;
      else if (c === 'manteau') g += r < 0.3 ? `<path d="M${x} ${yy - 4}l3 4l-3 4l-3 -4z" fill="#9be15d"/>` : `<circle cx="${x}" cy="${yy}" r="${3 + r * 6}" fill="#e2552a" opacity=".55"/>`;
      else if (c === 'noyau-externe') g += `<path d="M${x - 12} ${yy}q6 -4 12 0t12 0" stroke="#ffd27a" stroke-width="2" fill="none" opacity=".8"/>`;
      else g += `<circle cx="${x}" cy="${yy}" r="${2 + r * 3}" fill="#fff6c8" opacity=".9"/>`;
    }
  }
  for (const [d, t] of REPERES) {
    const yy = y(d);
    if (yy < 8 || yy > H - 4) continue;
    g += `<line x1="0" x2="${W}" y1="${yy}" y2="${yy}" stroke="#fff" stroke-dasharray="3 4" opacity=".55"/><text x="4" y="${yy - 4}" font-size="10" fill="#fff" opacity=".9">${esc(t)} · ${fmtKm(d)}</text>`;
  }
  const yb = y(prof);
  g += `<rect x="104" y="${Math.max(0, y(0))}" width="12" height="${Math.max(0, yb - Math.max(0, y(0)))}" fill="#21170f" opacity=".85"/>`;
  g += `<g class="mineur ${actif ? 'actif' : ''}" transform="translate(110 ${yb})">
      <rect x="-5" y="-22" width="10" height="13" rx="3" fill="#2f6fb5"/>
      <circle cx="0" cy="-27" r="5" fill="#f2c9a0"/>
      <path d="M-6 -30a6 6 0 0 1 12 0z" fill="#f5c518"/><circle cx="0" cy="-32" r="1.6" fill="#fff8b0"/>
      <rect x="-5" y="-9" width="4" height="9" fill="#333"/><rect x="1" y="-9" width="4" height="9" fill="#333"/>
      <g class="pioche"><line x1="4" y1="-18" x2="13" y2="-4" stroke="#7a4b23" stroke-width="2"/><path d="M8 -4q6 -3 10 2" stroke="#999" stroke-width="2.5" fill="none"/></g>
    </g>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="coupe" role="img" aria-label="Coupe du sol autour du mineur">${g}</svg>`;
}

function miniTerre(e) {
  const R = 70, cx = 80, cy = 80;
  let g = '';
  for (const c of COUCHES) g += `<circle cx="${cx}" cy="${cy}" r="${R * (1 - c.de / RAYON)}" fill="${COUL[c.id]}"/>`;
  const yd = cy - R + (Math.min(e.km, 2 * RAYON) / RAYON) * R;
  g += `<line x1="${cx}" y1="${cy - R}" x2="${cx}" y2="${yd}" stroke="#21170f" stroke-width="3"/>`;
  g += `<circle cx="${cx}" cy="${yd}" r="5" fill="#f5c518" stroke="#21170f" stroke-width="1.5"/>`;
  g += `<text x="${cx}" y="${cy - R - 4}" text-anchor="middle" font-size="10" fill="var(--muted)">Versailles</text><text x="${cx}" y="${cy + R + 12}" text-anchor="middle" font-size="10" fill="var(--muted)">Antipodes</text>`;
  return `<svg viewBox="0 -12 160 186" class="mini" role="img" aria-label="Position dans la Terre">${g}</svg>`;
}

function coutHtml(cout, inv) {
  return Object.entries(cout).map(([r, n]) => `<span class="${(inv[r] || 0) >= n ? '' : 'manque'}">${Math.floor(Math.min(inv[r] || 0, n))}/${n} ${esc(RESSOURCES[r].toLowerCase())}</span>`).join(' · ');
}

function zonesVivantes(ctx) {
  const { h, e } = etatJeu(ctx);
  const actif = !!ctx.enCours;
  const objectif = e.centreAtteint ? 2 * RAYON : RAYON;
  const pct = Math.min(100, (e.km / objectif) * 100);
  const reste = e.vitesse > 0 ? (objectif - e.km) / e.vitesse : null;
  const outil = [...OUTILS].reverse().find((o) => e.possede.has(o.id));
  return {
    h, e,
    tete: `<div class="row2"><span class="titre" style="margin:0">${e.antipodes ? 'Arrivé aux Antipodes !' : e.centreAtteint ? 'Cap sur les Antipodes' : 'Cap sur le centre de la Terre'}</span><span class="h">${formatDuree(h * 60)} de travail</span></div>
      <div class="kmbig">${fmtKm(e.km <= RAYON ? e.km : e.km)} <span class="h">/ ${objectif.toLocaleString('fr-FR')} km</span></div>
      <div class="barre fine" style="height:10px"><div style="width:${pct}%;background:#e0861c"></div></div>`,
    coupe: coupe(e, actif),
    mini: miniTerre(e),
    couche: `<div class="encart couche"><strong>${esc(e.couche.nom)}</strong> · ${fmtKm(e.km <= RAYON ? e.km : 2 * RAYON - e.km)} de profondeur · ${esc(e.couche.temp)}<br>${esc(e.couche.texte)}</div>`,
    vitesse: `<div class="vit"><div><div class="h">Vitesse</div><strong>${e.bloque ? 'à l\'arrêt' : fmtV(e.vitesse) + ' par heure de travail'}</strong></div>
      <div><div class="h">Outil</div><strong>${esc(outil.nom)} ×${String(e.mult).replace('.', ',')}</strong></div>
      <div><div class="h">${e.centreAtteint ? 'Antipodes' : 'Centre'} à cette vitesse</div><strong>${reste === null ? '—' : reste > 5000 ? 'achète un outil' : '≈ ' + formatDuree(reste * 60)}</strong></div></div>
      <div class="h" style="font-size:13px">${actif ? 'Ton mineur creuse pendant que le chrono tourne.' : 'Chrono en pause : ton mineur se repose.'}</div>`,
    inventaire: `<div class="chips">${Object.entries(e.inventaire).filter(([, n]) => n >= 1).map(([r, n]) => `<span class="chip">${esc(RESSOURCES[r])} : ${Math.floor(n)}</span>`).join('') || '<span class="h">Rien pour l\'instant : creuse !</span>'}</div>`,
    signature: [...OUTILS, ...EQUIPEMENTS].map((a) => (e.possede.has(a.id) ? 'p' : abordable(a.id, e) ? 'a' : 'n')).join('') + (e.bloque?.equipement || ''),
  };
}

export function majForage(el, ctx) {
  const z0 = el.querySelector('#f-tete');
  if (!z0) return false;
  const z = zonesVivantes(ctx);
  if (z.signature !== el.dataset.sig) return false;
  for (const k of ['tete', 'coupe', 'mini', 'couche', 'vitesse', 'inventaire']) el.querySelector('#f-' + k).innerHTML = z[k];
  return true;
}

export function rendreForage(el, ctx) {
  const z = zonesVivantes(ctx);
  const e = z.e;
  const bloque = e.bloque ? EQUIPEMENTS.find((q) => q.id === e.bloque.equipement) : null;
  const article = (a, type) => {
    const etatA = e.possede.has(a.id) ? 'possede' : abordable(a.id, e) ? 'ok' : 'non';
    return `<div class="article ${etatA}"><div><strong>${esc(a.nom)}</strong> <span class="h">${type === 'outil' ? '×' + String(a.mult).replace('.', ',') : esc(a.pourquoi)}</span><div class="cout">${etatA === 'possede' ? 'Possédé' : a.id === 'bois' ? '' : coutHtml(a.cout, e.inventaire)}</div></div>
      ${etatA === 'possede' ? '<span class="ok-mark">✓</span>' : `<button data-achat="${esc(a.id)}" ${etatA === 'ok' ? '' : 'aria-disabled="true"'}>Acheter</button>`}</div>`;
  };
  el.dataset.sig = z.signature;
  el.innerHTML = `<div class="forage">
    <div id="f-tete">${z.tete}</div>
    ${bloque ? `<div class="encart alerte">Ton mineur est arrêté à ${fmtKm(bloque.frontiere)} : il lui faut la <strong>${esc(bloque.nom)}</strong> ${esc(bloque.pourquoi)}. Ses trouvailles continuent d'arriver.</div>` : ''}
    <div class="scene"><div id="f-coupe">${z.coupe}</div><div class="cote"><div id="f-mini">${z.mini}</div></div></div>
    <div id="f-couche">${z.couche}</div>
    <div id="f-vitesse">${z.vitesse}</div>
    <div class="titre">Trouvailles</div><div id="f-inventaire">${z.inventaire}</div>
    <div class="titre">Équipements obligatoires</div><div class="liste">${EQUIPEMENTS.map((a) => article(a, 'equipement')).join('')}</div>
    <div class="titre">Outils</div><div class="liste">${OUTILS.map((a) => article(a, 'outil')).join('')}</div>
    <p class="erreur" id="f-msg" role="status"></p>
  </div>`;
  el.querySelector('.forage').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-achat]');
    if (!b) return;
    const { h, e: now } = etatJeu(ctx);
    if (!abordable(b.dataset.achat, now)) { el.querySelector('#f-msg').textContent = 'Il te manque encore des trouvailles pour cet achat.'; return; }
    const achats = [...(ctx.jeu?.achats || []), { id: b.dataset.achat, h: Math.round(h * 1000) / 1000 }];
    ctx.appliquer([{ op: 'set', cle: 'jeu', valeur: { achats } }]);
  });
}
