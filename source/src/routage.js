// Calcul des itinéraires (OSRM d'OpenStreetMap) et des noms de lieux (Nominatim), côté navigateur.
import { decoder, simplifier, etapeMarche, etapeBateau, etapeAvion, etapeTrain, arcGrandCercle, VITESSE_TRAIN_KMH, distanceKm, VITESSE_AVION_KMH, VOYAGE_OBLIGATOIRE, posCarte } from './voyage.js';
import { AEROPORTS } from './aeroports.js';
import { PORTS } from './ports.js';
import { GARES } from './gares.js';
import { planifier } from './multimodal.js';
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
  pos = posCarte(pos);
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
  depart = posCarte(depart);
  dest = { ...dest, pos: posCarte(dest.pos) };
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
  const gr = choisirGares(depart, dest.pos);
  if (gr) {
    const voie = await routeVoie(gr.g1.pos, gr.g2.pos, f);
    if (voie) {
      const [m1, m2] = await Promise.all([routeDetaillee(depart, gr.g1.pos, f), routeDetaillee(gr.g2.pos, dest.pos, f)]);
      const etapes = [
        ...(m1 ? etapesDepuis(m1.parts, depNom, `la gare ${gr.g1.nom}`) : [etapeMarche(depNom, `la gare ${gr.g1.nom}`, [depart, gr.g1.pos])]),
        etapeTrain(gr.g1.nom, gr.g2.nom, voie),
        ...(m2 ? etapesDepuis(m2.parts, `la gare ${gr.g2.nom}`, dest.nom) : [etapeMarche(`la gare ${gr.g2.nom}`, dest.nom, [gr.g2.pos, dest.pos])]),
      ];
      opts.push({ type: 'train', etapes, heures: heuresDe(etapes), resume: `À pied jusqu'à la gare ${gr.g1.nom}, train jusqu'à ${gr.g2.nom}, puis à pied`, approx: !m1 || !m2 });
    }
  }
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
  opts.sort((a, b) => a.heures - b.heures);
  try {
    const plan = planifier(depart, dest.pos);
    if (plan && plan.etapes.some((e) => e.mode !== 'pied')) {
      const R = reseau || await chargerReseau(f).catch(() => null);
      const etapes = await realiserPlan(plan, depart, dest, { f, reseau: R, depNom });
      const mots = { pied: 'à pied', train: 'train', bateau: 'bateau', avion: 'avion' };
      const h = heuresDe(etapes), sig = (o) => o.etapes.map((e) => e.type).join('>');
      // une option identique déjà proposée (même enchaînement, même durée) est retirée au profit de « le plus rapide »
      for (let i = opts.length - 1; i >= 0; i--) if (sig(opts[i]) === etapes.map((e) => e.type).join('>') && Math.abs(opts[i].heures - h) / h < 0.03) opts.splice(i, 1);
      opts.unshift({ type: 'rapide', etapes, heures: heuresDe(etapes), resume: plan.etapes.map((e) => (e.mode === 'pied' ? 'à pied' : `${mots[e.mode]} ${e.de.nom} → ${e.a.nom}`)).join(', ').replace(/^./, (c) => c.toUpperCase()) });
    }
  } catch { /* pas de combinaison possible */ }
  return opts;
}

const nomPole = (n, depNom, dest) => (n.type === 'depart' ? depNom : n.type === 'arrivee' ? dest.nom : n.type === 'gare' ? `la gare ${n.nom}` : n.type === 'aeroport' ? `l'aéroport ${n.nom}` : `le port de ${n.nom}`);

