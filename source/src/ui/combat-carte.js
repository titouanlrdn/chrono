// Carte du combat : une île de 260 × 260 cases avec son relief (plaines, forêts, montagnes, rivières),
// partagée entre les joueurs selon leur temps de travail. Animations : cases conquises qui s'allument,
// front qui pulse chez celui qui travaille, étincelles vers l'adversaire, capitales avec les personnages,
// bords fissurés pour qui ne travaille plus depuis longtemps, annonces quand la tête change.
import { imagesVideo } from './apparence.js';

// Carte fine (260 × 260) : les territoires avancent par vagues plutôt que case par case.
export const N = Number(globalThis.__N_CARTE) || 260, CASES = N * N;
const U = N / 100; // échelle des décors par rapport à l'ancienne carte 100 × 100
const hasardDe = (g) => () => (g = (g * 16807) % 2147483647) / 2147483647;
const lisse = (t) => t * t * (3 - 2 * t);

/** Bruit doux (plusieurs échelles) sur la grille, normalisé entre 0 et 1. */
function champ(graine, echelles) {
  const h = hasardDe(graine), r = new Float32Array(CASES);
  for (const [g, amp] of echelles) {
    const v = Array.from({ length: (g + 1) * (g + 1) }, h);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = (x / N) * g, fy = (y / N) * g, i = Math.floor(fx), j = Math.floor(fy), u = lisse(fx - i), w = lisse(fy - j);
      const at = (a, b) => v[Math.min(g, b) * (g + 1) + Math.min(g, a)];
      r[y * N + x] += amp * ((at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w);
    }
  }
  let mn = Infinity, mx = -Infinity;
  for (const x of r) { mn = Math.min(mn, x); mx = Math.max(mx, x); }
  for (let i = 0; i < CASES; i++) r[i] = (r[i] - mn) / (mx - mn || 1);
  return r;
}

// ——— Le monde (fixe) ———
const MONDE = (() => {
  const cote = champ(31, [[3, 1], [7, 0.5], [15, 0.2]]);
  const haut = champ(77, [[4, 1], [9, 0.45], [20, 0.15]]);
  const eau = champ(5, [[3, 1], [6, 0.4]]);
  const terre = new Uint8Array(CASES), type = new Uint8Array(CASES); // 0 plaine, 1 forêt, 2 montagne, 3 rivière, 4 plage
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = y * N + x, d = Math.hypot(x / N - 0.5, y / N - 0.5);
    if (d + (cote[c] - 0.5) * 0.22 < 0.455) terre[c] = 1;
  }
  const terres = [];
  for (let c = 0; c < CASES; c++) if (terre[c]) terres.push(c);
  for (const c of terres) {
    const x = c % N, y = (c / N) | 0;
    const auBord = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const xx = x + a, yy = y + b; return xx < 0 || yy < 0 || xx >= N || yy >= N || !terre[yy * N + xx]; });
    if (auBord) type[c] = 4;
    else if (Math.abs(eau[c] - 0.5) < 0.012) type[c] = 3;
    else if (haut[c] > 0.8) type[c] = 2;
    else if (haut[c] > 0.5) type[c] = 1;
  }
  // montagnes et arbres dessinés par-dessus, sur une grille clairsemée
  const montagnes = [], arbres = [];
  const jit = hasardDe(99);
  const pm = Math.round(5 * U), pa = Math.round(3 * U);
  for (let y = 2; y < N - pm; y += pm) for (let x = 2; x < N - pm; x += pm) {
    const c = (y + Math.floor(jit() * 3 * U)) * N + x + Math.floor(jit() * 3 * U);
    if (type[c] === 2) montagnes.push(c);
  }
  for (let y = 1; y < N - pa; y += pa) for (let x = 1; x < N - pa; x += pa) {
    const c = (y + ((x * 5) % 2) * Math.round(U)) * N + x + ((y * 7) % 2) * Math.round(U);
    if (type[c] === 1) arbres.push(c);
  }
  return { terre, type, terres, montagnes, arbres, haut };
})();
export const CASES_TERRE = MONDE.terres.length;

function capitales(n) {
  if (n === 1) return [[0.5, 0.5]];
  if (n === 2) return [[0.3, 0.46], [0.7, 0.54]];
  return Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + (i / n) * 2 * Math.PI; return [0.5 + 0.27 * Math.cos(a), 0.5 + 0.27 * Math.sin(a)]; });
}

// ——— Partage des cases ———
const R = { poids: [], ids: '', base: null };
/** Point visé valide : [x, y] entre 0 et 1. */
export const cibleValide = (c) => Array.isArray(c) && (c.length === 2 || c.length === 3) && c.slice(0, 2).every((v) => Number.isFinite(v) && v >= 0 && v <= 1) && (c.length === 2 || Number.isFinite(c[2]));
function preparer(ids) {
  // les terres libres (rejeu) n'ont pas de capitale : elles occupent ce qui est loin de tout le monde,
  // et les capitales des joueurs restent à la même place qu'en direct (pas de saut à la fin du rejeu)
  const vrais = ids.filter((id) => id !== 'libre'), cap = capitales(vrais.length);
  let v = 0;
  R.base = ids.map((id, k) => {
    if (id === 'libre') {
      const rel = champ(4242, [[4, 1], [9, 0.4]]), b = new Float32Array(CASES);
      for (const c of MONDE.terres) { const x = c % N, y = (c / N) | 0; b[c] = -0.55 + 0.9 * Math.hypot(x / N - 0.5, y / N - 0.5) + 0.2 * rel[c]; }
      return b;
    }
    const kk = v++;
    const rel = champ(1000 + kk * 7919, [[3, 1], [6, 0.7], [14, 0.25]]), b = new Float32Array(CASES);
    for (const c of MONDE.terres) { const x = c % N, y = (c / N) | 0; b[c] = -Math.hypot(x / N - cap[kk][0], y / N - cap[kk][1]) + 0.45 * rel[c]; }
    return b;
  });
  R.poids = new Array(ids.length).fill(0); R.ids = ids.join('|');
}

