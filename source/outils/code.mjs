// Fabrique un code d'itinéraire à partir d'un fichier JSON { nom, pied, boucle, lieux: [{ nom, pos, q? }] }.
// Usage : node outils/code.mjs parcours/marathon-paris.json
import { readFileSync } from 'node:fs';
import { encoderCode, decoderCode } from '../src/code-itineraire.js';
import { distanceKm } from '../src/voyage.js';
const p = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const code = encoderCode(p);
const d = decoderCode(code);
const pts = [...d.lieux.map((l) => l.pos), ...(d.boucle ? [d.lieux[0].pos] : [])];
let km = 0;
for (let i = 1; i < pts.length; i++) km += distanceKm(pts[i - 1], pts[i]);
console.error(`${d.nom} : ${d.lieux.length} points, ${km.toFixed(1)} km à vol d'oiseau entre les points`);
console.log(code);
