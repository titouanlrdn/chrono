// Simulation du territoire : la carte garde son histoire.
// À chaque pas, chacun doit tenir un nombre de cases fixé par son temps de travail (quota).
// Celui qui gagne des cases les prend à ceux qui en ont trop :
//  - sans foyer, sur son front (cases voisines de son territoire), du côté le plus naturel ;
//  - avec un foyer (point visé), autour du foyer, de façon organique, n'importe où sur l'île.
// Celui qui place un foyer ne renforce plus son front : c'est là que les autres l'enfoncent.

/** Quotas entiers dont la somme fait exactement L. parts : une part par joueur (la dernière est souvent « libre »). */
export function quotas(parts, L) {
  const tot = parts.reduce((a, b) => a + Math.max(0, b), 0) || 1;
  const exacts = parts.map((p) => (Math.max(0, p) / tot) * L);
  const q = exacts.map(Math.floor);
  let reste = L - q.reduce((a, b) => a + b, 0);
  const ordre = exacts.map((x, k) => [x - Math.floor(x), k]).sort((a, b) => b[0] - a[0]);
  for (let i = 0; reste > 0; i++, reste--) q[ordre[i % ordre.length][1]]++;
  return q;
}

/** État de départ à partir d'un partage déjà fait (proprio : propriétaire de chaque case, −1 = mer). */
export function creerEtat(proprio, n, terres, t0 = -Infinity) {
  const p = Int8Array.from(proprio), cnt = new Array(n).fill(0);
  for (const c of terres) cnt[p[c]]++;
  return { proprio: p, change: new Float64Array(p.length).fill(t0), cnt };
}
export const copierEtat = (e) => ({ proprio: Int8Array.from(e.proprio), change: Float64Array.from(e.change), cnt: [...e.cnt], ...(e.front ? { front: new Set(e.front) } : {}), ...(e.prin ? { prin: e.prin.map((m) => m && Uint8Array.from(m)), sale: new Set(e.sale) } : {}) });

/** Les cases en bordure (au moins une voisine d'un autre propriétaire), tenues à jour au fil des prises. */
function frontiere(etat, geo) {
  if (etat.front) return etat.front;
  const P = etat.proprio, f = new Set();
  for (const c of geo.terres) for (const v of geo.voisins[c]) if (P[v] !== P[c]) { f.add(c); break; }
  return (etat.front = f);
}
function majFrontiere(etat, geo, c) {
  const P = etat.proprio;
  for (const x of [c, ...geo.voisins[c]]) {
    let bord = false;
    for (const v of geo.voisins[x]) if (P[v] !== P[x]) { bord = true; break; }
    if (bord) etat.front.add(x); else etat.front.delete(x);
  }
}
/**
 * Territoire principal d'un joueur : son plus grand morceau d'un seul tenant (marqué à 1).
 * Les enclaves (morceaux isolés) n'avancent pas ; recalculé seulement quand le joueur a perdu des cases.
 */
function principal(etat, geo, g) {
  etat.prin ||= [];
  if (etat.prin[g] && !etat.sale?.has(g)) return etat.prin[g];
  const P = etat.proprio, L = P.length, vu = new Int32Array(L).fill(-1), pile = new Int32Array(L);
  let meilleur = -1, taille = 0;
  for (const c0 of geo.terres) {
    if (P[c0] !== g || vu[c0] >= 0) continue;
    let h = 0, n = 0; pile[h++] = c0; vu[c0] = c0;
    while (h) { const c = pile[--h]; n++; for (const v of geo.voisins[c]) if (P[v] === g && vu[v] < 0) { vu[v] = c0; pile[h++] = v; } }
    if (n > taille) { taille = n; meilleur = c0; }
  }
  const m = new Uint8Array(L);
  if (meilleur >= 0) for (const c of geo.terres) if (vu[c] === meilleur) m[c] = 1;
  etat.sale?.delete(g);
  return (etat.prin[g] = m);
}