/** Partage d'un seul coup (sans histoire) : sert de point de départ à la simulation. Propriétaire de chaque case (−1 pour la mer). */
export function repartir(parts, ids) {
  const n = parts.length, T = MONDE.terres, L = T.length;
  if (R.ids !== ids.join('|')) preparer(ids);
  const quotas = parts.map((p) => Math.round(p * L));
  quotas[quotas.indexOf(Math.max(...quotas))] += L - quotas.reduce((x, q) => x + q, 0);
  const proprio = new Int8Array(CASES).fill(-1), w = R.poids, base = R.base;
  for (let it = 0; it < 80; it++) {
    const cnt = new Array(n).fill(0);
    for (const c of T) { let best = 0, bv = -Infinity; for (let k = 0; k < n; k++) { const v = base[k][c] + w[k]; if (v > bv) { bv = v; best = k; } } proprio[c] = best; cnt[best]++; }
    let ecart = 0;
    for (let k = 0; k < n; k++) { ecart += Math.abs(quotas[k] - cnt[k]); w[k] += ((quotas[k] - cnt[k]) / L) * 0.6; }
    if (ecart <= 2 * n) break;
  }
  const cnt = new Array(n).fill(0);
  for (const c of T) cnt[proprio[c]]++;
  for (let garde = 0; garde < n * 2; garde++) {
    const trop = cnt.findIndex((x, k) => x > quotas[k]);
    if (trop < 0) break;
    const manque = cnt.map((x, k) => (x < quotas[k] ? k : -1)).filter((k) => k >= 0);
    const cands = [];
    for (const c of T) if (proprio[c] === trop) for (const k of manque) cands.push([base[trop][c] + w[trop] - base[k][c] - w[k], c, k]);
    cands.sort((p, q) => p[0] - q[0]);
    for (const [, c, k] of cands) { if (cnt[trop] <= quotas[trop]) break; if (cnt[k] >= quotas[k] || proprio[c] !== trop) continue; proprio[c] = k; cnt[trop]--; cnt[k]++; }
  }
  return proprio;
}

// ——— Géométrie pour la simulation ———
const VOISINS = (() => {
  const v = new Array(CASES);
  for (const c of MONDE.terres) {
    const x = c % N, y = (c / N) | 0;
    v[c] = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => x + a >= 0 && y + b >= 0 && x + a < N && y + b < N && MONDE.terre[(y + b) * N + x + a]).map(([a, b]) => (y + b) * N + x + a);
  }
  return v;
})();
const BRUIT_FOYER = champ(2024, [[6, 1], [13, 0.6], [26, 0.25]]);
/** Tout ce dont la simulation a besoin pour ces joueurs (dans cet ordre). */
export function geoPour(ids) {
  if (R.ids !== ids.join('|')) preparer(ids);
  return { terres: MONDE.terres, voisins: VOISINS, pos: (c) => [(c % N + 0.5) / N, (((c / N) | 0) + 0.5) / N], base: R.base, bruit: BRUIT_FOYER, libre: ids.indexOf('libre'), N };
}

// ——— Moteur d'affichage ———
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const E = {
  canvas: null, proprio: null, ids: '', couleurs: [], joueurs: [], flash: new Float32Array(CASES), front: [], bords: [],
  centres: [], particules: [], change: null, horizon: 2, baseT: 0, annonce: null, tete: -1, caps: new Set(), boucle: 0, base: null, baseCtx: null, sprites: new Map(), horloge: '',
};

function sprites(look) {
  const cle = JSON.stringify(look || {});
  if (E.sprites.has(cle)) return E.sprites.get(cle);
  const brut = imagesVideo(look || {}), charge = (im) => { const img = new Image(); img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(im.svg)}`; return { ...im, img }; };
  const s = { marche: brut.marche.map(charge), arret: charge(brut.arret) };
  E.sprites.set(cle, s);
  return s;
}

/**
 * Nouvelle répartition : on garde l'ancienne pour faire briller les cases qui changent de main.
 * etat : résultat de la simulation ({ proprio, change }) ; horizon : durée (h) du dégradé des cases récemment prises.
 */
export function majCarte(js, { annonces = false, etat = null, horizon = 0, direct = true } = {}) {
  // en rejeu (ou en glissant sur la frise), seulement le territoire : pas de soldats ni d'artillerie
  E.direct = direct;
  if (!direct) { E.soldats = []; E.obus = []; E.canons = []; E.eclats = []; }
  const ids = js.map((j) => j.id), cleIds = ids.join('|');
  const nouveau = etat ? Int8Array.from(etat.proprio) : repartir(js.map((j) => j.part), ids);
  const maintenant = performance.now();
  if (E.proprio && E.ids === cleIds) {
    for (const c of MONDE.terres) if (E.proprio[c] !== nouveau[c]) E.flash[c] = maintenant;
  } else E.flash.fill(0);
  E.change = etat && horizon ? etat.change : null; E.horizon = horizon || 2; E.baseT = Date.now();
  E.proprio = nouveau; E.ids = cleIds; E.joueurs = js; E.couleurs = js.map((j) => rgb(j.couleur)); E.libre = ids.indexOf('libre');
  analyser();
  // annonces : changement de tête, cap des 50 % et 75 %
  const mx = js.reduce((b, j, k) => (j.part > js[b].part ? k : b), 0);
  if (annonces && E.tete >= 0 && mx !== E.tete && js.length > 1 && js[mx].part > js[E.tete]?.part) E.annonce = { texte: `${js[mx].id === 'moi' ? 'Tu prends' : `${js[mx].nom} prend`} la tête !`, t: maintenant, couleur: js[mx].couleur };
  for (const [k, j] of js.entries()) for (const seuil of [0.5, 0.75]) {
    const cle = `${j.id}:${seuil}`;
    if (j.part >= seuil && !E.caps.has(cle)) { E.caps.add(cle); if (annonces && E.tete >= 0 && js.length > 1) E.annonce = { texte: `${j.id === 'moi' ? 'Tu tiens' : `${j.nom} tient`} ${seuil === 0.5 ? 'la moitié' : 'les trois quarts'} de l'île !`, t: maintenant, couleur: j.couleur }; }
    if (j.part < seuil - 0.02) E.caps.delete(cle);
    void k;
  }
  E.tete = mx;
  E.base = null;
}


