// Calcul des itinéraires (OSRM d'OpenStreetMap) et des noms de lieux (Nominatim), côté navigateur.
import { decoder, simplifier, etapeMarche, etapeBateau, etapeAvion, arcGrandCercle, distanceKm, VITESSE_AVION_KMH, VOYAGE_OBLIGATOIRE } from './voyage.js';
import { AEROPORTS } from './aeroports.js';
import { choisirPorts, creerReseau } from './mer.js';

const SERVEURS = ['https://routing.openstreetmap.de/routed-foot/route/v1/foot/', 'https://routing.openstreetmap.de/routed-car/route/v1/driving/'];
const NOMINATIM = 'https://nominatim.openstreetmap.org/';

function avecDelai(p, ms) {
  let t;
  return Promise.race([p, new Promise((_, r) => { t = setTimeout(() => r(new Error('délai')), ms); })]).finally(() => clearTimeout(t));
}

/** Tracé à pied de a vers b ([lat, lng]). Repli : itinéraire routier, puis ligne droite (approx). */
export async function routeAPied(a, b, f = fetch) {
  const coord = `${a[1]},${a[0]};${b[1]},${b[0]}`;
  for (const s of SERVEURS) {
    try {
      const r = await avecDelai(f(`${s}${coord}?overview=full&geometries=polyline`), 30000);
      if (!r.ok) continue;
      const j = await r.json();
      if (j.code !== 'Ok' || !j.routes?.length) continue;
      const pts = decoder(j.routes[0].geometry);
      if (pts.length < 2) continue;
      // on raccroche le tracé aux adresses exactes
      return { points: simplifier([a, ...pts, b], 0.03), approx: false };
    } catch { /* serveur suivant */ }
  }
  return { points: [a, b], approx: true };
}

export async function construireVoyageObligatoire(f = fetch) {
  const V = VOYAGE_OBLIGATOIRE;
  const [r1, r3] = await Promise.all([routeAPied(V.depart.pos, V.toulon.pos, f), routeAPied(V.ajaccio.pos, V.arrivee.pos, f)]);
  return {
    id: V.id, nom: V.nom, debutMin: 0, depart: V.depart, arrivee: V.arrivee, approx: r1.approx || r3.approx,
    etapes: [etapeMarche('ENC Blomet', 'Toulon', r1.points), etapeBateau('Toulon', 'Ajaccio', V.mer), etapeMarche('Ajaccio', 'Cargèse', r3.points)],
  };
}

export async function chercherLieux(texte, f = fetch) {
  const r = await avecDelai(f(`${NOMINATIM}search?format=json&limit=6&accept-language=fr&q=${encodeURIComponent(texte)}`), 15000);
  const j = await r.json();
  return j.map((x) => ({ nom: x.name || x.display_name.split(',')[0], detail: x.display_name, pos: [+x.lat, +x.lon] }));
}

export async function lieuProche(pos, f = fetch) {
  try {
    const r = await avecDelai(f(`${NOMINATIM}reverse?format=json&zoom=12&accept-language=fr&lat=${pos[0].toFixed(4)}&lon=${pos[1].toFixed(4)}`), 15000);
    const a = (await r.json()).address || {};
    const nom = a.city || a.town || a.village || a.hamlet || a.municipality || a.suburb;
    const dep = a.county || a.state;
    return nom ? (dep && dep !== nom ? `${nom} (${dep})` : nom) : dep || null;
  } catch { return null; }
}

/** Itinéraire à pied détaillé : les traversées en ferry (mode « ferry » d'OSRM) sont séparées. */
export async function routeDetaillee(a, b, f = fetch) {
  const coord = `${a[1]},${a[0]};${b[1]},${b[0]}`;
  for (const s of SERVEURS) {
    try {
      const r = await avecDelai(f(`${s}${coord}?overview=full&geometries=polyline&steps=true`), 40000);
      if (!r.ok) continue;
      const j = await r.json();
      if (j.code !== 'Ok' || !j.routes?.length) { if (j.code === 'NoRoute') return null; continue; }
      const steps = j.routes[0].legs?.flatMap((l) => l.steps || []) || [];
      const parts = [];
      for (const st of steps) {
        const mode = st.mode === 'ferry' ? 'bateau' : 'pied';
        const pts = decoder(st.geometry);
        const der = parts.at(-1);
        if (der && der.mode === mode) der.points.push(...pts.slice(1));
        else parts.push({ mode, points: pts, nom: st.name || '' });
      }
      if (!parts.length) parts.push({ mode: 'pied', points: decoder(j.routes[0].geometry) });
      parts[0].points.unshift(a);
      parts.at(-1).points.push(b);
      // éloigné de plus de 30 km de la destination : ce n'est pas un vrai itinéraire
      if (distanceKm(parts.at(-1).points.at(-2) || b, b) > 30) return null;
      for (const p of parts) p.points = simplifier(p.points, 0.03);
      return { parts, approx: false };
    } catch { /* serveur suivant */ }
  }
  return null;
}

