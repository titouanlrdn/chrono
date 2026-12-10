// Statistiques → Combat : ton temps de travail contre celui d'un autre, comme un territoire que chacun gagne sur l'autre.
import { esc } from '../defauts.js';
import { segmentsParJour, bornesPeriode } from '../temps.js';
import { statsCombat } from '../stats.js';
import { combatAutre } from '../partage.js';
import { couleurTrace } from './apparence.js';

const K = { autres: [], t: 0, charge: false, erreur: '' };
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

// adversaires cochés (liste d'identifiants) ; liste vide = tout le monde
const contre = () => { try { const v = JSON.parse(localStorage.getItem('chrono.combatContre') || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const garderContre = (l) => { try { localStorage.setItem('chrono.combatContre', JSON.stringify(l)); } catch { /* stockage indisponible */ } };
const PALETTE = ['#3b6fd8', '#2f9e44', '#f08c00', '#7048e8', '#0c8599', '#e64980', '#5c940d', '#c92a2a', '#1864ab', '#d9480f'];

/** Tous les joueurs (toi d'abord), avec leurs minutes sur la période et leur part du total. */
function joueurs(ctx) {
  const auj = ctx.aujourdHui, deb = bornesPeriode('semaine', auj).debut, p = ctx.ui.combatPeriode || 'jour';
  const moi = statsCombat(segmentsParJour(ctx.blocs, ctx.enCours, Date.now()), auj);
  const pz = ctx.programme?.pauses?.at(-1);
  const liste = [{ id: 'moi', nom: ctx.reglages.nomPersonnage || 'Toi', min: moi[p] || 0, travaille: !!ctx.enCours || (!!ctx.programme && !(pz && pz.a == null)), couleur: couleurTrace(ctx.boutique?.porte) }];
  const prises = new Set([liste[0].couleur]);
  const coches = contre().filter((id) => K.autres.some((a) => a.user_id === id));
  [...K.autres].sort((x, y) => String(x.user_id).localeCompare(String(y.user_id))).forEach((a, i) => {
    if (coches.length && !coches.includes(a.user_id)) return;
    let c = couleurTrace(a.look, true);
    if (prises.has(c)) c = PALETTE.find((x) => !prises.has(x)) || PALETTE[i % PALETTE.length];
    prises.add(c);
    liste.push({ id: a.user_id, nom: a.nom, min: (combatAutre(a, Date.now(), auj, deb) || {})[p] || 0, travaille: !!a.travaille, couleur: c });
  });
  const tot = liste.reduce((x, j) => x + j.min, 0);
  liste.forEach((j) => { j.part = tot > 0 ? j.min / tot : 1 / liste.length; });
  return liste;
}

// Territoire : 100 × 100 cases. Chaque joueur a une « capitale » ; une case revient au joueur qui la « tire » le plus fort :
// proximité de sa capitale + un relief propre à chacun (bruit doux à plusieurs échelles) + un poids qui grandit avec son temps.
// Les poids sont ajustés pour que chacun ait exactement sa part de cases : les frontières sont des courbes organiques
// qui glissent doucement quand les pourcentages changent.
const N = 100, CASES = N * N;
const T = { reliefs: [], poids: [], ids: [], cle: '' };

function relief(k) {
  if (T.reliefs[k]) return T.reliefs[k];
  let graine = 1000 + k * 7919;
  const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
  const r = new Float32Array(CASES);
  for (const [g, amp] of [[3, 1], [7, 0.4], [16, 0.12]]) {
    const v = Array.from({ length: (g + 1) * (g + 1) }, hasard);
    const lisse = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = (x / N) * g, fy = (y / N) * g, i = Math.floor(fx), j = Math.floor(fy), u = lisse(fx - i), w = lisse(fy - j);
      const at = (a, b) => v[Math.min(g, b) * (g + 1) + Math.min(g, a)];
      r[y * N + x] += amp * ((at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w);
    }
  }
  return (T.reliefs[k] = r);
}

function capitales(n) {
  if (n === 1) return [[0.5, 0.5]];
  if (n === 2) return [[0.25, 0.45], [0.75, 0.55]];
  return Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + (i / n) * 2 * Math.PI; return [0.5 + 0.32 * Math.cos(a), 0.5 + 0.32 * Math.sin(a)]; });
}

/** Attribue les 10 000 cases selon les parts (exactes), en partant des poids du calcul précédent. */
function repartir(parts, ids) {
  const n = parts.length, quotas = parts.map((p) => Math.round(p * CASES));
  quotas[quotas.indexOf(Math.max(...quotas))] += CASES - quotas.reduce((x, q) => x + q, 0);
  if (T.ids.join() !== ids.join()) { T.poids = new Array(n).fill(0); T.ids = ids; }
  const cap = capitales(n), rel = ids.map((_, k) => relief(k));
  const base = Array.from({ length: n }, (_, k) => {
    const b = new Float32Array(CASES);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) b[y * N + x] = -Math.hypot(x / N - cap[k][0], y / N - cap[k][1]) + 0.17 * rel[k][y * N + x];
    return b;
  });
  const proprio = new Int8Array(CASES), w = T.poids;
  for (let it = 0; it < 80; it++) {
    const cnt = new Array(n).fill(0);
    for (let c = 0; c < CASES; c++) {
      let best = 0, bv = -Infinity;
      for (let k = 0; k < n; k++) { const v = base[k][c] + w[k]; if (v > bv) { bv = v; best = k; } }
      proprio[c] = best; cnt[best]++;
    }
    let ecart = 0;
    for (let k = 0; k < n; k++) { ecart += Math.abs(quotas[k] - cnt[k]); w[k] += ((quotas[k] - cnt[k]) / CASES) * 0.6; }
    if (ecart <= 2 * n) break;
  }
  // ajustement exact : les cases en trop passent au voisin en manque qui les « tire » le plus
  const cnt = new Array(n).fill(0);
  for (let c = 0; c < CASES; c++) cnt[proprio[c]]++;
  for (let garde = 0; garde < n * 2; garde++) {
    const trop = cnt.findIndex((x, k) => x > quotas[k]);
    if (trop < 0) break;
    const manque = cnt.map((x, k) => (x < quotas[k] ? k : -1)).filter((k) => k >= 0);
    const cands = [];
    for (let c = 0; c < CASES; c++) if (proprio[c] === trop) for (const k of manque) cands.push([base[trop][c] + w[trop] - base[k][c] - w[k], c, k]);
    cands.sort((p, q) => p[0] - q[0]);
    for (const [, c, k] of cands) { if (cnt[trop] <= quotas[trop]) break; if (cnt[k] >= quotas[k] || proprio[c] !== trop) continue; proprio[c] = k; cnt[trop]--; cnt[k]++; }
  }
  return proprio;
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function dessinerTerritoire(canvas, js) {
  const cle = js.map((j) => `${j.id}:${Math.round(j.part * CASES)}:${j.couleur}`).join('|');
  if (cle === T.cle && canvas.dataset.pret) return;
  T.cle = cle; canvas.dataset.pret = '1';
  const proprio = repartir(js.map((j) => j.part), js.map((j) => j.id));
  const c = canvas.getContext('2d'), img = c.createImageData(N, N), cols = js.map((j) => rgb(j.couleur));
  for (let k = 0; k < CASES; k++) {
    const x = k % N, y = (k / N) | 0, p = proprio[k];
    // un liseré plus sombre le long des frontières, et un léger grain
    const bord = (x > 0 && proprio[k - 1] !== p) || (x < N - 1 && proprio[k + 1] !== p) || (y > 0 && proprio[k - N] !== p) || (y < N - 1 && proprio[k + N] !== p);
    const f = (bord ? 0.72 : 0.92) + (Math.abs(Math.sin(k * 12.9898) * 43758.5453) % 1) * 0.1;
    const i = k * 4, col = cols[p];
    img.data[i] = Math.min(255, col[0] * f); img.data[i + 1] = Math.min(255, col[1] * f); img.data[i + 2] = Math.min(255, col[2] * f); img.data[i + 3] = 255;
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
  const js = joueurs(ctx), choix = contre();
  const coches = choix.filter((id) => K.autres.some((a) => a.user_id === id));
  const adversaires = `<div class="combat-contre"><span>Contre</span><button class="cc ${coches.length ? '' : 'on'}" data-cc="tous">Tout le monde</button>${[...K.autres].sort((x, y) => String(x.nom).localeCompare(String(y.nom))).map((a) => `<button class="cc ${coches.includes(a.user_id) ? 'on' : ''}" data-cc="${esc(a.user_id)}" aria-pressed="${coches.includes(a.user_id)}"><span class="coche-cc"></span>${esc(a.nom)}</button>`).join('')}</div>`;
  return `${adversaires}<div class="combat-reglages">${seg(PERIODES, 'cp', ui.combatPeriode)}${seg(MODES, 'cm', ui.combatMode)}</div>
    <div class="carte combat">
      ${ui.combatMode === 'barre'
        ? `<div class="combat-barre">${js.map((j) => `<div class="cb-part" data-j="${esc(j.id)}" style="background:${j.couleur}"></div>`).join('')}</div>`
        : '<canvas id="cb-terr" class="combat-terr" width="100" height="100"></canvas>'}
      <div class="combat-joueurs">${js.map((j) => `<div class="cj" data-j="${esc(j.id)}"><span class="cj-pt" style="background:${j.couleur}"></span><span class="cj-nom"><b>${esc(j.nom)}</b><em class="cj-etat" style="color:${j.couleur}"></em></span><span class="cj-chiffres"><b class="cj-pct" style="color:${j.couleur}"></b><span class="cj-t"></span></span></div>`).join('')}</div>
      <p class="combat-msg" id="cb-msg"></p>
    </div>`;
}

export function brancherCombat(el, ctx) {
  el.querySelectorAll('[data-cc]').forEach((b) => b.onclick = () => {
    const id = b.dataset.cc, l = contre().filter((x) => K.autres.some((a) => a.user_id === x));
    garderContre(id === 'tous' ? [] : l.includes(id) ? l.filter((x) => x !== id) : [...l, id]);
    T.cle = ''; ctx.rafraichir();
  });
  el.querySelectorAll('[data-cp]').forEach((b) => b.onclick = () => { ctx.ui.combatPeriode = b.dataset.cp; ctx.rafraichir(); });
  el.querySelectorAll('[data-cm]').forEach((b) => b.onclick = () => { ctx.ui.combatMode = b.dataset.cm; T.cle = ''; ctx.rafraichir(); });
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
