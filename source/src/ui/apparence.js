// Dessin du bonhomme (vu de trois quarts du dessus) et de tous ses cosmétiques, à pied, au repos et dans les véhicules.
// Les couleurs des cosmétiques évitent volontairement les rouges du bonhomme : `bleuir` ne recolore que lui.

export const DEFS = `<defs>
  <radialGradient id="bh-tete" cx="38%" cy="28%" r="78%"><stop offset="0" stop-color="#ffb3bb"/><stop offset=".22" stop-color="#ff5b6d"/><stop offset=".62" stop-color="#df1d37"/><stop offset="1" stop-color="#8d0719"/></radialGradient>
  <radialGradient id="bh-corps" cx="35%" cy="22%" r="85%"><stop offset="0" stop-color="#ff7a88"/><stop offset=".5" stop-color="#e0213a"/><stop offset="1" stop-color="#8a0618"/></radialGradient>
  <radialGradient id="bh-epaules" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#ff8f9b"/><stop offset="1" stop-color="#e0263e"/></radialGradient>
  <linearGradient id="bh-membre" x1="0" x2="1"><stop offset="0" stop-color="#ff5d6e"/><stop offset=".55" stop-color="#d51b34"/><stop offset="1" stop-color="#8f0a1d"/></linearGradient>
  <linearGradient id="bh-coque" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5d6e"/><stop offset=".6" stop-color="#d41a33"/><stop offset="1" stop-color="#7d0616"/></linearGradient>
  <linearGradient id="bh-pont" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e3c4"/><stop offset="1" stop-color="#d9b98a"/></linearGradient>
  <linearGradient id="bh-or" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset=".5" stop-color="#f2b705"/><stop offset="1" stop-color="#a86b00"/></linearGradient>
  <radialGradient id="bh-ombre"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>`;

const ROUGES = ['7d0616', '8a0618', '8a0a1c', '8d0719', '8f0a1d', '930b1f', '9c0c20', 'a10e23', 'c4142d', 'd41a33', 'd51b34', 'd81d36', 'df1d37', 'e0213a', 'e0263e', 'ff5b6d', 'ff5d6e', 'ff7a88', 'ff8f9b', 'ffb3bb', 'b8112a', '7a0a1a'];
/** Même figure en bleu (pour les autres) : seul le bonhomme change de couleur, pas ses cosmétiques. */
export const bleuir = (svg) => svg.replace(/bh-/g, 'bb-').replace(new RegExp(`#(${ROUGES.join('|')})`, 'g'), (_, h) => `#${h.slice(4)}${h.slice(2, 4)}${h.slice(0, 2)}`);

const a = (look, slot) => look?.[slot];
const etoile = (x, y, r, c) => `<path d="M${x} ${y - r} L${x + r * 0.25} ${y - r * 0.25} L${x + r} ${y} L${x + r * 0.25} ${y + r * 0.25} L${x} ${y + r} L${x - r * 0.25} ${y + r * 0.25} L${x - r} ${y} L${x - r * 0.25} ${y - r * 0.25} Z" fill="${c}"/>`;

