import { createClient } from '@supabase/supabase-js';
import { creerAdmin, fileAGarder, ADMIN_UID } from '../admin.js';
import { creerStore, nouvelId } from '../store.js';
import { creerDbSupabase } from '../supabase-db.js';
import { SUPABASE_URL, SUPABASE_CLE } from '../config.js';
import { jourMetier, ajouterJours, formatDuree } from '../temps.js';
import { lancer, pause, changerMatiere, besoinGardeFou, corrigerArret } from '../chrono.js';
import { REGLAGES_DEFAUT, esc } from '../defauts.js';
import { rendreChrono, majChrono } from './ecran-chrono.js';
import { majCombat, contenuCombat, brancherCombat } from './ecran-combat.js';
import { ouvrirSons, sonsJouent, suivreTravail, reglerSons, preparerAudio } from './sons.js';
reglerSons((e) => { e.joue = false; });
import { rendreStats } from './ecran-stats.js';
import { rendreBiblio } from './ecran-biblio.js';
import { rendreBoutique } from './ecran-boutique.js';
import { figure, renommerIds, mascotteOnglet, habiller } from './apparence.js';
import { rendreVoyage, majVoyage, majAutres, majTours, infosPartage } from './ecran-voyage.js';
import { creerPartage } from '../partage.js';
import { rendreReglages } from './reglages.js';
import { rendreSucces, nbARecuperer } from './ecran-succes.js';
import { rendreDiscussion, majDiscussion, demarrerChat, nbNonLus, majBlocage } from './ecran-discussion.js';
import { creerChat, creerChatDemo } from '../chat.js';
import { annoncerResultats } from './resultats.js';
import { dialogueBloc, dialogueGardeFou, dialogueOuvert, dialoguePerdu } from './dialogues.js';
import { rendreMinuteur, majMinuteur } from './ecran-minuteur.js';
import { lancerPerdu, arreterPerdu } from '../perdu.js';
import { blocsProgramme, positionProgramme, lancerProgramme, pauseProgramme, reprendreProgramme, terminerProgramme } from '../programme.js';

const racine = document.getElementById('racine');
const S = {
  donnees: { blocs: [], etat: { enCours: null }, reglages: null },
  recu: false, onglet: 'chrono', jourVu: null, store: null, gardeFouVu: new Set(), defautsEcrits: false, ui: {},
};

const ACTIVITES = ['bibliotheque', 'voyage', 'combat', 'succes'];
const lireOnglet = () => { const h = location.hash.slice(1); return ['chrono', 'minuteur', 'stats', 'bibliotheque', 'voyage', 'combat', 'succes', 'discussion', 'boutique', 'reglages'].includes(h) ? h : 'chrono'; };

function ctx() {
  const maintenant = Date.now();
  const reglages = S.donnees.reglages || REGLAGES_DEFAUT;
  const parId = new Map(reglages.matieres.map((m) => [m.id, m]));
  const aujourdHui = jourMetier(maintenant);
  return {
    maintenant, aujourdHui, jourVu: S.jourVu || aujourdHui, reglages,
    matieres: reglages.matieres, enCours: S.donnees.etat.enCours, perdus: S.donnees.perdus || [], perduEnCours: S.donnees.etat.perdu || null, programme: S.donnees.etat.programme || null,
    blocs: S.donnees.etat.programme ? [...S.donnees.blocs, ...blocsProgramme(S.donnees.etat.programme, maintenant).map((b) => ({ ...b, virtuel: true }))] : S.donnees.blocs,
    nom: (id) => parId.get(id)?.nom || 'Matière supprimée',
    couleur: (id) => parId.get(id)?.couleur || '#888780',
    duree: (ms) => formatDuree(ms / 60e3),
    voyages: S.donnees.voyages || null, boutique: S.donnees.boutique || { achats: [], porte: {} }, confirme: !!S.donnees.confirme, partage: S.partage || null, partageErreur: S.partageErreur || '',
    nouvelId, appliquer: (w) => S.store.appliquer(w), ui: S.ui, rafraichir: rendre, deconnecter: () => S.deconnecter?.(), admin: S.admin || null,
  };
}

