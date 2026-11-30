/**
 * Moteur du jeu « Forage ». Toute la partie est recalculée à partir des heures
 * de travail cumulées et de la liste des achats horodatés (en heures de travail).
 */
export const RAYON = 6371;

export const COUCHES = [
  { id: 'croute', nom: 'Croûte terrestre', de: 0, a: 35, base: 35 / 325, temp: '15 à 500 °C',
    texte: 'Terre, roches, nappes d\'eau et fossiles. Les humains n\'ont jamais creusé plus loin que 12 km.' },
  { id: 'lithosphere', nom: 'Manteau lithosphérique', de: 35, a: 200, base: 165 / 610, temp: '500 à 1 300 °C',
    texte: 'Une roche verte, la péridotite. Entre 150 et 200 km, la pression transforme le carbone en diamants.' },
  { id: 'asthenosphere', nom: 'Asthénosphère et zone de transition', de: 200, a: 660, base: 460 / 1150, temp: '1 300 à 1 900 °C',
    texte: 'La roche est en partie fondue : des poches de magma remontent vers les volcans. On y trouve des péridots.' },
  { id: 'manteau', nom: 'Manteau inférieur', de: 660, a: 2890, base: 2230 / 2200, temp: '1 900 à 3 700 °C',
    texte: 'Une roche brûlante et solide, écrasée par une pression énorme. Elle coule de quelques centimètres par an.' },
  { id: 'noyau-externe', nom: 'Noyau externe', de: 2890, a: 5150, base: 2260 / 1800, temp: '4 000 à 5 000 °C',
    texte: 'Un océan de fer et de nickel liquides. Ses mouvements créent le champ magnétique de la Terre.' },
  { id: 'noyau-interne', nom: 'Noyau interne', de: 5150, a: 6371, base: 1221 / 1200, temp: 'environ 5 400 °C',
    texte: 'Une boule de fer solide, aussi chaude que la surface du Soleil, maintenue solide par la pression.' },
];

export const RESSOURCES = { charbon: 'Charbon', fer: 'Fer', or: 'Or', argent: 'Argent', diamant: 'Diamants', peridot: 'Péridots', fernickel: 'Fer-nickel' };

export const TAUX = {
  croute: { charbon: 3, fer: 1.5, or: 0.4, argent: 0.3 },
  lithosphere: { fer: 0.5, or: 0.2, diamant: 0.5 },
  asthenosphere: { peridot: 1, diamant: 0.1 },
  manteau: { peridot: 0.8 },
  'noyau-externe': { fernickel: 2, or: 0.5 },
  'noyau-interne': { fernickel: 2, or: 0.5 },
};

export const OUTILS = [
  { id: 'bois', nom: 'Pioche en bois', mult: 1, cout: {} },
  { id: 'pierre', nom: 'Pioche en pierre', mult: 1.5, cout: { charbon: 30 } },
  { id: 'fer', nom: 'Pioche en fer', mult: 2, cout: { fer: 60 } },
  { id: 'acier', nom: 'Pioche en acier', mult: 3, cout: { fer: 90, charbon: 200 } },
  { id: 'diamant', nom: 'Foret à pointe de diamant', mult: 5, cout: { diamant: 35 } },
  { id: 'foreuse', nom: 'Foreuse', mult: 8, cout: { peridot: 150 } },
  { id: 'tunnelier', nom: 'Tunnelier', mult: 12, cout: { peridot: 210 } },
];

export const EQUIPEMENTS = [
  { id: 'combinaison', nom: 'Combinaison thermique', frontiere: 200, cout: { or: 80 }, pourquoi: 'pour résister à la chaleur du magma' },
  { id: 'scaphandre', nom: 'Scaphandre anti-pression', frontiere: 2890, cout: { diamant: 50, fer: 100 }, pourquoi: 'pour résister à la pression du noyau' },
];

const ARTICLES = new Map([...OUTILS, ...EQUIPEMENTS].map((x) => [x.id, x]));
const DT = 0.02;

export function heuresTravail(segments) {
  return segments.reduce((t, s) => t + (s.fin - s.debut), 0) / 3600e3;
}