/** Ordre des cases autour d'un foyer (distance un peu déformée, pour un contour organique) — calculé une fois par foyer. */
function ordreFoyer(geo, f) {
  geo.ordres ||= new Map();
  const cle = f[0].toFixed(4) + ',' + f[1].toFixed(4);
  let o = geo.ordres.get(cle);
  if (!o) {
    const sc = new Float32Array(geo.terres.length);
    geo.terres.forEach((c, i) => { const [x, y] = geo.pos(c); sc[i] = Math.hypot(x - f[0], y - f[1]) * (0.75 + 0.5 * geo.bruit[c]); });
    o = Int32Array.from(geo.terres.map((_, i) => i).sort((a, b) => sc[a] - sc[b]).map((i) => geo.terres[i]));
    geo.ordres.set(cle, o);
  }
  return o;
}
/** Ordre « naturel » des cases pour un joueur (sa préférence de base), calculé une fois. */
function ordreBase(geo, g) {
  geo.ordresBase ||= [];
  return (geo.ordresBase[g] ||= Int32Array.from([...geo.terres].sort((a, b) => geo.base[g][b] - geo.base[g][a])));
}

/**
 * Amène chacun à son quota à l'instant t.
 * geo : { terres, voisins (tableau de listes), pos(c) → [x, y] entre 0 et 1, base[k][c] (préférence naturelle), bruit[c] entre 0 et 1 }
 * foyers[k] : [x, y] si le joueur k vise un point à cet instant, sinon null.
 * journal (facultatif) : reçoit [case, ancien, nouveau, t] pour chaque case qui change de main.
 */
export function ajuster(etat, q, t, geo, foyers, journal = null) {
  const { voisins, base } = geo, P = etat.proprio, n = q.length;
  const surplus = (k) => etat.cnt[k] - q[k];
  const front = frontiere(etat, geo);
  const prendre = (c, g) => {
    const o = P[c];
    P[c] = g; etat.cnt[o]--; etat.cnt[g]++; etat.change[c] = t;
    // celui qui perd une case peut voir son territoire coupé en deux : à recalculer
    (etat.sale ||= new Set()).add(o);
    // une case prise depuis le front principal en fait partie ; une prise autour d'un foyer, on verra
    if (etat.prin?.[g]) { if (foyers[g]) etat.sale.add(g); else etat.prin[g][c] = 1; }
    if (journal) journal.push([c, o, g, t]);
    majFrontiere(etat, geo, c);
  };
  for (let garde = 0; garde < 400; garde++) {
    const gagnants = [];
    for (let k = 0; k < n; k++) if (q[k] > etat.cnt[k]) gagnants.push(k);
    if (!gagnants.length) return;
    gagnants.sort((a, b) => (q[b] - etat.cnt[b]) - (q[a] - etat.cnt[a]));
    let bouge = false;
    for (const g of gagnants) {
      let besoin = q[g] - etat.cnt[g];
      if (besoin <= 0) continue;
      const f = foyers[g];
      let pris = 0;
      if (f) {
        // foyer : les cases les plus proches du point visé, d'un coup
        for (const c of ordreFoyer(geo, f)) { if (pris >= besoin) break; const o = P[c]; if (o === g || surplus(o) <= 0) continue; prendre(c, g); pris++; }
      } else {
        // front : cases ennemies (en trop) collées à son territoire principal (pas aux enclaves) ;
        // un adversaire qui a lancé un foyer défend mal
        const cands = [], prin = principal(etat, geo, g);
        for (const c of front) {
          const o = P[c];
          if (o === g || surplus(o) <= 0) continue;
          let colle = false;
          for (const v of voisins[c]) if (prin[v]) { colle = true; break; }
          if (colle) cands.push([base[g][c] + (foyers[o] ? 0.3 : 0), c]);
        }
        if (cands.length) {
          cands.sort((a, b) => b[0] - a[0]);
          // on avance par vagues : une partie du front à la fois, pour une croissance progressive
          const vague = Math.min(besoin, Math.max(1, Math.ceil(cands.length * 0.5)));
          for (const [, c] of cands) { if (pris >= vague) break; const o = P[c]; if (o === g || surplus(o) <= 0) continue; prendre(c, g); pris++; }
        } else {
          // rien de collé : seulement si le joueur n'a encore aucune case, on part de l'endroit le plus naturel
          if (etat.cnt[g] === 0) for (const c of ordreBase(geo, g)) { if (pris >= 1) break; const o = P[c]; if (o === g || surplus(o) <= 0) continue; prendre(c, g); pris++; }
        }
      }
      if (pris) bouge = true;
    }
    if (!bouge) return;
  }
}