/** Si le compteur de temps perdu tourne, l'arrête avant l'action de travail. */
const sansPerdu = (fn) => (e, t) => {
  if (!e.perdu) return fn(e, t);
  const a = arreterPerdu(e, t), b = fn(a.etat, t);
  return { etat: b.etat, ecritures: [...a.ecritures.filter((w) => w.cle !== 'etat'), ...(b.ecritures.some((w) => w.cle === 'etat') ? b.ecritures : [...b.ecritures, { op: 'set', cle: 'etat', valeur: b.etat }])] };
};

function agir(fn) {
  const cond = { enCoursId: S.donnees.etat.enCours?.id ?? null };
  const { ecritures } = fn(S.donnees.etat, Date.now());
  if (ecritures.length) S.store.appliquer(ecritures, cond);
}

function lancerProg(etapes) { agir(sansPerdu((e, t) => lancerProgramme(e, etapes, t, nouvelId()))); }

function finirProgrammeSiTermine() {
  const p = S.donnees.etat.programme;
  if (!p || S.programmeFini === p.id) return;
  if (positionProgramme(p, Date.now()).termine) { S.programmeFini = p.id; S.store.appliquer(terminerProgramme(S.donnees.etat, Date.now()).ecritures); }
}

const svg = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONES = {
  soleil: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  casque: svg('<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>'),
  lune: svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
  bulle: svg('<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H10l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/><path d="M8 10h8M8 13h5"/>'),
  reglages: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
};
const sombre = () => document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
function majCouleurBarre() {
  const c = S.onglet === 'bibliotheque' ? '#3a2313' : sombre() ? '#14120f' : '#f6f3ec';
  document.querySelectorAll('meta[name=theme-color]').forEach((m) => { m.content = c; });
}
function basculerTheme() {
  const t = sombre() ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('chrono.theme', t); } catch {}
  rendre();
}

// La mascotte arrive en marchant sur l'écran d'ouverture, avec ses cosmétiques, puis fait signe.
function mascotte() {
  const bloc = document.querySelector('#ouverture .ouv-bloc');
  if (!bloc) return;
  let look = {};
  try { look = JSON.parse(localStorage.getItem('chrono.look') || '{}'); } catch {}
  let m = bloc.querySelector('.ouv-mascotte');
  if (!m) { m = document.createElement('div'); m.className = 'ouv-mascotte'; bloc.prepend(m); }
  m.innerHTML = renommerIds(`<div class="perso avance mascotte-marche">${habiller(figure(look, 'marche'), look)}</div>`, 'bm');
  setTimeout(() => { m.innerHTML = renommerIds(`<div class="perso">${habiller(figure(look, 'accueil'), look)}</div>`, 'bm'); }, 1450);
}
mascotte();