/** Frontières, front d'attaque, centres des territoires. */
function analyser() {
  const p = E.proprio, n = E.joueurs.length, front = [], bords = [], sx = new Array(n).fill(0), sy = new Array(n).fill(0), cnt = new Array(n).fill(0);
  for (const c of MONDE.terres) {
    const x = c % N, y = (c / N) | 0, k = p[c];
    sx[k] += x; sy[k] += y; cnt[k]++;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const xx = x + a, yy = y + b;
      if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
      const o = p[yy * N + xx];
      if (o >= 0 && o !== k) { bords.push(c); front.push([c, a, b, k, o]); break; }
    }
  }
  // morceaux d'un seul tenant : chacun n'attaque que depuis son territoire principal (ou depuis la poche de son foyer)
  const comp = new Int32Array(CASES).fill(-1), taille = [], pile = new Int32Array(CASES), principal = new Array(n).fill(-1);
  for (const c0 of MONDE.terres) {
    if (comp[c0] >= 0) continue;
    const k = p[c0], id = taille.length; let h = 0, m = 0; pile[h++] = c0; comp[c0] = id;
    while (h) {
      const c = pile[--h], x = c % N, y = (c / N) | 0; m++;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + a, yy = y + b; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; const v = yy * N + xx; if (comp[v] < 0 && p[v] === k) { comp[v] = id; pile[h++] = v; } }
    }
    taille.push(m);
    if (principal[k] < 0 || m > taille[principal[k]]) principal[k] = id;
  }
  E.comp = comp; E.principal = principal;
  // direction de l'ennemi, lissée sur les cases voisines : c'est là que les soldats regardent
  const R = Math.max(2, Math.round(2 * U));
  for (const f of front) {
    const [c, a0, b0, k] = f, x = c % N, y = (c / N) | 0;
    let vx = 0, vy = 0;
    for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) {
      const xx = x + a, yy = y + b; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
      const o = p[yy * N + xx]; if (o >= 0 && o !== k) { const d = Math.hypot(a, b) || 1; vx += a / d; vy += b / d; }
    }
    const l = Math.hypot(vx, vy);
    if (l > 0.01) { f[1] = vx / l; f[2] = vy / l; } else { f[1] = a0; f[2] = b0; }
    f[5] = comp[c];
  }
  E.front = front; E.bords = bords; E.cnt = cnt;
  // centre : la case du territoire la plus proche de son barycentre
  E.centres = sx.map((_, k) => {
    if (!cnt[k]) return null;
    const cx = sx[k] / cnt[k], cy = sy[k] / cnt[k];
    let best = null, bd = Infinity;
    for (const c of MONDE.terres) if (p[c] === k) { const d = (c % N - cx) ** 2 + (((c / N) | 0) - cy) ** 2; if (d < bd) { bd = d; best = c; } }
    return best;
  });
}

const TEINTES = { 0: 1, 1: 0.86, 2: 0.98, 3: 0.75, 4: 1.08 };
function dessinerBase() {
  if (!E.baseCtx) { const b = document.createElement('canvas'); b.width = N; b.height = N; E.baseCtx = b.getContext('2d'); }
  const img = E.baseCtx.createImageData(N, N), d = img.data, p = E.proprio;
  const bordSet = new Uint8Array(CASES);
  for (const c of E.bords) bordSet[c] = 1;
  for (let c = 0; c < CASES; c++) {
    const i = c * 4, grain = (Math.abs(Math.sin(c * 12.9898) * 43758.5453) % 1) * 0.08;
    if (!MONDE.terre[c]) {
      const x = c % N, y = (c / N) | 0, prof = Math.min(1, Math.hypot(x / N - 0.5, y / N - 0.5) * 1.7);
      d[i] = 70 - prof * 40 + grain * 60; d[i + 1] = 150 - prof * 50 + grain * 60; d[i + 2] = 200 - prof * 30 + grain * 40; d[i + 3] = 255;
      continue;
    }
    const t = MONDE.type[c], col = E.couleurs[p[c]] || [200, 200, 200];
    let f = TEINTES[t] + grain - 0.04;
    if (bordSet[c]) f *= 0.72;
    let r = col[0] * f, g = col[1] * f, b = col[2] * f;
    // dégradé : plus la case a été prise récemment, plus elle est claire, mais toujours dans la couleur du joueur
    // (un mélange vers le jaune pâle rendait le bleu gris, comme les terres libres)
    const age = E.change && p[c] !== E.libre ? (Date.now() - E.change[c]) / 3600e3 : Infinity;
    if (age < E.horizon) {
      const m = 0.42 * (1 - age / E.horizon) ** 1.2, vif = 1 + m * 0.5;
      r = Math.min(255, r * vif) + (255 - Math.min(255, r * vif)) * m * 0.55; g = Math.min(255, g * vif) + (255 - Math.min(255, g * vif)) * m * 0.55; b = Math.min(255, b * vif) + (255 - Math.min(255, b * vif)) * m * 0.55;
    }
    if (t === 3) { r = r * 0.55 + 60; g = g * 0.55 + 110; b = b * 0.55 + 160; }
    if (t === 4) { r = r * 0.8 + 50; g = g * 0.8 + 45; b = b * 0.8 + 25; }
    d[i] = Math.min(255, r); d[i + 1] = Math.min(255, g); d[i + 2] = Math.min(255, b); d[i + 3] = 255;
  }
  E.baseCtx.putImageData(img, 0, 0);
  E.base = true;
}

// ——— Zoom et déplacement : molette, pincement à deux doigts, glisser ; boutons + et − ———
const VUE = { z: 1, x: 0.5, y: 0.5, glisse: false };
const ZMAX = 8;
function borner() {
  VUE.z = Math.min(ZMAX, Math.max(1, VUE.z));
  const m = 0.5 / VUE.z;
  VUE.x = Math.min(1 - m, Math.max(m, VUE.x)); VUE.y = Math.min(1 - m, Math.max(m, VUE.y));
  if (E.canvas) E.canvas.classList.toggle('zoomee', VUE.z > 1.01);
}
/** Point de la carte (entre 0 et 1) sous un point de l'écran (fraction de la largeur et de la hauteur du canvas). */
export const versCarte = (fx, fy) => [(fx - 0.5) / VUE.z + VUE.x, (fy - 0.5) / VUE.z + VUE.y];
/** Zoome d'un facteur f autour d'un point de l'écran (centre par défaut). */
export function zoomerCarte(f, fx = 0.5, fy = 0.5) {
  const [mx, my] = versCarte(fx, fy);
  VUE.z *= f; borner();
  VUE.x = mx - (fx - 0.5) / VUE.z; VUE.y = my - (fy - 0.5) / VUE.z; borner();
}
export function vueEntiere() { VUE.z = 1; VUE.x = VUE.y = 0.5; borner(); }
export const zoomCarte = () => VUE.z;
/** Vrai juste après un glisser (pour ne pas le prendre pour un clic). */
export const carteGlissee = () => VUE.glisse;
function brancherZoom(canvas) {
  if (canvas.__zoom) return;
  canvas.__zoom = true;
  const frac = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); const [fx, fy] = frac(e); zoomerCarte(Math.exp(-e.deltaY * 0.0015), fx, fy); }, { passive: false });
  const doigts = new Map();
  let depart = null;
  canvas.addEventListener('pointerdown', (e) => {
    doigts.set(e.pointerId, frac(e));
    VUE.glisse = false;
    depart = { x: VUE.x, y: VUE.y, z: VUE.z, pts: new Map(doigts) };
    if (VUE.z > 1.01 || doigts.size > 1) canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!doigts.has(e.pointerId) || !depart) return;
    doigts.set(e.pointerId, frac(e));
    const a = [...depart.pts.values()], b = [...doigts.values()];
    if (b.length >= 2 && a.length >= 2) {
      // pincement : écart entre les deux doigts
      const d0 = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), d1 = Math.hypot(b[0][0] - b[1][0], b[0][1] - b[1][1]);
      const m0 = [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2], m1 = [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2];
      VUE.z = depart.z; VUE.x = depart.x; VUE.y = depart.y;
      const [mx, my] = versCarte(m0[0], m0[1]);
      VUE.z = depart.z * (d1 / Math.max(0.01, d0)); borner();
      VUE.x = mx - (m1[0] - 0.5) / VUE.z; VUE.y = my - (m1[1] - 0.5) / VUE.z; borner();
      VUE.glisse = true;
    } else if (b.length === 1 && depart.z > 1.01) {
      const p0 = depart.pts.get(e.pointerId); if (!p0) return;
      const dx = b[0][0] - p0[0], dy = b[0][1] - p0[1];
      if (Math.hypot(dx, dy) > 0.01) VUE.glisse = true;
      VUE.x = depart.x - dx / VUE.z; VUE.y = depart.y - dy / VUE.z; borner();
    }
  });
  const fin = (e) => { doigts.delete(e.pointerId); depart = doigts.size ? { x: VUE.x, y: VUE.y, z: VUE.z, pts: new Map(doigts) } : null; };
  canvas.addEventListener('pointerup', fin); canvas.addEventListener('pointercancel', fin);
  canvas.addEventListener('dblclick', (e) => { const [fx, fy] = frac(e); if (VUE.z > 1.01) vueEntiere(); else zoomerCarte(3, fx, fy); });
}

