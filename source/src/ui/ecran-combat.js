// Statistiques → Combat : ton temps de travail contre celui d'un autre, comme un territoire que chacun gagne sur l'autre.
import { esc } from '../defauts.js';
import { segmentsParJour, bornesPeriode } from '../temps.js';
import { statsCombat } from '../stats.js';
import { combatAutre } from '../partage.js';
import { couleurTrace } from './apparence.js';

const K = { autres: [], t: 0, charge: false, erreur: '', terr: null, dernierN: -1 };
const PERIODES = [['jour', "Aujourd'hui"], ['semaine', 'Semaine'], ['total', 'Total']];
const MODES = [['barre', 'Barre'], ['territoire', 'Territoire']];

function charger(ctx, force = false) {
  if (!ctx.partage) { K.charge = true; if (window.__combatEssai) K.autres = window.__combatEssai; return; }
  if (!force && Date.now() - K.t < 20e3) return;
  K.t = Date.now();
  ctx.partage.lire().then((l) => { K.autres = l.filter((a) => a.stats); K.charge = true; K.erreur = ''; ctx.rafraichir(); })
    .catch(() => { K.charge = true; K.erreur = 'Impossible de récupérer les chiffres de l’autre pour l’instant.'; ctx.rafraichir(); });
}

const duree = (min) => {
  const s = Math.max(0, Math.floor(min * 60));
  return `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')} min ${String(s % 60).padStart(2, '0')} s`;
};
const pct = (x) => `${(x * 100).toLocaleString('fr-FR', { minimumFractionDigits: 5, maximumFractionDigits: 5 })} %`;

function valeurs(ctx, adv) {
  const auj = ctx.aujourdHui, deb = bornesPeriode('semaine', auj).debut;
  const moi = statsCombat(segmentsParJour(ctx.blocs, ctx.enCours, Date.now()), auj);
  const lui = combatAutre(adv, Date.now(), auj, deb) || { jour: 0, semaine: 0, total: 0 };
  const p = ctx.ui.combatPeriode || 'jour';
  const a = moi[p] || 0, b = lui[p] || 0;
  return { a, b, part: a + b > 0 ? a / (a + b) : 0.5 };
}