// petits mots discrets sur l'écran d'ouverture, chacun seulement sur un compte
const MOTS_OUVERTURE = {
  [ADMIN_UID]: 'gros bisous mon loup',
  // une nouvelle à chaque ouverture
  '18654643-6037-4631-864e-dee298b7dc8b': [
    'ça te fait rire enculé', 'retourne bosser, feignasse', 'tu comptes ouvrir un livre aujourd\'hui ?', 'même ta mascotte travaille plus que toi',
    'grosse tocarde', 'alors, on se réveille enfin ?', 'ton territoire fond comme neige au soleil', 'espèce de limace', 'c\'est ça ta journée ? sérieux ?',
    'la bibliothèque t\'a oubliée', 'abrutie, le chrono tourne pas tout seul', 'tu vas encore perdre, nulle', 'bouge-toi, grosse flemmarde',
    'quelle loseuse', 'ça te fait toujours rire ?', 'cerveau en mode avion', 'même une huître bosse plus', 'regarde la carte et pleure',
    'tête de pioche', 'tu dormais encore, la marmotte ?',
  ],
};
// petit mot discret sur l'écran d'ouverture, seulement sur le compte concerné (identifiant gardé de la dernière connexion)
let motPour = null;
function motOuverture(nouveau = false) {
  const o = document.getElementById('ouverture');
  let uid = null;
  try {
    uid = localStorage.getItem('chrono.uid');
    // sinon, le compte de la session enregistrée (connu dès le tout premier lancement)
    if (!uid) uid = JSON.parse(localStorage.getItem('sb-cidjrcscmnuuijsqdiyp-auth-token') || 'null')?.user?.id || null;
  } catch { /* stockage indisponible */ }
  if (!nouveau && motPour === uid && o?.querySelector('.ouv-mot')) return; // déjà affiché : on ne change pas en cours de lecture
  motPour = uid;
  let texte = MOTS_OUVERTURE[uid];
  if (Array.isArray(texte)) {
    // jamais deux fois de suite la même
    let der = -1;
    try { der = +localStorage.getItem('chrono.motDer'); } catch { /* stockage indisponible */ }
    let i = Math.floor(Math.random() * texte.length);
    if (texte.length > 1 && i === der) i = (i + 1 + Math.floor(Math.random() * (texte.length - 1))) % texte.length;
    try { localStorage.setItem('chrono.motDer', String(i)); } catch { /* stockage indisponible */ }
    texte = texte[i];
  }
  o?.querySelector('.ouv-mot')?.remove();
  if (texte && o) { o.insertAdjacentHTML('afterbegin', `<div class="ouv-mot${uid === ADMIN_UID ? '' : ' ouv-mot-gros'}"></div>`); o.querySelector('.ouv-mot').textContent = texte; }
}
motOuverture();

function fermerOuverture() {
  const o = document.getElementById('ouverture');
  if (!o || o.classList.contains('fin')) return;
  o.classList.add('fin');
  setTimeout(() => o.classList.add('cache'), 600);
}
// le temps de lire la citation : plus elle est longue, plus l'écran reste
const dureeOuverture = (base) => Math.min(6500, base + Math.max(0, ((document.getElementById('ouv-phrase')?.textContent || '').length - 70) * 30));
const DEBUT = Date.now();
let cacheDepuis = null;
document.addEventListener('visibilitychange', () => {
  const o = document.getElementById('ouverture');
  if (document.hidden) { cacheDepuis = Date.now(); return; }
  if (o && cacheDepuis && Date.now() - cacheDepuis > 10 * 60e3) {
    try { window.__nouvellePhrase?.(); } catch { /* écran personnalisé */ }
    motOuverture(true);
    mascotte();
    o.classList.remove('fin', 'cache');
    setTimeout(fermerOuverture, dureeOuverture(2400));
  }
});
setTimeout(fermerOuverture, dureeOuverture(2600));

function mascotteHtml(c) {
  if (['voyage', 'boutique', 'combat', 'discussion', 'succes'].includes(S.onglet)) return '';
  const pz = c.programme?.pauses?.at(-1);
  const travaille = !!c.enCours || (!!c.programme && !(pz && pz.a == null));
  const html = mascotteOnglet(c.boutique?.porte || {}, S.onglet, travaille);
  return renommerIds(`<div class="mascotte-ong ${S.onglet}" aria-hidden="true"><div class="perso ${travaille && !['stats', 'bibliotheque'].includes(S.onglet) ? 'avance' : ''}">${html}</div></div>`, 'bo');
}