function etapesDepuis(parts, depNom, arrNom) {
  return parts.map((p, i) => {
    const de = i === 0 ? depNom : parts[i - 1].mode === 'bateau' ? 'le port' : 'le port';
    const a = i === parts.length - 1 ? arrNom : 'le port';
    return p.mode === 'bateau' ? etapeBateau(p.nom || de, p.nom ? '' : a, p.points) : etapeMarche(de, a, p.points);
  });
}
const heuresDe = (etapes) => etapes.reduce((s, e) => s + e.dureeMin, 0) / 60;

let reseauMer = null;
export async function chargerReseau(f = fetch) {
  if (!reseauMer) reseauMer = f('marnet.json').then((r) => r.json()).then(creerReseau).catch((e) => { reseauMer = null; throw e; });
  return reseauMer;
}

/**
 * Itinéraires possibles depuis `depart` ([lat, lng], nommé depNom) vers dest {nom, pos} :
 * à pied (ferries réguliers compris) et/ou avec un bateau entre deux grands ports, le plus rapide en premier n'est pas imposé.
 */
export async function itineraires(depart, dest, { f = fetch, reseau, depNom = 'Ici' } = {}) {
  const opts = [];
  const pied = await routeDetaillee(depart, dest.pos, f);
  if (pied) {
    const etapes = etapesDepuis(pied.parts, depNom, dest.nom);
    const avecFerry = etapes.some((e) => e.type === 'bateau');
    opts.push({ type: 'pied', etapes, heures: heuresDe(etapes), resume: avecFerry ? 'À pied, avec les ferries réguliers' : 'Entièrement à pied' });
  }
  try {
    const R = reseau || await chargerReseau(f);
    const c = choisirPorts(R, depart, dest.pos);
    if (c && c.mer.km > 20 && (!opts.length || c.heures < opts[0].heures * 1.3)) {
      const [m1, m2] = await Promise.all([
        c.p1.d < 0.3 ? null : routeDetaillee(depart, c.p1.pos, f),
        c.p2.d < 0.3 ? null : routeDetaillee(c.p2.pos, dest.pos, f),
      ]);
      const etapes = [
        ...(m1 ? etapesDepuis(m1.parts, depNom, c.p1.nom) : c.p1.d >= 0.3 ? [etapeMarche(depNom, c.p1.nom, [depart, c.p1.pos])] : []),
        etapeBateau(c.p1.nom, c.p2.nom, c.mer.points),
        ...(m2 ? etapesDepuis(m2.parts, c.p2.nom, dest.nom) : c.p2.d >= 0.3 ? [etapeMarche(c.p2.nom, dest.nom, [c.p2.pos, dest.pos])] : []),
      ];
      opts.push({ type: 'bateau', etapes, heures: heuresDe(etapes), resume: `À pied jusqu'à ${c.p1.nom}, bateau jusqu'à ${c.p2.nom}, puis à pied`, approx: !m1 || !m2 });
    }
  } catch { /* réseau maritime indisponible */ }
  const av = choisirAeroports(depart, dest.pos);
  if (av) {
    const [m1, m2] = await Promise.all([routeDetaillee(depart, av.a1.pos, f), routeDetaillee(av.a2.pos, dest.pos, f)]);
    const etapes = [
      ...(m1 ? etapesDepuis(m1.parts, depNom, `l'aéroport ${av.a1.nom}`) : [etapeMarche(depNom, `l'aéroport ${av.a1.nom}`, [depart, av.a1.pos])]),
      etapeAvion(av.a1.nom, av.a2.nom, arcGrandCercle(av.a1.pos, av.a2.pos)),
      ...(m2 ? etapesDepuis(m2.parts, `l'aéroport ${av.a2.nom}`, dest.nom) : [etapeMarche(`l'aéroport ${av.a2.nom}`, dest.nom, [av.a2.pos, dest.pos])]),
    ];
    opts.push({ type: 'avion', etapes, heures: heuresDe(etapes), resume: `À pied jusqu'à l'aéroport ${av.a1.nom}, vol jusqu'à ${av.a2.nom}, puis à pied`, approx: !m1 || !m2 });
  }
  return opts.sort((a, b) => a.heures - b.heures);
}

/** Meilleure paire d'aéroports (marche à vol d'oiseau × 1,3 à 5 km/h + vol à 800 km/h). Rien si c'est trop près. */
export function choisirAeroports(depart, arrivee, n = 3) {
  if (distanceKm(depart, arrivee) < 150) return null;
  const proches = (p) => AEROPORTS.map((x) => ({ ...x, d: distanceKm(p, x.pos) })).sort((a, b) => a.d - b.d).slice(0, n);
  let best = null;
  for (const a1 of proches(depart)) {
    for (const a2 of proches(arrivee)) {
      const vol = distanceKm(a1.pos, a2.pos);
      if (vol < 100) continue;
      const h = (a1.d * 1.3) / 5 + vol / VITESSE_AVION_KMH + (a2.d * 1.3) / 5;
      if (!best || h < best.heures) best = { a1, a2, heures: h };
    }
  }
  return best;
}