// Territoire : 100 × 100 cases ; chaque case a une « distance au front » (bruit doux), tu prends celles de gauche.
function ordreTerritoire() {
  if (K.terr) return K.terr;
  const n = 100, g = 8, rnd = [];
  let graine = 7;
  const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i <= g; i++) { rnd.push([]); for (let j = 0; j <= g; j++) rnd[i].push(hasard()); }
  const lisse = (t) => t * t * (3 - 2 * t);
  const bruit = (x, y) => {
    const fx = (x / n) * g, fy = (y / n) * g, i = Math.floor(fx), j = Math.floor(fy), u = lisse(fx - i), v = lisse(fy - j);
    const r = (a, b) => rnd[Math.min(g, a)][Math.min(g, b)];
    return (r(i, j) * (1 - u) + r(i + 1, j) * u) * (1 - v) + (r(i, j + 1) * (1 - u) + r(i + 1, j + 1) * u) * v;
  };
  const cles = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) cles.push([x / n + (bruit(x, y) - 0.5) * 0.35 + hasard() * 0.015, y * n + x]);
  cles.sort((p, q) => p[0] - q[0]);
  K.terr = Int32Array.from(cles.map((c) => c[1]));
  return K.terr;
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function dessinerTerritoire(canvas, part, cA, cB) {
  const N = Math.round(part * 10000);
  if (N === K.dernierN && canvas.dataset.pret) return;
  K.dernierN = N; canvas.dataset.pret = '1';
  const c = canvas.getContext('2d'), img = c.createImageData(100, 100), ordre = ordreTerritoire(), A = rgb(cA), B = rgb(cB);
  for (let k = 0; k < 10000; k++) {
    const i = ordre[k] * 4, col = k < N ? A : B, f = 0.9 + (Math.abs(Math.sin(ordre[k] * 12.9898) * 43758.5453) % 1) * 0.12;
    img.data[i] = col[0] * f; img.data[i + 1] = col[1] * f; img.data[i + 2] = col[2] * f; img.data[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
}

export function contenuCombat(ctx) {
  charger(ctx);
  const ui = ctx.ui;
  ui.combatPeriode ||= 'jour'; ui.combatMode ||= 'barre';
  const adv = K.autres.find((a) => a.user_id === ui.combatAdv) || K.autres[0];
  const seg = (liste, cle, val) => `<div class="combat-seg">${liste.map(([v, l]) => `<button data-${cle}="${v}" class="${val === v ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>`;
  if (!adv) {
    return `<div class="carte combat-vide"><p>${K.charge ? esc(K.erreur || 'Personne à affronter pour l’instant.') : 'Chargement…'}</p>
      <p class="h" style="font-size:13px">Le combat compare ton temps de travail à celui d'une autre personne qui utilise l'appli. Il faut que vous ayez tous les deux un voyage en cours et la case « Les autres voient mon voyage » cochée dans les Réglages, et que l'autre ait ouvert la nouvelle version de l'appli au moins une fois.</p></div>`;
  }
  const cA = couleurTrace(ctx.boutique?.porte), cB0 = couleurTrace(adv.look, true), cB = cB0 === cA ? '#3b6fd8' : cB0;
  const moi = ctx.reglages.nomPersonnage || 'Toi';
  return `${K.autres.length > 1 ? `<select id="combat-adv" class="combat-adv">${K.autres.map((a) => `<option value="${esc(a.user_id)}" ${a === adv ? 'selected' : ''}>${esc(a.nom)}</option>`).join('')}</select>` : ''}
    ${seg(PERIODES, 'cp', ui.combatPeriode)}
    <div class="carte combat" style="--ca:${cA};--cb:${cB}">
      <div class="combat-noms"><span><b>${esc(moi)}</b><em id="cb-etat-a"></em></span><span class="vs">contre</span><span><b>${esc(adv.nom)}</b><em id="cb-etat-b"></em></span></div>
      ${ui.combatMode === 'barre'
        ? '<div class="combat-barre"><div class="cb-a" id="cb-a"></div><div class="cb-front" id="cb-front"></div><div class="cb-b" id="cb-b"></div></div>'
        : '<canvas id="cb-terr" class="combat-terr" width="100" height="100"></canvas>'}
      <div class="combat-pct"><span id="cb-pa"></span><span id="cb-pb"></span></div>
      <div class="combat-temps"><span id="cb-ta"></span><span id="cb-tb"></span></div>
      <p class="combat-msg" id="cb-msg"></p>
    </div>
    ${seg(MODES, 'cm', ui.combatMode)}`;
}

export function brancherCombat(el, ctx) {
  el.querySelectorAll('[data-cp]').forEach((b) => b.onclick = () => { ctx.ui.combatPeriode = b.dataset.cp; ctx.rafraichir(); });
  el.querySelectorAll('[data-cm]').forEach((b) => b.onclick = () => { ctx.ui.combatMode = b.dataset.cm; K.dernierN = -1; ctx.rafraichir(); });
  const s = el.querySelector('#combat-adv');
  if (s) s.onchange = () => { ctx.ui.combatAdv = s.value; ctx.rafraichir(); };
  majCombat(el, ctx);
}

/** Appelé plusieurs fois par seconde : les pourcentages et les temps défilent. */
export function majCombat(el, ctx) {
  const adv = K.autres.find((a) => a.user_id === ctx.ui.combatAdv) || K.autres[0];
  const zone = el.querySelector('.combat');
  if (!adv || !zone) return;
  charger(ctx);
  const { a, b, part } = valeurs(ctx, adv);
  const q = (id) => el.querySelector(id);
  if (q('#cb-a')) { q('#cb-a').style.width = `${part * 100}%`; q('#cb-b').style.width = `${(1 - part) * 100}%`; q('#cb-front').style.left = `${part * 100}%`; }
  const t = q('#cb-terr');
  if (t) { const st = getComputedStyle(zone); dessinerTerritoire(t, part, st.getPropertyValue('--ca').trim(), st.getPropertyValue('--cb').trim()); }
  q('#cb-pa').textContent = pct(part); q('#cb-pb').textContent = pct(1 - part);
  q('#cb-ta').textContent = duree(a); q('#cb-tb').textContent = duree(b);
  const pz = ctx.programme?.pauses?.at(-1);
  const jeBosse = !!ctx.enCours || (!!ctx.programme && !(pz && pz.a == null));
  q('#cb-etat-a').textContent = jeBosse ? 'attaque' : ''; q('#cb-etat-b').textContent = adv.travaille ? 'attaque' : '';
  const ecart = Math.abs(a - b);
  q('#cb-msg').textContent = a === b ? 'Égalité parfaite.' : `${a > b ? 'Tu mènes' : `${adv.nom} mène`} de ${ecart >= 60 ? `${Math.floor(ecart / 60)} h ${String(Math.floor(ecart % 60)).padStart(2, '0')}` : ecart >= 1 ? `${Math.floor(ecart)} min` : `${Math.floor(ecart * 60)} s`}${jeBosse && !adv.travaille ? ' · tu gagnes du terrain' : !jeBosse && adv.travaille ? ` · ${adv.nom} gagne du terrain` : jeBosse && adv.travaille ? ' · vous travaillez tous les deux' : ''}.`;
}