/** Accroche la carte à un canvas de la page et lance l'animation. */
export function attacherCarte(canvas) {
  E.canvas = canvas;
  brancherZoom(canvas); borner();
  const taille = () => { const r = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); const t = Math.round(r.width * dpr); if (canvas.width !== t) { canvas.width = t; canvas.height = t; } };
  taille();
  if (!E.boucle) {
    let dernier = 0;
    const tour = (t) => {
      if (!E.canvas?.isConnected) { E.boucle = 0; return; }
      E.boucle = requestAnimationFrame(tour);
      if (t - dernier < 33) return;
      dernier = t; taille(); dessiner(t);
    };
    E.boucle = requestAnimationFrame(tour);
  }
}

export function horlogeCarte(texte) { E.horloge = texte; }

function dessiner(t) {
  const cv = E.canvas, c = cv.getContext('2d'), S = cv.width, k = S / N;
  c.setTransform(1, 0, 0, 1, 0, 0);
  if (!E.proprio) { c.fillStyle = '#4a8fc4'; c.fillRect(0, 0, S, S); return; }
  // zoom : tout ce qui suit est dessiné dans le repère de la carte
  c.fillStyle = '#3b7db3'; c.fillRect(0, 0, S, S);
  c.setTransform(VUE.z, 0, 0, VUE.z, (0.5 - VUE.x * VUE.z) * S, (0.5 - VUE.y * VUE.z) * S);
  if (E.change && Date.now() - E.baseT > 30e3) { E.base = null; E.baseT = Date.now(); } // le dégradé pâlit avec le temps
  if (!E.base) dessinerBase();
  c.imageSmoothingEnabled = true;
  c.drawImage(E.baseCtx.canvas, 0, 0, S, S);
  const js = E.joueurs;
  // reflets sur la mer
  const K = k * U; // taille d'une « ancienne » case, pour les décors
  c.globalAlpha = 0.18; c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, K * 0.25);
  for (let i = 0; i < 14; i++) { const y = ((i * 37) % 97) * K + Math.sin(t / 900 + i) * K * 0.6, x = ((i * 53) % 89) * K; if (!MONDE.terre[Math.min(N - 1, (y / k) | 0) * N + Math.min(N - 1, (x / k) | 0)]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + K * 3, y); c.stroke(); } }
  c.globalAlpha = 1;
  // forêts et montagnes
  c.fillStyle = 'rgba(0,0,0,.22)';
  for (const a of MONDE.arbres) { const x = (a % N + 0.5) * k, y = (((a / N) | 0) + 0.5) * k; c.beginPath(); c.arc(x, y, K * 0.55, 0, 7); c.fill(); }
  for (const m of MONDE.montagnes) {
    const x = (m % N + 0.5) * k, y = (((m / N) | 0) + 0.5) * k;
    c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.moveTo(x - K * 1.6, y + K); c.lineTo(x, y - K * 1.4); c.lineTo(x + K * 1.6, y + K); c.fill();
    c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.moveTo(x - K * 0.5, y - K * 0.3); c.lineTo(x, y - K * 1.4); c.lineTo(x + K * 0.5, y - K * 0.3); c.fill();
  }
  // bords fissurés : qui n'a pas attaqué depuis plus d'un jour
  c.strokeStyle = 'rgba(40,25,15,.55)'; c.lineWidth = Math.max(1, K * 0.3);
  for (const [i, c0] of E.bords.entries()) {
    const j = js[E.proprio[c0]];
    if (!j?.endormi || i % Math.round(3 * U)) continue;
    const x = (c0 % N) * k, y = ((c0 / N) | 0) * k, z = (c0 * 7) % 4;
    c.beginPath(); c.moveTo(x, y + K * (z / 4)); c.lineTo(x + K * 0.5, y + K * 0.5); c.lineTo(x + K, y + K * ((4 - z) / 4)); c.stroke();
  }
  // front qui pulse chez ceux qui attaquent
  const pulse = 0.35 + 0.35 * Math.sin(t / 180);
  for (const [c0, , , a] of E.front) {
    if (!js[a]?.travaille) continue;
    c.fillStyle = `rgba(255,255,255,${pulse})`;
    c.fillRect((c0 % N) * k, ((c0 / N) | 0) * k, k, k);
  }
  // cases qui viennent de changer de main : elles s'allument puis prennent leur couleur
  const maintenant = performance.now();
  for (const c0 of MONDE.terres) {
    const f = E.flash[c0];
    if (!f) continue;
    const age = (maintenant - f) / 900;
    if (age >= 1) { E.flash[c0] = 0; continue; }
    c.fillStyle = `rgba(255,250,220,${(1 - age) * 0.9})`;
    c.fillRect((c0 % N) * k - k * 0.2 * (1 - age), ((c0 / N) | 0) * k - k * 0.2 * (1 - age), k * (1 + 0.4 * (1 - age)), k * (1 + 0.4 * (1 - age)));
  }
  if (E.direct !== false) guerre(c, t, k, S, js);
  // points stratégiques : un petit drapeau planté, à la couleur de chacun ; le tien flotte
  for (const j of js) {
    if (!cibleValide(j.cible) || j.id === 'libre') continue;
    const x = j.cible[0] * S, y = j.cible[1] * S, h = S * (j.id === 'moi' ? 0.05 : 0.042), ond = Math.sin(t / 260) * h * 0.06;
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x, y, h * 0.16, h * 0.06, 0, 0, 7); c.fill();
    c.strokeStyle = '#3a2a1a'; c.lineWidth = Math.max(1, h * 0.07); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke();
    c.fillStyle = j.couleur; c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = Math.max(1, h * 0.04);
    c.beginPath(); c.moveTo(x, y - h); c.quadraticCurveTo(x + h * 0.3, y - h * 0.95 + ond, x + h * 0.6, y - h * 0.82 + ond); c.quadraticCurveTo(x + h * 0.3, y - h * 0.68 - ond, x, y - h * 0.6); c.closePath(); c.fill(); c.stroke();
  }
  // capitales : drapeau et personnage au cœur de chaque territoire
  for (const [i, j] of js.entries()) {
    const c0 = E.centres[i];
    if (c0 == null || j.part < 0.004 || j.id === 'libre') continue;
    const x = (c0 % N + 0.5) * k, y = (((c0 / N) | 0) + 0.5) * k, sp = sprites(j.look);
    const im = j.travaille ? sp.marche[Math.floor(t / 110) % 8] : sp.arret;
    const h = S * 0.085, l = (h * im.l) / im.h;
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x, y + h * 0.05, l * 0.45, h * 0.08, 0, 0, 7); c.fill();
    c.strokeStyle = '#3a2a1a'; c.lineWidth = Math.max(1, S / 400); c.beginPath(); c.moveTo(x + l * 0.45, y + h * 0.05); c.lineTo(x + l * 0.45, y - h * 1.05); c.stroke();
    const ondule = Math.sin(t / 250 + i) * h * 0.04;
    c.fillStyle = j.couleur; c.beginPath(); c.moveTo(x + l * 0.45, y - h * 1.05); c.lineTo(x + l * 0.45 + h * 0.42, y - h * 0.95 + ondule); c.lineTo(x + l * 0.45, y - h * 0.82); c.fill();
    if (im.img.complete) c.drawImage(im.img, x - (im.ax / im.l) * l, y - (im.ay / im.h) * h, l, h);
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  // horloge du rejeu
  if (E.horloge) {
    c.font = `700 ${Math.round(S * 0.045)}px system-ui, sans-serif`; c.textAlign = 'left';
    const w = c.measureText(E.horloge).width + S * 0.04;
    c.fillStyle = 'rgba(20,14,8,.7)'; c.beginPath(); c.roundRect(S * 0.03, S * 0.03, w, S * 0.075, S * 0.02); c.fill();
    c.fillStyle = '#fff'; c.fillText(E.horloge, S * 0.05, S * 0.083);
  }
  // annonce
  if (E.annonce) {
    const age = (maintenant - E.annonce.t) / 3200;
    if (age >= 1) E.annonce = null;
    else {
      const a = age < 0.1 ? age / 0.1 : age > 0.8 ? (1 - age) / 0.2 : 1;
      c.globalAlpha = a;
      c.font = `800 ${Math.round(S * 0.055)}px system-ui, sans-serif`; c.textAlign = 'center';
      const w = c.measureText(E.annonce.texte).width + S * 0.08, y0 = S * 0.42 - (1 - a) * S * 0.03;
      c.fillStyle = 'rgba(20,14,8,.78)'; c.beginPath(); c.roundRect((S - w) / 2, y0, w, S * 0.1, S * 0.05); c.fill();
      c.fillStyle = E.annonce.couleur; c.fillRect((S - w) / 2 + S * 0.03, y0 + S * 0.085, w - S * 0.06, S * 0.006);
      c.fillStyle = '#fff'; c.fillText(E.annonce.texte, S / 2, y0 + S * 0.067);
      c.globalAlpha = 1;
    }
  }
}

