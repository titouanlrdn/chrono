// Emotes animées de la discussion : petits dessins SVG animés en CSS (classes em-*).
// Dans un message, une emote s'écrit :id: (ex. :poulet:).

const S = (id, corps) => `<svg class="emote em-${id}" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">${corps.replace(/\s*\n\s*/g, ' ')}</svg>`;

const DESSINS = {
  pouce: `<g class="em-rebond"><rect x="12" y="22" width="20" height="18" rx="5" fill="#f3c08a"/><rect x="18" y="8" width="8" height="18" rx="4" fill="#f3c08a"/>
    <path d="M14 27 h16 M14 32 h16 M14 36.5 h15" stroke="#d99a5e" stroke-width="1.4" stroke-linecap="round"/><rect x="31" y="23" width="6" height="16" rx="2" fill="#3b8ff0"/></g>`,
  coeur: `<path class="em-bat" d="M24 41 C10 31 5 23 8 15.5 C11 8.5 20 8 24 15 C28 8 37 8.5 40 15.5 C43 23 38 31 24 41 Z" fill="#ef3b5b"/><ellipse cx="15.5" cy="17" rx="3" ry="2" fill="#fff" opacity=".55"/>`,
  salut: `<g class="em-agite"><rect x="15" y="20" width="19" height="19" rx="7" fill="#f3c08a"/>${[16, 21, 26, 31].map((x, k) => `<rect x="${x - 2}" y="${9 + Math.abs(k - 1.5) * 2}" width="4.4" height="16" rx="2.2" fill="#f3c08a"/>`).join('')}
    <rect x="6" y="22" width="12" height="4.6" rx="2.3" transform="rotate(-35 12 24)" fill="#f3c08a"/></g><path class="em-trait" d="M38 10 q3 3 0 6 M41 7 q5 6 0 12" stroke="#b9b4ad" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
  poulet: `<ellipse cx="24" cy="43.5" rx="15" ry="2" fill="#000" opacity=".15"/>
    <g class="em-graines"><circle cx="9" cy="42" r="1.1" fill="#c9a24a"/><circle cx="12.5" cy="43" r="1" fill="#c9a24a"/><circle cx="7" cy="43.6" r=".9" fill="#c9a24a"/></g>
    <path d="M24 36 v6 M29 36 v6 M24 42 l-2 1.4 M24 42 l2 1.4 M29 42 l-2 1.4 M29 42 l2 1.4" stroke="#f2a330" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M37 22 Q45 18 42 11 Q40 17 36 19 Z" fill="#f4efe4"/>
    <ellipse cx="28" cy="28" rx="12" ry="9.5" fill="#fbf8f1"/><path d="M22 27 Q28 23 34 28 Q29 31 22 27 Z" fill="#ece5d6"/>
    <g class="em-picore"><path d="M18 25 Q15 19 15 16" stroke="#fbf8f1" stroke-width="7" stroke-linecap="round" fill="none"/>
      <circle cx="15" cy="14" r="5.4" fill="#fbf8f1"/><path d="M12.4 9.6 l1 -3 l1.6 2.2 l1.2 -2.8 l1 3" fill="#ef3b3b"/>
      <path d="M10 14 l-4.6 1.4 l4.4 1.6 Z" fill="#f2a330"/><path d="M11 17.4 q.2 2.6 1.6 2.6" stroke="#ef3b3b" stroke-width="1.8" fill="none" stroke-linecap="round"/><circle cx="14" cy="13" r=".95" fill="#1c1917"/></g>`,
  cafe: `<g class="em-vapeur">${[17, 23, 29].map((x, k) => `<path style="animation-delay:${k * 0.45}s" d="M${x} 16 q-3 -4 0 -7 q3 -3 0 -7" stroke="#b9b4ad" stroke-width="2" fill="none" stroke-linecap="round"/>`).join('')}</g>
    <path d="M10 18 h26 v12 a10 10 0 0 1 -10 10 h-6 a10 10 0 0 1 -10 -10 Z" fill="#e8dccb"/><path d="M36 21 h3 a5 5 0 0 1 0 10 h-3" stroke="#e8dccb" stroke-width="3" fill="none"/>
    <ellipse cx="23" cy="18.4" rx="12.6" ry="2.4" fill="#6b4628"/><path d="M14 30 q9 4 18 0" stroke="#c9b79c" stroke-width="1.4" fill="none"/>`,
  trophee: `<path d="M14 9 h20 v9 a10 10 0 0 1 -20 0 Z" fill="#f2c94c"/><path d="M14 12 h-5 q0 9 7 10 M34 12 h5 q0 9 -7 10" stroke="#e0a91f" stroke-width="2.6" fill="none"/>
    <rect x="21.5" y="27" width="5" height="7" fill="#e0a91f"/><rect x="15" y="34" width="18" height="6" rx="1.6" fill="#8a5a20"/><rect x="18" y="35.6" width="12" height="2.6" rx="1" fill="#f2c94c"/>
    <path class="em-reflet" d="M18 10 l3 0 l-3 12 l-2 -2 Z" fill="#fff" opacity=".6"/>
    <g class="em-scintille"><path d="M38 5 l1 3 l3 1 l-3 1 l-1 3 l-1 -3 l-3 -1 l3 -1 Z" fill="#fff6cf"/><path style="animation-delay:.6s" d="M8 26 l.8 2.2 l2.2 .8 l-2.2 .8 l-.8 2.2 l-.8 -2.2 l-2.2 -.8 l2.2 -.8 Z" fill="#fff6cf"/></g>`,
  feu: `<path class="em-flamme f1" d="M24 44 C12 44 9 34 13 26 C15 30 18 30 18 27 C17 19 22 12 27 6 C27 14 35 18 36 28 C37 36 33 44 24 44 Z" fill="#f0562b"/>
    <path class="em-flamme f2" d="M24 44 C17 44 15 38 17.5 33 C19 35 21 35 21 32 C21 27 24 23 27 19 C28 25 32 28 32 34 C32 40 29 44 24 44 Z" fill="#ffa53a"/>
    <path class="em-flamme f3" d="M24 44 C20.5 44 19.5 41 21 38 C22.6 39 23.6 37 24 34 C26 36.5 28 38.6 27.6 41 C27.3 43 26 44 24 44 Z" fill="#ffe680"/>`,
  cerveau: `<g class="em-tremble"><path d="M12 30 C6 28 6 20 11 18 C10 12 17 9 21 12 C23 8 31 8 32 13 C38 12 42 18 39 23 C43 27 39 34 34 33 C32 38 25 38 23 35 C19 38 13 36 12 30 Z" fill="#f4a3b8"/>
    <path d="M21 12 q-2 6 3 9 q4 3 1 8 M32 13 q-4 3 -1 7 M14 22 q5 0 6 4 M33 27 q-4 -1 -6 2" stroke="#d6738f" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>
    <g class="em-vapeur">${[15, 24, 33].map((x, k) => `<circle style="animation-delay:${k * 0.35}s" cx="${x}" cy="8" r="3.4" fill="#ddd8cf"/>`).join('')}</g>`,
  fusee: `<g class="em-decolle"><path d="M24 4 C31 10 32 20 30 30 h-12 C16 20 17 10 24 4 Z" fill="#eef0f4"/><circle cx="24" cy="17" r="3.6" fill="#3b8ff0" stroke="#9aa3b2" stroke-width="1.2"/>
    <path d="M18 24 l-6 8 l6 -1 Z M30 24 l6 8 l-6 -1 Z" fill="#ef3b3b"/><path d="M24 4 C27 6 29 8 30 11 h-12 C19 8 21 6 24 4 Z" fill="#ef3b3b"/>
    <path class="em-flamme f1" d="M19.5 30 Q24 44 28.5 30 Z" fill="#ffa53a"/><path class="em-flamme f3" d="M21.5 30 Q24 38 26.5 30 Z" fill="#ffe680"/></g>`,
  dodo: `<path d="M30 10 A14 14 0 1 0 38 34 A11 11 0 1 1 30 10 Z" fill="#f2d36b"/><circle cx="27" cy="27" r="1.4" fill="#d6b54a"/><circle cx="21" cy="21" r="1" fill="#d6b54a"/>
    <g class="em-zzz">${[[30, 18, 6], [36, 12, 8], [42, 5, 10]].map(([x, y, t], k) => `<text style="animation-delay:${k * 0.5}s" x="${x}" y="${y}" font-size="${t}" font-weight="800" font-family="system-ui,sans-serif" fill="#8a6cf0">z</text>`).join('')}</g>`,
  danse: `<g class="em-danse"><circle cx="24" cy="12" r="6.5" fill="#e0213a"/><circle cx="21.8" cy="11" r="1" fill="#fff"/><circle cx="26.2" cy="11" r="1" fill="#fff"/><path d="M21.5 14 q2.5 2 5 0" stroke="#fff" stroke-width="1" fill="none" stroke-linecap="round"/>
    <rect x="18" y="19" width="12" height="13" rx="5" fill="#c4142d"/>
    <path class="em-bras b1" d="M19 22 L11 15" stroke="#e0213a" stroke-width="3.4" stroke-linecap="round"/><path class="em-bras b2" d="M29 22 L37 15" stroke="#e0213a" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M21 31 L18 41 M27 31 L30 41" stroke="#c4142d" stroke-width="3.6" stroke-linecap="round"/></g>
    <g class="em-scintille"><text x="4" y="12" font-size="9" fill="#8a6cf0" font-family="system-ui,sans-serif">&#9834;</text><text style="animation-delay:.5s" x="38" y="30" font-size="8" fill="#3b8ff0" font-family="system-ui,sans-serif">&#9835;</text></g>`,
  arcenciel: `<g class="em-arcs">${['#ff5e57', '#ffa53a', '#ffd84a', '#5fc35a', '#3b8ff0', '#8a6cf0'].map((c, k) => `<path style="animation-delay:${k * 0.12}s" d="M${6 + k * 2.4} 36 A${18 - k * 2.4} ${18 - k * 2.4} 0 0 1 ${42 - k * 2.4} 36" stroke="${c}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`).join('')}</g>
    <g fill="#fff" stroke="#e2ded6" stroke-width=".8"><circle cx="7" cy="37" r="4"/><circle cx="11" cy="38" r="3.4"/><circle cx="41" cy="37" r="4"/><circle cx="37" cy="38" r="3.4"/></g>`,
  soleil: `<path d="M4 38 h40" stroke="#8ab06a" stroke-width="3" stroke-linecap="round"/><g class="em-leve"><g class="em-rayons">${Array.from({ length: 8 }, (_, k) => `<rect x="23" y="7" width="2.4" height="6" rx="1.2" fill="#ffb21a" transform="rotate(${k * 45} 24.2 24)"/>`).join('')}</g>
    <circle cx="24.2" cy="24" r="8" fill="#ffd23a"/><circle cx="21.6" cy="23" r=".9" fill="#7a4d00"/><circle cx="26.8" cy="23" r=".9" fill="#7a4d00"/><path d="M21.4 26.2 q2.8 2.2 5.6 0" stroke="#7a4d00" stroke-width="1" fill="none" stroke-linecap="round"/></g>`,
  chouette: `<path d="M8 41 h32" stroke="#6b4628" stroke-width="3" stroke-linecap="round"/><ellipse cx="24" cy="27" rx="12" ry="14" fill="#8a6a4a"/><ellipse cx="24" cy="31" rx="7.5" ry="9" fill="#d9c3a0"/>
    <path d="M13 15 l2 -6 l5 5 M35 15 l-2 -6 l-5 5" fill="#8a6a4a"/><circle cx="19" cy="20" r="5" fill="#fff"/><circle cx="29" cy="20" r="5" fill="#fff"/>
    <g class="em-cligne"><circle cx="19" cy="20" r="2.6" fill="#1c1917"/><circle cx="29" cy="20" r="2.6" fill="#1c1917"/></g><path d="M22.6 24 l1.4 3 l1.4 -3 Z" fill="#f2a330"/>
    <path d="M21 41 v-2 M27 41 v-2" stroke="#f2a330" stroke-width="1.6"/>`,
  escargot: `<path d="M2 40 h44" stroke="#8ab06a" stroke-width="2" stroke-linecap="round"/><g class="em-glisse"><path d="M6 39 h26 q4 0 5 -4 l2 -8" stroke="#a8c86a" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M38 27 l-1 -7 M41 27 l2 -6" stroke="#a8c86a" stroke-width="1.6" stroke-linecap="round"/><circle cx="37" cy="19.6" r="1.5" fill="#1c1917"/><circle cx="43" cy="20.6" r="1.5" fill="#1c1917"/>
    <circle cx="20" cy="27" r="11" fill="#c98a3c"/><path d="M20 27 m-6 0 a6 6 0 1 1 6 6 a3.6 3.6 0 1 1 -3 -5" stroke="#8a5420" stroke-width="2" fill="none"/></g>`,
};

export const EMOTES = {
  pouce: 'Pouce', coeur: 'Cœur', salut: 'Salut', poulet: 'Picore picore', cafe: 'Café', trophee: 'Champion', feu: 'En feu',
  cerveau: 'Surchauffe', fusee: 'Décollage', dodo: 'Dodo', danse: 'Petite danse', arcenciel: 'Arc-en-ciel', soleil: 'Lève-tôt',
  chouette: 'Chouette', escargot: 'Tranquille',
};

export const dessinEmote = (id) => (DESSINS[id] ? S(id, DESSINS[id]) : '');

/** Le texte d'un message (déjà échappé) avec ses :emotes: dessinées. Un message fait d'une seule emote l'affiche en grand. */
export function texteAvecEmotes(texteEchappe) {
  const seul = texteEchappe.trim().match(/^:([a-z]+):$/);
  if (seul && DESSINS[seul[1]]) return `<span class="emote-grande" title="${EMOTES[seul[1]]}">${dessinEmote(seul[1])}</span>`;
  return texteEchappe.replace(/:([a-z]+):/g, (m, id) => (DESSINS[id] ? `<span class="emote-petite" title="${EMOTES[id]}">${dessinEmote(id)}</span>` : m));
}