// ——— Tête (repère : centre 24,15, rayon 10) ———
// Pour que le chapeau entoure vraiment la tête : un peu plus large que le crâne et posé plus bas.
// [élargissement, descente] autour du bandeau (24, 10).
const AJUSTE_CHAPEAU = {
  casquette: [1.1, 1.3], bandana: [1.08, 0.8], bonnet: [1.1, 1.3], beret: [1.12, 1.7], hautforme: [1.08, 1.4], fleurs: [1.08, 1.4],
  couronne: [1.16, 2.3], cowboy: [1.1, 1.5], viking: [1.1, 1.4], sorcier: [1.1, 1.8], mortier: [1.13, 2.1], gateau: [1.18, 2.4], laurier: [1.16, 1.8],
};
function chapeau(id) {
  const html = chapeauBrut(id), aj = AJUSTE_CHAPEAU[id];
  return aj && html ? `<g transform="translate(0 ${aj[1]}) translate(24 10) scale(${aj[0]}) translate(-24 -10)">${html}</g>` : html;
}
function chapeauBrut(id) {
  switch (id) {
    case 'casquette': return `<path d="M14.5 12 Q16 3 24 3 Q32 3 33.5 12 Q24 9 14.5 12 Z" fill="#2f6fc0"/><path d="M14.5 12 Q24 9 33.5 12" stroke="#1d4f94" stroke-width="1.4" fill="none"/><path d="M29 11 Q37 10 39 13 Q34 14 30 13.5 Z" fill="#1d4f94"/><circle cx="24" cy="3.4" r="1" fill="#1d4f94"/>`;
    case 'bandana': return `<path d="M14.3 11 Q24 4 33.7 11 L33.4 13.6 Q24 8.5 14.6 13.6 Z" fill="#3a86d8"/>${[18, 22, 26, 30].map((x, i) => `<circle cx="${x}" cy="${9.6 - (i % 2)}" r=".6" fill="#fff"/>`).join('')}<path d="M14.5 12.5 L10.5 16 L13.5 15.6 L12 18.5 L15.5 14 Z" fill="#2c6cb4"/>`;
    case 'bonnet': return `<path d="M14 13 Q13.5 1.5 24 1.5 Q34.5 1.5 34 13 Z" fill="#1f9a72"/><path d="M13.6 11.2 Q24 8 34.4 11.2 L34.4 14 Q24 11 13.6 14 Z" fill="#0e5c45"/>${[17, 20, 23, 26, 29].map((x) => `<path d="M${x} 3.5 v6" stroke="#2cb488" stroke-width=".7"/>`).join('')}<circle cx="24" cy="1.2" r="2.6" fill="#e4f6ee"/>`;
    case 'paille': return `<ellipse cx="24" cy="9.5" rx="16" ry="5.2" fill="#f3c96b"/><ellipse cx="24" cy="9.5" rx="16" ry="5.2" fill="none" stroke="#c8952e" stroke-width=".6"/><path d="M16.5 9.5 Q16.5 1.5 24 1.5 Q31.5 1.5 31.5 9.5 Z" fill="#eab550"/><path d="M16.6 7.4 Q24 5.4 31.4 7.4 L31.5 9.3 Q24 7.4 16.5 9.3 Z" fill="#3b6fd8"/>`;
    case 'beret': return `<ellipse cx="22.5" cy="7.5" rx="11" ry="5" fill="#2a2724"/><ellipse cx="21" cy="6" rx="5" ry="1.8" fill="#4a4540" opacity=".6"/><path d="M23 2.6 v-2" stroke="#2a2724" stroke-width="1.4" stroke-linecap="round"/>`;
    case 'hautforme': return `<ellipse cx="24" cy="9.2" rx="13" ry="3.6" fill="#1f1d1b"/><path d="M17 9 L17.5 -6 Q24 -8 30.5 -6 L31 9 Q24 11 17 9 Z" fill="#2a2724"/><path d="M17.4 4.5 Q24 6.3 30.6 4.5 L30.8 7.4 Q24 9.2 17.2 7.4 Z" fill="#6c3fb5"/><ellipse cx="24" cy="-6.4" rx="6.5" ry="1.8" fill="#3a3632"/><path d="M19 -4 v9" stroke="#55504a" stroke-width=".8"/>`;
    case 'fleurs': return `<path d="M14.6 9.5 Q24 3 33.4 9.5" stroke="#5c9a2a" stroke-width="1.6" fill="none"/>${[[15.5, 9.3, '#f28cb1'], [19, 6.3, '#ffd36b'], [23, 5, '#f5b3c9'], [27, 5.2, '#ffffff'], [31, 6.8, '#f28cb1'], [33, 9.4, '#ffd36b']].map(([x, y, c]) => `<g>${[0, 72, 144, 216, 288].map((r) => `<ellipse cx="${x}" cy="${y - 1.5}" rx=".9" ry="1.5" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`).join('')}<circle cx="${x}" cy="${y}" r=".7" fill="#f2a30f"/></g>`).join('')}`;
    case 'couronne': return `<path d="M14.6 9.2 L15.6 0.5 L19.5 5.2 L24 -1.5 L28.5 5.2 L32.4 0.5 L33.4 9.2 Q24 13 14.6 9.2 Z" fill="url(#bh-or)" stroke="#a86b00" stroke-width=".5"/><circle cx="24" cy="6.5" r="1.4" fill="#3b6fd8"/><circle cx="19" cy="7.6" r="1" fill="#2f9e44"/><circle cx="29" cy="7.6" r="1" fill="#2f9e44"/>${[15.6, 24, 32.4].map((x, i) => `<circle cx="${x}" cy="${[0.5, -1.5, 0.5][i]}" r="1" fill="#fff6cf"/>`).join('')}`;
    case 'poule': return `<g><ellipse cx="25" cy="7.6" rx="8" ry="1.6" fill="#c9a24a" opacity=".55"/><ellipse cx="25" cy="2.6" rx="7.4" ry="5.4" fill="#fbf8f1"/><path d="M19 1.6 Q24 -1 29 2 Q25 4.4 19 1.6 Z" fill="#ece5d6"/><path d="M31 1 Q36 -2 34.4 -6 Q33 -2 30.4 -1 Z" fill="#f4efe4"/><g class="picore-p"><circle cx="18.6" cy="-2.4" r="3.4" fill="#fbf8f1"/><path d="M16.8 -5.4 l.7 -2 l1.1 1.4 l.8 -1.8 l.7 2" fill="#ef3b3b"/><path d="M15.4 -2.6 l-3 1 l3 1 Z" fill="#f2a330"/><circle cx="17.8" cy="-3.2" r=".7" fill="#1c1917"/><path d="M16 -0.4 q.1 1.6 1 1.6" stroke="#ef3b3b" stroke-width="1.2" fill="none" stroke-linecap="round"/></g></g>`;
    case 'gateau': return `<path d="M15.5 3.6 Q15.5 2.6 16.9 2.6 H31.1 Q32.5 2.6 32.5 3.6 V9.2 Q24 12 15.5 9.2 Z" fill="#f7d6e0"/><path d="M15.5 4.4 Q17.6 6.6 19.8 4.4 Q22 6.6 24.2 4.4 Q26.4 6.6 28.6 4.4 Q30.6 6.4 32.5 4.4 V2.6 H15.5 Z" fill="#fbf8f1"/><path d="M15.5 8 Q24 10.6 32.5 8 V9.4 Q24 12.2 15.5 9.4 Z" fill="#e64980"/><circle cx="19" cy="3" r=".6" fill="#e0213a"/><circle cx="24" cy="3" r=".6" fill="#e0213a"/><circle cx="29" cy="3" r=".6" fill="#e0213a"/><rect x="23.2" y="-3" width="1.6" height="5.6" fill="#3b6fd8"/><g class="flamme-g"><path d="M24 -7.4 Q26 -4.6 24 -3.2 Q22 -4.6 24 -7.4 Z" fill="#f08c00"/><path d="M24 -5.8 Q25 -4.4 24 -3.6 Q23 -4.4 24 -5.8 Z" fill="#ffe680"/></g>`;
    case 'mortier': return `<path d="M15.2 9.6 Q24 12.2 32.8 9.6 L32.4 5.4 Q24 7.6 15.6 5.4 Z" fill="#1f1d1b"/><path d="M8 4.2 L24 -0.6 L40 4.2 L24 9 Z" fill="#2a2724"/><path d="M8 4.2 L24 9 L40 4.2" stroke="#3d3934" stroke-width=".6" fill="none"/><circle cx="24" cy="4.2" r=".9" fill="#f2b705"/><g class="pompon"><path d="M24 4.2 Q32 4.6 35.4 7.6 L35.4 13" stroke="#f2b705" stroke-width=".7" fill="none"/><path d="M34.6 12.6 h1.6 l.3 3.4 h-2.2 Z" fill="#f2b705"/></g>`;
    case 'laurier': return [1, -1].map((sg) => [0, 1, 2, 3, 4, 5].map((k) => { const an = sg > 0 ? Math.PI * (0.95 + k * 0.075) : Math.PI * (2.05 - k * 0.075), x = 24 + Math.cos(an) * 10.6, y = 11 + Math.sin(an) * 6.4; return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="2.2" ry="1" fill="${k % 2 ? '#4f8a2b' : '#3f7a1f'}" transform="rotate(${(an * 180 / Math.PI + 70 * sg).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`; }).join('')).join('') + '<circle cx="24" cy="4.8" r="1" fill="#f2b705"/>';
    case 'sorcier': return `<path d="M12 10.6 Q24 14.4 36 10.6 Q34 8 24 8 Q14 8 12 10.6 Z" fill="#3b2a6b"/><path d="M16.4 9.4 Q19.4 0 25.6 -3.4 Q27.4 -0.6 30.6 -1.4 Q28.6 3 31.6 9.4 Q24 11 16.4 9.4 Z" fill="#4c3a8c"/><path d="M17.2 7.4 Q24 9 31 7.4 L31.3 9.2 Q24 10.8 16.8 9.2 Z" fill="#f2b705"/>${[[21.4, 4.6], [24.8, 1.2], [27.8, 5]].map(([x, y], k) => `<path class="scintille" style="animation-delay:${k * 0.5}s" d="M${x} ${y - 1.2} l.4 .8 .9 .1 -.7 .6 .2 .9 -.8 -.5 -.8 .5 .2 -.9 -.7 -.6 .9 -.1 Z" fill="#fff3b0"/>`).join('')}`;
    case 'viking': return `<path d="M14 13 Q13.6 3 24 3 Q34.4 3 34 13 Z" fill="#9aa3ad"/><path d="M14 11.4 Q24 8.6 34 11.4 L34 13.6 Q24 10.8 14 13.6 Z" fill="#7a5230"/><path d="M24 3.2 V12" stroke="#7d868f" stroke-width="1.4"/><path d="M14.4 8 Q8 6 7.4 -1.4 Q11.6 2 15.4 4.4 Z M33.6 8 Q40 6 40.6 -1.4 Q36.4 2 32.6 4.4 Z" fill="#f1e8d6" stroke="#cbbd9f" stroke-width=".5"/>${[17, 21, 27, 31].map((x) => `<circle cx="${x}" cy="12" r=".6" fill="#d9c08a"/>`).join('')}`;
    case 'cowboy': return `<path d="M8 10.2 Q10 13.4 24 13.2 Q38 13.4 40 10.2 Q38 12 34 11 Q24 9.6 14 11 Q10 12 8 10.2 Z" fill="#8a5a2b"/><path d="M15.6 10.6 Q15 1.2 20 1.6 Q22.4 3.2 24 2.4 Q25.6 3.2 28 1.6 Q33 1.2 32.4 10.6 Q24 12 15.6 10.6 Z" fill="#a8703e"/><path d="M15.8 8.4 Q24 10 32.2 8.4 L32.3 10.2 Q24 11.8 15.7 10.2 Z" fill="#5a3418"/>`;
    case 'aureole': return `<g class="flotte"><ellipse cx="24" cy="-1.5" rx="9" ry="2.8" fill="none" stroke="url(#bh-or)" stroke-width="2"/><ellipse cx="24" cy="-1.5" rx="9" ry="2.8" fill="none" stroke="#fff6cf" stroke-width=".6" opacity=".9"/></g>`;
    default: return '';
  }
}
function traits(look) {
  let s = '';
  const yeux = a(look, 'yeux');
  if (yeux) {
    s += yeux === 'clin'
      ? `<g class="cligne"><ellipse cx="20.6" cy="16.6" rx="1.35" ry="1.8" fill="#1c1917"/><ellipse cx="27.4" cy="16.6" rx="1.35" ry="1.8" fill="#1c1917"/><circle cx="21" cy="16" r=".45" fill="#fff"/><circle cx="27.8" cy="16" r=".45" fill="#fff"/></g>`
      : `<ellipse cx="20.6" cy="16.6" rx="1.3" ry="1.7" fill="#1c1917"/><ellipse cx="27.4" cy="16.6" rx="1.3" ry="1.7" fill="#1c1917"/><circle cx="21" cy="16" r=".45" fill="#fff"/><circle cx="27.8" cy="16" r=".45" fill="#fff"/>`;
  }
  if (a(look, 'sourcils')) s += `<path d="M18.8 13.9 Q20.6 12.8 22.2 13.7 M25.8 13.7 Q27.4 12.8 29.2 13.9" stroke="#4a1a10" stroke-width=".9" fill="none" stroke-linecap="round"/>`;
  if (a(look, 'joues')) s += `<ellipse cx="18.4" cy="19.4" rx="1.9" ry="1.1" fill="#ffb0c0" opacity=".85"/><ellipse cx="29.6" cy="19.4" rx="1.9" ry="1.1" fill="#ffb0c0" opacity=".85"/>`;
  if (a(look, 'nez')) s += `<path d="M24 17.4 Q25.6 19.4 24 20" stroke="#7a0a1a" stroke-width=".9" fill="none" stroke-linecap="round"/>`;
  const bouche = a(look, 'bouche');
  if (bouche === 'expressif') s += `<g class="bouche-actif"><path d="M20.4 20.8 Q24 25.2 27.6 20.8 Z" fill="#4a1010"/><path d="M21.6 21.3 Q24 22.2 26.4 21.3" stroke="#fff" stroke-width=".7" fill="none"/><path d="M18.6 14 Q20.6 12.4 22.4 13.4 M25.6 13.4 Q27.4 12.4 29.4 14" stroke="#4a1a10" stroke-width=".8" fill="none" stroke-linecap="round"/></g><g class="bouche-calme"><path d="M21.6 21.4 Q24 22.6 26.4 21.4" stroke="#4a1010" stroke-width=".9" fill="none" stroke-linecap="round"/>${yeux ? '<path class="paupieres" d="M19.1 16.1 Q20.6 15.2 22.1 16.1 L22.1 15 Q20.6 14 19.1 15 Z M25.9 16.1 Q27.4 15.2 28.9 16.1 L28.9 15 Q27.4 14 25.9 15 Z" fill="#c4142d"/>' : ''}</g>`;
  else if (bouche) s += `<path d="M21 21 Q24 23.6 27 21" stroke="#4a1010" stroke-width="1" fill="none" stroke-linecap="round"/>`;
  if (a(look, 'barbe')) s += `<path d="M15.2 17.5 Q16 26.5 24 26.5 Q32 26.5 32.8 17.5 Q30 22.6 24 22.6 Q18 22.6 15.2 17.5 Z" fill="#5a3214"/><path d="M21.4 22.2 Q24 23.6 26.6 22.2" stroke="#f4dcc6" stroke-width=".7" fill="none"/>`;
  return s;
}
// Cheveux : couleurs repères #4a2a12 (base), #6b3d1c (moyen), #8a5428 (reflet), remplacées par la couleur choisie.
function cheveuxArriere(id) {
  if (id === 'ondules') return `<path d="M13 12 Q11.6 18 13.6 22 Q11.4 26 13.4 30 Q12.6 33.6 15.6 35.6 Q20 36.6 24 35.4 Q28 36.6 32.4 35.6 Q35.4 33.6 34.6 30 Q36.6 26 34.4 22 Q36.4 18 35 12 Q34 3.4 24 3.6 Q14 3.4 13 12 Z" fill="#4a2a12"/>`;
  if (id === 'rideau') return `<path d="M13 12.5 Q12.4 25 14.6 30.6 Q19 32 24 31 Q29 32 33.4 30.6 Q35.6 25 35 12.5 Q34 3.4 24 3.6 Q14 3.4 13 12.5 Z" fill="#4a2a12"/>`;
  if (id === 'longs') return `<path d="M13.6 13 Q12.4 26 14.6 32 Q24 34.5 33.4 32 Q35.6 26 34.4 13 Z" fill="#4a2a12"/><path d="M16 22 Q16.4 28 17.4 31 M31.6 22 Q31.4 28 30.6 31" stroke="#6b3d1c" stroke-width=".7" fill="none"/>`;
  if (id === 'longsboucles') return [[13.4, 15], [12.8, 19.6], [13.4, 24.2], [14.6, 28.6], [17.6, 31.4], [21.4, 32.4], [26.6, 32.4], [30.4, 31.4], [33.4, 28.6], [34.6, 24.2], [35.2, 19.6], [34.6, 15]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.1" fill="#4a2a12"/><circle cx="${x - 0.8}" cy="${y - 0.9}" r="1.1" fill="#6b3d1c"/>`).join('');
  if (id === 'queue') return `<path d="M31 9 Q40 12 37.6 24 Q36.4 30 34 31 Q35 24 33.6 18 Z" fill="#4a2a12"/><path d="M34.4 14 Q37.6 18 36 26" stroke="#6b3d1c" stroke-width=".7" fill="none"/>`;
  if (id === 'nattes') return [14.4, 33.6].map((x) => [0, 1, 2, 3].map((k) => `<ellipse cx="${x + (x < 24 ? -0.3 : 0.3) * k}" cy="${21 + k * 3}" rx="2" ry="1.9" fill="${k % 2 ? '#6b3d1c' : '#4a2a12'}"/>`).join('') + `<circle cx="${x + (x < 24 ? -1.2 : 1.2)}" cy="33.4" r="1" fill="#f28cb1"/>`).join('');
  return '';
}
function cheveux(id) {
  if (id === 'ondules') return `<path d="M14.1 14 Q13.6 4.4 24 4.2 Q34.4 4.4 33.9 14 Q31.6 8.2 24 7.8 Q16.4 8.2 14.1 14 Z" fill="#4a2a12"/><path d="M24 4.4 Q22.6 7 23.4 8.6" stroke="#6b3d1c" stroke-width=".8" fill="none"/><path d="M14.2 12 Q12.6 17 14.8 20.6 Q13 24.4 15.2 28 Q14.6 30.6 16.6 32 Q18.4 29.6 17.2 26.6 Q18.8 23 17 19.6 Q18.4 15.4 17 10.8 Z M33.8 12 Q35.4 17 33.2 20.6 Q35 24.4 32.8 28 Q33.4 30.6 31.4 32 Q29.6 29.6 30.8 26.6 Q29.2 23 31 19.6 Q29.6 15.4 31 10.8 Z" fill="#6b3d1c"/><path d="M15.4 18 Q14.6 22 16 25" stroke="#8a5428" stroke-width=".7" fill="none" stroke-linecap="round" opacity=".9"/><path d="M18 6.4 Q21 5.2 23.2 5.6" stroke="#8a5428" stroke-width=".7" fill="none" stroke-linecap="round" opacity=".9"/>`;
  if (id === 'tresse') return `<path d="M14 14 Q13.4 4.6 22 4.2 Q34 4 34 14 Q31 8.4 26.6 8.2 Q22 9.6 17 10 Q15 11.6 14 14 Z" fill="#4a2a12"/><path d="M15 12 Q13.8 17 16 21" stroke="#4a2a12" stroke-width="2.2" fill="none" stroke-linecap="round"/>${[0, 1, 2, 3, 4, 5].map((k) => { const y = 21.6 + k * 2.6, x = 16 - k * 0.45, r = 2.3 - k * 0.15; return `<ellipse cx="${x - 0.7}" cy="${y}" rx="${r}" ry="1.6" fill="${k % 2 ? '#6b3d1c' : '#4a2a12'}" transform="rotate(-30 ${x} ${y})"/><ellipse cx="${x + 0.7}" cy="${y + 1.2}" rx="${r}" ry="1.6" fill="${k % 2 ? '#4a2a12' : '#6b3d1c'}" transform="rotate(30 ${x} ${y + 1.2})"/>`; }).join('')}<ellipse cx="13.2" cy="38.4" rx="1.6" ry="1.1" fill="#3b6fd8"/><path d="M12.8 39 Q12.4 41.4 13.6 42.4 Q14.2 41 13.8 39.2" fill="#6b3d1c"/><path d="M19 6.4 Q22.6 5 27 6" stroke="#8a5428" stroke-width=".7" fill="none" stroke-linecap="round" opacity=".9"/>`;
  if (id === 'rideau') return `<path d="M14 13.6 Q13.6 4.4 24 4.2 Q34.4 4.4 34 13.6 Q32.6 9.6 29.6 9 Q26 9 24.4 6.6 Q22 9 18.4 9 Q15.4 9.6 14 13.6 Z" fill="#4a2a12"/><path d="M24 6.4 Q21.6 9.4 17.6 9.8 Q15.4 10.6 15 13.6 Q15.6 11.6 17.6 11.4 Q22 11 24 7.4 Q26 11 30.4 11.4 Q32.4 11.6 33 13.6 Q32.6 10.6 30.4 9.8 Q26.4 9.4 24 6.4 Z" fill="#6b3d1c"/><path d="M18 6.6 Q21 5.4 23 5.6" stroke="#8a5428" stroke-width=".7" fill="none" stroke-linecap="round" opacity=".9"/>`;
  const frange = `<path d="M14.2 13 Q14 4.5 24 4.6 Q34 4.5 33.8 13 Q30.5 8.6 24 9.2 Q17.5 8.6 14.2 13 Z" fill="#4a2a12"/><path d="M18 6.8 Q22 5.6 26 6.4" stroke="#6b3d1c" stroke-width=".7" fill="none"/>`;
  if (id === 'longsboucles') return [[15.2, 11.5], [16.6, 7.6], [19.6, 5.2], [23.4, 4.3], [27.4, 4.8], [30.6, 7], [32.6, 10.6], [21.5, 7.8], [26, 7.4], [14.2, 15.6], [33.8, 15.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#4a2a12"/><circle cx="${x - 0.7}" cy="${y - 0.8}" r=".9" fill="#6b3d1c"/>`).join('');
  if (id === 'longs') return `${frange}<path d="M14.2 12.6 Q13.2 18 14.4 23.4 L16.4 22 Q15.6 17 16.6 11.6 Z M33.8 12.6 Q34.8 18 33.6 23.4 L31.6 22 Q32.4 17 31.4 11.6 Z" fill="#4a2a12"/>`;
  if (id === 'queue') return `${frange}<circle cx="32.6" cy="10.4" r="1.2" fill="#f28cb1"/>`;
  if (id === 'chignon') return `<circle cx="24" cy="3.4" r="4.2" fill="#4a2a12"/><path d="M21.4 2.4 Q24 0.6 26.6 2.4" stroke="#6b3d1c" stroke-width=".7" fill="none"/>${frange}`;
  if (id === 'nattes') return frange;
  if (id === 'cheveux') return `<path d="M14.2 13 Q14 4.5 24 4.6 Q34 4.5 33.8 13 Q30.5 8.6 24 9.2 Q17.5 8.6 14.2 13 Z" fill="#4a2a12"/><path d="M18 6.8 Q22 5.6 26 6.4" stroke="#6b3d1c" stroke-width=".7" fill="none"/>`;
  if (id === 'boucles') return [[15.2, 11.5], [16.6, 7.6], [19.6, 5.2], [23.4, 4.3], [27.4, 4.8], [30.6, 7], [32.6, 10.6], [21.5, 7.8], [26, 7.4]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#6b3d1c"/><circle cx="${x - 0.7}" cy="${y - 0.8}" r=".9" fill="#8a5428"/>`).join('');
  return '';
}
function bijoux(look) {
  let s = '';
  if (a(look, 'cils')) s += `<path d="M19.2 15.2 l-.9 -1.1 M20.4 14.8 l-.3 -1.3 M21.7 15 l.3 -1.2 M26 15 l-.3 -1.2 M27.4 14.8 l.3 -1.3 M28.7 15.2 l.9 -1.1" stroke="#1c1917" stroke-width=".55" stroke-linecap="round"/>`;
  if (a(look, 'levres')) s += `<path d="M21.2 21 Q22.6 20.2 24 21 Q25.4 20.2 26.8 21 Q24 24 21.2 21 Z" fill="#d6336c"/><path d="M22.4 21.4 Q24 22 25.6 21.4" stroke="#f783ac" stroke-width=".5" fill="none"/>`;
  if (a(look, 'moustache')) s += `<path d="M24 20.2 Q21.4 18.6 19.4 20 Q18 21.4 19 21.8 Q20.6 20.6 24 21 Q27.4 20.6 29 21.8 Q30 21.4 28.6 20 Q26.6 18.6 24 20.2 Z" fill="#2a1a10"/>`;
  if (a(look, 'barrette')) s += `<path d="M31.4 7.6 L28.6 5.6 L28.6 9.6 Z M31.4 7.6 L34.2 5.6 L34.2 9.6 Z" fill="#f06595"/><circle cx="31.4" cy="7.6" r="1" fill="#c2255c"/>`;
  if (a(look, 'bijoux')) s += `<circle cx="13.8" cy="20" r="1.1" fill="url(#bh-or)"/><circle cx="34.2" cy="20" r="1.1" fill="url(#bh-or)"/><circle cx="13.8" cy="21.8" r=".7" fill="#74c0fc"/><circle cx="34.2" cy="21.8" r=".7" fill="#74c0fc"/>`;
  return s;
}
function lunettes(id) {
  if (id === 'star') return `<path d="M16.8 14.6 H31.2 V16.4 Q31.2 19.6 28.2 19.6 H26.8 Q24.8 19.6 24.6 17 Q24.4 19.6 22.2 19.6 H20 Q16.8 19.6 16.8 16.4 Z" fill="#2a2010" stroke="url(#bh-or)" stroke-width=".9"/><path d="M18.4 15.6 L20.6 18 M26 15.6 L28.2 18" stroke="#ffe680" stroke-width=".6" opacity=".9"/>`;
  if (id === 'lunettes') return `<circle cx="20.6" cy="16.6" r="2.6" fill="#ffffff" fill-opacity=".25" stroke="#2a2724" stroke-width=".8"/><circle cx="27.4" cy="16.6" r="2.6" fill="#ffffff" fill-opacity=".25" stroke="#2a2724" stroke-width=".8"/><path d="M23.2 16.4 h1.6 M18 16 L14.6 14.8 M30 16 L33.4 14.8" stroke="#2a2724" stroke-width=".8"/>`;
  if (id === 'soleil') return `<path d="M17.4 14.8 H30.6 V16.6 Q30.6 19.4 28 19.4 H26.8 Q24.8 19.4 24.6 17 Q24.4 19.4 22.2 19.4 H20.8 Q17.4 19.4 17.4 16.6 Z" fill="#1c1b1a"/><path d="M18.6 15.6 L20.4 17.6" stroke="#6aa8ff" stroke-width=".7" opacity=".8"/><path d="M17.4 15.2 L14.4 14.4 M30.6 15.2 L33.6 14.4" stroke="#1c1b1a" stroke-width=".9"/>`;
  return '';
}
/** La tête seule, avec ses cosmétiques (sert aussi pour les poses et le bateau). */
export function tete(look, { sansArriere = false } = {}) {
  const voile = a(look, 'tete') === 'voile';
  return `${!sansArriere && !voile ? cheveuxArriere(a(look, 'cheveux')) : ''}${!sansArriere && voile ? voileArriere() : ''}${a(look, 'oreilles') && !voile ? `<ellipse cx="13.6" cy="15.6" rx="2" ry="3" fill="#c4142d"/><ellipse cx="34.4" cy="15.6" rx="2" ry="3" fill="#9c0c20"/>` : ''}
    <circle cx="24" cy="15" r="10" fill="url(#bh-tete)"/>
    <ellipse cx="20.5" cy="10" rx="3.6" ry="2.2" fill="#fff" opacity=".55" transform="rotate(-25 20.5 10)"/>
    ${voile ? voileAvant() : cheveux(a(look, 'cheveux'))}${traits(look)}${voile ? '' : bijoux(look)}${voile && a(look, 'cils') ? bijoux({ cils: 1 }) : ''}${voile && a(look, 'levres') ? bijoux({ levres: 1 }) : ''}${lunettes(a(look, 'visage'))}${voile ? '' : chapeau(a(look, 'tete'))}`;
}
/** Voile : couvre les cheveux, le cou et les épaules, le visage reste dégagé. */
const voileArriere = () => `<path d="M12.6 16 Q12 30 16 34 Q24 36.4 32 34 Q36 30 35.4 16 Z" fill="#b88a9c"/>`;
const voileAvant = () => `<path fill-rule="evenodd" d="M24 3.4 Q35.4 3.4 35.4 15.6 Q35.4 24 31.6 28.4 Q28 31.6 24 31.6 Q20 31.6 16.4 28.4 Q12.6 24 12.6 15.6 Q12.6 3.4 24 3.4 Z M24 10.8 Q17.4 10.8 17.4 17.6 Q17.4 24.6 24 24.6 Q30.6 24.6 30.6 17.6 Q30.6 10.8 24 10.8 Z" fill="#c99aac"/><path d="M17.6 12 Q24 8.8 30.4 12" stroke="#e2bcc9" stroke-width=".9" fill="none"/><path d="M15 26 Q24 33 33 26" stroke="#a87a8c" stroke-width=".7" fill="none"/><ellipse cx="18" cy="7.6" rx="3" ry="1.6" fill="#fff" opacity=".28" transform="rotate(-25 18 7.6)"/>`;

// ——— Corps ———
const jambe = (cls, hx, hy, fx, fy, fond, look) => {
  const j = a(look, 'jambes'), p = a(look, 'pieds');
  const pant = j === 'jean' ? `<path d="M${hx} ${hy} L${fx} ${fy - 0.8}" stroke="${fond ? '#203d66' : '#2d5591'}" stroke-width="6" stroke-linecap="round"/>`
    : j === 'short' ? `<path d="M${hx} ${hy} L${hx + (fx - hx) * 0.45} ${hy + (fy - hy) * 0.45}" stroke="${fond ? '#2c6a3a' : '#3b8a4c'}" stroke-width="6.4" stroke-linecap="butt"/>` : '';
  const pied = p === 'baskets'
    ? `<ellipse cx="${fx + 1.8}" cy="${fy + 0.7}" rx="4.2" ry="2.5" fill="${fond ? '#d9d6cf' : '#ffffff'}" stroke="#9a948a" stroke-width=".5"/><path d="M${fx - 0.6} ${fy + 0.4} h4" stroke="#3b6fd8" stroke-width=".9"/>`
    : `<ellipse cx="${fx + 1.6}" cy="${fy + 0.6}" rx="3.6" ry="2.2" fill="${fond ? '#8a0a1c' : '#c4142d'}"/>`;
  return `<g class="${cls}"><path d="M${hx} ${hy} L${fx} ${fy}" stroke="${fond ? '#9c0c20' : 'url(#bh-membre)'}" stroke-width="5.2" stroke-linecap="round"/>${pant}${pied}</g>`;
};
/** Hauts à manches longues : [couleur, couleur du bras de derrière, poignet]. */
const MANCHES = { smoking: ['#2a2724', '#141210', '#f8f9fa'] };
const bras = (cls, sx, sy, mx, my, fond, look) => {
  const ep = a(look, 'physique') === 'colosse' ? 6 : a(look, 'physique') === 'muscle' ? 5.2 : 4.2;
  const doigts = a(look, 'mains') ? [-1, 0, 1].map((k) => `<path d="M${mx} ${my} l${1.2 * k} 2.6" stroke="${fond ? '#930b1f' : '#d81d36'}" stroke-width="1" stroke-linecap="round"/>`).join('') : '';
  const biceps = ep > 4.2 ? `<ellipse cx="${sx + (mx - sx) * 0.35}" cy="${sy + (my - sy) * 0.35}" rx="${ep * 0.62}" ry="${ep * 0.75}" fill="${fond ? '#a10e23' : '#e0263e'}"/>` : '';
  const objet = !fond ? enMain(a(look, 'main'), mx, my) : '';
  // manches : le haut couvre le bras jusqu'au poignet, avec un poignet blanc
  const man = MANCHES[a(look, 'haut')];
  const px = sx + (mx - sx) * 0.82, py = sy + (my - sy) * 0.82, qx = sx + (mx - sx) * 0.9, qy = sy + (my - sy) * 0.9;
  const manche = man ? `<path d="M${sx} ${sy} L${px} ${py}" stroke="${fond ? man[1] : man[0]}" stroke-width="${ep + 1.1}" stroke-linecap="round"/>${man[2] ? `<path d="M${px} ${py} L${qx} ${qy}" stroke="${man[2]}" stroke-width="${ep + 0.6}"/>` : ''}` : '';
  return `<g class="${cls}"><path d="M${sx} ${sy} L${mx} ${my}" stroke="${fond ? '#a10e23' : 'url(#bh-membre)'}" stroke-width="${ep}" stroke-linecap="round"/>${biceps}${manche}${objet}<circle cx="${mx}" cy="${my}" r="2.4" fill="${fond ? '#930b1f' : '#d81d36'}"/>${doigts}</g>`;
};
function enMain(id, x, y) {
  if (id === 'baguette') return `<g transform="rotate(-35 ${x} ${y})"><rect x="${x - 2}" y="${y - 11}" width="4" height="20" rx="2" fill="#d99a4a"/>${[-7, -3, 1, 5].map((k) => `<path d="M${x - 1.4} ${y + k} l2.8 -1.6" stroke="#f4d39a" stroke-width=".7"/>`).join('')}</g>`;
  if (id === 'liasse') return `<g transform="rotate(-10 ${x} ${y})"><rect x="${x - 5}" y="${y - 1}" width="10" height="5.4" rx=".6" fill="#4f9a4a"/><rect x="${x - 4.6}" y="${y - 2.2}" width="10" height="5.4" rx=".6" fill="#6cc064"/><circle cx="${x + 0.4}" cy="${y + 0.5}" r="1.5" fill="none" stroke="#e7f7e4" stroke-width=".5"/><rect x="${x - 1}" y="${y - 2.2}" width="2" height="5.4" fill="#f2b705"/></g>`;
  if (id === 'montre') return `<rect x="${x - 2.4}" y="${y - 4.6}" width="4.8" height="2.6" rx="1" fill="url(#bh-or)"/>`;
  return '';
}
function dosArriere(id) {
  if (id === 'cape-fr') return `<g class="cape-bh"><path d="M15.6 26 L21.2 26 L18.8 49 Q14 48.6 10 47 Z" fill="#2f5fbf"/><path d="M21.2 26 L26.8 26 L29.2 49.6 Q24 50.4 18.8 49 Z" fill="#fbfaf6"/><path d="M26.8 26 L32.4 26 L38 47 Q34 48.6 29.2 49.6 Z" fill="#ef3b3b"/></g>`;
  if (id === 'cape') return `<path class="cape-bh" d="M15.6 26 L32.4 26 L38 47 Q24 51 10 47 Z" fill="#5b3cc4"/><path d="M15.6 26 L32.4 26 L35 36 Q24 39 13 36 Z" fill="#7454e0" opacity=".5"/>`;
  if (id === 'ailes') return `<g class="ailes-bh"><path d="M17 29 Q2 18 0 32 Q6 30 5 37 Q11 33 17 35 Z" fill="#fbfaf6" stroke="#cfc8b8" stroke-width=".6"/><path d="M31 29 Q46 18 48 32 Q42 30 43 37 Q37 33 31 35 Z" fill="#fbfaf6" stroke="#cfc8b8" stroke-width=".6"/><path d="M4 26 Q10 27 14 31 M44 26 Q38 27 34 31" stroke="#e3ddd0" stroke-width=".7" fill="none"/></g>`;
  if (id === 'sac') return `<rect x="29" y="25.5" width="9" height="12" rx="3" fill="#5e8f2a"/><rect x="30.3" y="30.5" width="6.4" height="4.5" rx="1.4" fill="#3f6b17"/>`;
  return '';
}
function cou(id) {
  if (id === 'echarpe-fr') return `<path d="M15.8 25 Q24 29.4 32.2 25 L32.2 28 Q24 32 15.8 28 Z" fill="#fbfaf6"/><path d="M15.8 25 Q19 27 21 27.6 L21 30.6 Q18 30 15.8 28 Z" fill="#2f5fbf"/><path d="M27 27.6 Q29.6 27 32.2 25 L32.2 28 Q29.6 30 27 30.6 Z" fill="#ef3b3b"/><rect x="26.6" y="27" width="3.2" height="9" rx="1.2" fill="#ef3b3b"/><rect x="26.6" y="30" width="3.2" height="3" fill="#fbfaf6"/><rect x="26.6" y="27" width="3.2" height="3" fill="#2f5fbf"/>`;
  if (id === 'chaine') return `${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => { const t = k / 8, x = 16.6 + 14.8 * t, y = 26.2 + 9 * t * (1 - t); return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="1.3" ry=".9" fill="none" stroke="url(#bh-or)" stroke-width=".9"/>`; }).join('')}<circle cx="24" cy="31.8" r="2.4" fill="url(#bh-or)" stroke="#a86b00" stroke-width=".4"/><path d="M24.9 30.6 Q23 30.4 23.2 31.6 Q23.4 32.4 24.8 32.6 M24 30 v4" stroke="#7a4a00" stroke-width=".5" fill="none"/>`;
  if (id === 'collier') return `<path d="M17 26.6 Q24 31.4 31 26.6" fill="none" stroke="none"/>${[0, 1, 2, 3, 4, 5, 6].map((k) => { const t = k / 6, x = 17 + 14 * t, y = 26.6 + 4.8 * 4 * t * (1 - t) * 0.5 * 2; return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r=".95" fill="#fbf7ee" stroke="#d8d0bd" stroke-width=".25"/>`; }).join('')}`;
  if (id === 'noeud') return `<path d="M24 26.4 L19.6 24.4 L19.6 28.4 Z M24 26.4 L28.4 24.4 L28.4 28.4 Z" fill="#2a2470"/><circle cx="24" cy="26.4" r="1.1" fill="#4c43b8"/>`;
  if (id === 'echarpe') return `<path d="M15.8 25 Q24 29.4 32.2 25 L32.2 28 Q24 32 15.8 28 Z" fill="#f2a330"/><rect x="26.6" y="27" width="3.2" height="9" rx="1.2" fill="#d4881a"/><path d="M27 34 h2.4 M27 35.4 h2.4" stroke="#b56f0c" stroke-width=".4"/>`;
  return '';
}
function habit(look) {
  const h = a(look, 'haut');
  let haut = '';
  // forme commune : un t-shirt qui descend sous la taille et couvre le haut des jambes
  // le t-shirt épouse exactement le torse (un peu plus large), pour cacher tout le ventre sans faire robe
  const l = ({ colosse: 2.5, muscle: 1.3 })[a(look, 'physique')] || 0;
  const forme = `M${15.2 - l} 27 L${14.4 - l} 40.6 Q24 42.9 ${33.6 + l} 40.6 L${32.8 + l} 27 Q${33 + l} 22.2 24 21.6 Q${15 - l} 22.2 ${15.2 - l} 27 Z`;
  const col = (c) => `<path d="M20.2 22.3 Q24 24.4 27.8 22.3" stroke="${c}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`;
  if (h === 'mariniere') haut = `<clipPath id="bh-clip-mariniere"><path d="${forme}"/></clipPath><path d="${forme}" fill="#fbfaf6"/><g clip-path="url(#bh-clip-mariniere)">${[26.8, 29.8, 32.8, 35.8, 38.8, 41.8].map((y) => `<path d="M10 ${y} H38" stroke="#1e3a7a" stroke-width="1.5"/>`).join('')}</g>${col('#1e3a7a')}`;
  if (h === 'maillot') haut = `<clipPath id="bh-clip-maillot"><path d="${forme}"/></clipPath><path d="${forme}" fill="#2f5fbf"/><g clip-path="url(#bh-clip-maillot)"><rect x="8" y="38.4" width="11.1" height="6" fill="#1e3a8a"/><rect x="19.1" y="38.4" width="9.8" height="6" fill="#fbfaf6"/><rect x="28.9" y="38.4" width="11.1" height="6" fill="#ef4135"/></g>${col('#fbfaf6')}<text x="24" y="35.6" font-size="5" font-weight="700" text-anchor="middle" fill="#fbfaf6" font-family="Arial">10</text><path d="M18.4 30.2 l1.4 1 l1.4 -1" stroke="#f2b705" stroke-width=".5" fill="none"/>`;
  if (h === 'smoking') haut = `<path d="${forme}" fill="#1f1d1b"/><path d="M20.4 22.4 L24 31 L27.6 22.4 Q24 23.6 20.4 22.4 Z" fill="#f8f9fa"/><path d="M21.4 24 L23.6 24.6 L24 23.8 L24.4 24.6 L26.6 24 L26 25.6 L24.4 25 L24 25.8 L23.6 25 L22 25.6 Z" fill="#1f1d1b"/><path d="M20.4 22.4 L23 32 L19 27.6 Z M27.6 22.4 L25 32 L29 27.6 Z" fill="#35312d"/>${[27.4, 29.6].map((y) => `<circle cx="24" cy="${y}" r=".35" fill="#1f1d1b"/>`).join('')}<path d="M28.6 30.4 l2 -.4" stroke="#f8f9fa" stroke-width=".7"/>`;
  return haut + habitBas(look);
}
function habitBas(look) {
  const j = a(look, 'jambes');
  if (j === 'jupe') return `<path d="M15.6 35.5 Q24 37.2 32.4 35.5 L35.6 44 Q24 46.4 12.4 44 Z" fill="#e64980"/><path d="M15.6 35.5 Q24 37.2 32.4 35.5" stroke="#c2255c" stroke-width=".8" fill="none"/><path d="M19 37 L17.6 44.8 M24 37.4 V45.6 M29 37 L30.4 44.8" stroke="#c2255c" stroke-width=".5" opacity=".7"/>`;
  if (j === 'robe') return `<path d="M16.2 25.6 Q24 23.4 31.8 25.6 L32.6 34 L37 45 Q24 48 11 45 L15.4 34 Z" fill="#7048e8"/><path d="M16.2 25.6 Q24 23.4 31.8 25.6 L32 28 Q24 26.4 16 28 Z" fill="#9775fa"/><path d="M15.4 34 Q24 35.6 32.6 34" stroke="#5f3dc4" stroke-width="1" fill="none"/>${[[18, 40], [24, 42], [30, 40], [21, 37.4], [27, 37.4]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".6" fill="#e5dbff"/>`).join('')}`;
  return '';
}
function torse(look) {
  const ph = a(look, 'physique');
  if (ph === 'colosse') return `<path d="M13 27 Q12.5 42 24 42.5 Q35.5 42 35 27 Z" fill="url(#bh-corps)"/><ellipse cx="24" cy="26.5" rx="12" ry="5.4" fill="url(#bh-epaules)"/><path d="M19 31 Q21.5 33.4 24 31.4 Q26.5 33.4 29 31 M21 35.5 h6 M21.2 38 h5.6" stroke="#8a0618" stroke-width=".7" fill="none" opacity=".6"/>`;
  if (ph === 'muscle') return `<path d="M14.2 27 Q13.8 41.5 24 42 Q34.2 41.5 33.8 27 Z" fill="url(#bh-corps)"/><ellipse cx="24" cy="26.5" rx="10.6" ry="5" fill="url(#bh-epaules)"/><path d="M19.5 31 Q21.8 33 24 31.3 Q26.2 33 28.5 31" stroke="#8a0618" stroke-width=".6" fill="none" opacity=".55"/>`;
  return `<path d="M15.5 27 Q15 41 24 41.5 Q33 41 32.5 27 Z" fill="url(#bh-corps)"/><ellipse cx="24" cy="26.5" rx="9.2" ry="4.6" fill="url(#bh-epaules)"/>`;
}
function epaule(id) {
  if (id !== 'perroquet') return '';
  return `<g class="perroquet-bh"><ellipse cx="32" cy="21" rx="2.6" ry="3.6" fill="#3f9a2a"/><circle cx="32.4" cy="17.4" r="2.2" fill="#e8402a"/><path d="M34.4 17.4 l2 .6 l-1.8 1 Z" fill="#f2a330"/><circle cx="32.8" cy="16.9" r=".45" fill="#1c1917"/><path d="M31 24 l-.8 4.4 l1.8 -2.6 l1 3 l.2 -4.6" fill="#3a86d8"/></g>`;
}

/** Le bonhomme complet. pose : 'marche' ou 'accueil' (bras tendu). */
export function bonhomme(look, pose = 'marche') {
  const pBras = pose === 'accueil' ? [17, 27, 9, 30] : [17, 27, 14, 37.5];
  return `<svg class="bh ${pose}" viewBox="0 0 48 58" width="40" height="48" aria-hidden="true">${DEFS}
  <ellipse cx="24" cy="50" rx="14" ry="5.5" fill="url(#bh-ombre)"/>
  <g class="corps-bh">
    ${a(look, 'tete') === 'voile' ? voileArriere() : cheveuxArriere(a(look, 'cheveux'))}
    ${dosArriere(a(look, 'dos'))}
    ${bras('bras bd', 30.5, 27, 34, 37, true, look)}
    ${jambe('jambe jd', 27, 38, 28.5, 47, true, look)}
    ${jambe('jambe jg', 21, 38, 19.5, 47.5, false, look)}
    ${torse(look)}${habit(look)}
    ${a(look, 'dos') === 'sac' ? '<path d="M29.6 25.6 L28 36" stroke="#3f6b17" stroke-width="1.2"/>' : ''}
    ${cou(a(look, 'cou'))}
    ${bras('bras bg', ...pBras, false, look)}
    <ellipse cx="24" cy="24.6" rx="5" ry="2.3" fill="#7d0616" opacity=".35"/>
    ${tete(look, { sansArriere: true })}
    ${epaule(a(look, 'compagnon'))}
  </g></svg>`;
}

// ——— Compagnons (à côté, derrière le bonhomme) ———
export function compagnon(id) {
  const s = {
    chat: `<ellipse cx="14" cy="20" rx="8" ry="5" fill="#f0a23a"/><circle cx="6.5" cy="15" r="4.6" fill="#f5b04a"/><path d="M3.4 12.4 L3.8 8 L6.6 11 M9.6 12.4 L9.2 8 L6.6 11" fill="#f5b04a"/><path d="M21.5 18 Q27 14 25 8" stroke="#f0a23a" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="5" cy="14.6" r=".7" fill="#1c1917"/><circle cx="8" cy="14.6" r=".7" fill="#1c1917"/><path d="M9 21 v4 M18 21 v4" stroke="#d4881a" stroke-width="2" stroke-linecap="round"/>`,
    chien: `<ellipse cx="15" cy="19" rx="9" ry="5.6" fill="#b8782e"/><circle cx="6" cy="13.5" r="5.2" fill="#c98a3c"/><ellipse cx="3" cy="13.5" rx="2" ry="4" fill="#8a5420"/><ellipse cx="2.2" cy="15.6" rx="1.4" ry="1.1" fill="#1c1917"/><circle cx="6" cy="12.6" r=".75" fill="#1c1917"/><path d="M23.6 16.6 Q28 12 26 9" stroke="#b8782e" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M9 23 v3.6 M20 23 v3.6" stroke="#8a5420" stroke-width="2.2" stroke-linecap="round"/>`,
    renard: `<ellipse cx="14" cy="19" rx="8.5" ry="5" fill="#e06a2a"/><path d="M1 15 L8 9.6 L11 16 Z" fill="#e06a2a"/><path d="M5 11.2 L5.6 5.4 L8.4 10 M8.6 11 L11 6 L11 12" fill="#e06a2a"/><path d="M1 15 L5 15.2 L4 16.6 Z" fill="#fff"/><circle cx="6" cy="13" r=".7" fill="#1c1917"/><path d="M21.6 17 Q31 12 28 4 Q26 9 22 12 Z" fill="#e06a2a"/><path d="M27.6 5 Q29 7.4 28 9" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><path d="M8 22 v4 M19 22 v4" stroke="#a8461a" stroke-width="2" stroke-linecap="round"/>`,
    coq: `<path d="M22 16 Q30 10 27 4 Q25 9 23 10 Q28 6 24 1 Q22 8 20 11 Z" fill="#2f5fbf"/><path d="M23 13 Q28 9 26 5" stroke="#ef3b3b" stroke-width="1.4" fill="none"/><ellipse cx="14" cy="18" rx="8" ry="6" fill="#c8862e"/><path d="M8 18 Q12 14 18 17" stroke="#9a5a18" stroke-width="1" fill="none"/><circle cx="6.4" cy="11.4" r="3.8" fill="#e8a24a"/><path d="M4.6 7.8 l.8 -2.4 l1.2 1.8 l1 -2.4 l.8 2.6" fill="#ef3b3b"/><path d="M2.8 11.6 l-2.6 .8 l2.6 .8 Z" fill="#f2b705"/><path d="M4.4 13.4 q.4 2.4 1.6 2.4" stroke="#ef3b3b" stroke-width="1.4" fill="none"/><circle cx="5.4" cy="10.8" r=".6" fill="#1c1917"/><path d="M11 23 v3.4 M16 23 v3.4" stroke="#f2a330" stroke-width="1.2"/>`,
    dragon: `<ellipse cx="15" cy="20" rx="8.6" ry="6" fill="#1f9a72"/><circle cx="6" cy="13" r="5.2" fill="#26b083"/><path d="M3.6 9.4 l-1 -4 l2.6 2.6 M7.6 8.6 l.6 -4.4 l1.6 3.6" stroke="#0e5c45" stroke-width="1.2" fill="none"/><circle cx="5" cy="12.4" r=".8" fill="#04342c"/><path class="flammes-dragon" d="M1.4 14.6 Q-4 14 -6 11 Q-2 16 1.6 15.8 Z" fill="#f2a330"/><path class="aile-dragon" d="M12 16 Q18 4 24 10 Q20 12 18 17 Z" fill="#5dcaa5"/><path d="M23 22 Q30 23 29 16" stroke="#1f9a72" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
  }[id];
  if (!s) return '';
  return `<svg class="compagnon-bh" viewBox="-7 0 37 28" width="30" height="23" aria-hidden="true"><ellipse cx="13" cy="26" rx="10" ry="2.4" fill="#000" opacity=".22"/><g class="saute-bh">${s}</g></svg>`;
}

// ——— Traînées : des particules émises à l'arrière, qui s'éloignent et s'effacent ———
const alea = (i, k) => ((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
/** n particules identiques décalées dans le temps ; dx/dy : déplacement total, s : échelle finale. */
function emettre(n, dur, forme, { x, y, dx, dy, s = 1, jitter = 0, rot = 0 }) {
  return Array.from({ length: n }, (_, i) => {
    const jy = jitter ? (alea(i, 1) - 0.5) * jitter : 0;
    const r = rot ? Math.round((alea(i, 2) - 0.5) * rot) : 0;
    return `<g transform="translate(${x} ${(y + jy).toFixed(1)})"><g class="em" style="animation-duration:${dur}s;animation-delay:${(-(i * dur) / n).toFixed(2)}s;--dx:${dx}px;--dy:${(dy + (jitter ? (alea(i, 3) - 0.5) * jitter : 0)).toFixed(1)}px;--s:${s};--r:${r}deg">${forme(i)}</g></g>`;
  }).join('');
}
const svgTrainee = (id, w, h, left, top, contenu) => `<svg class="trainee-bh trainee-${id}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" style="left:${left}px;top:${top}px" aria-hidden="true">${contenu}</svg>`;

export function traineePied(id) {
  // repère : boîte 70 × 48 posée 30 px à gauche du bonhomme ; ses pieds sont vers (48, 45)
  const o = { x: 46, y: 44 };
  const contenu = {
    empreintes: emettre(6, 1.8, (i) => `<ellipse cx="0" cy="${i % 2 ? 2.4 : -1}" rx="2.4" ry="1.3" fill="#6b645c" opacity=".6"/>`, { ...o, dx: -44, dy: 0, s: 1 }),
    poussiere: emettre(7, 1.1, () => `<circle r="2" fill="#d8d2c4"/>`, { ...o, dx: -30, dy: -7, s: 2.4, jitter: 4 }),
    petales: emettre(8, 1.6, (i) => `<ellipse rx="2.2" ry="1.2" fill="${i % 2 ? '#f28cb1' : '#f9c4d6'}"/>`, { ...o, y: 38, dx: -40, dy: -10, s: 1.1, jitter: 14, rot: 360 }),
    etincelles: emettre(10, 1.1, (i) => etoile(0, 0, 3.4 - (i % 3) * 0.6, i % 3 ? '#ffc61a' : '#ffe680') + '<circle r=".9" fill="#fff"/>', { ...o, y: 36, dx: -36, dy: 0, s: 0.55, jitter: 18, rot: 180 }),
    billets: emettre(8, 1.5, (i) => `<rect x="-3.6" y="-2" width="7.2" height="4" rx=".4" fill="${i % 2 ? '#6cc064' : '#4f9a4a'}"/><circle r="1.1" fill="none" stroke="#e7f7e4" stroke-width=".4"/>`, { ...o, y: 36, dx: -40, dy: -6, s: 1, jitter: 16, rot: 300 }),
    'trainee-galaxie': emettre(14, 1.4, (i) => (i % 3 === 0 ? etoile(0, 0, 2.6, ['#ffffff', '#ffe680', '#bfe3ff'][i % 3]) : `<circle r="${2.4 - (i % 2)}" fill="${['#7b5cf0', '#3b8ff0', '#e05cc8', '#5de0e6'][i % 4]}" opacity=".85"/>`), { ...o, y: 34, dx: -50, dy: -4, s: 0.4, jitter: 20, rot: 220 }),
    arcenciel: emettre(12, 0.9, () => ['#ff5e57', '#ffa53a', '#ffd84a', '#5fc35a', '#3b8ff0', '#8a6cf0'].map((c, k) => `<rect x="-4" y="${k * 2 - 6}" width="8.4" height="2.1" fill="${c}"/>`).join(''), { ...o, y: 36, dx: -46, dy: 2, s: 1 }),
  }[id];
  return contenu ? svgTrainee(id, 70, 48, -30, 0, contenu) : '';
}

/** Traînée d'un véhicule, émise depuis l'arrière (train : 60 × 43, avion : 56 × 46). */
export function traineeVehicule(id) {
  const t = {
    vapeur: () => svgTrainee(id, 70, 60, -50, -16, emettre(6, 1.4, () => `<circle r="3.2" fill="#ebe7dd"/>`, { x: 58, y: 26, dx: -34, dy: -16, s: 2.6, jitter: 4 })),
    rails: () => svgTrainee(id, 60, 43, -46, 0, emettre(8, 0.7, (i) => etoile(0, 0, 1.8 - (i % 2) * 0.5, i % 2 ? '#ffa53a' : '#ffd84a'), { x: 56, y: 38, dx: -28, dy: -6, s: 0.3, jitter: 6, rot: 200 })),
    comete: () => svgTrainee(id, 70, 43, -56, 0, emettre(10, 1, () => `<circle r="4" fill="#7fb8f5" opacity=".8"/><circle r="2" fill="#e8f3ff"/>`, { x: 62, y: 22, dx: -50, dy: 0, s: 0.15, jitter: 3 })),
    blanche: () => svgTrainee(id, 80, 46, -70, 0, emettre(10, 1.6, () => `<rect x="-4" y="-0.9" width="8" height="1.8" rx=".9" fill="#ffffff"/>`, { x: 74, y: 19.5, dx: -70, dy: 0, s: 1.6, jitter: 0 }) + emettre(10, 1.6, () => `<rect x="-4" y="-0.9" width="8" height="1.8" rx=".9" fill="#ffffff"/>`, { x: 74, y: 23, dx: -70, dy: 0, s: 1.6 })),
    tricolore: () => svgTrainee(id, 80, 46, -70, 0, ['#2f5fbf', '#fbfaf6', '#ef3b3b'].map((c, k) => emettre(12, 1.5, () => `<rect x="-4.6" y="-1.1" width="9.2" height="2.2" fill="${c}"/>`, { x: 74, y: 18 + k * 2.2, dx: -70, dy: 0, s: 1.4 })).join('')),
    etoiles: () => svgTrainee(id, 80, 46, -70, 0, emettre(9, 1.4, (i) => etoile(0, 0, 2.6 - (i % 3) * 0.6, i % 2 ? '#ffd84a' : '#fff6cf'), { x: 72, y: 21, dx: -62, dy: 0, s: 0.4, jitter: 12, rot: 180 })),
  }[id];
  return t ? t() : '';
}

// ——— Auras ultra-rares : derrière le bonhomme ———
export function aura(id) {
  if (id === 'aura-arcenciel') return `<svg class="aura-bh aura-arcenciel" viewBox="0 0 70 70" width="70" height="70" style="left:-15px;top:-14px" aria-hidden="true">
    <defs><linearGradient id="bh-aura-arc" x1="0" y1="0" x2="1" y2="1">${['#ff5e57', '#ffa53a', '#ffd84a', '#5fc35a', '#3b8ff0', '#8a6cf0', '#ff5e57'].map((c, k) => `<stop offset="${(k / 6).toFixed(3)}" stop-color="${c}"/>`).join('')}</linearGradient></defs>
    <g class="tourne-aura"><circle cx="35" cy="33" r="25" fill="none" stroke="url(#bh-aura-arc)" stroke-width="5" opacity=".75"/><circle cx="35" cy="33" r="29" fill="none" stroke="url(#bh-aura-arc)" stroke-width="2" opacity=".4"/></g></svg>`;
  if (id === 'aura-etoiles') return `<svg class="aura-bh aura-etoiles" viewBox="0 0 70 70" width="70" height="70" style="left:-15px;top:-16px" aria-hidden="true">
    <g class="tourne-aura">${Array.from({ length: 6 }, (_, k) => { const an = (k / 6) * Math.PI * 2; return etoile(35 + Math.cos(an) * 26, 33 + Math.sin(an) * 10, k % 2 ? 2.6 : 3.6, k % 2 ? '#fff3b0' : '#ffd84a'); }).join('')}</g></svg>`;
  return '';
}

/** Marqueur à pied : bonhomme + compagnon + traînée, dans un seul bloc. */
export function figure(look, pose = 'marche') {
  const pet = a(look, 'compagnon') !== 'perroquet' ? compagnon(a(look, 'compagnon')) : '';
  return `<div class="fig-bh">${aura(a(look, 'aura'))}${traineePied(a(look, 'traineePied'))}${pet}${bonhomme(look, pose)}</div>`;
}

// ——— Poses au repos (le bonhomme assis/allongé, sa tête garde ses cosmétiques) ———
const teteA = (look, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s}) translate(-24 -15)"><g class="tete-bh">${tete(look)}</g></g>`;
/** Assis de face (pour le tabouret, le fauteuil et le trône) : cuisses vers nous, pieds au sol, mains sur les accoudoirs. */
const assisFace = (look, x, y, { bras = 'genoux' } = {}) => {
  const mains = bras === 'accoudoirs' ? [[-11, -3], [11, -3]] : [[-4.5, 4], [4.5, 4]];
  return `<g transform="translate(${x} ${y})">
    <path d="M-3.4 0 L-4.4 5 L-4.6 11" stroke="#9c0c20" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M3.4 0 L4.4 5 L4.6 11" stroke="url(#bh-membre)" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <ellipse cx="-4.8" cy="12" rx="2.6" ry="1.6" fill="#8a0a1c"/><ellipse cx="4.8" cy="12" rx="2.6" ry="1.6" fill="#c4142d"/>
    <rect x="-7" y="-13" width="14" height="14" rx="6" fill="url(#bh-corps)"/>
    <path d="M-5.6 -9 L${mains[0][0]} ${mains[0][1]}" stroke="#a10e23" stroke-width="3.2" stroke-linecap="round"/><circle cx="${mains[0][0]}" cy="${mains[0][1]}" r="1.9" fill="#930b1f"/>
    <path d="M5.6 -9 L${mains[1][0]} ${mains[1][1]}" stroke="url(#bh-membre)" stroke-width="3.2" stroke-linecap="round"/><circle cx="${mains[1][0]}" cy="${mains[1][1]}" r="1.9" fill="#d81d36"/>
    ${teteA(look, 0, -19.5, 0.75)}</g>`;
};
/** Assis en tailleur, par terre, vu de face : genoux écartés, pieds croisés devant. objet : 'livre' ou 'guitare'. */
const tailleur = (look, x, y, objet = '') => {
  const mains = objet === 'livre' ? [[-3, -3], [3, -3]] : objet === 'guitare' ? [[-5, -2], [6, -6]] : [[-8.6, 2.6], [8.6, 2.6]];
  const livre = objet === 'livre' ? `<g transform="translate(0 -4)"><path d="M-6.4 -3 L0 -1.8 L6.4 -3 L6.4 3.4 L0 4.6 L-6.4 3.4 Z" fill="#2f6fc0"/><path d="M-5.6 -2.4 L0 -1.2 L5.6 -2.4 L5.6 2.8 L0 4 L-5.6 2.8 Z" fill="#f8f4ea"/><path d="M0 -1.2 V4" stroke="#c9c1ae" stroke-width=".6"/><path d="M-4.6 -.6 h3.4 M-4.6 .8 h3.4 M1.2 -.6 h3.4 M1.2 .8 h3.4" stroke="#bdb6a6" stroke-width=".4"/></g>` : '';
  const guitare = objet === 'guitare' ? `<g transform="rotate(-28 0 -2)"><ellipse cx="-2" cy="-1" rx="5.2" ry="3.8" fill="#c98a3c"/><circle cx="-2" cy="-1" r="1.2" fill="#4a2a12"/><path d="M2.6 -1.4 L13 -1.4" stroke="#4a2a12" stroke-width="1.6"/><rect x="12.4" y="-2.6" width="2.6" height="2.4" fill="#4a2a12"/></g>` : '';
  return `<g transform="translate(${x} ${y})">
    <ellipse cx="0" cy="7" rx="13" ry="2.6" fill="#000" opacity=".12"/>
    <path d="M-3.5 1 Q-9 1.6 -10.6 4.4 Q-8 7.2 1.6 6.4" stroke="#9c0c20" stroke-width="4.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M3.5 1 Q9 1.6 10.6 4.4 Q8 7.2 -1.6 6.4" stroke="url(#bh-membre)" stroke-width="4.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <ellipse cx="2.4" cy="6.6" rx="2.2" ry="1.4" fill="#8a0a1c"/><ellipse cx="-2.4" cy="6.4" rx="2.2" ry="1.4" fill="#c4142d"/>
    <rect x="-7" y="-12.5" width="14" height="14" rx="6" fill="url(#bh-corps)"/>
    <path d="M-5.6 -8.6 L${mains[0][0]} ${mains[0][1]}" stroke="#a10e23" stroke-width="3.2" stroke-linecap="round"/>
    ${guitare}${livre}
    <circle cx="${mains[0][0]}" cy="${mains[0][1]}" r="1.9" fill="#930b1f"/>
    <path d="M5.6 -8.6 L${mains[1][0]} ${mains[1][1]}" stroke="url(#bh-membre)" stroke-width="3.2" stroke-linecap="round"/><circle cx="${mains[1][0]}" cy="${mains[1][1]}" r="1.9" fill="#d81d36"/>
    ${teteA(look, 0, -19, 0.75)}</g>`;
};
const assis = (look, x, y) => `<g transform="translate(${x} ${y})"><path d="M-2 0 h9 v7" stroke="#9c0c20" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M1 0 h9 v7" stroke="url(#bh-membre)" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="-6" y="-12" width="12" height="13" rx="5.5" fill="url(#bh-corps)"/><path d="M4 -9 l5 6" stroke="url(#bh-membre)" stroke-width="3.4" stroke-linecap="round"/>${teteA(look, 0, -18, 0.75)}</g>`;
const allonge = (look, x, y, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-1" y="-4" width="18" height="8" rx="4" fill="url(#bh-corps)"/><path d="M16 -2 h8 M16 2 h8" stroke="url(#bh-membre)" stroke-width="3.6" stroke-linecap="round"/>${teteA(look, -6, -1, 0.72)}</g>`;
export function pose(look, id) {
  const scene = {
    assis: `${tailleur(look, 32, 44)}`,
    livre: `${tailleur(look, 32, 44, 'livre')}`,
    tabouret: `<ellipse cx="32" cy="39.4" rx="9" ry="2.6" fill="#b07a3e"/><path d="M25 40 L23 53 M39 40 L41 53 M32 41 V54" stroke="#8a5a2a" stroke-width="2" stroke-linecap="round"/><path d="M24.4 47 H39.6" stroke="#8a5a2a" stroke-width="1.2"/>${assisFace(look, 32, 38)}`,
    fauteuil: `<path d="M17 38 Q17 16 32 15 Q47 16 47 38 Z" fill="#8a3a1c"/><path d="M20 36 Q20 19 32 18.4 Q44 19 44 36 Z" fill="#a8502a"/><rect x="18" y="36" width="28" height="9" rx="3" fill="#9a4422"/>${assisFace(look, 32, 36, { bras: 'accoudoirs' })}<rect x="13" y="30" width="7" height="16" rx="3" fill="#6e2a12"/><rect x="44" y="30" width="7" height="16" rx="3" fill="#6e2a12"/><ellipse cx="16.5" cy="30.4" rx="3.6" ry="1.6" fill="#8a3a1c"/><ellipse cx="47.5" cy="30.4" rx="3.6" ry="1.6" fill="#8a3a1c"/><path d="M17 46 v6 M47 46 v6" stroke="#3a160a" stroke-width="2.2"/>`,
    trone: `<path d="M16 40 L16 14 L20 6 L24 12 L28 3 L32 10 L36 3 L40 12 L44 6 L48 14 L48 40 Z" fill="url(#bh-or)" stroke="#a86b00" stroke-width=".6"/><path d="M20 38 L20 16 Q32 11 44 16 L44 38 Z" fill="#6f2dbd"/><path d="M24 20 Q32 17 40 20" stroke="#9775fa" stroke-width=".8" fill="none"/>${[[28, 3], [36, 3], [20, 6], [44, 6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="#3b8ff0"/>`).join('')}<circle cx="32" cy="12" r="1.6" fill="#2f9e44"/><rect x="17" y="37" width="30" height="8" rx="2" fill="#6f2dbd" stroke="url(#bh-or)" stroke-width="1"/>${assisFace(look, 32, 36, { bras: 'accoudoirs' })}<rect x="12" y="29" width="7" height="17" rx="2" fill="url(#bh-or)"/><rect x="45" y="29" width="7" height="17" rx="2" fill="url(#bh-or)"/><circle cx="15.5" cy="29.6" r="2.4" fill="url(#bh-or)" stroke="#a86b00" stroke-width=".4"/><circle cx="48.5" cy="29.6" r="2.4" fill="url(#bh-or)" stroke="#a86b00" stroke-width=".4"/><path d="M16 46 v6 M48 46 v6" stroke="#a86b00" stroke-width="2.4"/>`,
    hamac: `<path d="M6 6 Q4 26 8 54 M58 6 Q60 26 56 54" stroke="#7a4f24" stroke-width="2.6"/><path d="M6 8 q-6 -6 -9 -1 M6 8 q6 -8 12 -3 M58 8 q6 -6 9 -1 M58 8 q-6 -8 -12 -3" stroke="#4f8f2a" stroke-width="2.6" fill="none"/><path class="balance-hamac" d="M8 28 Q32 48 56 28" stroke="#f2a330" stroke-width="5.4" fill="none"/>${allonge(look, 22, 34, 10)}`,
    transat: `<path d="M44 6 Q58 6 64 18 H24 Q30 6 44 6 Z" fill="#3b8ff0"/><path d="M31 18 Q36 9 44 6 Q41 12 39 18 M50 18 Q48 10 44 6 Q52 10 57 18" fill="#fbfaf6"/><path d="M44 6 V54" stroke="#9a948a" stroke-width="1.4"/><path d="M6 50 L18 34 L40 46" stroke="#f2a330" stroke-width="4.4" fill="none" stroke-linejoin="round"/>${allonge(look, 14, 36, 28)}<path d="M6 50 v5 M38 46 v8" stroke="#b56f0c" stroke-width="1.8"/>`,
    feu: `<path d="M46 54 l6 -4 l6 4 Z" fill="#7a4f24"/><path d="M47 53 l10 -2 M47 51 l10 2" stroke="#5a3a14" stroke-width="1.4"/><path class="flamme-feu" d="M52 50 q-6 -8 0 -16 q6 8 0 16 Z" fill="#f2a330"/><path class="flamme-feu" d="M52 50 q-3 -5 0 -9 q3 4 0 9 Z" fill="#ffd84a"/>${tailleur(look, 26, 44, 'guitare')}`,
    nuage: `<g class="flotte"><path d="M6 46 q0 -10 10 -10 q2 -10 14 -8 q6 -8 16 -2 q12 -2 14 8 q8 2 6 12 Z" fill="#fbfaf6" stroke="#ddd8cc"/>${allonge(look, 22, 34, 0)}<path d="M52 16 h4 l-4 4 h4 M58 8 h3 l-3 3 h3" stroke="#7a68e0" stroke-width="1.2" fill="none"/></g>`,
  }[id];
  if (!scene) return '';
  return `<div class="fig-bh repos"><svg class="bh pose-bh" viewBox="0 0 64 58" width="56" height="51" aria-hidden="true">${DEFS}<ellipse cx="32" cy="52" rx="22" ry="5" fill="url(#bh-ombre)"/>${scene}</svg></div>`;
}

// ——— Véhicules ———
function yacht(look) {
  return `<svg class="bh bateau-bh" viewBox="0 0 64 58" width="54" height="49" aria-hidden="true">${DEFS}
  <ellipse cx="32" cy="47" rx="27" ry="7" fill="url(#bh-ombre)"/>
  <path class="vagues-bh" d="M2 50c4 0 4-2 8-2s4 2 8 2 4-2 8-2 4 2 8 2 4-2 8-2 4 2 8 2 4-2 8-2 4 2 8 2" fill="none" stroke="#e8f4fd" stroke-width="1.8" stroke-linecap="round" opacity=".9"/>
  <g class="houle-bh">
    <path d="M3 34 L61 30 Q58 44 46 46 L16 46 Q6 44 3 34 Z" fill="#f8f9fa"/><path d="M5 40 Q30 42 59 37" stroke="#1c4fa8" stroke-width="2" fill="none"/>
    <path d="M14 34 L50 31 L46 24 L20 25 Z" fill="#f1f3f5" stroke="#dee2e6" stroke-width=".6"/>
    ${[22, 28, 34, 40].map((x) => `<rect x="${x}" y="27" width="4" height="2.6" rx=".6" fill="#343a40"/>`).join('')}
    <path d="M24 25 L42 24 L40 19 L27 19.6 Z" fill="#f8f9fa" stroke="#dee2e6" stroke-width=".6"/>
    <path d="M44 19 L46 12" stroke="#adb5bd" stroke-width="1"/><path d="M46 12 l4 1.4 l-4 1.4 Z" fill="url(#bh-or)"/>
    <g transform="translate(34 16) scale(.46) translate(-24 -15)"><g class="tete-bh">${tete(look)}</g></g>
    <path d="M6 35 Q30 33 58 31" stroke="url(#bh-or)" stroke-width="1" fill="none"/>
  </g></svg>`;
}
export function bateau(look) {
  const d = a(look, 'bateau');
  if (d === 'yacht') return yacht(look);
  const coque = d === 'bateau-bois' ? '#8a5a2a' : d === 'bateau-galion' ? 'url(#bh-or)' : d === 'bateau-pirate' ? '#4a4540' : 'url(#bh-coque)';
  const voile = d === 'bateau-pirate' ? '#1f1d1b' : '#fffdf8';
  const decoVoile = d === 'bateau-rayee' ? `<path d="M35 13 L42 13 M35 19 L46 19 M35 25 L48.5 25" stroke="#3a86d8" stroke-width="2.4"/>`
    : d === 'bateau-pirate' ? `<circle cx="41" cy="18" r="2.6" fill="#fff"/><path d="M37.6 23 l7 3 M44.6 23 l-7 3" stroke="#fff" stroke-width="1.2"/>`
    : d === 'bateau-arcenciel' ? ['#ff5e57', '#ffa53a', '#ffd84a', '#5fc35a', '#3b8ff0'].map((c, i) => `<path d="M34.6 ${11 + i * 4.4} Q42 ${14 + i * 4.4} ${44 + i * 1.2} ${12 + i * 4.4}" stroke="${c}" stroke-width="2.6" fill="none"/>`).join('') : '';
  const decoCoque = d === 'bateau-bois' ? `<path d="M8 37 Q32 44 58 35 M10 41 Q32 47 55 39" stroke="#b07a3e" stroke-width=".9" fill="none"/>`
    : d === 'bateau-galion' ? `${[16, 24, 32, 40, 48].map((x) => `<circle cx="${x}" cy="40.5" r="1.3" fill="#3a2406"/>`).join('')}<path d="M7 36.5 Q32 43 58 35" stroke="#fff1b8" stroke-width="1" fill="none"/>` : '';
  const pet = a(look, 'compagnon') === 'perroquet' ? '' : '';
  return `<svg class="bh bateau-bh" viewBox="0 0 64 58" width="54" height="49" aria-hidden="true">${DEFS}
  <ellipse cx="32" cy="47" rx="27" ry="7" fill="url(#bh-ombre)"/>
  <path class="vagues-bh" d="M2 50c4 0 4-2 8-2s4 2 8 2 4-2 8-2 4 2 8 2 4-2 8-2 4 2 8 2 4-2 8-2 4 2 8 2" fill="none" stroke="#e8f4fd" stroke-width="1.8" stroke-linecap="round" opacity=".9"/>
  <g class="houle-bh">
    <path d="M5 33 Q8 47 32 47 Q54 47 60 31 Z" fill="${coque}"/>${decoCoque}
    <path d="M5 33 Q30 20 60 31 Q56 41 32 41 Q10 41 5 33 Z" fill="url(#bh-pont)"/>
    <path d="M5 33 Q30 20 60 31" fill="none" stroke="#ff8f9b" stroke-width="1.6" stroke-linecap="round" opacity="${d ? 0.3 : 1}"/>
    <path d="M32 36 L33 5" stroke="#7a4f24" stroke-width="2" stroke-linecap="round"/>
    <path d="M34 7 Q49 18 50 31 L34 34 Z" fill="${voile}"/>${decoVoile}
    <path d="M31 9 Q20 20 20 33 L31 35 Z" fill="${d === 'bateau-pirate' ? '#2a2724' : '#efe6d6'}"/>
    ${d === 'bateau-pirate' ? '<path d="M33 5 l6 2 l-6 2 Z" fill="#1f1d1b"/>' : ''}
    ${teteA(look, 44, 35, 0.52)}${pet}
  </g></svg>`;
}

function volant(look, d) {
  if (d === 'balai') return `<svg class="bh avion-bh" viewBox="0 0 64 52" width="56" height="46" aria-hidden="true">${DEFS}
  <ellipse class="ombre-av" cx="32" cy="47" rx="16" ry="3.5" fill="url(#bh-ombre)"/>
  <g class="vol-bh">
    <path d="M2 24 Q6 18 14 22 L14 30 Q6 34 2 30 Z" fill="#d9a441"/>${[22.5, 25, 27.5, 30].map((y) => `<path d="M3 ${y} L14 ${y - 0.6}" stroke="#a87420" stroke-width=".6"/>`).join('')}
    <path d="M13 26.6 L60 20" stroke="#7a4f24" stroke-width="2.4" stroke-linecap="round"/><path d="M12.6 24 v5" stroke="#5a3a14" stroke-width="1.6"/>
    <path d="M30 25 L27 34 L30 34" stroke="url(#bh-membre)" stroke-width="3.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="25" y="12" width="12" height="13" rx="5.5" fill="url(#bh-corps)"/><path d="M34 16 L42 22" stroke="url(#bh-membre)" stroke-width="3.2" stroke-linecap="round"/>
    <g transform="translate(31 7) scale(.58) translate(-24 -15)"><g class="tete-bh">${tete(look)}</g></g>
    ${[[50, 12, 1.4], [44, 30, 1.1], [56, 28, 1]].map(([x, y, r]) => etoile(x, y, r, '#ffe680')).join('')}
  </g></svg>`;
  if (d === 'fusee') return `<svg class="bh avion-bh" viewBox="0 0 64 52" width="56" height="46" aria-hidden="true">${DEFS}
  <ellipse class="ombre-av" cx="32" cy="47" rx="16" ry="3.5" fill="url(#bh-ombre)"/>
  <g class="vol-bh">
    <path class="flamme" d="M8 22 Q-2 18 -6 22 Q-2 26 8 22 Z" fill="#ffa53a"/><path class="flamme" d="M8 22 Q2 20 0 22 Q2 24 8 22 Z" fill="#ffe680"/>
    <path d="M12 14 L4 8 L8 16 Z M12 30 L4 36 L8 28 Z" fill="#e03131"/>
    <path d="M8 22 Q8 14 20 14 L44 14 Q58 15 63 22 Q58 29 44 30 L20 30 Q8 30 8 22 Z" fill="#f1f3f5"/>
    <path d="M50 14.6 Q58 16 63 22 Q58 28 50 29.4 Q53 22 50 14.6 Z" fill="#e03131"/>
    <path d="M14 17 H44" stroke="#ffffff" stroke-width="1.4" opacity=".8"/><path d="M10 26 Q30 29 50 26" stroke="#c9ced4" stroke-width="1" fill="none"/>
    <circle cx="34" cy="22" r="6" fill="#74c0fc" stroke="#adb5bd" stroke-width="1.4"/>
    <g transform="translate(34 22.5) scale(.42) translate(-24 -15)"><g class="tete-bh">${tete(look)}</g></g>
  </g></svg>`;
  // jet privé
  return `<svg class="bh avion-bh" viewBox="0 0 64 52" width="56" height="46" aria-hidden="true">${DEFS}
  <ellipse class="ombre-av" cx="32" cy="47" rx="16" ry="3.5" fill="url(#bh-ombre)"/>
  <g class="vol-bh">
    <path d="M28 24 L18 34 L24 34 L38 26 Z" fill="#dee2e6"/>
    <path d="M8 21 L4 10 L9 10 L15 20 Z" fill="#dee2e6"/><path d="M3 10 h9" stroke="url(#bh-or)" stroke-width="1.4"/>
    <path d="M6 22 Q6 17 13 17 L48 17 Q60 18 63 22 Q60 25 48 26 L13 26 Q6 26 6 22 Z" fill="#f8f9fa"/>
    <path d="M8 23.6 H58" stroke="url(#bh-or)" stroke-width="1.4"/>
    <ellipse cx="13" cy="17" rx="5" ry="2" fill="#ced4da"/>
    ${[24, 30, 36, 42].map((x) => `<ellipse cx="${x}" cy="20.4" rx="1.4" ry="1.1" fill="#495057"/>`).join('')}
    <path d="M52 18.6 Q58 19.4 60.6 21.4 L52 21.4 Z" fill="#343a40"/>
    <ellipse cx="5.5" cy="22" rx="1.2" ry="2" fill="#ffd8a8" class="flamme"/>
  </g></svg>`;
}
export function avion(look) {
  const d = a(look, 'avion');
  if (d === 'balai' || d === 'fusee' || d === 'jet') return volant(look, d);
  const coque = d === 'avion-requin' ? '#6c6862' : d === 'avion-constellation' ? '#2a2470' : d === 'avion-or' ? 'url(#bh-or)' : 'url(#bh-coque)';
  const deco = {
    'avion-damier': [[44, 19], [48, 23], [52, 19], [40, 23]].map(([x, y]) => `<rect x="${x}" y="${y}" width="4" height="4" fill="#fff" opacity=".9"/>`).join(''),
    'avion-eclair': `<path d="M14 24 L24 19.5 L22 22.5 L36 18 L28 23.5 L30 21.5 L16 25.5 Z" fill="#ffd84a"/>`,
    'avion-requin': `<path d="M52 23 Q58 25.5 61 22 Q58 27 52 26 Z" fill="#fff"/><path d="M53 23.6 l1 1.6 l1 -1.6 l1 1.6 l1 -1.6 l1 1.6" stroke="#1c1917" stroke-width=".6" fill="none"/><circle cx="54" cy="19.6" r="1" fill="#1c1917"/>`,
    'avion-constellation': [[14, 20], [20, 24], [27, 19.5], [35, 24], [44, 20]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".9" fill="#ffd84a"/>`).join('') + `<path d="M14 20 L20 24 L27 19.5 L35 24 L44 20" stroke="#ffd84a" stroke-width=".4" fill="none"/>`,
    'avion-or': `<path d="M8 22 H58" stroke="#fff6cf" stroke-width="1.2" opacity=".9"/>`,
  }[d] || '';
  const tr = null;
  const trainee = tr === 'blanche' ? `<path class="fil-bh" d="M-22 21 H5 M-22 23.4 H5" stroke="#fbfaf6" stroke-width="1.8" stroke-linecap="round" opacity=".9"/>`
    : tr === 'tricolore' ? `<path class="fil-bh" d="M-24 19.6 H5" stroke="#2f5fbf" stroke-width="2"/><path class="fil-bh" d="M-24 22 H5" stroke="#fbfaf6" stroke-width="2"/><path class="fil-bh" d="M-24 24.4 H5" stroke="#ef3b3b" stroke-width="2"/>`
    : tr === 'etoiles' ? `<g class="fil-bh">${[[-18, 20, 2.4], [-10, 25, 2], [-3, 19, 1.6], [-24, 25, 1.4]].map(([x, y, r]) => etoile(x, y, r, '#ffd84a')).join('')}</g>` : '';
  return `<svg class="bh avion-bh" viewBox="${tr ? '-26 0 90 52' : '0 0 64 52'}" width="${tr ? 79 : 56}" height="46" aria-hidden="true" style="${tr ? 'margin-left:-23px' : ''}">${DEFS}
  <ellipse class="ombre-av" cx="32" cy="47" rx="16" ry="3.5" fill="url(#bh-ombre)"/>
  <g class="vol-bh">${trainee}
    <path d="M27 24 L14 38 Q12 41 16 40 L36 27 Z" fill="${d === 'avion-or' ? '#c98a12' : d === 'avion-requin' ? '#4e4a45' : d === 'avion-constellation' ? '#1d1858' : '#b8112a'}"/>
    <path d="M10 22 L4 13 Q3 11 6 12 L16 20 Z" fill="${d === 'avion-or' ? '#c98a12' : d === 'avion-requin' ? '#4e4a45' : d === 'avion-constellation' ? '#1d1858' : '#b8112a'}"/>
    <path d="M6 22 Q6 17 13 17 L50 17 Q60 18 61 22 Q60 26 50 27 L13 27 Q6 27 6 22 Z" fill="${coque}"/>${deco}
    <path d="M12 19.2 L50 19.2 Q57 19.6 59 21" fill="none" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round" opacity=".45"/>
    <path d="M27 20 L40 6 Q42 3 44 5 L36 21 Z" fill="${d ? coque : 'url(#bh-corps)'}"/>
    <path d="M52 19.5 Q57 20 58.5 22 L52 22 Z" fill="#cfe7f7"/>
    ${[20, 26, 32, 38, 44].map((x) => `<circle cx="${x}" cy="21.8" r="1.2" fill="#fde8ea"/>`).join('')}
    <ellipse cx="5.5" cy="22" rx="1.4" ry="2.4" fill="#ffd8a8" class="flamme"/>
  </g></svg>`;
}

function voiture(look, d) {
  const course = d === 'course';
  const corps = course ? '#e8590c' : '#1971c2', fonce = course ? '#b8460a' : '#155a9c';
  return `<svg class="bh train-bh voiture-bh" viewBox="0 0 70 50" width="60" height="43" aria-hidden="true">${DEFS}
  <ellipse cx="35" cy="44" rx="30" ry="4" fill="url(#bh-ombre)"/>
  <g class="rails-bh"><path d="M2 44 H68" stroke="#7a746b" stroke-width="1"/>${[4, 18, 32, 46, 60].map((x) => `<path d="M${x} 46 h7" stroke="#fbfaf6" stroke-width="1.4"/>`).join('')}</g>
  <g class="roule-bh">
    ${course ? `<path d="M5 22 h9 v4 h-9 Z" fill="${fonce}"/><path d="M8 26 v5" stroke="#3b3631" stroke-width="1.6"/>` : ''}
    <path d="M6 34 Q6 28 14 27 L${course ? 30 : 26} 25 Q${course ? 36 : 30} ${course ? 20 : 19} ${course ? 44 : 40} ${course ? 20 : 19} L50 20 Q60 23 66 30 L66 35 Q66 38 62 38 L10 38 Q6 38 6 34 Z" fill="${corps}"/>
    <path d="M10 29 Q36 25 64 31" stroke="#ffffff" stroke-width="1.2" opacity=".4" fill="none"/>
    ${course ? `<circle cx="24" cy="32" r="4" fill="#fbfaf6"/><text x="24" y="34.4" font-size="6" font-weight="700" text-anchor="middle" fill="#1c1917" font-family="Arial">7</text><path d="M44 31 H62" stroke="#fbfaf6" stroke-width="2.2"/>`
    : `<path d="M44 21 L50 13" stroke="#cfe7f7" stroke-width="2" stroke-linecap="round"/><path d="M14 31 H60" stroke="${fonce}" stroke-width="1"/>`}
    <g transform="translate(${course ? 40 : 34} ${course ? 19 : 17}) scale(${course ? 0.42 : 0.5}) translate(-24 -15)"><g class="tete-bh">${tete(look)}</g></g>
    ${course ? `<path d="M34 18.4 Q40 11 46 18.4" fill="#fbfaf6" opacity=".0"/>` : ''}
    ${[18, 54].map((x) => `<circle cx="${x}" cy="38" r="${course ? 5.2 : 4.8}" fill="#2a2724"/><circle cx="${x}" cy="38" r="2" fill="#bdb7ad"/>`).join('')}
  </g></svg>`;
}
export function train(look) {
  const d = a(look, 'train');
  if (d === 'course' || d === 'decapotable') return voiture(look, d);
  const coque = d === 'train-nuit' ? '#2a2470' : d === 'train-orient' ? '#163a74' : 'url(#bh-coque)';
  const deco = {
    'train-rayures': `<path d="M6 30 H66" stroke="#fff" stroke-width="2.2"/><path d="M6 33 H66" stroke="#fff" stroke-width="1"/>`,
    'train-flammes': `<path d="M8 35 q5 -10 9 -2 q4 -12 9 -2 q4 -9 8 0 q4 -7 6 2 Z" fill="#f2a330"/><path d="M10 35 q4 -7 7 -1 q4 -8 7 0 q3 -5 5 1 Z" fill="#ffd84a"/>`,
    'train-tricolore': `<path d="M6 26 H66 V29.6 H6 Z" fill="#fbfaf6"/><path d="M6 29.6 H66 V33.4 H6 Z" fill="#2f5fbf"/>`,
    'train-nuit': [[12, 29], [20, 32], [28, 28.6], [38, 32], [48, 29], [58, 32]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="#ffd84a"/>`).join('') + etoile(34, 30.5, 1.8, '#fff6cf'),
    'train-orient': `<path d="M6 26 H66 M6 32.6 H66" stroke="url(#bh-or)" stroke-width="1.6"/><path d="M33 29.3 l2.4 -1.8 l2.4 1.8 l-2.4 1.8 Z" fill="#f2b705"/>`,
  }[d] || '<path d="M6 27 H66" stroke="#fbf9f4" stroke-width="2.2"/>';
  const tr = null;
  const trainee = tr === 'vapeur' ? `<g class="vapeur-bh">${[[4, 6, 4], [-2, 2, 3.2], [-7, -1, 2.4]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#e6e2d8"/>`).join('')}</g>`
    : tr === 'rails' ? `<g class="fil-bh">${[[2, 38, 1.6], [-3, 35, 1.3], [-6, 40, 1.1]].map(([x, y, r]) => etoile(x, y, r, '#ffa53a')).join('')}</g>`
    : tr === 'comete' ? `<path class="fil-bh" d="M-16 24 Q-4 17 6 24 Q-4 31 -16 24 Z" fill="#7fb8f5" opacity=".85"/><path class="fil-bh" d="M-14 20 Q-2 16 6 21" stroke="#cfe5ff" stroke-width="1.4" fill="none"/>` : '';
  return `<svg class="bh train-bh" viewBox="${tr ? '-18 -6 88 56' : '0 0 70 50'}" width="${tr ? 75 : 60}" height="${tr ? 48 : 43}" aria-hidden="true" style="${tr ? 'margin-left:-15px;margin-top:-5px' : ''}">${DEFS}
  <ellipse cx="35" cy="44" rx="30" ry="4" fill="url(#bh-ombre)"/>
  <g class="rails-bh"><path d="M2 41 H68" stroke="#6b645c" stroke-width="1.6"/>${[6, 16, 26, 36, 46, 56, 66].map((x) => `<path d="M${x} 39 v4" stroke="#8a8278" stroke-width="2"/>`).join('')}</g>
  ${trainee}
  <g class="roule-bh">
    <path d="M6 16 Q6 10 13 10 L52 10 Q64 11 66 24 L66 32 Q66 36 62 36 L10 36 Q6 36 6 32 Z" fill="${coque}"/>
    <path d="M10 12 L52 12 Q61 13 63.5 21" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity=".45"/>
    <path d="M55 15 Q61.5 16.5 63.6 23 L55 23 Z" fill="#cfe7f7"/>
    ${[12, 22, 32, 42].map((x) => `<rect x="${x}" y="16" width="7" height="7" rx="1.5" fill="#cfe7f7"/>`).join('')}
    ${deco}
    <circle cx="16" cy="37.5" r="3.2" fill="#3b3631"/><circle cx="28" cy="37.5" r="3.2" fill="#3b3631"/>
    <circle cx="46" cy="37.5" r="3.2" fill="#3b3631"/><circle cx="58" cy="37.5" r="3.2" fill="#3b3631"/>
  </g></svg>`;
}

/**
 * Marqueur complet selon l'état : véhicule, pose au repos ou bonhomme.
 * Renvoie { html, cls, taille: [w, h], ancre: [x, y] }.
 */
export function marqueur(look, etat) {
  const m = marqueurBrut(look, etat);
  return { ...m, html: habiller(m.html, look) };
}
function marqueurBrut(look, { mode, bouge, arrive, immobile }) {
  if (mode === 'train') return { html: `<div class="fig-bh">${traineeVehicule(a(look, 'traineeTrain'))}${train(look)}</div>`, cls: 'rail', taille: [60, 43], ancre: [30, 38] };
  if (mode === 'avion') return { html: `<div class="fig-bh">${traineeVehicule(a(look, 'traineeAvion'))}${avion(look)}</div>`, cls: 'air', taille: [56, 46], ancre: [28, 40] };
  if (mode === 'mer') return { html: bateau(look), cls: 'mer', taille: [54, 49], ancre: [27, 41] };
  if (!bouge && !arrive && a(look, 'pose')) return { html: pose(look, a(look, 'pose')), cls: 'repos', taille: [56, 51], ancre: [28, 44] };
  return { html: figure(look, arrive || immobile ? 'accueil' : 'marche'), cls: '', taille: [40, 48], ancre: [20, 41] };
}

/** Identifiants de dégradés propres à un bloc (un SVG masqué plus haut dans la page rendrait sinon les dégradés invisibles). */
export const renommerIds = (html, p) => html.replace(/id="bh-/g, `id="${p}-`).replace(/url\(#bh-/g, `url(#${p}-`);

/** La mascotte dans chaque onglet : elle marche quand tu travailles, lit dans la bibliothèque, regarde tes stats. */
export function mascotteOnglet(look, onglet, travaille) {
  return habiller(mascotteBrute(look, onglet, travaille), look);
}
function mascotteBrute(look, onglet, travaille) {
  if (onglet === 'bibliotheque') return lectureCheminee(look);
  if (onglet === 'stats') return bureau(look);
  return figure(look, travaille ? 'marche' : 'accueil');
}

/** Stats : assis à son bureau, il écrit (le bras bouge, la tête suit). */
function bureau(look) {
  return `<div class="fig-bh repos scene-bureau"><svg class="bh" viewBox="0 0 80 58" width="80" height="58" aria-hidden="true">${DEFS}
    <ellipse cx="40" cy="54" rx="30" ry="3.4" fill="url(#bh-ombre)"/>
    <rect x="31" y="14" width="18" height="22" rx="4" fill="#5c3d2e"/><rect x="33" y="16" width="14" height="18" rx="3" fill="#7a5240"/>
    <rect x="33" y="22" width="14" height="14" rx="6" fill="url(#bh-corps)"/>
    <path d="M34.6 26 L30.4 36" stroke="#a10e23" stroke-width="3.2" stroke-linecap="round"/>
    <g class="ecrit"><path d="M45.4 26 L49 35.4" stroke="url(#bh-membre)" stroke-width="3.2" stroke-linecap="round"/><circle cx="49" cy="35.4" r="1.9" fill="#d81d36"/><path d="M49.6 35.6 L53.4 31" stroke="#2f5fbf" stroke-width="1.2" stroke-linecap="round"/></g>
    <g transform="translate(40 15) scale(.72) translate(-24 -15)"><g class="tete-bh">${tete(look)}</g></g>
    <path d="M8 36 H72 V39 H8 Z" fill="#a8754a"/><path d="M8 36 H72" stroke="#c9945f" stroke-width="1"/><rect x="11" y="39" width="58" height="14" fill="#8a5a36"/><path d="M40 39 V53" stroke="#6e4426" stroke-width="1"/><circle cx="34" cy="46" r=".9" fill="#e2c08a"/><circle cx="46" cy="46" r=".9" fill="#e2c08a"/>
    <path d="M43 35.6 L58 34.6 L59 36 L44 37 Z" fill="#fbfaf6"/><path d="M46 35.6 h9 M46.4 36.4 h7" stroke="#b9b4ad" stroke-width=".35"/>
    <rect x="18" y="31" width="6" height="5" rx="1" fill="#3b8ff0"/><rect x="19" y="27.6" width="6" height="3.4" rx="1" fill="#f2a330"/>
    <path d="M64 36 V24 L60 20" stroke="#4a4540" stroke-width="1.2" fill="none"/><path d="M56 21 L62 17 L64 22 Z" fill="#2f9e44"/><path class="lumiere" d="M58 22 L54 36 L66 36 Z" fill="#fff3bf" opacity=".45"/>
  </svg></div>`;
}

/** Bibliothèque : tout petit à côté d'une cheminée, il lit un livre aussi grand que ceux des étagères. */
function lectureCheminee(look) {
  return `<div class="fig-bh repos scene-cheminee"><svg class="bh" viewBox="0 0 116 70" width="116" height="70" aria-hidden="true">${DEFS}
    <ellipse cx="62" cy="66" rx="50" ry="3.4" fill="url(#bh-ombre)"/>
    <path d="M2 66 V18 H46 V66 H38 V36 Q24 26 10 36 V66 Z" fill="#8a8178"/>${[[2, 18], [14, 18], [26, 18], [38, 18], [2, 30], [38, 30], [2, 44], [38, 44], [2, 56], [38, 56]].map(([x, y]) => `<rect x="${x}" y="${y}" width="${x === 38 ? 8 : 12}" height="${y === 18 ? 12 : 12}" fill="none" stroke="#6e665e" stroke-width=".6"/>`).join('')}
    <rect x="0" y="14" width="48" height="5" rx="1" fill="#5c3d2e"/>
    <path d="M10 66 V36 Q24 26 38 36 V66 Z" fill="#2a1e18"/>
    <path d="M14 64 h20" stroke="#5a3a14" stroke-width="2.4"/><path d="M16 62 l16 -2 M16 60 l16 2" stroke="#7a4f24" stroke-width="1.8"/>
    <path class="flamme-feu" d="M24 60 q-7 -9 0 -19 q7 9 0 19 Z" fill="#f2a330"/><path class="flamme-feu f2" d="M19 61 q-4 -6 0 -12 q4 6 0 12 Z" fill="#ff8a3a"/><path class="flamme-feu f3" d="M29 61 q-4 -6 0 -12 q4 6 0 12 Z" fill="#ff8a3a"/><path class="flamme-feu" d="M24 60 q-3.6 -5 0 -10 q3.6 5 0 10 Z" fill="#ffe680"/>
    <g class="tete-lit">
      <g transform="translate(72 60)"><path d="M-3.4 0 Q-9 1 -10 4 Q-7.6 6.6 1.6 6" stroke="#9c0c20" stroke-width="4.2" fill="none" stroke-linecap="round"/><path d="M3.4 0 Q9 1 10 4 Q7.6 6.6 -1.6 6" stroke="url(#bh-membre)" stroke-width="4.2" fill="none" stroke-linecap="round"/>
      <rect x="-7" y="-12.5" width="14" height="14" rx="6" fill="url(#bh-corps)"/>
      <g transform="translate(0 -19) scale(.75) translate(-24 -15)"><g class="tete-bh">${tete(look)}</g></g></g>
    </g>
    <g class="gros-livre">
      <path d="M58 41 L86 39 L87 67 L59 68 Z" fill="#6b2f1a"/><path d="M86 39 L89 41 L89.6 66.4 L87 67 Z" fill="#f3ead6"/>
      <path d="M58 41 L86 39" stroke="#8a4426" stroke-width="1.4"/>
      <path d="M61 46 L83.6 44.6 M61.3 62 L84 61" stroke="#d4a64a" stroke-width="1.4"/>
      <rect x="64" y="50" width="16" height="7" rx="1" fill="none" stroke="#d4a64a" stroke-width=".8" transform="rotate(-2.5 72 53.5)"/>
      <path d="M66.4 53.4 h11" stroke="#d4a64a" stroke-width=".7"/>
    </g>
    <circle cx="58.6" cy="42.4" r="2" fill="#930b1f"/><circle cx="85.6" cy="40.6" r="2" fill="#d81d36"/>
  </svg></div>`;
}

// ——— Couleurs (gratuites) : du bonhomme et des cheveux ———
export const COULEURS = {
  rouge: null, peau1: 'peau1', peau2: 'peau2', peau3: 'peau3', peau4: 'peau4', peau5: 'peau5',
  rose: 335, violet: 268, bleu: 212, turquoise: 182, vert: 130, jaune: 48, orange: 26, gris: 'gris', blanc: 'blanc', or: 'or',
};
// Couleurs de cheveux plus douces (base, moyen, reflet)
export const COULEURS_CHEVEUX = { brun: ['#6b4628', '#8a603a', '#a87c52'], noir: ['#3a3532', '#55504b', '#726b65'], blond: ['#dcb25a', '#ecca7e', '#f7e2a8'], roux: ['#c46a36', '#dc8550', '#eca578'], chatain: ['#8f6844', '#aa8460', '#c6a27e'], gris: ['#aaa59e', '#c5c0b9', '#e0dbd3'], rose: ['#e07aa2', '#ee9dbd', '#f7c6da'], bleu: ['#5a90e0', '#82aef0', '#b0cdf8'] };

function hexHsl(h) {
  const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return [s, l];
}
function hslHex(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
}
/** Recolore le bonhomme (ses rouges seulement) dans la teinte choisie. */
export function teinter(html, couleur) {
  const t = COULEURS[couleur];
  if (!t) return html;
  return html.replace(new RegExp(`#(${ROUGES.join('|')})`, 'gi'), (_, h) => {
    const [s, l] = hexHsl(h.toLowerCase());
    const peau = { peau1: [28, 0.62, 0.62], peau2: [30, 0.5, 0.52], peau3: [27, 0.45, 0.42], peau4: [22, 0.42, 0.31], peau5: [18, 0.36, 0.2] }[t];
    if (peau) return `#${hslHex(peau[0], Math.min(1, peau[1] * (0.6 + s * 0.4)), Math.min(0.94, peau[2] + l * 0.42))}`;
    if (t === 'gris') return `#${hslHex(30, 0.06, 0.38 + l * 0.5)}`;
    if (t === 'blanc') return `#${hslHex(40, 0.12, 0.66 + l * 0.32)}`;
    if (t === 'or') return `#${hslHex(44, Math.min(1, s * 0.85), Math.min(0.92, l * 0.9 + 0.2))}`;
    return `#${hslHex(t, s * 0.68, Math.min(0.93, 0.3 + l * 0.62))}`;
  });
}
const CHEV_BASE = ['#4a2a12', '#6b3d1c', '#8a5428'];
export function coiffer(html, couleur) {
  const c = COULEURS_CHEVEUX[couleur];
  if (!c) return coiffer(html, 'brun');
  return CHEV_BASE.reduce((h, base, i) => h.split(base).join(c[i]), html);
}
/** Applique les couleurs choisies à un rendu. */
export const habiller = (html, look) => {
  const h = coiffer(teinter(html, look?.couleur), look?.couleurCheveux);
  return look?.effet ? h.replace(/<svg class="bh /g, `<svg class="bh ${look.effet} `) : h;
};

/** Couleur du tracé sur la carte, assortie à la couleur du bonhomme. Par défaut : rouge (toi) ou bleu (les autres). */
const TRACE = { peau1: '#d39a6e', peau2: '#c0844f', peau3: '#a06a3c', peau4: '#764828', peau5: '#4f2f18', rose: '#dd4f92', violet: '#8650dc', bleu: '#356fdc', turquoise: '#1798b0', vert: '#2f9e44', jaune: '#d9a400', orange: '#e2701f', gris: '#76716a', blanc: '#a8a298', or: '#c99400' };
export const couleurTrace = (look, autre = false) => TRACE[look?.couleur] || (autre ? '#3b6fd8' : '#e0213a');

/**
 * Images fixes du personnage pour la vidéo récap (SVG autonomes, ton look et tes couleurs) :
 * 8 positions de marche, debout, et les véhicules. Chaque image : { svg, l, h, ax, ay } (ancre = point posé sur le tracé).
 */
export function imagesVideo(look) {
  const dernierSvg = (html) => { const i = html.lastIndexOf('<svg'); return html.slice(i, html.indexOf('</svg>', i) + 6); };
  const autonome = (svg, style = '') => {
    const s = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"').replace(/aria-hidden="true"/, '');
    const l = +(/width="([\d.]+)"/.exec(s)?.[1] || 48), h = +(/height="([\d.]+)"/.exec(s)?.[1] || 58);
    return { svg: style ? s.replace(/(<svg[^>]*>)/, `$1<style>${style}</style>`) : s, l, h };
  };
  const avecAncre = (img, m) => ({ ...img, ax: (m.ancre[0] / m.taille[0]) * img.l, ay: (m.ancre[1] / m.taille[1]) * img.h });
  const base = '.jambe,.bras,.corps-bh{transform-box:view-box}.jg{transform-origin:21px 38px}.jd{transform-origin:27px 38px}.bg{transform-origin:17px 27px}.bd{transform-origin:30.5px 27px}.corps-bh{transform-origin:24px 48px}';
  const mMarche = marqueur(look, { mode: 'pied', bouge: true });
  const marche = Array.from({ length: 8 }, (_, i) => {
    const ph = (i / 8) * 2 * Math.PI, aa = 28 * Math.sin(ph), y = -0.9 - 0.9 * Math.cos(2 * ph), r = 2 * Math.sin(2 * ph);
    return avecAncre(autonome(dernierSvg(habiller(bonhomme(look, 'marche'), look)), `${base}.jg,.bd{transform:rotate(${aa.toFixed(1)}deg)}.jd,.bg{transform:rotate(${(-aa).toFixed(1)}deg)}.corps-bh{transform:translateY(${y.toFixed(2)}px) rotate(${r.toFixed(1)}deg)}`), mMarche);
  });
  const vehicule = (mode) => { const m = marqueur(look, { mode, bouge: true }); return avecAncre(autonome(dernierSvg(m.html)), m); };
  return {
    marche,
    arret: avecAncre(autonome(dernierSvg(habiller(bonhomme(look, 'accueil'), look)), base), mMarche),
    train: vehicule('train'), avion: vehicule('avion'), bateau: vehicule('mer'),
  };
}
