// Codes d'itinéraire : un parcours tout prêt (marathon, trail, tour de ville…) à coller dans l'appli.
// Format : « CHRONO- » + JSON en base64url : { v: 1, n: nom, pied: 1, boucle: 1, l: [[nom, lat, lng, recherche?], …] }

const b64 = (octets) => btoa(String.fromCharCode(...octets)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** { nom, pied, boucle, lieux: [{ nom, pos: [lat, lng], q? }] } → code à coller. */
export function encoderCode({ nom, pied, boucle, lieux = [], defi, forme }) {
  const j = { v: 1, n: nom, l: lieux.map((x) => [x.nom, +x.pos[0].toFixed(5), +x.pos[1].toFixed(5), ...(x.q ? [x.q] : [])]) };
  if (pied) j.pied = 1;
  if (boucle) j.boucle = 1;
  if (defi) j.defi = defi;
  if (forme) j.forme = forme;
  return `CHRONO-${b64(new TextEncoder().encode(JSON.stringify(j)))}`;
}

/** Code (même entouré de texte ou coupé par des retours à la ligne) → parcours. Lève une erreur si le code est abîmé. */
export function decoderCode(texte) {
  const m = /CHRONO-([A-Za-z0-9_\-\s]+)/.exec(String(texte || ''));
  if (!m) throw new Error('Ce n’est pas un code d’itinéraire.');
  // le code peut être coupé par des retours à la ligne et suivi d'autres mots : on essaie du plus long au plus court
  const morceaux = m[1].trim().split(/\s+/);
  for (let k = morceaux.length; k >= 1; k--) {
    let j;
    try { j = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(deB64(morceaux.slice(0, k).join('')))); } catch { continue; }
    if (j?.v !== 1 || !Array.isArray(j.l) || (!j.l.length && !j.forme)) continue;
    try {
      const lieux = j.l.map(([nom, lat, lng, q]) => {
        if (typeof nom !== 'string' || !Number.isFinite(lat) || !Number.isFinite(lng)) throw new Error();
        return { nom, pos: [lat, lng], q };
      });
      return { nom: String(j.n || 'Parcours'), pied: !!j.pied || !!j.defi, boucle: !!j.boucle, lieux, ...(typeof j.defi === 'string' ? { defi: j.defi } : {}), ...(j.forme?.type ? { forme: j.forme, pied: true } : {}) };
    } catch { break; }
  }
  throw new Error('Ce code d’itinéraire est incomplet ou abîmé.');
}

/**
 * Points d'un cœur (courbe classique) de `hKm` de haut, centré sur `centre`, en partant du creux du haut
 * et en tournant dans le sens des aiguilles d'une montre.
 */
export function formeCoeur(centre, hKm, n = 28) {
  const brut = Array.from({ length: n }, (_, i) => {
    const t = (i / n) * 2 * Math.PI;
    return [13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t), 16 * Math.sin(t) ** 3];
  });
  const ys = brut.map(([y]) => y), yMil = (Math.max(...ys) + Math.min(...ys)) / 2, ech = hKm / (Math.max(...ys) - Math.min(...ys));
  const kmLat = 110.57, kmLng = 111.32 * Math.cos((centre[0] * Math.PI) / 180);
  return brut.map(([y, x]) => [centre[0] + ((y - yMil) * ech) / kmLat, centre[1] + (x * ech) / kmLng]);
}
