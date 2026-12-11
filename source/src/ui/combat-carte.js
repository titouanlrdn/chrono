// Carte du combat : une île de 100 × 100 cases avec son relief (plaines, forêts, montagnes, rivières),
// partagée entre les joueurs selon leur temps de travail. Animations : cases conquises qui s'allument,
// front qui pulse chez celui qui travaille, étincelles vers l'adversaire, capitales avec les personnages,
// bords fissurés pour qui ne travaille plus depuis longtemps, annonces quand la tête change.
import { imagesVideo } from './apparence.js';

const N = 100, CASES = N * N;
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
  for (let y = 2; y < N - 3; y += 5) for (let x = 2; x < N - 3; x += 5) {
    const c = (y + Math.floor(jit() * 3)) * N + x + Math.floor(jit() * 3);
    if (type[c] === 2) montagnes.push(c);
  }
  for (let y = 1; y < N - 1; y += 3) for (let x = 1; x < N - 1; x += 3) {
    const c = (y + ((x * 5) % 2)) * N + x + ((y * 7) % 2);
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
export const cibleValide = (c) => Array.isArray(c) && c.length === 2 && c.every((v) => Number.isFinite(v) && v >= 0 && v <= 1);
function preparer(ids, cibles = {}) {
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
    // avec une cible, le territoire s'étire de la capitale vers le point visé (somme des deux distances)
    const ci = cibleValide(cibles[id]) ? cibles[id] : null;
    for (const c of MONDE.terres) {
      const x = c % N, y = (c / N) | 0, dc = Math.hypot(x / N - cap[kk][0], y / N - cap[kk][1]);
      b[c] = -(ci ? (dc + Math.hypot(x / N - ci[0], y / N - ci[1])) * 0.62 : dc) + 0.45 * rel[c];
    }
    return b;
  });
  R.poids = new Array(ids.length).fill(0); R.ids = cleR(ids, cibles);
}

const cleR = (ids, cibles) => ids.map((id) => `${id}${cibleValide(cibles[id]) ? '@' + cibles[id].map((v) => v.toFixed(3)).join(',') : ''}`).join('|');

