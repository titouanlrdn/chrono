import { esc } from '../defauts.js';
import { segmentsParJour } from '../temps.js';
import { minutesTravaillees } from '../voyage.js';
import { CATALOGUE, FAMILLES, NIVEAUX, ITEMS, piecesVoyage, solde, possede, acheter, porter, retirer, choisirCouleur } from '../boutique.js';
import { SOURCE_OBJET } from '../succes.js';
import { marqueur, figure, pose, habiller, COULEURS, COULEURS_CHEVEUX } from './apparence.js';

const PASTILLES = { rouge: '#e0213a', peau1: '#f6d2b4', peau2: '#e8bb92', peau3: '#c99468', peau4: '#9a6a44', peau5: '#6a4428', rose: '#ef8fb7', violet: '#b48ef0', bleu: '#86aef0', turquoise: '#7fd8e6', vert: '#8edc96', jaune: '#f3dc7e', orange: '#f4ad7c', gris: '#b9b4ad', blanc: '#f4f0e8', or: '#f2c94c' };
const NOMS_C = { peau1: 'Peau claire', peau2: 'Peau beige', peau3: 'Peau mate', peau4: 'Peau brune', peau5: 'Peau foncée' };
const B = { essai: null, apercu: 'pied', confirme: null, message: '' };

const PIECE = '<svg class="piece" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#f2b705"/><circle cx="10" cy="10" r="6.6" fill="none" stroke="#a86b00" stroke-width="1.2"/><path d="M8 6.5 h4 M8 13.5 h4 M10 6.5 v7" stroke="#a86b00" stroke-width="1.4" stroke-linecap="round"/></svg>';
const nombre = (n) => Math.round(n).toLocaleString('fr-FR');

export const pieces = (ctx) => {
  const total = minutesTravaillees(segmentsParJour(ctx.blocs, ctx.enCours, ctx.maintenant));
  const p = piecesVoyage(ctx.voyages, total);
  return { ...p, solde: solde(ctx.boutique, p.gagnees) };
};

/** Aperçu d'un objet seul (sur un bonhomme qui porte juste ça, avec des yeux pour les traits du visage). */
function vignette(item, couleurs = {}) {
  const look = { ...couleurs, [item.emplacement]: item.id };
  if (item.famille === 'corps' && item.emplacement !== 'yeux') look.yeux = 'yeux';
  const mode = { train: 'train', traineeTrain: 'train', avion: 'avion', traineeAvion: 'avion', bateau: 'mer' }[item.famille];
  if (mode) { const m = marqueur(look, { mode }); return `<div class="vg-mode perso ${m.cls} ${/trainee/.test(item.famille) ? 'avance decale' : ''}" style="width:${m.taille[0]}px;height:${m.taille[1]}px">${m.html}</div>`; }
  if (item.famille === 'pose') return `<div class="vg-pose">${habiller(pose(look, item.id), look)}</div>`;
  return `<div class="vg-fig perso ${item.famille === 'traineePied' ? 'avance' : ''}">${habiller(figure(look), look)}</div>`;
}