function rendre() {
  if (!S.recu) return;
  finirProgrammeSiTermine();
  const c = ctx();
  const large = S.onglet !== 'reglages';
  const reseau = !S.store.enLigne && S.store.enAttente ? `<p class="etat-reseau">Hors ligne · ${S.store.enAttente} modification${S.store.enAttente > 1 ? 's' : ''} en attente</p>` : '';
  document.body.classList.toggle('fond-biblio', S.onglet === 'bibliotheque');
  majCouleurBarre();
  const nbSucces = nbARecuperer(c);
  racine.innerHTML = `<div class="app ${large ? 'large' : ''} ${S.onglet === 'bibliotheque' ? 'page-biblio' : ''} page-${S.onglet}">
      <div class="top" style="justify-content:flex-end;margin-bottom:0;gap:2px">${mascotteHtml(c)}<button class="icone ${sonsJouent() ? 'sons-actifs' : ''}" data-a="sons" aria-label="Ambiance sonore" title="Ambiance sonore">${ICONES.casque}</button><button class="icone" data-a="theme" aria-label="${sombre() ? 'Passer en mode clair' : 'Passer en mode sombre'}" title="${sombre() ? 'Mode clair' : 'Mode sombre'}">${sombre() ? ICONES.soleil : ICONES.lune}</button><button class="icone avec-point" data-a="discussion" aria-label="Discussion${nbNonLus() ? ` (${nbNonLus()} non lus)` : ''}" title="Discussion">${ICONES.bulle}${nbNonLus() ? `<span class="point-n">${Math.min(99, nbNonLus())}</span>` : ''}</button><button class="icone" data-a="reglages" aria-label="Réglages" title="Réglages">${ICONES.reglages}</button></div>
      ${reseau}${ACTIVITES.includes(S.onglet) ? `<div class="sous-onglets">${[['bibliotheque', 'Bibliothèque'], ['voyage', 'Voyage'], ['combat', 'Combat'], ['succes', 'Succès']].map(([id, t]) => `<button data-a="onglet" data-id="${id}" class="${S.onglet === id ? 'actif' : ''} ${id === 'succes' && nbSucces ? 'avec-point' : ''}">${t}${id === 'succes' && nbSucces ? '<span class="point-p"></span>' : ''}</button>`).join('')}</div>` : ''}<div id="ecran"></div></div>
    <nav class="onglets">
      ${[['chrono', 'Chrono'], ['minuteur', 'Minuteur'], ['stats', 'Stats'], ['activite', 'Activité'], ['boutique', 'Boutique']].map(([id, t]) => `<button data-a="onglet" data-id="${id}" class="${S.onglet === id || (id === 'activite' && ACTIVITES.includes(S.onglet)) ? 'actif' : ''} ${id === 'activite' && nbSucces ? 'avec-point' : ''}">${t}${id === 'activite' && nbSucces ? '<span class="point-p"></span>' : ''}</button>`).join('')}
    </nav>`;
  const ecran = racine.querySelector('#ecran');
  if (S.onglet === 'chrono') rendreChrono(ecran, c);
  else if (S.onglet === 'stats') rendreStats(ecran, c);
  else if (S.onglet === 'bibliotheque') rendreBiblio(ecran, c);
  else if (S.onglet === 'minuteur') rendreMinuteur(ecran, c, lancerProg);
  else if (S.onglet === 'voyage') rendreVoyage(ecran, c);
  else if (S.onglet === 'combat') { ecran.innerHTML = `<div class="stats">${contenuCombat(c)}</div>`; brancherCombat(ecran, c); }
  else if (S.onglet === 'boutique') rendreBoutique(ecran, c);
  else if (S.onglet === 'succes') rendreSucces(ecran, c);
  else if (S.onglet === 'discussion') rendreDiscussion(ecran, c);
  else rendreReglages(ecran, c);
  verifierGardeFou(c);
}

