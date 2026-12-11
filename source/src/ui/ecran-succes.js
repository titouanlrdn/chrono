import { esc } from '../defauts.js';
import { segmentsParJour } from '../temps.js';
import { calculerSucces, aRecuperer, recuperer } from '../succes.js';
import { ITEMS } from '../boutique.js';
import { dessinEmote, EMOTES } from './emotes.js';
import { figure, habiller, renommerIds } from './apparence.js';

const PIECE = '<svg class="piece" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#f2b705"/><circle cx="10" cy="10" r="6.6" fill="none" stroke="#a86b00" stroke-width="1.2"/><path d="M8 6.5 h4 M8 13.5 h4 M10 6.5 v7" stroke="#a86b00" stroke-width="1.4" stroke-linecap="round"/></svg>';
const U = { message: '', ouvert: null, filtre: 'tous' };

let memo = { cle: '', val: null };
/** Succès calculés (mis en cache une minute). */
export function succesDe(ctx) {
  const cle = `${ctx.blocs.length}|${ctx.blocs.at(-1)?.fin || 0}|${ctx.enCours?.id || ''}|${Math.floor(ctx.maintenant / 60e3)}|${ctx.matieres.length}`;
  if (memo.cle !== cle) memo = { cle, val: calculerSucces({ segments: segmentsParJour(ctx.blocs, ctx.enCours, ctx.maintenant), matieres: ctx.matieres }) };
  return memo.val;
}
export const nbARecuperer = (ctx) => aRecuperer(succesDe(ctx), ctx.boutique).length;

const fmt = (x, unite) => (unite === 'h' ? (x >= 10 ? Math.floor(x) : Math.floor(x * 10) / 10).toLocaleString('fr-FR') + ' h' : unite === 'j' ? `${Math.floor(x)} j` : '');

function recompenseHtml(r, look) {
  if (r.type === 'pieces') return `<span class="rec-s pieces">${PIECE} +${r.n}</span>`;
  if (r.type === 'emote') return `<span class="rec-s emote" title="Emote : ${esc(EMOTES[r.id] || r.id)}">${dessinEmote(r.id)}<span>Emote ${esc(EMOTES[r.id] || '')}</span></span>`;
  const it = ITEMS[r.id];
  const l = { couleur: look.couleur, couleurCheveux: look.couleurCheveux, [it.emplacement]: it.id };
  return `<span class="rec-s ultra"><span class="vg-s perso avance">${renommerIds(habiller(figure(l), l), 'su' + r.id.replace(/\W/g, ''))}</span><span>${esc(it.nom)}<br><b>Ultra-rare</b></span></span>`;
}

export function rendreSucces(zone, ctx) {
  const tous = succesDe(ctx);
  const b = ctx.boutique || { achats: [], porte: {} };
  const recus = b.recus || {};
  const dispo = aRecuperer(tous, b);
  const nbOk = tous.filter((s) => s.debloque).length;
  const familles = [...new Set(tous.map((s) => s.famille))];
  const voir = (s) => U.filtre === 'tous' || (U.filtre === 'dispo' ? s.debloque && !recus[s.id] : U.filtre === 'encours' ? !s.debloque : !!recus[s.id]);
  const look = b.porte || {};

  zone.innerHTML = `<div class="succes">
    <div class="cf entete-s">
      <div class="cf-l">Succès</div>
      <div class="cf-v">${nbOk} <span class="h">/ ${tous.length}</span></div>
      <div class="barre-s"><i style="width:${(100 * nbOk / Math.max(1, tous.length)).toFixed(1)}%"></i></div>
      <div class="cf-s">${dispo.length ? `${dispo.length} récompense${dispo.length > 1 ? 's' : ''} à récupérer` : 'Des pièces, des emotes pour la discussion et des objets ultra-rares introuvables en boutique.'}</div>
      ${dispo.length > 1 ? '<button data-s="tout" class="gros-b achat" style="margin-top:10px">Tout récupérer</button>' : ''}
    </div>
    ${U.message ? `<p class="msg-s" role="status">${U.message}</p>` : ''}
    <div class="seg filtres-s">${[['tous', 'Tous'], ['dispo', 'À récupérer'], ['encours', 'En cours'], ['recus', 'Récupérés']].map(([k, t]) => `<button data-filtre="${k}" class="${U.filtre === k ? 'actif' : ''}">${t}</button>`).join('')}</div>
    ${familles.map((f) => {
      const liste = tous.filter((s) => s.famille === f && voir(s));
      if (!liste.length) return '';
      return `<div class="sous">${esc(f)}</div><div class="grille-s">${liste.map((s) => {
        const recu = !!recus[s.id];
        const pct = Math.min(100, (100 * s.actuel) / s.cible);
        const etat = recu ? 'recu' : s.debloque ? 'dispo' : 'verrou';
        return `<div class="carte-s ${etat} ${s.recompense.type === 'objet' ? 'rare-s' : ''}">
          <div class="haut-s"><b>${esc(s.titre)}</b>${recu ? '<span class="pastille-s">Récupéré</span>' : ''}</div>
          <div class="desc-s">${esc(s.description)}</div>
          ${s.debloque ? '' : `<div class="barre-s"><i style="width:${pct.toFixed(1)}%"></i></div><div class="prog-s">${s.unite ? `${fmt(s.actuel, s.unite)} / ${fmt(s.cible, s.unite)}` : 'Pas encore'}</div>`}
          <div class="bas-s">${recompenseHtml(s.recompense, look)}${etat === 'dispo' ? `<button data-recup="${esc(s.id)}" class="achat">Récupérer</button>` : ''}</div>
        </div>`;
      }).join('')}</div>`;
    }).join('') || '<p class="h">Rien ici pour l\'instant.</p>'}
  </div>`;

  const ecrire = (nb) => ctx.appliquer([{ op: 'set', cle: 'boutique', valeur: nb }]);
  const annonce = (s) => (s.recompense.type === 'pieces' ? `+${s.recompense.n} pièces pour « ${esc(s.titre)} »`
    : s.recompense.type === 'emote' ? `Nouvelle emote pour la discussion : ${esc(EMOTES[s.recompense.id])}`
      : `Objet ultra-rare débloqué : ${esc(ITEMS[s.recompense.id].nom)}. Va le porter dans la boutique.`);
  zone.querySelectorAll('[data-recup]').forEach((el) => el.onclick = () => {
    const r = recuperer(b, tous, el.dataset.recup);
    if (r.erreur) U.message = esc(r.erreur);
    else { ecrire(r.boutique); U.message = annonce(tous.find((s) => s.id === el.dataset.recup)); }
    ctx.rafraichir();
  });
  zone.querySelector('[data-s="tout"]')?.addEventListener('click', () => {
    let nb = b, pieces = 0, autres = [];
    for (const s of dispo) {
      const r = recuperer(nb, tous, s.id);
      if (r.boutique) { nb = r.boutique; if (s.recompense.type === 'pieces') pieces += s.recompense.n; else autres.push(s.recompense.type === 'emote' ? `l'emote ${EMOTES[s.recompense.id]}` : ITEMS[s.recompense.id].nom); }
    }
    ecrire(nb);
    U.message = esc([pieces ? `+${pieces} pièces` : '', ...autres].filter(Boolean).join(', ')) + ' : tout est récupéré.';
    ctx.rafraichir();
  });
  zone.querySelectorAll('[data-filtre]').forEach((el) => el.onclick = () => { U.filtre = el.dataset.filtre; U.message = ''; ctx.rafraichir(); });
}