export function rendreBoutique(zone, ctx) {
  const p = pieces(ctx);
  const b = ctx.boutique || { achats: [], porte: {} };
  const look = { ...(b.porte || {}) };
  const essai = B.essai && ITEMS[B.essai];
  if (essai) look[essai.emplacement] = essai.id;
  const modeApercu = essai ? ({ train: 'train', traineeTrain: 'train', avion: 'avion', traineeAvion: 'avion', bateau: 'mer', pose: 'repos' }[essai.famille] || B.apercu) : B.apercu;
  const m = modeApercu === 'repos'
    ? marqueur(look, { mode: 'pied', bouge: false })
    : marqueur(look, { mode: modeApercu, bouge: true });

  const action = essai ? (() => {
    const a = possede(b, essai.id), porte = b.porte?.[essai.emplacement] === essai.id;
    if (a) return `<button data-b="${porte ? 'retirer' : 'porter'}" class="gros-b">${porte ? 'Retirer' : 'Porter'}</button>`;
    if (essai.niveau === 'ultra') return `<button data-a="onglet" data-id="succes" class="gros-b">À gagner : ${esc(SOURCE_OBJET[essai.id] || 'un succès')}</button>`;
    const assez = p.solde >= essai.prix;
    if (B.confirme === essai.id) return `<button data-b="acheter" class="gros-b achat">Confirmer l'achat · ${PIECE} ${nombre(essai.prix)}</button>`;
    return `<button data-b="pre-acheter" class="gros-b ${assez ? 'achat' : ''}" ${assez ? '' : 'aria-disabled="true"'}>${assez ? `Acheter · ${PIECE} ${nombre(essai.prix)}` : `Il manque ${nombre(essai.prix - p.solde)} pièces`}</button>`;
  })() : '';

  zone.innerHTML = `<div class="boutique">
    <div class="cf solde-b">
      <div class="cf-l">Tes pièces</div>
      <div class="cf-v">${PIECE} ${nombre(p.solde)}</div>
      <div class="cf-s">${p.enAttente ? `+ ${nombre(p.enAttente)} pièces à toucher en arrivant à ta destination` : 'Choisis une destination dans Voyage pour gagner des pièces'} · 10 pièces par heure de travail</div>
    </div>
    <div class="scene-b">
      <div class="sol-b ${modeApercu}"></div>
      <div class="vitrine-b perso ${m.cls} ${modeApercu === 'repos' ? '' : 'avance'}" style="width:${m.taille[0]}px;height:${m.taille[1]}px">${m.html}</div>
      ${essai ? `<div class="essai-b"><b>${esc(essai.nom)}</b><span class="niv-b ${essai.niveau}">${NIVEAUX[essai.niveau]}</span></div>` : ''}
      <div class="modes-b">${[['pied', 'À pied'], ['repos', 'Au repos'], ['train', 'Train'], ['avion', 'Avion'], ['mer', 'Bateau']].map(([k, t]) => `<button data-mode="${k}" class="${modeApercu === k ? 'actif' : ''}">${t}</button>`).join('')}</div>
    </div>
    ${essai ? `<div class="action-b">${action}<button data-b="fermer" class="petit">Annuler l'essai</button></div>` : ''}
    ${B.message ? `<p class="h" role="status">${esc(B.message)}</p>` : ''}
    <div class="couleurs-b">
      <div class="sous" style="margin-top:4px">Couleur du bonhomme <span class="h">· gratuit, avec des teintes de peau</span></div>
      <div class="pastilles-b">${Object.keys(COULEURS).map((k) => `<button class="pastille-b ${(b.porte?.couleur || 'rouge') === k ? 'choisi' : ''}" data-couleur="${k}" aria-label="${NOMS_C[k] || k}" title="${NOMS_C[k] || k}" style="background:${PASTILLES[k]}"></button>`).join('')}</div>
      <div class="sous">Couleur des cheveux <span class="h">· gratuit</span></div>
      <div class="pastilles-b">${Object.entries(COULEURS_CHEVEUX).map(([k, c]) => `<button class="pastille-b ${(b.porte?.couleurCheveux || 'brun') === k ? 'choisi' : ''}" data-cheveux="${k}" aria-label="${k}" title="${k}" style="background:${c[1]}"></button>`).join('')}</div>
    </div>
    ${FAMILLES.map(([f, titre]) => {
      const items = CATALOGUE.filter((x) => x.famille === f);
      return `<div class="sous">${titre}</div><div class="grille-b">${items.map((it) => {
        const a = possede(b, it.id), porte = b.porte?.[it.emplacement] === it.id;
        return `<button class="carte-b ${it.niveau} ${B.essai === it.id ? 'choisi' : ''}" data-item="${it.id}">
          ${vignette(it, { couleur: b.porte?.couleur, couleurCheveux: b.porte?.couleurCheveux })}
          <span class="nom-b">${esc(it.nom)}</span>
          <span class="niv-b ${it.niveau}">${NIVEAUX[it.niveau]}</span>
          <span class="prix-b">${porte ? 'Porté' : a ? 'Possédé' : it.niveau === 'ultra' ? `Succès : ${esc(SOURCE_OBJET[it.id] || '?')}` : `${PIECE} ${nombre(it.prix)}`}</span>
        </button>`;
      }).join('')}</div>`;
    }).join('')}
  </div>`;

  const ecrire = (nb) => ctx.appliquer([{ op: 'set', cle: 'boutique', valeur: nb }]);
  zone.querySelectorAll('[data-item]').forEach((el) => el.onclick = () => {
    B.essai = B.essai === el.dataset.item ? null : el.dataset.item; B.confirme = null; B.message = '';
    ctx.rafraichir();
    if (B.essai) zone.querySelector('.scene-b')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  zone.querySelectorAll('[data-couleur]').forEach((el) => el.onclick = () => { ecrire(choisirCouleur(b, 'couleur', el.dataset.couleur === 'rouge' ? null : el.dataset.couleur)); });
  zone.querySelectorAll('[data-cheveux]').forEach((el) => el.onclick = () => { ecrire(choisirCouleur(b, 'couleurCheveux', el.dataset.cheveux === 'brun' ? null : el.dataset.cheveux)); });
  zone.querySelectorAll('[data-mode]').forEach((el) => el.onclick = () => { B.apercu = el.dataset.mode; B.essai = null; ctx.rafraichir(); });
  zone.querySelectorAll('[data-b]').forEach((el) => el.onclick = () => {
    const act = el.dataset.b;
    if (act === 'fermer') { B.essai = null; B.confirme = null; }
    else if (act === 'pre-acheter') { if (p.solde >= essai.prix) B.confirme = essai.id; else B.message = `Il te manque ${nombre(essai.prix - p.solde)} pièces : environ ${Math.ceil((essai.prix - p.solde) / 10)} h de travail.`; }
    else if (act === 'acheter') {
      const r = acheter(b, essai.id, p.gagnees);
      if (r.erreur) B.message = r.erreur; else { ecrire(r.boutique); B.message = `${essai.nom} : acheté et porté.`; B.essai = null; }
      B.confirme = null;
    } else if (act === 'porter') { ecrire(porter(b, essai.id)); B.essai = null; }
    else if (act === 'retirer') { ecrire(retirer(b, essai.id)); B.essai = null; }
    ctx.rafraichir();
  });
}