function verifierGardeFou(c) {
  const e = c.enCours;
  if (!e || S.gardeFouVu.has(e.id) || dialogueOuvert()) return;
  if (!besoinGardeFou(S.donnees.etat, c.maintenant, c.reglages.seuilGardeFouMin || 180)) return;
  S.gardeFouVu.add(e.id);
  dialogueGardeFou(c, e, {
    onArret: (t) => { if (S.donnees.etat.enCours?.id === e.id) agir((etat) => corrigerArret(etat, t)); },
    onContinuer: () => {},
  });
}

racine.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-a]');
  if (!b) return;
  preparerAudio();
  const a = b.dataset.a, id = b.dataset.id;
  const c = ctx();
  if (a === 'onglet') {
    if (id === 'activite') { let d = 'voyage'; try { d = localStorage.getItem('chrono.activite') || 'voyage'; } catch { /* stockage indisponible */ } location.hash = ACTIVITES.includes(d) ? d : 'voyage'; return; }
    if (ACTIVITES.includes(id)) { try { localStorage.setItem('chrono.activite', id); } catch { /* stockage indisponible */ } }
    location.hash = id; return;
  }
  if (a === 'theme') { basculerTheme(); return; }
  if (a === 'sons') { ouvrirSons(() => rendre()); return; }
  if (a === 'discussion') { location.hash = S.onglet === 'discussion' ? 'chrono' : 'discussion'; return; }
  if (a === 'reglages') { location.hash = S.onglet === 'reglages' ? 'chrono' : 'reglages'; return; }
  if (a === 'pause') agir((e, t) => pause(e, t));
  else if (a === 'matiere') agir(sansPerdu((e, t) => changerMatiere(e, id, t, nouvelId())));
  else if (a === 'perdu-lancer') agir((e, t) => lancerPerdu(e, t, nouvelId()));
  else if (a === 'perdu-arreter') agir((e, t) => arreterPerdu(e, t));
  else if (a === 'perdu-ajouter') dialoguePerdu(c, null, c.jourVu);
  else if (a === 'perdu-modifier') { const p = c.perdus.find((x) => x.id === id); if (p) dialoguePerdu(c, p); }
  else if (a === 'jour') { const j = ajouterJours(c.jourVu, +b.dataset.d); S.jourVu = j >= c.aujourdHui ? null : j; rendre(); }
  else if (a === 'aujourdhui') { S.jourVu = null; rendre(); }
  else if (a === 'ajouter') dialogueBloc(c, null, c.jourVu);
  else if (a === 'prog-pause') agir((e, t) => pauseProgramme(e, t));
  else if (a === 'prog-reprendre') agir(sansPerdu((e, t) => reprendreProgramme(e, t)));
  else if (a === 'prog-arreter') {
    if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = 'Confirmer l\'arrêt'; setTimeout(() => { if (b.isConnected) { b.dataset.ok = ''; b.textContent = 'Arrêter'; } }, 4000); return; }
    S.programmeFini = S.donnees.etat.programme?.id;
    agir((e, t) => terminerProgramme(e, t));
  }
  else if (a === 'modifier') { const bl = c.blocs.find((x) => x.id === id); if (bl) dialogueBloc(c, bl); }
});

addEventListener('hashchange', () => { S.onglet = lireOnglet(); window.scrollTo(0, 0); rendre(); });