export function coucheA(km) {
  const prof = km <= RAYON ? km : 2 * RAYON - km;
  return COUCHES.find((c) => prof < c.a) || COUCHES.at(-1);
}

function nouvelEtat() {
  return { h: 0, km: 0, inventaire: Object.fromEntries(Object.keys(RESSOURCES).map((r) => [r, 0])), possede: new Set(['bois']), mult: 1, bloque: null, achatsValides: [] };
}

const peutPayer = (inv, cout) => Object.entries(cout).every(([r, n]) => (inv[r] || 0) >= n - 1e-9);

function acheter(etat, id, h) {
  const art = ARTICLES.get(id);
  if (!art || etat.possede.has(id) || !peutPayer(etat.inventaire, art.cout)) return false;
  for (const [r, n] of Object.entries(art.cout)) etat.inventaire[r] = Math.max(0, etat.inventaire[r] - n);
  etat.possede.add(id);
  if (art.mult) etat.mult = Math.max(etat.mult, art.mult);
  etat.achatsValides.push({ id, h });
  return true;
}

function pas(etat, dt) {
  const c = coucheA(etat.km);
  for (const [r, n] of Object.entries(TAUX[c.id])) etat.inventaire[r] += n * dt;
  let km = Math.min(2 * RAYON, etat.km + c.base * etat.mult * dt);
  etat.bloque = null;
  for (const eq of EQUIPEMENTS) {
    if (!etat.possede.has(eq.id) && etat.km <= eq.frontiere && km > eq.frontiere) { km = eq.frontiere; etat.bloque = { equipement: eq.id, km: eq.frontiere }; }
    if (!etat.possede.has(eq.id) && etat.km === eq.frontiere) { km = eq.frontiere; etat.bloque = { equipement: eq.id, km: eq.frontiere }; }
  }
  etat.km = km;
  etat.h += dt;
}

function finaliser(etat) {
  const couche = coucheA(etat.km);
  return {
    h: etat.h, km: etat.km, couche, mult: etat.mult, vitesse: etat.bloque ? 0 : couche.base * etat.mult,
    inventaire: etat.inventaire, possede: etat.possede, bloque: etat.bloque, achats: etat.achatsValides,
    centreAtteint: etat.km >= RAYON - 1e-6, antipodes: etat.km >= 2 * RAYON - 1e-6,
  };
}

/** Simule la partie jusqu'à `h` heures de travail avec les achats donnés. */
export function simuler(h, achats = []) {
  const etat = nouvelEtat();
  const file = [...achats].filter((a) => Number.isFinite(a.h)).sort((a, b) => a.h - b.h);
  let i = 0;
  while (etat.h < h - 1e-9) {
    while (i < file.length && file[i].h <= etat.h + 1e-9) { acheter(etat, file[i].id, file[i].h); i++; }
    pas(etat, Math.min(DT, h - etat.h));
  }
  while (i < file.length && file[i].h <= h + 1e-9) { acheter(etat, file[i].id, file[i].h); i++; }
  return finaliser(etat);
}

export function abordable(id, etat) {
  const art = ARTICLES.get(id);
  return !!art && !etat.possede.has(id) && peutPayer(etat.inventaire, art.cout);
}

/** Prochain achat utile : l'équipement qui bloque ou bloquera, sinon l'outil suivant. */
export function prochainsAchats(etat) {
  const eq = EQUIPEMENTS.find((e) => !etat.possede.has(e.id));
  const outil = OUTILS.find((o) => !etat.possede.has(o.id));
  return [eq, outil].filter(Boolean);
}

/** Joue parfaitement jusqu'à hMax : achète chaque article dès qu'il est abordable. */
export function jeuOptimal(hMax) {
  const etat = nouvelEtat();
  const essayer = () => { let ok = true; while (ok) { ok = false; for (const a of prochainsAchats(etat)) if (acheter(etat, a.id, Math.round(etat.h * 100) / 100)) ok = true; } };
  while (etat.h < hMax - 1e-9) { essayer(); pas(etat, Math.min(DT, hMax - etat.h)); }
  essayer();
  return { achats: etat.achatsValides, etat: finaliser(etat) };
}
