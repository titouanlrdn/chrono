// Calcul des itinéraires (OSRM d'OpenStreetMap) et des noms de lieux (Nominatim), côté navigateur.
import { decoder, simplifier, etapeMarche, etapeBateau, etapeSejour, VOYAGE_OBLIGATOIRE } from './voyage.js';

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
  const [r1, r3, r6] = await Promise.all([
    routeAPied(V.depart.pos, V.toulon.pos, f), routeAPied(V.ajaccio.pos, V.cargese.pos, f), routeAPied(V.marseille.pos, V.arrivee.pos, f),
  ]);
  const [b1, b2] = [V.etapes[1], V.etapes[5]];
  return {
    id: V.id, nom: V.nom, debutMin: 0, depart: V.depart, arrivee: V.arrivee, approx: r1.approx || r3.approx || r6.approx,
    etapes: [
      etapeMarche('ENC Blomet', 'Toulon', r1.points),
      etapeBateau('Toulon', 'Ajaccio', b1.points, b1.dureeMin),
      etapeMarche('Ajaccio', 'Cargèse', r3.points),
      etapeSejour('Cargèse', V.cargese.pos, V.etapes[3].dureeMin),
      etapeMarche('Cargèse', 'Ajaccio', r3.points.slice().reverse()),
      etapeBateau('Ajaccio', 'Marseille', b2.points, b2.dureeMin),
      etapeMarche('Marseille', 'Place d\'Estienne-d\'Orves', r6.points),
    ],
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
