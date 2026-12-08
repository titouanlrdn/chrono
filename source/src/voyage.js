// Voyage : un personnage avance à 5 km/h pendant le temps de travail.
export const VITESSE_KMH = 5;
export const VITESSE_BATEAU_KMH = 25;
export const VITESSE_AVION_KMH = 800;
export const VITESSE_TRAIN_KMH = 200;

/** Polyline encodée (format Google, 5 décimales). */
export function encoder(points) {
  let out = '', pLat = 0, pLng = 0;
  const enc = (v) => {
    v = v < 0 ? ~(v << 1) : v << 1;
    let s = '';
    while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; }
    return s + String.fromCharCode(v + 63);
  };
  for (const [la, ln] of points) {
    const a = Math.round(la * 1e5), b = Math.round(ln * 1e5);
    out += enc(a - pLat) + enc(b - pLng);
    pLat = a; pLng = b;
  }
  return out;
}
export function decoder(s, precision = 5) {
  const pts = [], f = 10 ** precision;
  let i = 0, la = 0, ln = 0;
  const lire = () => {
    let r = 0, sh = 0, b;
    do { b = s.charCodeAt(i++) - 63; r |= (b & 0x1f) << sh; sh += 5; } while (b >= 0x20);
    return r & 1 ? ~(r >> 1) : r >> 1;
  };
  while (i < s.length) { la += lire(); ln += lire(); pts.push([la / f, ln / f]); }
  return pts;
}

export function distanceKm([a1, o1], [a2, o2]) {
  const r = Math.PI / 180, dA = (a2 - a1) * r, dO = (o2 - o1) * r;
  const h = Math.sin(dA / 2) ** 2 + Math.cos(a1 * r) * Math.cos(a2 * r) * Math.sin(dO / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export function longueurKm(pts) {
  let d = 0;
  for (let i = 1; i < pts.length; i++) d += distanceKm(pts[i - 1], pts[i]);
  return d;
}

/** Douglas-Peucker, tolérance en km (projection locale équirectangulaire). */
export function simplifier(pts, tolKm = 0.05) {
  if (pts.length < 3) return pts.slice();
  const kx = 111.32 * Math.cos((pts[0][0] * Math.PI) / 180), ky = 110.57;
  const P = pts.map(([a, o]) => [o * kx, a * ky]);
  const garde = new Uint8Array(pts.length);
  garde[0] = garde[pts.length - 1] = 1;
  const pile = [[0, pts.length - 1]];
  while (pile.length) {
    const [i, j] = pile.pop();
    const [x1, y1] = P[i], [x2, y2] = P[j], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1e-12;
    let max = -1, k = -1;
    for (let m = i + 1; m < j; m++) {
      const d = Math.abs(dy * P[m][0] - dx * P[m][1] + x2 * y1 - y2 * x1) / L;
      if (d > max) { max = d; k = m; }
    }
    if (max > tolKm) { garde[k] = 1; pile.push([i, k], [k, j]); }
  }
  return pts.filter((_, i) => garde[i]);
}

export function etapeMarche(de, a, points) {
  const km = longueurKm(points);
  return { type: 'marche', de, a, poly: encoder(points), km, dureeMin: (km / VITESSE_KMH) * 60 };
}
export function etapeSejour(lieu, pos, dureeMin) {
  return { type: 'sejour', de: lieu, a: lieu, poly: encoder([pos]), km: 0, dureeMin };
}
export function etapeTrain(de, a, points) {
  const km = longueurKm(points);
  return { type: 'train', de, a, poly: encoder(points), km, dureeMin: (km / VITESSE_TRAIN_KMH) * 60 };
}
export function etapeAvion(de, a, points) {
  const km = longueurKm(points);
  return { type: 'avion', de, a, poly: encoder(points), km, dureeMin: (km / VITESSE_AVION_KMH) * 60 };
}
/** Points le long de l'arc de grand cercle (trajet réel d'un avion), longitudes continues. */
export function arcGrandCercle(a, b, pasKm = 25) {
  const r = Math.PI / 180, [p1, l1, p2, l2] = [a[0] * r, a[1] * r, b[0] * r, b[1] * r];
  const d = distanceKm(a, b) / 6371;
  if (d < 1e-9) return [a, b];
  const n = Math.max(2, Math.ceil((d * 6371) / pasKm));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n, A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2);
    const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2);
    const z = A * Math.sin(p1) + B * Math.sin(p2);
    pts.push([Math.atan2(z, Math.hypot(x, y)) / r, Math.atan2(y, x) / r]);
  }
  for (let i = 1; i < pts.length; i++) { while (pts[i][1] - pts[i - 1][1] > 180) pts[i][1] -= 360; while (pts[i][1] - pts[i - 1][1] < -180) pts[i][1] += 360; }
  return pts;
}
export function etapeBateau(de, a, points) {
  const km = longueurKm(points);
  return { type: 'bateau', de, a, poly: encoder(points), km, dureeMin: (km / VITESSE_BATEAU_KMH) * 60 };
}