/** Transforme le plan estimé en vraies étapes (tracés à pied, voie ferrée, route maritime, arc de vol). */
export async function realiserPlan(plan, depart, dest, { f = fetch, reseau, depNom = 'Ici' } = {}) {
  const parts = await Promise.all(plan.etapes.map(async (e) => {
    const de = e.de.type === 'depart' ? depart : e.de.pos, a = e.a.type === 'arrivee' ? dest.pos : e.a.pos;
    const nDe = nomPole(e.de, depNom, dest), nA = nomPole(e.a, depNom, dest);
    if (e.mode === 'pied') {
      if (distanceKm(de, a) < 0.05) return [];
      const r = await routeDetaillee(de, a, f);
      return r ? etapesDepuis(r.parts, nDe, nA) : [etapeMarche(nDe, nA, [de, a])];
    }
    if (e.mode === 'train') return [etapeTrain(e.de.nom, e.a.nom, (await routeVoie(de, a, f)) || [de, a])];
    if (e.mode === 'bateau') return [etapeBateau(e.de.nom, e.a.nom, reseau?.route(de, a)?.points || [de, a])];
    return [etapeAvion(e.de.nom, e.a.nom, arcGrandCercle(de, a))];
  }));
  return parts.flat();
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

/** Meilleure paire de gares (marche × 1,3 à 5 km/h + train ≈ vol d'oiseau × 1,25 à 200 km/h). */
export function choisirGares(depart, arrivee, n = 3) {
  if (distanceKm(depart, arrivee) < 40) return null;
  // une gare à moins de 200 km de chaque bout, sinon pas de train
  const proches = (p) => GARES.map((x) => ({ ...x, d: distanceKm(p, x.pos) })).filter((x) => x.d < 200).sort((a, b) => a.d - b.d).slice(0, n);
  let best = null;
  for (const g1 of proches(depart)) {
    for (const g2 of proches(arrivee)) {
      const voie = distanceKm(g1.pos, g2.pos);
      if (voie < 30) continue;
      const h = (g1.d * 1.3) / 5 + (voie * 1.25) / VITESSE_TRAIN_KMH + (g2.d * 1.3) / 5;
      if (!best || h < best.heures) best = { g1, g2, heures: h };
    }
  }
  return best;
}

/** Tracé de la voie entre deux gares : on suit l'itinéraire routier (les voies longent les grands axes). Refusé s'il faut un ferry. */
export async function routeVoie(a, b, f = fetch) {
  try {
    const r = await avecDelai(f(`${SERVEURS[1]}${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=polyline&steps=true`), 40000);
    if (!r.ok) return null;
    const j = await r.json();
    if (j.code !== 'Ok' || !j.routes?.length) return null;
    const steps = j.routes[0].legs?.flatMap((l) => l.steps || []) || [];
    if (steps.some((s) => s.mode === 'ferry')) return null;
    return simplifier([a, ...decoder(j.routes[0].geometry), b], 0.05);
  } catch { return null; }
}

/**
 * Trajet avec étapes : `parTroncon[i]` = les itinéraires proposés pour le tronçon i (vers `noms[i]`).
 * Renvoie le plus rapide (le meilleur de chaque tronçon), puis un itinéraire par mode présent sur tous les tronçons.
 */
function resumeLong(etapes, noms) {
  const km = {};
  for (const e of etapes) { const t = e.type === 'sejour' ? null : e.type; if (t) km[t] = (km[t] || 0) + e.km; }
  const lib = { marche: 'à pied', train: 'en train', bateau: 'en bateau', avion: 'en avion' };
  const parts = Object.entries(km).filter(([, k]) => k >= 1).sort((x, y) => y[1] - x[1]).map(([t, k]) => `${Math.round(k).toLocaleString('fr-FR')} km ${lib[t] || t}`);
  return `Par ${noms.slice(0, -1).join(', ')} · ${parts.join(', ')}`;
}

export function combinerItineraires(parTroncon, noms) {
  if (parTroncon.length === 1) return parTroncon[0];
  if (parTroncon.some((o) => !o.length)) return [];
  const assembler = (type, choix) => ({
    type,
    etapes: choix.flatMap((o) => o.etapes),
    heures: choix.reduce((x, o) => x + o.heures, 0),
    approx: choix.some((o) => o.approx),
    resume: choix.length > 4 ? resumeLong(choix.flatMap((o) => o.etapes), noms) : choix.map((o, i) => `${i ? 'Puis vers' : 'Vers'} ${noms[i]} : ${o.resume.replace(/^./, (c) => c.toLowerCase())}`).join(' · '),
  });
  const opts = [assembler('rapide', parTroncon.map((os) => os.reduce((m, o) => (o.heures < m.heures ? o : m))))];
  for (const type of ['pied', 'train', 'avion', 'bateau']) {
    const choix = parTroncon.map((os) => os.find((o) => o.type === type));
    if (choix.every(Boolean)) opts.push(assembler(type, choix));
  }
  // terre et mer : sur chaque tronçon, le plus rapide sans prendre l'avion
  const sansAvion = parTroncon.map((os) => os.filter((o) => o.etapes.every((e) => e.type !== 'avion')).sort((x, y) => x.heures - y.heures)[0]);
  if (sansAvion.every(Boolean) && !opts.some((o) => o.etapes.every((e) => e.type !== 'avion') && Math.abs(o.heures - sansAvion.reduce((x, c) => x + c.heures, 0)) < 1e-9)) opts.push(assembler('sansAvion', sansAvion));
  return opts;
}

/**
 * Tronçon d'un parcours à pied (trail, marathon…) : chemin piéton d'OSRM ; s'il n'y en a pas,
 * ou s'il fait un détour énorme (montagne sans route), ligne droite approximative.
 */
export async function marcheParcours(a, b, f = fetch) {
  const vol = distanceKm(a, b);
  try {
    const r = await avecDelai(f(`${SERVEURS[0]}${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=polyline`), 30000);
    if (r.ok) {
      const j = await r.json();
      const pts = j.code === 'Ok' && j.routes?.length ? decoder(j.routes[0].geometry) : [];
      if (pts.length >= 2) {
        const chemin = [a, ...pts, b];
        let km = 0;
        for (let i = 1; i < chemin.length; i++) km += distanceKm(chemin[i - 1], chemin[i]);
        if (km <= Math.max(3 * vol, vol + 3)) return { points: simplifier(chemin, 0.02), approx: false };
      }
    }
  } catch { /* ligne droite */ }
  return { points: [a, b], approx: true };
}

/** Chaque façon d'aller au départ du parcours (ou aucune si on y est), suivie du parcours lui-même. */
export function avecParcours(aller, etapesParcours, nom) {
  const kmP = etapesParcours.reduce((x, e) => x + e.km, 0);
  const hP = etapesParcours.reduce((x, e) => x + e.dureeMin, 0) / 60;
  const parcours = { etapes: etapesParcours, heures: hP };
  if (!aller) return [{ type: 'pied', ...parcours, resume: `${nom} : ${Math.round(kmP)} km à pied` }];
  return aller.map((o) => ({ ...o, etapes: [...o.etapes, ...etapesParcours], heures: o.heures + hP, resume: `${o.resume}, puis ${nom} à pied (${Math.round(kmP)} km)` }));
}

/**
 * Changer de destination en route sans quitter son moyen de transport :
 * en vol, l'avion fait demi-tour vers l'aéroport le mieux placé ; en mer, le bateau vire vers un port ;
 * en train, on continue sur les rails jusqu'à une gare. On repart ensuite normalement de là.
 * Renvoie des options comme itineraires(), ou null si on est à pied.
 */
export async function poursuivre(mode, ici, dest, { f = fetch, reseau, suite = itineraires } = {}) {
  if (!['avion', 'bateau', 'train'].includes(mode)) return null;
  ici = posCarte(ici);
  dest = { ...dest, pos: posCarte(dest.pos) };
  const pres = (liste, n) => liste.map((x) => ({ ...x, d: distanceKm(dest.pos, x.pos) })).sort((a, b) => a.d - b.d).slice(0, n);
  let tete = null, pole = null, nomPole = '', resume = '';
  if (mode === 'avion') {
    let best = null;
    for (const a of pres(AEROPORTS, 5)) { const h = distanceKm(ici, a.pos) / VITESSE_AVION_KMH + (a.d * 1.3) / 5; if (!best || h < best.h) best = { ...a, h }; }
    tete = etapeAvion('en vol', best.nom, arcGrandCercle(ici, best.pos));
    pole = best.pos; nomPole = `l'aéroport ${best.nom}`; resume = `L'avion se déroute vers ${best.nom}`;
  } else if (mode === 'bateau') {
    const R = reseau || await chargerReseau(f);
    let best = null;
    for (const p of pres(PORTS, 5)) { const r = R.route(ici, p.pos); if (!r) continue; const h = r.km / 25 + (p.d * 1.3) / 5; if (!best || h < best.h) best = { ...p, r, h }; }
    if (!best) return null;
    tete = etapeBateau('en mer', best.nom, best.r.points);
    pole = best.pos; nomPole = `le port de ${best.nom}`; resume = `Le bateau met le cap sur ${best.nom}`;
  } else {
    // en train : on reste sur les rails jusqu'à la gare la mieux placée (gare proche de soi ou de la destination)
    const cands = [...GARES.map((g) => ({ ...g, d: distanceKm(dest.pos, g.pos), di: distanceKm(ici, g.pos) })).filter((g) => g.di < 1800)];
    let best = null;
    for (const g of cands) { const h = (g.di * 1.25) / VITESSE_TRAIN_KMH + (g.d * 1.3) / 5; if (!best || h < best.h) best = { ...g, h }; }
    if (!best) return null;
    const voie = best.di < 0.3 ? null : (await routeVoie(ici, best.pos, f)) || [ici, best.pos];
    tete = voie ? etapeTrain('en train', best.nom, voie) : null;
    pole = best.pos; nomPole = `la gare ${best.nom}`; resume = `Le train continue jusqu'à ${best.nom}`;
  }
  const debut = tete ? [tete] : [], hTete = tete ? tete.dureeMin / 60 : 0;
  if (distanceKm(pole, dest.pos) < 0.3) return [{ type: mode, etapes: debut, heures: hTete, resume }];
  let reste = await suite(pole, dest, { f, reseau, depNom: nomPole });
  if (!reste.length) { const e = etapeMarche(nomPole, dest.nom, [pole, dest.pos]); reste = [{ type: 'pied', etapes: [e], heures: e.dureeMin / 60, resume: 'à pied', approx: true }]; }
  return reste.map((o) => ({ ...o, etapes: [...debut, ...o.etapes], heures: o.heures + hTete, resume: `${resume}, puis ${o.resume.charAt(0).toLowerCase()}${o.resume.slice(1)}` }))
    .sort((a, b) => a.heures - b.heures);
}
