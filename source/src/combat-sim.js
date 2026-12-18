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

/** Après la perte de la case c, ses voisines du territoire principal restent-elles reliées (recherche locale) ? */
const ANNEAU = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
function resteRelie(m, geo, c) {
  const N = geo.N || Math.round(Math.sqrt(geo.voisins.length)), x = c % N, y = (c / N) | 0;
  // autour de la case, les voisines (haut, bas, gauche, droite) gardées doivent rester reliées par l'anneau des 8 cases
  const dans = ANNEAU.map(([a, b]) => { const xx = x + a, yy = y + b; return xx >= 0 && yy >= 0 && xx < N && yy < N && m[yy * N + xx] === 1; });
  let runs = 0;
  for (let i = 0; i < 8; i++) {
    if (!dans[i] || dans[(i + 7) % 8]) continue;
    // une suite de cases gardées commence ici : compte-t-elle une voisine directe ?
    let directe = false;
    for (let j = i; dans[j % 8] && j < i + 8; j++) if (j % 2 === 1) directe = true;
    if (directe) runs++;
  }
  if (dans.every(Boolean) || runs <= 1) return true;
  // l'anneau est coupé : chaque morceau voisin est exploré (jusqu'à 400 cases) ;
  // un petit morceau entièrement exploré se détache (il devient une enclave), sans tout recalculer
  const ns = geo.voisins[c].filter((v) => m[v]), vu = new Set(), ouverts = [];
  for (const n0 of ns) {
    if (vu.has(n0)) continue;
    const morceau = [n0]; vu.add(n0);
    let ferme = true;
    for (let i = 0; i < morceau.length; i++) {
      if (morceau.length > 400) { ferme = false; break; }
      for (const v of geo.voisins[morceau[i]]) if (m[v] && !vu.has(v)) { vu.add(v); morceau.push(v); }
    }
    ouverts.push({ morceau, ferme });
  }
  if (ouverts.length <= 1) return true;
  const grands = ouverts.filter((o) => !o.ferme);
  if (grands.length > 1) return false;
  // on garde le plus grand morceau, les autres quittent le territoire principal
  const garde = grands[0] || ouverts.reduce((a, b) => (b.morceau.length > a.morceau.length ? b : a));
  for (const o of ouverts) if (o !== garde) for (const x of o.morceau) m[x] = 0;
  return true;
}
/** Poche d'un point stratégique : le morceau d'un seul tenant qui contient (ou touche) le point. */
function pocheDe(etat, geo, o, f) {
  const P = etat.proprio, m = new Uint8Array(P.length), c0 = ordreFoyer(geo, f)[0];
  if (P[c0] !== o) return m;
  const pile = [c0]; m[c0] = 1;
  while (pile.length) { const c = pile.pop(); for (const v of geo.voisins[c]) if (P[v] === o && !m[v]) { m[v] = 1; pile.push(v); } }
  return m;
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
  // tant qu'il reste des terres vierges, personne ne se bat : on ne prend que du vierge
  // (la trêve s'arrête dès que le temps de travail cumulé a conquis l'île, même s'il reste des cases vierges sur la carte)
  const libre = geo.libre ?? -1, paix = libre >= 0 && etat.cnt[libre] > 0 && q[libre] > 0;
  let treve = paix;
  const surplus = (k) => (treve && k !== libre ? 0 : etat.cnt[k] - q[k]);
  const front = frontiere(etat, geo);

  const prendre = (c, g) => {
    const o = P[c];
    P[c] = g; etat.cnt[o]--; etat.cnt[g]++; etat.change[c] = t;
    // celui qui perd une case peut voir son territoire coupé en deux : on ne recalcule que dans ce cas
    etat.sale ||= new Set();
    const mo = etat.prin?.[o];
    if (mo && mo[c]) { mo[c] = 0; if (!geo.voisins[c].some((v) => mo[v]) || !resteRelie(mo, geo, c)) etat.sale.add(o); }
    // la case rejoint le territoire principal si elle le touche ; elle peut aussi le souder à une poche (on l'absorbe)
    const mg = etat.prin?.[g];
    if (mg && (etat.cnt[g] === 1 || geo.voisins[c].some((v) => mg[v]))) {
      mg[c] = 1;
      const pile = [c];
      while (pile.length) { const x = pile.pop(); for (const v of geo.voisins[x]) if (P[v] === g && !mg[v]) { mg[v] = 1; pile.push(v); } }
    }
    if (journal) journal.push([c, o, g, t]);
    majFrontiere(etat, geo, c);
  };
  // l'île est conquise par le temps mais des terres vierges restent (coincées chez quelqu'un qui n'avait plus besoin de cases) :
  // elles reviennent à leurs voisins, de proche en proche ; le combat qui suit rééquilibre selon le temps de chacun
  if (libre >= 0 && q[libre] <= 0 && etat.cnt[libre] > 0) {
    let bord = geo.terres.filter((c) => P[c] === libre && voisins[c].some((v) => P[v] !== libre));
    while (bord.length && etat.cnt[libre] > 0) {
      const suivants = [];
      for (const c of bord) {
        if (P[c] !== libre) continue;
        const v = voisins[c].find((x) => P[x] !== libre);
        if (v === undefined) continue;
        prendre(c, P[v]);
        for (const x of voisins[c]) if (P[x] === libre) suivants.push(x);
      }
      bord = suivants;
    }
  }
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
        const prin = principal(etat, geo, g), proteges = (etat.proteges ||= []);
        // les enclaves ennemies (hors poche de leur point stratégique) tombent en priorité
        const enclave = (o, c) => {
          if (o === libre || principal(etat, geo, o)[c]) return false;
          if (foyers[o]) { const cle = foyers[o].join() + '#' + t; if (proteges[o]?.cle !== cle) proteges[o] = { cle, m: pocheDe(etat, geo, o, foyers[o]) }; if (proteges[o].m[c]) return false; }
          return true;
        };
        const chercher = () => {
          const cands = [];
          for (const c of front) {
            const o = P[c];
            if (o === g || surplus(o) <= 0) continue;
            let colle = false;
            for (const v of voisins[c]) if (prin[v]) { colle = true; break; }
            if (colle) cands.push([base[g][c] + (foyers[o] ? 0.3 : 0) + (enclave(o, c) ? 10 : 0), c]);
          }
          return cands;
        };
        let cands = chercher();
        // trêve, mais plus aucune terre vierge à portée de son territoire : on est encerclé, on peut attaquer
        if (!cands.length && paix && etat.cnt[g] > 0) {
          let aPortee = false;
          for (const c of front) if (P[c] === libre && voisins[c].some((v) => prin[v])) { aPortee = true; break; }
          if (!aPortee) { treve = false; cands = chercher(); }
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
      treve = paix;
      if (pris) bouge = true;
    }
    if (!bouge) return;
  }
}