function pointA(points, km) {
  if (km <= 0) return points[0];
  let d = 0;
  for (let i = 1; i < points.length; i++) {
    const s = distanceKm(points[i - 1], points[i]);
    if (d + s >= km) {
      const t = s ? (km - d) / s : 0, [a, b] = [points[i - 1], points[i]];
      if (t >= 1) return b;
      if (t <= 0) return a;
      return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
    }
    d += s;
  }
  return points.at(-1);
}

/** Où en est le personnage sur ce trajet après `minutes` de travail cumulées depuis le tout début. */
export function etatTrajet(trajet, minutes) {
  const total = trajet.etapes.reduce((s, e) => s + e.dureeMin, 0);
  const kmTotal = trajet.etapes.reduce((s, e) => s + e.km, 0);
  let reste = Math.max(0, Math.min(total, minutes - trajet.debutMin));
  const minFaites = reste;
  let kmFaits = 0;
  for (let i = 0; i < trajet.etapes.length; i++) {
    const e = trajet.etapes[i];
    const pts = decoder(e.poly);
    const dernier = i === trajet.etapes.length - 1;
    if (reste < e.dureeMin || dernier) {
      const f = e.dureeMin ? Math.min(1, reste / e.dureeMin) : 1;
      kmFaits += f * e.km;
      const arrive = dernier && minFaites >= total;
      return {
        etape: i, fractionEtape: f, pos: pointA(pts, f * e.km), enMer: e.type === 'bateau' && !arrive, enVol: e.type === 'avion' && !arrive, enTrain: e.type === 'train' && !arrive, immobile: e.type === 'sejour' && !arrive,
        kmFaits, kmTotal, minFaites, minTotal: total, minRestantes: total - minFaites,
        pct: total ? (minFaites / total) * 100 : 100, arrive,
      };
    }
    reste -= e.dureeMin;
    kmFaits += e.km;
  }
}

export function minutesTravaillees(segments) {
  return segments.reduce((s, x) => s + (x.fin - x.debut) / 60e3, 0);
}

export const trajetActif = (voyages) => voyages?.trajets?.at(-1) || null;
export function debutProchainTrajet(voyages) {
  const t = trajetActif(voyages);
  return t ? t.debutMin + t.etapes.reduce((s, e) => s + e.dureeMin, 0) : 0;
}

/** Le premier trajet. Les tracés à pied sont calculés à la première ouverture. */
const AJACCIO = [41.9232, 8.7398];
export const VOYAGE_OBLIGATOIRE = {
  id: 'cargese-v3',
  nom: 'Paris → Cargèse',
  depart: { nom: 'ENC Blomet', adresse: '4 rue Barthélémy, 75015 Paris', pos: [48.8452, 2.3093] },
  toulon: { nom: 'Port de Toulon', pos: [43.1192, 5.9337] },
  ajaccio: { nom: 'Port d\'Ajaccio', pos: AJACCIO },
  arrivee: { nom: 'Cargèse, route du Port', adresse: 'Route du Port, 20130 Cargèse', pos: [42.1322, 8.5963] },
  // Traversée Toulon → Ajaccio (sortie de la rade, large, golfe d'Ajaccio), à 25 km/h comme tous les bateaux
  mer: [[43.1192, 5.9337], [43.1075, 5.9330], [43.0930, 5.9480], [43.0700, 5.9950], [42.7000, 6.9000], [42.2000, 8.0000], [41.8800, 8.5600], [41.8550, 8.6200], [41.8900, 8.7000], AJACCIO],
};

/** Coupe un tracé à `km` du départ : [partie faite, partie restante]. */
export function couper(points, km) {
  let d = 0;
  for (let i = 1; i < points.length; i++) {
    const s = distanceKm(points[i - 1], points[i]);
    if (d + s >= km) {
      const p = pointA(points, km);
      return [[...points.slice(0, i), p], [p, ...points.slice(i)]];
    }
    d += s;
  }
  return [points.slice(), [points.at(-1)]];
}

/** Anciennes versions (séjour, retour par Marseille, ferry à durée fixe) : on garde les tracés à pied. */
export function mettreANiveauObligatoire(t) {
  if (t.id === VOYAGE_OBLIGATOIRE.id) return t;
  const e = t.etapes.filter((x) => x.type !== 'sejour').slice(0, 3);
  const V = VOYAGE_OBLIGATOIRE;
  return { ...t, id: V.id, nom: V.nom, arrivee: V.arrivee, etapes: [e[0], etapeBateau('Toulon', 'Ajaccio', decoder(e[1].poly)), e[2]] };
}

