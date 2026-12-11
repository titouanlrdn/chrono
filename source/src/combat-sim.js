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
export const copierEtat = (e) => ({ proprio: Int8Array.from(e.proprio), change: Float64Array.from(e.change), cnt: [...e.cnt] });

/**
 * Amène chacun à son quota à l'instant t.
 * geo : { terres, voisins (tableau de listes), pos(c) → [x, y] entre 0 et 1, base[k][c] (préférence naturelle), bruit[c] entre 0 et 1 }
 * foyers[k] : [x, y] si le joueur k vise un point à cet instant, sinon null.
 * journal (facultatif) : reçoit [case, ancien, nouveau, t] pour chaque case qui change de main.
 */
export function ajuster(etat, q, t, geo, foyers, journal = null) {
  const { terres, voisins, pos, base, bruit } = geo, P = etat.proprio, n = q.length;
  const surplus = (k) => etat.cnt[k] - q[k];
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
      let cands = [];
      if (f) {
        // foyer : les cases les plus proches du point visé, distance un peu déformée pour un contour organique
        for (const c of terres) {
          const o = P[c];
          if (o === g || surplus(o) <= 0) continue;
          const [x, y] = pos(c);
          cands.push([-Math.hypot(x - f[0], y - f[1]) * (0.75 + 0.5 * bruit[c]), c]);
        }
      } else {
        // front : cases ennemies (en trop) collées à son territoire ; un adversaire qui a lancé un foyer défend mal
        for (const c of terres) {
          const o = P[c];
          if (o === g || surplus(o) <= 0) continue;
          let colle = false;
          for (const v of voisins[c]) if (P[v] === g) { colle = true; break; }
          if (!colle) continue;
          cands.push([base[g][c] + (foyers[o] ? 0.3 : 0), c]);
        }
        // rien de collé (territoire vide ou enclavé) : on part de l'endroit le plus naturel
        if (!cands.length) for (const c of terres) { const o = P[c]; if (o !== g && surplus(o) > 0) cands.push([base[g][c], c]); }
      }
      if (!cands.length) continue;
      cands.sort((a, b) => b[0] - a[0]);
      // on avance par vagues : une partie du front à la fois, pour une croissance progressive
      const vague = f ? besoin : Math.min(besoin, Math.max(1, Math.ceil(cands.length * 0.5)));
      let pris = 0;
      for (const [, c] of cands) {
        if (pris >= vague) break;
        const o = P[c];
        if (o === g || surplus(o) <= 0) continue;
        P[c] = g; etat.cnt[o]--; etat.cnt[g]++; etat.change[c] = t; pris++;
        if (journal) journal.push([c, o, g, t]);
      }
      if (pris) bouge = true;
      besoin -= pris;
    }
    if (!bouge) return;
  }
}