let dernierTic = 0;
// Partage du voyage : on publie sa position (ou on la retire si on ne veut pas être vu).
let dernierPartage = { cle: '', t: 0, retire: false, encours: false };
async function synchroPartage() {
  if (!S.partage || !S.recu || !S.donnees.confirme || dernierPartage.encours) return;
  const r = S.donnees.reglages || {};
  dernierPartage.encours = true;
  try {
    if (r.voyagePublic === false) {
      if (!dernierPartage.retire) { await S.partage.retirer(); dernierPartage = { cle: '', t: 0, retire: true }; }
    } else {
      const infos = infosPartage(ctx());
      if (infos) {
        const cle = JSON.stringify([infos.nom, infos.trajet, infos.pos.map((x) => x.toFixed(3)), Math.round(infos.km24), infos.chemin?.reste?.length, infos.travaille, infos.look, Math.floor((infos.stats?.total || 0) / 10), infos.stats?.j, Math.floor(infos.stats?.km?.total || 0), infos.stats?.matiere?.nom || '', JSON.stringify(infos.stats?.foyers || null)]);
        const force = Date.now() - dernierPartage.t > 30 * 60e3;
        if (cle !== dernierPartage.cle || force) {
          // le trajet complet n'est renvoyé que s'il a changé (ou toutes les 30 min)
          const sigT = infos.trajetActif ? `${infos.trajetActif.id}:${infos.trajetActif.etapes.length}:${infos.trajetActif.debutMin}` : '';
          const envoi = sigT === dernierPartage.sigT && !force ? { ...infos, trajetActif: undefined } : infos;
          await S.partage.publier(envoi);
          dernierPartage = { cle, t: Date.now(), retire: false, sigT };
        }
      }
    }
    S.partageErreur = '';
  } catch (e) { S.partageErreur = 'Partage indisponible pour l\'instant.'; }
  dernierPartage.encours = false;
}
let dernierEnvoi = 0;

let dernierTours = 0, dernierSons = 0, dernierCombat = 0;
function tic(t) {
  if (t - dernierCombat > 90 && S.recu && S.onglet === 'combat') { dernierCombat = t; const z = racine.querySelector('#ecran'); if (z) majCombat(z, ctx()); }
  if (t - dernierSons > 1000 && S.recu) { dernierSons = t; const e = S.donnees.etat, pz = e.programme?.pauses?.at(-1); if (suivreTravail(!!e.enCours || (!!e.programme && !(pz && pz.a == null)))) rendre(); }
  if (t - dernierTours > 40 && S.recu && S.onglet === 'voyage' && (S.donnees.etat.enCours || S.donnees.etat.programme)) { dernierTours = t; const z = racine.querySelector('#ecran'); if (z) majTours(z, ctx()); }
  if (t - dernierTic > 1000) {
    dernierTic = t;
    if (S.recu && S.donnees.etat.programme) finirProgrammeSiTermine();
    if (S.recu && S.donnees.etat.programme && S.onglet === 'minuteur') { const z = racine.querySelector('#ecran'); if (z && !majMinuteur(z, ctx())) rendre(); }
    if (S.recu && (S.donnees.etat.enCours || S.donnees.etat.programme || S.donnees.etat.perdu) && S.onglet === 'chrono') { const z = racine.querySelector('#ecran'); if (z && !majChrono(z, ctx())) rendre(); verifierGardeFou(ctx()); }
    else if (S.recu && S.onglet === 'chrono' && jourMetier(Date.now()) !== S.dernierJour) rendre();
    if (S.recu && S.onglet === 'voyage' && (S.donnees.etat.enCours || S.donnees.etat.programme) && !dialogueOuvert()) { const z = racine.querySelector('#ecran'); if (z && !majVoyage(z, ctx())) rendre(); }
    if (S.recu && S.onglet === 'voyage') majAutres();
    S.dernierJour = jourMetier(Date.now());
    if (Date.now() - dernierEnvoi > 60e3) { dernierEnvoi = Date.now(); synchroPartage(); }
  }
  requestAnimationFrame(tic);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) rendre(); });

function message(texte) { racine.innerHTML = `<p class="message">${esc(texte)}</p>`; }

function demoDb() {
  const cle = 'chrono.demo';
  let docs = {};
  try { docs = JSON.parse(localStorage.getItem(cle) || '{}'); } catch {}
  const ecouteurs = [];
  const notifier = () => { try { localStorage.setItem(cle, JSON.stringify(docs)); } catch {} const snap = Object.entries(docs).map(([id, v]) => ({ id, data: () => v })); ecouteurs.forEach((f) => f({ docs: snap.map((d) => ({ ...d, exists: true })) })); };
  return { collection: () => ({ doc: (k) => ({ get: async () => ({ id: k, exists: k in docs, data: () => docs[k] }), set: async (v) => { docs[k] = v; notifier(); }, delete: async () => { delete docs[k]; notifier(); } }), onSnapshot: (f) => { ecouteurs.push(f); setTimeout(notifier, 0); return () => {}; } }) };
}