/** Le trajet s'arrête là où en est le personnage après `minutes` (changement de destination). */
export function tronquer(t, minutes) {
  const et = etatTrajet(t, minutes);
  if (et.arrive) return t;
  const etapes = t.etapes.slice(0, et.etape);
  const e = t.etapes[et.etape];
  if (et.fractionEtape > 0) {
    const [fait] = couper(decoder(e.poly), et.fractionEtape * e.km);
    etapes.push({ ...e, poly: encoder(fait), km: et.fractionEtape * e.km, dureeMin: et.fractionEtape * e.dureeMin });
  }
  if (!etapes.length) etapes.push({ ...e, poly: encoder([et.pos]), km: 0, dureeMin: 0 });
  return { ...t, etapes, interrompu: true, arrivee: { nom: 'Changement de destination', pos: et.pos } };
}

/** Ajoute des points tous les `pasKm` : un long segment se dessine alors exactement là où le personnage passe. */
export function densifier(pts, pasKm = 2) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], n = Math.ceil(distanceKm(a, b) / pasKm);
    for (let k = 1; k < n; k++) out.push([a[0] + (k / n) * (b[0] - a[0]), a[1] + (k / n) * (b[1] - a[1])]);
    out.push(b);
  }
  return out;
}
/** Minutes de travail comprises entre `depuis` et `jusqua` (ms). */
export function minutesDepuis(segments, depuis, jusqua) {
  return segments.reduce((s, x) => s + Math.max(0, Math.min(x.fin, jusqua) - Math.max(x.debut, depuis)) / 60e3, 0);
}

/** Km parcourus sur l'étape i pour un état donné de etatTrajet. */
export function bornesEtape(t, i, et) {
  if (et.arrive || i < et.etape) return t.etapes[i].km;
  return i === et.etape ? et.fractionEtape * t.etapes[i].km : 0;
}

/** Point du trajet le plus proche de `p` : minutes de travail depuis le début du trajet, étape, distance au tracé. */
export function minutesAuPoint(t, p) {
  const kx = 111.32 * Math.cos((p[0] * Math.PI) / 180), ky = 110.57;
  let best = { d2: Infinity }, cumul = 0;
  t.etapes.forEach((e, i) => {
    const pts = decoder(e.poly);
    let km = 0;
    for (let j = 0; j < Math.max(1, pts.length - 1); j++) {
      const a = pts[j], b = pts[j + 1] || pts[j];
      const ax = (a[1] - p[1]) * kx, ay = (a[0] - p[0]) * ky, bx = (b[1] - p[1]) * kx, by = (b[0] - p[0]) * ky;
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
      const u = L2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L2)) : 0;
      const qx = ax + u * dx, qy = ay + u * dy, d2 = qx * qx + qy * qy;
      const seg = distanceKm(a, b);
      if (d2 < best.d2) best = { d2, etape: i, minutes: cumul + (e.km ? ((km + u * seg) / e.km) * e.dureeMin : 0) };
      km += seg;
    }
    cumul += e.dureeMin;
  });
  return { etape: best.etape, minutes: best.minutes, distKm: Math.sqrt(best.d2) };
}


/** Km parcourus depuis le tout début, séparés entre marche et bateau. */
export function kmParType(voyages, minutes) {
  const r = { pied: 0, bateau: 0, avion: 0, train: 0 };
  for (const t of voyages?.trajets || []) {
    const et = etatTrajet(t, minutes);
    t.etapes.forEach((e, i) => { r[['bateau', 'avion', 'train'].includes(e.type) ? e.type : 'pied'] += bornesEtape(t, i, et); });
  }
  return r;
}

/** Circonférence de la Terre à l'équateur, en km. */
export const TOUR_TERRE_KM = 40075.017;
/** Nombre de tours de la Terre correspondant à une distance en km. */
export const toursTerre = (km) => km / TOUR_TERRE_KM;

/** Longitude ramenée dans [-180, 180[. */
export const lngNorm = (l) => { const x = ((((l + 180) % 360) + 360) % 360) - 180; return x === -180 && l > 0 ? 180 : x; };
/** Position affichable sur la carte principale (pas sur une copie du monde à côté). */
export const posCarte = (p) => [p[0], lngNorm(p[1])];

/**
 * Tracé prêt pour la carte : longitudes ramenées sur la carte principale, et coupé en morceaux
 * là où il traverse l'antiméridien (il sort par un bord et rentre par l'autre).
 */
export function morceauxCarte(pts) {
  const out = [];
  let cur = [];
  for (let i = 0; i < pts.length; i++) {
    const p = posCarte(pts[i]);
    if (i) {
      const a = pts[i - 1], d = ((((pts[i][1] - a[1]) % 360) + 540) % 360) - 180;
      const q = posCarte(a);
      if (Math.abs(q[1] + d) > 180) {
        const bord = q[1] + d > 180 ? 180 : -180, f = (bord - q[1]) / d, lat = q[0] + f * (p[0] - q[0]);
        cur.push([lat, bord]);
        out.push(cur);
        cur = [[lat, -bord]];
      }
    }
    cur.push(p);
  }
  if (cur.length) out.push(cur);
  return out;
}