/** Propriétaire de chaque case de terre (−1 pour la mer), parts exactes. cibles : { id: [x, y] } points visés. */
export function repartir(parts, ids, cibles = {}) {
  const n = parts.length, T = MONDE.terres, L = T.length;
  if (R.ids !== cleR(ids, cibles)) preparer(ids, cibles);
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

// ——— Moteur d'affichage ———
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const E = {
  canvas: null, proprio: null, ids: '', couleurs: [], joueurs: [], flash: new Float32Array(CASES), front: [], bords: [],
  centres: [], particules: [], ages: null, horizon: 2, annonce: null, tete: -1, caps: new Set(), boucle: 0, base: null, baseCtx: null, sprites: new Map(), horloge: '',
};

function sprites(look) {
  const cle = JSON.stringify(look || {});
  if (E.sprites.has(cle)) return E.sprites.get(cle);
  const brut = imagesVideo(look || {}), charge = (im) => { const img = new Image(); img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(im.svg)}`; return { ...im, img }; };
  const s = { marche: brut.marche.map(charge), arret: charge(brut.arret) };
  E.sprites.set(cle, s);
  return s;
}

/** Nouvelle répartition : on garde l'ancienne pour faire briller les cases qui changent de main. */
export function majCarte(js, { annonces = false } = {}) {
  const ids = js.map((j) => j.id), cleIds = ids.join('|');
  const cibles = Object.fromEntries(js.filter((j) => cibleValide(j.cible)).map((j) => [j.id, j.cible]));
  E.cibles = cibles;
  const nouveau = repartir(js.map((j) => j.part), ids, cibles);
  const maintenant = performance.now();
  if (E.proprio && E.ids === cleIds) {
    for (const c of MONDE.terres) if (E.proprio[c] !== nouveau[c]) E.flash[c] = maintenant;
  } else E.flash.fill(0);
  if (E.ages && E.ids === cleIds) for (const c of MONDE.terres) if (E.proprio[c] !== nouveau[c]) E.ages[c] = 0;
  E.proprio = nouveau; E.ids = cleIds; E.joueurs = js; E.couleurs = js.map((j) => rgb(j.couleur));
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

/**
 * Depuis combien de temps chaque case appartient à son propriétaire actuel (en heures).
 * echantillons : [{ h, parts }] du plus récent au plus ancien (parts dans l'ordre des ids actuels).
 * Une case prise entre deux échantillons reçoit l'âge du milieu des deux.
 */
export function agesConquete(echantillons, ids, horizon) {
  if (!E.proprio || E.ids !== ids.join('|')) return;
  const ages = new Float32Array(CASES).fill(Infinity), reste = new Set(MONDE.terres);
  let prec = 0;
  for (const { h, parts } of echantillons) {
    const avant = repartir(parts, ids, E.cibles || {});
    for (const c of [...reste]) if (avant[c] !== E.proprio[c]) { ages[c] = (prec + h) / 2; reste.delete(c); }
    prec = h;
  }
  // on remet le partage actuel en place pour le prochain calcul
  repartir(E.joueurs.map((j) => j.part), ids, E.cibles || {});
  E.ages = ages; E.horizon = horizon; E.base = null;
}
export function effacerAges() { if (E.ages) { E.ages = null; E.base = null; } }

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
  E.front = front; E.bords = bords;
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
    // dégradé : plus la case a été prise récemment, plus elle est claire et dorée
    const age = E.ages ? E.ages[c] : Infinity;
    if (age < E.horizon) {
      const m = 0.62 * (1 - age / E.horizon) ** 1.2;
      r += (255 - r) * m; g += (236 - g) * m; b += (170 - b) * m;
    }
    if (t === 3) { r = r * 0.55 + 60; g = g * 0.55 + 110; b = b * 0.55 + 160; }
    if (t === 4) { r = r * 0.8 + 50; g = g * 0.8 + 45; b = b * 0.8 + 25; }
    d[i] = Math.min(255, r); d[i + 1] = Math.min(255, g); d[i + 2] = Math.min(255, b); d[i + 3] = 255;
  }
  E.baseCtx.putImageData(img, 0, 0);
  E.base = true;
}

/** Accroche la carte à un canvas de la page et lance l'animation. */
export function attacherCarte(canvas) {
  E.canvas = canvas;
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
  if (!E.proprio) { c.fillStyle = '#4a8fc4'; c.fillRect(0, 0, S, S); return; }
  if (!E.base) dessinerBase();
  c.imageSmoothingEnabled = false;
  c.drawImage(E.baseCtx.canvas, 0, 0, S, S);
  const js = E.joueurs;
  // reflets sur la mer
  c.globalAlpha = 0.18; c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, k * 0.25);
  for (let i = 0; i < 14; i++) { const y = ((i * 37) % 97) * k + Math.sin(t / 900 + i) * k * 0.6, x = ((i * 53) % 89) * k; if (!MONDE.terre[Math.min(N - 1, (y / k) | 0) * N + Math.min(N - 1, (x / k) | 0)]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + k * 3, y); c.stroke(); } }
  c.globalAlpha = 1;
  // forêts et montagnes
  c.fillStyle = 'rgba(0,0,0,.22)';
  for (const a of MONDE.arbres) { const x = (a % N + 0.5) * k, y = (((a / N) | 0) + 0.5) * k; c.beginPath(); c.arc(x, y, k * 0.55, 0, 7); c.fill(); }
  for (const m of MONDE.montagnes) {
    const x = (m % N + 0.5) * k, y = (((m / N) | 0) + 0.5) * k;
    c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.moveTo(x - k * 1.6, y + k); c.lineTo(x, y - k * 1.4); c.lineTo(x + k * 1.6, y + k); c.fill();
    c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.moveTo(x - k * 0.5, y - k * 0.3); c.lineTo(x, y - k * 1.4); c.lineTo(x + k * 0.5, y - k * 0.3); c.fill();
  }
  // bords fissurés : qui n'a pas attaqué depuis plus d'un jour
  c.strokeStyle = 'rgba(40,25,15,.55)'; c.lineWidth = Math.max(1, k * 0.3);
  for (const [i, c0] of E.bords.entries()) {
    const j = js[E.proprio[c0]];
    if (!j?.endormi || i % 3) continue;
    const x = (c0 % N) * k, y = ((c0 / N) | 0) * k, z = (c0 * 7) % 4;
    c.beginPath(); c.moveTo(x, y + k * (z / 4)); c.lineTo(x + k * 0.5, y + k * 0.5); c.lineTo(x + k, y + k * ((4 - z) / 4)); c.stroke();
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
  // étincelles : elles partent du front de celui qui attaque vers l'adversaire
  const attaquants = E.front.filter(([, , , a]) => js[a]?.travaille);
  for (let i = 0; i < Math.min(6, attaquants.length); i++) {
    const [c0, dx, dy, a] = attaquants[(Math.random() * attaquants.length) | 0];
    E.particules.push({ x: (c0 % N + 0.5) * k, y: (((c0 / N) | 0) + 0.5) * k, vx: (dx + (Math.random() - 0.5) * 0.8) * k * 0.12, vy: (dy + (Math.random() - 0.5) * 0.8) * k * 0.12, vie: 1, col: js[a].couleur });
  }
  E.particules = E.particules.filter((p) => (p.vie -= 0.06) > 0);
  for (const p of E.particules) {
    p.x += p.vx; p.y += p.vy;
    c.globalAlpha = p.vie; c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, k * 0.45, 0, 7); c.fill();
    c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, k * 0.25, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  // points visés : une cible à la couleur de chacun, la tienne bat comme un cœur
  for (const j of js) {
    if (!cibleValide(j.cible) || j.id === 'libre') continue;
    const x = j.cible[0] * S, y = j.cible[1] * S, moi = j.id === 'moi', r = S * (moi ? 0.03 : 0.022) * (moi ? 1 + 0.12 * Math.sin(t / 220) : 1);
    c.lineWidth = Math.max(1.5, S / (moi ? 220 : 300));
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(x, y, r + c.lineWidth, 0, 7); c.stroke();
    c.strokeStyle = j.couleur; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
    c.beginPath(); c.arc(x, y, r * 0.45, 0, 7); c.stroke();
    c.beginPath(); c.moveTo(x - r * 1.5, y); c.lineTo(x - r * 0.6, y); c.moveTo(x + r * 0.6, y); c.lineTo(x + r * 1.5, y); c.moveTo(x, y - r * 1.5); c.lineTo(x, y - r * 0.6); c.moveTo(x, y + r * 0.6); c.lineTo(x, y + r * 1.5); c.stroke();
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

/** Cases tenues par chacun (sur la terre). */
export function casesDe(part) { return Math.round(part * CASES_TERRE); }