// ——— La guerre en direct : soldats qui chargent et tirs d'artillerie, chez ceux qui travaillent ———
const case2xy = (c0, k) => [(c0 % N + 0.5) * k, (((c0 / N) | 0) + 0.5) * k];
function caseVers(c0, dx, dy, pas) {
  const x = Math.round(c0 % N + dx * pas), y = Math.round(((c0 / N) | 0) + dy * pas);
  return x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x;
}
/** Point du front choisi pour qu'à eux tous les soldats couvrent la frontière de façon régulière. */
function pointRegulier(liste) { E.rang = (E.rang || 0) + 1; return liste[Math.floor(((E.rang * 0.6180339887) % 1) * liste.length)]; }
/** Place un soldat sur un point du front (ou autour du foyer), face à l'ennemi. */
function ancrer(u, f, k) {
  const [c0, nx, ny, , o] = f, [xb, yb] = case2xy(c0, k), dec = (Math.random() - 0.5) * k * 2.2;
  u.ancre = c0; u.contre = o; u.colon = E.joueurs[o]?.id === 'libre';
  u.nx = nx; u.ny = ny; u.sens = nx >= 0 ? 1 : -1;
  // juste derrière la ligne, de son côté, étalés le long du front
  u.cx = xb - nx * k * 0.6 - ny * dec; u.cy = yb - ny * k * 0.6 + nx * dec;
  const cx = Math.floor(u.cx / k), cy = Math.floor(u.cy / k);
  if (cx < 0 || cy < 0 || cx >= N || cy >= N || E.proprio[cy * N + cx] !== u.a) { u.cx = xb; u.cy = yb; }
}
/** Le point stratégique n'a pas encore de poche : le soldat va planter le camp autour (seul cas où l'on entre chez l'ennemi). */
function masser(u, foyer, K) {
  const an = Math.random() * 6.283, r = K * (1 + Math.random() * 3);
  u.cx = foyer[0] + Math.cos(an) * r; u.cy = foyer[1] + Math.sin(an) * r * 0.7;
  u.nx = -Math.cos(an); u.ny = -Math.sin(an); u.sens = u.nx >= 0 ? 1 : -1; u.ancre = null; u.contre = -1; u.colon = false;
}
/** Donne au soldat sa place selon sa mission. */
function envoyer(u, pl, k, K) {
  u.etat = 'marche'; u.foyerCle = pl.foyer ? pl.foyer.join() : '';
  if (u.mission === 'poche') { if (pl.poche.length) ancrer(u, pl.poche[(Math.random() * pl.poche.length) | 0], k); else if (pl.foyer) masser(u, pl.foyer, K); }
  else ancrer(u, pointRegulier(pl.prin), k);
}
function guerre(c, t, k, S, js) {
  const maint = performance.now(), dt = Math.min(100, maint - (E.tGuerre || maint)); E.tGuerre = maint;
  E.soldats ||= []; E.obus ||= []; E.eclats ||= [];
  // la carte a changé de taille (plein écran) : tout ce qui est en pixels suit
  if (E.tailleGuerre && E.tailleGuerre !== S) {
    const r = S / E.tailleGuerre;
    for (const u of E.soldats) { u.x *= r; u.y *= r; if (u.cx != null) { u.cx *= r; u.cy *= r; } }
    for (const o of E.obus) { o.x0 *= r; o.y0 *= r; o.x1 *= r; o.y1 *= r; }
    for (const o of E.canons || []) { o.x *= r; o.y *= r; }
    for (const e of E.eclats) { e.x *= r; e.y *= r; }
  }
  E.tailleGuerre = S;
  const libre = js.findIndex((j) => j.id === 'libre');
  // qui attaque, et où
  const parAttaquant = new Map();
  const paix = libre >= 0 && (E.cnt?.[libre] || 0) > 0;
  const pocheFoyer = js.map((j, a) => {
    if (!cibleValide(j.cible)) return -1;
    const c = Math.min(N - 1, Math.floor(j.cible[1] * N)) * N + Math.min(N - 1, Math.floor(j.cible[0] * N));
    return E.proprio[c] === a ? E.comp[c] : -1;
  });
  for (const f of E.front) {
    const a = f[3];
    if (!js[a]?.travaille || f[4] === undefined) continue;
    // les enclaves ne se battent pas
    if (f[5] !== E.principal[a] && f[5] !== pocheFoyer[a]) continue;
    const l = parAttaquant.get(a) || []; l.push(f); parAttaquant.set(a, l);
  }
  // trêve tant qu'il reste des terres vierges : on ne fait que coloniser (sauf si l'on est encerclé, sans terre vierge à portée)
  if (paix) for (const [a, l] of parAttaquant) {
    const vierge = l.filter((f) => f[4] === libre);
    if (vierge.length) parAttaquant.set(a, vierge);
  }
  const K = k * U, vitesse = S * 0.09; // px par seconde
  E.cad ||= {};
  for (const [a, fronts] of parAttaquant) {
    const j = js[a], col = j.couleur, inten = Math.max(0.04, j.intensite || 0.04);
    const cad = (E.cad[a] ||= { s: 0, o: 0 });
    cad.s += dt; cad.o += dt;
    let foyer = cibleValide(j.cible) ? [j.cible[0] * S, j.cible[1] * S] : null;
    if (foyer && paix) { const o = E.proprio[Math.min(N - 1, Math.floor(j.cible[1] * N)) * N + Math.min(N - 1, Math.floor(j.cible[0] * N))]; if (o !== libre && o !== a) foyer = null; }
    // départs : vers le point stratégique, on part de la partie de son front la plus proche
    let departs = fronts;
    if (foyer) {
      departs = fronts.map((f) => { const [x, y] = case2xy(f[0], k); return [Math.hypot(x - foyer[0], y - foyer[1]), f]; }).sort((p, q) => p[0] - q[0]).slice(0, 40).map((p) => p[1]);
    }
    // deux missions : tenir la frontière (territoire principal) ou rejoindre le point stratégique
    const pf = pocheFoyer[a], separe = foyer && pf >= 0 && pf !== E.principal[a];
    const prin = fronts.filter((f) => f[5] === E.principal[a]);
    const poche = separe ? fronts.filter((f) => f[5] === pf) : foyer && pf >= 0 ? departs : [];
    // sans point stratégique, les enclaves ennemies coincées chez soi attirent les soldats en priorité
    const contreEnclave = foyer ? [] : prin.filter((f) => {
      const o = f[4], c0 = f[0], x = c0 % N, y = (c0 / N) | 0;
      if (o === libre) return false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
        const v = yy * N + xx; if (E.proprio[v] === o && E.comp[v] !== E.principal[o] && E.comp[v] !== pocheFoyer[o]) return true;
      }
      return false;
    });
    const ancrage = contreEnclave.length ? [...prin, ...Array.from({ length: Math.ceil(prin.length / contreEnclave.length) }, () => contreEnclave).flat()] : prin;
    E.pl ||= {}; E.pl[a] = { prin: ancrage.length ? ancrage : fronts, prinSet: new Set((prin.length ? prin : fronts).map((f) => f[0])), poche, pocheSet: new Set(poche.map((f) => f[0])), foyer };
    // soldats : leur nombre suit la séance en cours ; ils tiennent le front (voir plus bas)
    const voulu = Math.round(4 + 96 * inten), vivants = E.soldats.filter((u) => u.a === a && u.etat !== 'mort' && u.etat !== 'retraite');
    if (vivants.length > voulu) { for (const u of vivants.slice(voulu)) { u.etat = 'retraite'; u.t0 = maint; } }
    else if (cad.s > 90 && vivants.length < voulu) {
      cad.s = 0;
      // renfort : il arrive de l'arrière et rejoint un point du front
      const f = pointRegulier(E.pl[a].prin);
      const dep = caseVers(f[0], -f[1], -f[2], (8 + Math.random() * 10) * U);
      if (dep >= 0 && E.proprio[dep] === a) {
        const [x, y] = case2xy(dep, k), u = { a, x, y, etat: 'marche', t0: maint, col, id: Math.random(), mission: 'front' };
        ancrer(u, f, k);
        E.soldats.push(u);
      }
    }
    // au début, un seul soldat part vers le point stratégique ; plus sa poche grandit, plus d'autres le rejoignent, un par un
    const pl = E.pl[a], enPoche = vivants.filter((u) => u.mission === 'poche');
    let nPoche = 0;
    if (foyer) {
      const part = separe ? Math.min(1, (2 * poche.length) / (poche.length + prin.length || 1)) : pf >= 0 ? 0.4 : 0;
      nPoche = Math.min(vivants.length, Math.max(1, Math.round(vivants.length * part)));
    }
    cad.m = (cad.m || 0) + dt;
    if (cad.m > (foyer ? 600 : 120)) {
      cad.m = 0;
      if (enPoche.length < nPoche) {
        // le soldat de la frontière le plus proche du point s'en va
        let u = null, bd = Infinity;
        for (const v of vivants) if (v.mission !== 'poche') { const d = Math.hypot(v.x - foyer[0], v.y - foyer[1]); if (d < bd) { bd = d; u = v; } }
        if (u) { u.mission = 'poche'; envoyer(u, pl, k, K); }
      } else if (enPoche.length > nPoche) {
        const u = enPoche[0]; u.mission = 'front'; envoyer(u, pl, k, K);
      }
    }
    // artillerie : plus la séance est longue, plus ça tire ; sur le foyer s'il y en a un
    const maxO = Math.round(2 + 14 * inten), tous2 = 1800 - 1450 * inten;
    if (!paix && cad.o > tous2 && E.obus.filter((x) => x.a === a).length < maxO) {
      const contre = fronts.filter((f) => f[4] !== libre);
      if (contre.length || foyer) {
        cad.o = 0;
        const src = foyer ? departs : contre;
        const [c0, dx, dy] = src[(Math.random() * src.length) | 0];
        const dep = caseVers(c0, -dx, -dy, (14 + Math.random() * 16) * U);
        let x1, y1;
        if (foyer) { const an = Math.random() * 6.283, r = S * Math.random() * 0.05; x1 = foyer[0] + Math.cos(an) * r; y1 = foyer[1] + Math.sin(an) * r * 0.7; }
        else { const arr = caseVers(c0, dx + (Math.random() - 0.5) * 0.6, dy + (Math.random() - 0.5) * 0.6, (4 + Math.random() * 9) * U); if (arr >= 0) [x1, y1] = case2xy(arr, k); }
        if (dep >= 0 && E.proprio[dep] === a && x1 != null) {
          const [xc, yc] = case2xy(dep, k), sens = x1 >= xc ? 1 : -1, h = S * 0.03;
          // le canon : l'obus part de la bouche du fût
          const x0 = xc + sens * h * 0.75, y0 = yc - h * 0.55;
          E.canons ||= []; E.canons.push({ a, x: xc, y: yc, sens, t0: maint, col, vie: 2400 });
          E.obus.push({ a, x0, y0, x1, y1, t0: maint, duree: 900 + Math.random() * 400, col });
          E.eclats.push({ type: 'depart', x: x0, y: y0, t0: maint, vie: 260 });
          for (let i = 0; i < 3; i++) E.eclats.push({ type: 'fumee', x: x0 + sens * i * h * 0.2, y: y0, t0: maint + i * 40, vie: 900 + Math.random() * 400 });
        }
      }
    }
  }
  // soldats sur le front : ils marchent, tiennent la ligne en frappant, suivent son avancée, tombent sous les coups
  const sec = dt / 1000;
  for (const u of E.soldats) {
    const F = parAttaquant.has(u.a) ? E.pl?.[u.a] : null, j = js[u.a];
    if ((!F || !j?.travaille) && u.etat !== 'mort' && u.etat !== 'retraite') { u.etat = 'retraite'; u.t0 = maint; }
    if (u.etat === 'marche' || u.etat === 'front') {
      const cle = F.foyer ? F.foyer.join() : '';
      if (u.mission === 'poche') {
        // point déplacé, poche apparue, ou case perdue : on se replace
        if (!F.foyer) { if (Math.random() < 0.06) { u.mission = 'front'; envoyer(u, F, k, K); } }
        else if ((u.foyerCle !== cle || (u.ancre == null && F.poche.length) || (u.ancre != null && !F.pocheSet.has(u.ancre))) && Math.random() < 0.08) envoyer(u, F, k, K);
      } else if (u.ancre == null || !F.prinSet.has(u.ancre)) {
        // le front a bougé (ou on vient d'une enclave) : on rejoint le point de la frontière le plus proche
        if (Math.random() < 0.08) {
          let best = null, bd = Infinity;
          for (let i = 0; i < 24; i++) { const f = F.prin[(Math.random() * F.prin.length) | 0], [x, y] = case2xy(f[0], k), d = Math.hypot(x - u.x, y - u.y); if (d < bd) { bd = d; best = f; } }
          if (best) { ancrer(u, best, k); u.etat = 'marche'; }
        }
      }
      const dx = u.cx - u.x, dy = u.cy - u.y, d = Math.hypot(dx, dy), pas = vitesse * sec;
      if (d > pas) { u.x += (dx / d) * pas; u.y += (dy / d) * pas; } else { u.x = u.cx; u.y = u.cy; if (u.etat === 'marche') { u.etat = 'front'; u.t0 = maint; } }
      // en face, l'adversaire travaille aussi : on perd des soldats (plus il est en forme, plus ça tombe)
      const ennemi = js[u.contre];
      if (u.etat === 'front' && ennemi?.travaille && ennemi.id !== 'libre' && Math.random() < sec * (0.006 + 0.05 * (ennemi.intensite || 0))) { u.etat = 'mort'; u.t0 = maint; }
    } else if (u.etat === 'retraite') { u.x -= (u.nx ?? u.sens ?? 1) * vitesse * 0.6 * sec; u.y -= (u.ny || 0) * vitesse * 0.6 * sec; }
  }
  E.soldats = E.soldats.filter((u) => !((u.etat === 'mort' && maint - u.t0 > 2600) || (u.etat === 'retraite' && maint - u.t0 > 1400)));
  for (const u of E.soldats) {
    const h = S * 0.027, sens = u.sens || 1, e = maint - u.t0;
    let a = 1, frappe = 0, pasJ = 0;
    if (u.etat === 'marche') { pasJ = Math.sin(maint / 70 + u.id * 50) * h * 0.25; a = Math.min(1, e / 400); }
    else if (u.etat === 'front') frappe = Math.max(0, Math.sin(maint / 150 + u.id * 40));
    else if (u.etat === 'retraite') a = 1 - e / 1400;
    c.globalAlpha = Math.max(0, a);
    const x = u.x, y = u.y;
    if (u.etat === 'mort') {
      // il bascule en arrière et reste au sol un moment
      const f = Math.min(1, e / 350);
      c.globalAlpha = e < 1800 ? 1 : Math.max(0, 1 - (e - 1800) / 800);
      c.save(); c.translate(x, y); c.rotate(-sens * f * Math.PI / 2); c.translate(-x, -y);
    }
    c.strokeStyle = 'rgba(20,12,6,.85)'; c.lineWidth = Math.max(1, h * 0.16); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y - h * 0.35); c.lineTo(x - pasJ, y); c.moveTo(x, y - h * 0.35); c.lineTo(x + pasJ, y); c.stroke();
    c.fillStyle = u.col; c.beginPath(); c.roundRect(x - h * 0.22, y - h * 0.82, h * 0.44, h * 0.5, h * 0.12); c.fill(); c.stroke();
    c.fillStyle = '#f1c9a0'; c.beginPath(); c.arc(x, y - h * 0.98, h * 0.18, 0, 7); c.fill();
    c.fillStyle = u.col; c.beginPath(); c.arc(x, y - h * 1.04, h * 0.19, Math.PI, 0); c.fill();
    if (!u.colon) {
      const an = -0.9 + frappe * 0.9;
      c.strokeStyle = '#d9d2c3'; c.beginPath(); c.moveTo(x - sens * h * 0.1, y - h * 0.5); c.lineTo(x + sens * Math.cos(an) * h * 0.75, y - h * 0.5 + Math.sin(an) * h * 0.75); c.stroke();
      if (frappe > 0.95 && u.etat === 'front') { c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(x + sens * h * 0.8, y - h * 0.5, h * 0.14, 0, 7); c.fill(); }
    } else { c.strokeStyle = '#3a2a1a'; c.beginPath(); c.moveTo(x + sens * h * 0.25, y - h * 0.2); c.lineTo(x + sens * h * 0.25, y - h * 1.3); c.stroke(); c.fillStyle = u.col; c.beginPath(); c.moveTo(x + sens * h * 0.25, y - h * 1.3); c.lineTo(x + sens * h * 0.7, y - h * 1.15); c.lineTo(x + sens * h * 0.25, y - h); c.fill(); }
    if (u.etat === 'mort') c.restore();
  }
  c.globalAlpha = 1;
  // canons : posés à l'arrière, ils reculent au coup de feu puis s'effacent
  E.canons = (E.canons || []).filter((o) => maint - o.t0 < o.vie);
  for (const o of E.canons) {
    const e = maint - o.t0, h = S * 0.03, sens = o.sens;
    const recul = e < 120 ? (e / 120) * h * 0.25 : e < 520 ? h * 0.25 * (1 - (e - 120) / 400) : 0;
    c.globalAlpha = Math.min(1, e / 150, (o.vie - e) / 500);
    const x = o.x - sens * recul, y = o.y;
    c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(x, y + h * 0.05, h * 0.6, h * 0.14, 0, 0, 7); c.fill();
    // affût
    c.fillStyle = '#6b4a2b'; c.strokeStyle = 'rgba(20,12,6,.85)'; c.lineWidth = Math.max(1, h * 0.06);
    c.beginPath(); c.moveTo(x - sens * h * 0.55, y); c.lineTo(x + sens * h * 0.1, y - h * 0.35); c.lineTo(x + sens * h * 0.2, y - h * 0.2); c.lineTo(x - sens * h * 0.45, y + h * 0.02); c.closePath(); c.fill(); c.stroke();
    // fût, pointé vers le haut et vers la cible
    c.save(); c.translate(x, y - h * 0.32); c.rotate(-sens * 0.45); if (sens < 0) c.scale(-1, 1);
    c.fillStyle = '#2f2b27'; c.beginPath(); c.roundRect(-h * 0.2, -h * 0.11, h * 0.85, h * 0.22, h * 0.08); c.fill(); c.stroke();
    c.fillStyle = o.col; c.fillRect(h * 0.05, -h * 0.11, h * 0.08, h * 0.22);
    c.restore();
    // roue
    c.fillStyle = '#8a6239'; c.beginPath(); c.arc(x, y - h * 0.18, h * 0.2, 0, 7); c.fill(); c.stroke();
    c.fillStyle = '#3a2a1a'; c.beginPath(); c.arc(x, y - h * 0.18, h * 0.05, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  // obus : courbe en cloche, traînée de fumée, explosion à l'impact
  E.obus = E.obus.filter((o) => {
    const f = (maint - o.t0) / o.duree;
    if (f >= 1) {
      E.eclats.push({ type: 'boum', x: o.x1, y: o.y1, t0: maint, vie: 700, col: o.col });
      for (let i = 0; i < 5; i++) E.eclats.push({ type: 'fumee', x: o.x1 + (Math.random() - 0.5) * K * 2, y: o.y1 + (Math.random() - 0.5) * K, t0: maint + i * 60, vie: 1400 + Math.random() * 600 });
      return false;
    }
    const d = Math.hypot(o.x1 - o.x0, o.y1 - o.y0), haut = d * 0.45 * 4 * f * (1 - f);
    const x = o.x0 + (o.x1 - o.x0) * f, y = o.y0 + (o.y1 - o.y0) * f - haut;
    for (let i = 1; i <= 6; i++) {
      const g = Math.max(0, f - i * 0.025), tx = o.x0 + (o.x1 - o.x0) * g, ty = o.y0 + (o.y1 - o.y0) * g - d * 0.45 * 4 * g * (1 - g);
      c.fillStyle = `rgba(230,225,215,${0.35 - i * 0.05})`; c.beginPath(); c.arc(tx, ty, S * (0.004 + i * 0.0012), 0, 7); c.fill();
    }
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(o.x0 + (o.x1 - o.x0) * f, o.y0 + (o.y1 - o.y0) * f, S * 0.006, S * 0.003, 0, 0, 7); c.fill(); // ombre au sol
    c.fillStyle = '#1e1a16'; c.beginPath(); c.arc(x, y, S * 0.0055, 0, 7); c.fill();
    return true;
  });
  // éclairs de départ, explosions, fumée
  E.eclats = E.eclats.filter((e) => maint - e.t0 < e.vie);
  for (const e of E.eclats) {
    const f = Math.max(0, (maint - e.t0) / e.vie);
    if (e.type === 'depart') { c.globalAlpha = 1 - f; c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(e.x, e.y, S * (0.006 + f * 0.01), 0, 7); c.fill(); }
    else if (e.type === 'boum') {
      const r = S * (0.012 + f * 0.035);
      c.globalAlpha = (1 - f) * 0.9; c.fillStyle = f < 0.25 ? '#fff6cf' : '#ff9f1c'; c.beginPath(); c.arc(e.x, e.y, r * (f < 0.25 ? 0.7 : 0.55), 0, 7); c.fill();
      c.strokeStyle = '#ff5a1f'; c.lineWidth = Math.max(1, S * 0.004 * (1 - f)); c.beginPath(); c.arc(e.x, e.y, r, 0, 7); c.stroke();
      for (let i = 0; i < 6; i++) { const an = i * 1.047 + e.t0, rr = r * (0.6 + f * 0.8); c.fillStyle = '#ffd43b'; c.beginPath(); c.arc(e.x + Math.cos(an) * rr, e.y + Math.sin(an) * rr * 0.7, S * 0.003 * (1 - f), 0, 7); c.fill(); }
    } else if (e.type === 'fumee' && maint >= e.t0) { c.globalAlpha = 0.45 * (1 - f); c.fillStyle = '#8a8580'; c.beginPath(); c.arc(e.x, e.y - f * S * 0.03, S * (0.007 + f * 0.016), 0, 7); c.fill(); }
  }
  c.globalAlpha = 1;
}

/** Cases tenues par chacun (sur la terre). */
export function casesDe(part) { return Math.round(part * CASES_TERRE); }