function ecranConnexion(client, auConnecte) {
  racine.innerHTML = `<div class="connexion">
    <div class="logo-co">Chrono</div>
    <p class="h">Ton temps de travail, matière par matière, sur tous tes appareils.</p>
    <form id="f-co" class="feuille-co">
      <label class="champ">E-mail<input id="co-mail" type="email" autocomplete="email" inputmode="email" required></label>
      <label class="champ">Mot de passe<input id="co-mdp" type="password" autocomplete="current-password" minlength="6" required></label>
      <p class="erreur" id="co-err" role="alert">${(() => { try { return localStorage.getItem('chrono.expulse') ? 'Tu as été déconnecté. Reconnecte-toi : tout ton historique est conservé.' : ''; } catch { return ''; } })()}</p>
      <button class="gros" type="submit" id="co-ok">Se connecter</button>
      <button type="button" id="co-crea">Créer mon compte</button>
    </form></div>`;
  const $ = (id) => racine.querySelector('#' + id);
  const err = $('co-err');
  const traduire = (m = '') => /invalid login/i.test(m) ? 'E-mail ou mot de passe incorrect.'
    : /already registered|already exists/i.test(m) ? 'Un compte existe déjà avec cet e-mail : connecte-toi.'
    : /at least 6/i.test(m) ? 'Le mot de passe doit faire au moins 6 caractères.'
    : /fetch|network/i.test(m) ? 'Pas de connexion internet.' : (m || 'Une erreur est survenue.');
  const agirAuth = async (creation) => {
    const email = $('co-mail').value.trim(), password = $('co-mdp').value;
    if (!email || password.length < 6) { err.textContent = 'Indique ton e-mail et un mot de passe d\'au moins 6 caractères.'; return; }
    err.textContent = '';
    $('co-ok').disabled = $('co-crea').disabled = true;
    const { data, error } = creation ? await client.auth.signUp({ email, password }) : await client.auth.signInWithPassword({ email, password });
    $('co-ok').disabled = $('co-crea').disabled = false;
    if (error) { err.textContent = traduire(error.message); return; }
    if (!data.session) { err.textContent = 'Compte créé, mais la confirmation par e-mail est encore activée dans Supabase.'; return; }
    auConnecte(data.session.user.id);
  };
  $('f-co').addEventListener('submit', (e) => { e.preventDefault(); agirAuth(false); });
  $('co-crea').onclick = () => agirAuth(true);
}

/** Une fois par jour : qui a gagné hier (et la semaine ou le mois qui viennent de finir). */
function resultatsDuMatin() {
  if (!S.recu) return;
  const lire = () => (S.partage ? S.partage.lire() : Promise.resolve(window.__combatEssai || []));
  annoncerResultats(ctx(), lire, () => { S.ui.combatPeriode = 'hier'; try { localStorage.setItem('chrono.activite', 'combat'); } catch { /* stockage indisponible */ } location.hash = 'combat'; }).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(resultatsDuMatin, 1500); });

