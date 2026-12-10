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

const PALETTE = ['#3b6fd8', '#2f9e44', '#f08c00', '#7048e8', '#0c8599', '#e64980', '#5c940d', '#c92a2a', '#1864ab', '#d9480f'];

/** Tous les joueurs (toi d'abord), avec leurs minutes sur la période et leur part du total. */
function joueurs(ctx) {
  const auj = ctx.aujourdHui, deb = bornesPeriode('semaine', auj).debut, p = ctx.ui.combatPeriode || 'jour';
  const moi = statsCombat(segmentsParJour(ctx.blocs, ctx.enCours, Date.now()), auj);
  const pz = ctx.programme?.pauses?.at(-1);
  const liste = [{ id: 'moi', nom: ctx.reglages.nomPersonnage || 'Toi', min: moi[p] || 0, travaille: !!ctx.enCours || (!!ctx.programme && !(pz && pz.a == null)), couleur: couleurTrace(ctx.boutique?.porte) }];
  const prises = new Set([liste[0].couleur]);
  [...K.autres].sort((x, y) => String(x.user_id).localeCompare(String(y.user_id))).forEach((a, i) => {
    let c = couleurTrace(a.look, true);
    if (prises.has(c)) c = PALETTE.find((x) => !prises.has(x)) || PALETTE[i % PALETTE.length];
    prises.add(c);
    liste.push({ id: a.user_id, nom: a.nom, min: (combatAutre(a, Date.now(), auj, deb) || {})[p] || 0, travaille: !!a.travaille, couleur: c });
  });
  const tot = liste.reduce((x, j) => x + j.min, 0);
  liste.forEach((j) => { j.part = tot > 0 ? j.min / tot : 1 / liste.length; });
  return liste;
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
  // chaque case : son angle autour du centre (un peu bruité) ; les joueurs se partagent le carré comme des parts de gâteau aux bords irréguliers
  const cles = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const ang = (Math.atan2(y - n / 2 + 0.5, x - n / 2 + 0.5) + Math.PI * 1.5) % (2 * Math.PI) / (2 * Math.PI);
    cles.push([ang + (bruit(x, y) - 0.5) * 0.08 + hasard() * 0.004, y * n + x]);
  }
  cles.sort((p, q) => p[0] - q[0]);
  K.terr = Int32Array.from(cles.map((c) => c[1]));
  return K.terr;
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function dessinerTerritoire(canvas, js) {
  const parts = js.map((j) => Math.round(j.part * 10000)), cle = parts.join(',') + js.map((j) => j.couleur).join('');
  if (cle === K.dernierN && canvas.dataset.pret) return;
  K.dernierN = cle; canvas.dataset.pret = '1';
  const c = canvas.getContext('2d'), img = c.createImageData(100, 100), ordre = ordreTerritoire(), cols = js.map((j) => rgb(j.couleur));
  let joueur = 0, limite = parts[0];
  for (let k = 0; k < 10000; k++) {
    while (k >= limite && joueur < js.length - 1) limite += parts[++joueur];
    const i = ordre[k] * 4, col = cols[joueur], f = 0.9 + (Math.abs(Math.sin(ordre[k] * 12.9898) * 43758.5453) % 1) * 0.12;
    img.data[i] = col[0] * f; img.data[i + 1] = col[1] * f; img.data[i + 2] = col[2] * f; img.data[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
}

export function contenuCombat(ctx) {
  charger(ctx);
  const ui = ctx.ui;
  ui.combatPeriode ||= 'jour'; ui.combatMode ||= 'territoire';
  const seg = (liste, cle, val) => `<div class="combat-seg">${liste.map(([v, l]) => `<button data-${cle}="${v}" class="${val === v ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>`;
  if (!K.autres.length) {
    return `<div class="carte combat-vide"><p>${K.charge ? esc(K.erreur || 'Personne d’autre sur la carte pour l’instant.') : 'Chargement…'}</p>
      <p class="h" style="font-size:13px">Le combat partage la carte entre tous ceux qui utilisent l'appli, selon leur temps de travail. Pour y apparaître, il faut un voyage en cours et la case « Les autres voient mon voyage » cochée dans les Réglages.</p></div>`;
  }
  const js = joueurs(ctx);
  return `${seg(PERIODES, 'cp', ui.combatPeriode)}
    <div class="carte combat">
      ${ui.combatMode === 'barre'
        ? `<div class="combat-barre">${js.map((j) => `<div class="cb-part" data-j="${esc(j.id)}" style="background:${j.couleur}"></div>`).join('')}</div>`
        : '<canvas id="cb-terr" class="combat-terr" width="100" height="100"></canvas>'}
      <div class="combat-joueurs">${js.map((j) => `<div class="cj" data-j="${esc(j.id)}"><span class="cj-pt" style="background:${j.couleur}"></span><span class="cj-nom"><b>${esc(j.nom)}</b><em class="cj-etat" style="color:${j.couleur}"></em></span><span class="cj-chiffres"><b class="cj-pct" style="color:${j.couleur}"></b><span class="cj-t"></span></span></div>`).join('')}</div>
      <p class="combat-msg" id="cb-msg"></p>
    </div>
    ${seg(MODES, 'cm', ui.combatMode)}`;
}

export function brancherCombat(el, ctx) {
  el.querySelectorAll('[data-cp]').forEach((b) => b.onclick = () => { ctx.ui.combatPeriode = b.dataset.cp; ctx.rafraichir(); });
  el.querySelectorAll('[data-cm]').forEach((b) => b.onclick = () => { ctx.ui.combatMode = b.dataset.cm; K.dernierN = -1; ctx.rafraichir(); });
  majCombat(el, ctx);
}

/** Appelé plusieurs fois par seconde : les pourcentages et les temps défilent. */
export function majCombat(el, ctx) {
  const zone = el.querySelector('.combat');
  if (!K.autres.length || !zone) return;
  charger(ctx);
  const js = joueurs(ctx);
  if (zone.querySelectorAll('.cj').length !== js.length) { ctx.rafraichir(); return; }
  for (const j of js) {
    const sel = `[data-j="${CSS.escape(j.id)}"]`;
    const b = zone.querySelector(`.cb-part${sel}`);
    if (b) b.style.width = `${j.part * 100}%`;
    const l = zone.querySelector(`.cj${sel}`);
    if (l) { l.querySelector('.cj-pct').textContent = pct(j.part); l.querySelector('.cj-t').textContent = duree(j.min); l.querySelector('.cj-etat').textContent = j.travaille ? 'attaque' : ''; }
  }
  const t = zone.querySelector('#cb-terr');
  if (t) dessinerTerritoire(t, js);
  const tri = [...js].sort((x, y) => y.min - x.min), att = js.filter((j) => j.travaille);
  const ecart = tri.length > 1 ? tri[0].min - tri[1].min : 0;
  const qui = (l) => {
    const autres = l.filter((j) => j.id !== 'moi').map((j) => j.nom), moi = l.some((j) => j.id === 'moi');
    const noms = autres.length > 1 ? `${autres.slice(0, -1).join(', ')} et ${autres.at(-1)}` : autres[0];
    if (moi && !autres.length) return 'tu gagnes';
    if (moi) return `${noms} et toi gagnez`;
    return `${noms} ${autres.length > 1 ? 'gagnent' : 'gagne'}`;
  };
  const fmt = (e) => (e >= 60 ? `${Math.floor(e / 60)} h ${String(Math.floor(e % 60)).padStart(2, '0')}` : e >= 1 ? `${Math.floor(e)} min` : `${Math.floor(e * 60)} s`);
  zone.querySelector('#cb-msg').textContent = (ecart <= 0 ? 'Égalité en tête.' : `${tri[0].id === 'moi' ? 'Tu mènes' : `${tri[0].nom} mène`} avec ${fmt(ecart)} d'avance`) + (att.length ? ` · ${qui(att)} du terrain.` : '.');
}