function avertirChat() {
  if (!S.recu) return;
  const z = racine.querySelector('#ecran');
  if (S.onglet === 'discussion' && z && majDiscussion(z, ctx())) {
    const b = racine.querySelector('[data-a="discussion"]');
    if (b) b.querySelector('.point-n')?.remove();
    return;
  }
  if (!dialogueOuvert() && S.onglet !== 'reglages' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') rendre();
}

function lancerAvec(db, uid) {
  let stockage;
  try { stockage = window.localStorage; stockage.getItem('x'); } catch { const m = {}; stockage = { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; }
  S.store = creerStore({ db, uid, stockage });
  message('Chargement…');
  const minuteur = setTimeout(() => { if (!S.recu) message('Chargement trop long. Vérifie ta connexion puis recharge la page.'); }, 10000);
  S.store.surErreur = () => { clearTimeout(minuteur); if (!S.recu) message('Impossible de charger tes données. Vérifie ta connexion puis rouvre l\'appli.'); };
  S.store.ecouter((d) => {
    clearTimeout(minuteur);
    S.donnees = d;
    const premier = !S.recu;
    S.recu = true;
    if (premier) { setTimeout(majBlocage, 0); setTimeout(resultatsDuMatin, 3500); }
    if (d.confirme && !d.reglages && !S.defautsEcrits) { S.defautsEcrits = true; S.store.appliquer([{ op: 'set', cle: 'reglages', valeur: REGLAGES_DEFAUT }]); }
    rendre();
    try { if (d.boutique) localStorage.setItem('chrono.look', JSON.stringify(d.boutique.porte || {})); } catch {}
    if (d.confirme && !S.premierPartage) { S.premierPartage = true; setTimeout(synchroPartage, 1500); }
    else if (d.confirme) { clearTimeout(S.minuteurPartage); S.minuteurPartage = setTimeout(synchroPartage, 1200); }
  });
  requestAnimationFrame(tic);
}

async function demarrer() {
  S.onglet = lireOnglet();
  if (location.protocol === 'file:' || new URLSearchParams(location.search).has('demo')) { lancerAvec(demoDb(), 'demo'); demarrerChat(creerChatDemo(), avertirChat, () => (S.recu ? ctx() : null)); return; }
  const client = createClient(SUPABASE_URL, SUPABASE_CLE, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
  S.deconnecter = async () => {
    await client.auth.signOut();
    try { ['chrono.file', 'chrono.cache', 'chrono.uid'].forEach((k) => localStorage.removeItem(k)); } catch {}
    location.hash = 'chrono';
    location.reload();
  };
  const { data } = await client.auth.getSession();
  // Déconnecté par l'admin : on garde les écritures pas encore envoyées
  // (elles repartiront à la reconnexion du même compte).
  let expulsionVue = false;
  const verifierExpulsion = async () => {
    if (expulsionVue) return;
    try {
      const { data: oui, error } = await client.rpc('est_expulse');
      if (error || oui !== true) return;
      expulsionVue = true;
      try { localStorage.setItem('chrono.fileDe', S.uid || ''); localStorage.removeItem('chrono.cache'); localStorage.removeItem('chrono.uid'); localStorage.setItem('chrono.expulse', '1'); } catch {}
      await client.auth.signOut({ scope: 'local' }).catch(() => {});
      location.hash = 'chrono';
      location.reload();
    } catch {}
  };
  const demarrerSession = (uid) => {
    try {
      if (!fileAGarder(localStorage.getItem('chrono.fileDe'), uid)) localStorage.removeItem('chrono.file');
      localStorage.removeItem('chrono.fileDe');
      localStorage.removeItem('chrono.expulse');
    } catch {}
    S.uid = uid;
    try { localStorage.setItem('chrono.uid', uid); } catch { /* stockage indisponible */ }
    motOuverture();
    S.admin = creerAdmin(client, uid);
    S.partage = creerPartage(client, uid);
    demarrerChat(creerChat(client, uid), avertirChat, () => (S.recu ? ctx() : null));
    lancerAvec(creerDbSupabase(client, uid, { stockage: window.localStorage }), uid);
    verifierExpulsion();
    setInterval(verifierExpulsion, 60e3);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) verifierExpulsion(); });
  };
  if (data?.session) demarrerSession(data.session.user.id);
  else ecranConnexion(client, demarrerSession);
}

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {});
demarrer();
