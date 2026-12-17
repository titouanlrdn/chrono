import L from 'leaflet';
import 'leaflet-polylineoffset';
import { esc } from '../defauts.js';
import { segmentsParJour, formatDuree } from '../temps.js';
import { travailRestantMin } from '../programme.js';
import { decoder, couper, etatTrajet, minutesTravaillees, trajetActif, debutProchainTrajet, etapeMarche, mettreANiveauObligatoire, minutesDepuis, bornesEtape, minutesAuPoint, densifier, tronquer, encoder, simplifier, kmParType, toursTerre, morceauxCarte, posCarte, distanceKm, VOYAGE_OBLIGATOIRE } from '../voyage.js';
import { compacterTrajet, etatAutre } from '../partage.js';
import { statsCombat } from '../stats.js';
import { friseDe, joursDe } from '../combat-histoire.js';
import { positionProgramme } from '../programme.js';
import { construireVoyageObligatoire, chercherLieux, lieuProche, poursuivre, itineraires, combinerItineraires, marcheParcours, avecParcours } from '../routage.js';

import { marqueur, bleuir, couleurTrace } from './apparence.js';
import { pieces } from './ecran-boutique.js';
import { cheminMinute } from '../recap.js';
import { decoderCode, formeCoeur } from '../code-itineraire.js';
import { PARCOURS_TOUT_PRETS } from '../parcours-tout-prets.js';
import { DEFIS, telechargerRues, construireParcoursRues, ruesFaites } from '../rues.js';
import { fabriquerVideo, videoPossible } from './video-recap.js';

const V = {
  carte: null, el: null, signature: null, route: null, fait: null, perso: null, etapes: [],
  cadre: false, suivre: false, autres: [], autresT: 0, autresCouche: null, calcul: false, erreur: '', lieux: new Map(), lieuDemande: null, resultats: null, recherche: '', liste: [],
};

const COULEUR_FAIT = { bateau: '#1f4fa8', avion: '#0c8599', train: '#e67700' };
const nomPerso = (ctx) => ctx.reglages.nomPersonnage || 'Le voyageur';
const segs = (ctx) => segmentsParJour(ctx.blocs, ctx.enCours, ctx.maintenant);
const minutesTotal = (ctx) => minutesTravaillees(segs(ctx));
const recentes = (ctx) => minutesDepuis(segs(ctx), ctx.maintenant - 24 * 3600e3, ctx.maintenant);
const libelleEtape = (e) => (e.type === 'train' ? `Train : ${e.de} → ${e.a}` : e.type === 'avion' ? `Avion : ${e.de} → ${e.a}` : e.type === 'bateau' ? `Bateau : ${e.a ? `${e.de} → ${e.a}` : e.de}` : e.type === 'sejour' ? `Séjour à ${e.de}` : `À pied : ${e.de} → ${e.a}`);
/** Au mètre près : « 325,412 km ». */
const kmM = (x) => `${(Math.floor(x * 1000) / 1000).toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} km`;
const km = (x) => `${Math.round(x).toLocaleString('fr-FR')} km`;
/** Km parcourus entre deux instants (en minutes de travail cumulées), tous trajets confondus. */
const kmEntre = (voyages, a, b) => (voyages?.trajets || []).reduce((x, tr) => x + etatTrajet(tr, b).kmFaits - etatTrajet(tr, a).kmFaits, 0);
const cleLieu = (p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;

function creerCarte() {
  V.el = document.createElement('div');
  V.el.className = 'carte-voyage';
  V.carte = L.map(V.el, { zoomControl: true, attributionControl: true, worldCopyJump: true }).setView([45.5, 4.5], 5);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(V.carte);
  V.carte.attributionControl.setPrefix(false);
  V.carte.on('dragstart', () => { V.suivre = false; });
  V.carte.on('zoomend', () => { if (V.ctx && V.t && V.et) placerPerso(V.t, V.et, V.ctx); if (V.autres.length) dessinerAutres(); });
}

function dessinerTrajet(t, trajets) {
  const sig = trajets.map((x) => x.id + ':' + x.etapes.map((e) => e.poly.length).join(',')).join('|');
  if (sig === V.signature) return;
  V.signature = sig;
  V.route?.remove();
  V.route = L.layerGroup().addTo(V.carte);
  V.etapes = t.etapes.map((e) => densifier(decoder(e.poly)));
  V.passes = trajets.slice(0, -1).map((x) => ({ t: x, etapes: x.etapes.map((e) => densifier(decoder(e.poly))) }));
  // points où l'on a changé de destination
  V.passes.forEach(({ etapes }) => { const p = etapes.at(-1)?.at(-1); if (p) L.circleMarker(posCarte(p), { radius: 4, color: '#1c1917', weight: 2, fillColor: '#fbf9f4', fillOpacity: 1 }).addTo(V.route); });
  t.etapes.forEach((e, i) => {
    L.polyline(morceauxCarte(V.etapes[i]), e.type === 'train'
      ? { color: '#e67700', weight: 3, opacity: 0.8, dashArray: '8 5', lineCap: 'butt' }
      : e.type === 'avion'
      ? { color: '#0c8599', weight: 2.5, opacity: 0.75, dashArray: '10 8', lineCap: 'round' }
      : e.type === 'bateau'
      ? { color: '#1f4fa8', weight: 3, opacity: 0.7, dashArray: '2 8', lineCap: 'round' }
      : { color: '#8a8278', weight: 3, opacity: 0.8, dashArray: '6 7' }).addTo(V.route);
  });
  const etapes = [t.etapes[0].de, ...t.etapes.map((e) => e.a)];
  const points = [V.etapes[0][0], ...V.etapes.map((p) => p.at(-1))];
  const vus = new Set();
  points.forEach((p, i) => {
    const k = cleLieu(p);
    if (vus.has(k)) return;
    // parcours très découpé (toutes les rues…) : seulement le départ, l'arrivée et les changements de transport
    if (t.etapes.length > 14 && i > 0 && i < points.length - 1 && t.etapes[i - 1].type === t.etapes[i].type) return;
    vus.add(k);
    L.circleMarker(posCarte(p), { radius: i === 0 || i === points.length - 1 ? 6 : 4.5, color: '#1c1917', weight: 2, fillColor: i === points.length - 1 ? '#3fa34d' : '#fbf9f4', fillOpacity: 1 })
      .bindTooltip(etapes[i]).addTo(V.route);
  });
  // zone large et invisible pour survoler ou toucher le chemin
  t.etapes.forEach((e, i) => {
    const zone = L.polyline(morceauxCarte(V.etapes[i]), { color: '#000', weight: 22, opacity: 0, lineCap: 'round' }).addTo(V.route);
    zone.bindTooltip('', { sticky: true, direction: 'top', offset: [0, -10], className: 'info-chemin' });
    zone.on('mousemove', (ev) => zone.setTooltipContent(texteAuPoint([ev.latlng.lat, ev.latlng.lng])));
    zone.on('click', (ev) => { L.popup({ offset: [0, -4], className: 'info-chemin' }).setLatLng(ev.latlng).setContent(texteAuPoint([ev.latlng.lat, ev.latlng.lng])).openOn(V.carte); });
  });
  V.cadre = false;
}

/** « À 12 h 30 de travail d'ici » pour un point du chemin. */
function texteAuPoint(p) {
  const { ctx, t, et } = V;
  if (!ctx || !t) return '';
  const r = minutesAuPoint(t, p);
  const e = t.etapes[r.etape];
  const diff = r.minutes - et.minFaites;
  const ou = `<span class="h">${esc(libelleEtape(e))}</span>`;
  if (diff <= 1) return `<b>Déjà passé</b><br>il y a ${formatDuree(-diff)} de travail<br>${ou}`;
  const dKm = etatTrajet(t, t.debutMin + r.minutes).kmFaits - et.kmFaits;
  const parJour = minutesDepuis(segs(ctx), ctx.maintenant - 7 * 86400e3, ctx.maintenant) / 7;
  let quand = '';
  if (parJour >= 10) {
    const d = new Date(ctx.maintenant + (diff / parJour) * 86400e3);
    quand = `<br><span class="h">À ton rythme des 7 derniers jours : vers le ${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</span>`;
  }
  return `<b>Dans ${formatDuree(diff)} de travail</b><br>${km(dKm)} d'ici${quand}<br>${ou}`;
}

function placerPerso(t, et, ctx) {
  const traces = V.etapes.map((pts, i) => (i < et.etape ? pts : i === et.etape ? couper(pts, et.fractionEtape * t.etapes[i].km)[0] : null)).filter(Boolean);
  V.fait?.remove();
  // en rouge : le chemin parcouru pendant les dernières 24 h
  const total = et.minFaites + t.debutMin, rec = recentes(ctx);
  const couches = [], dessus = [];
  const coul = couleurTrace(ctx.boutique?.porte);
  for (const { t: tr, etapes } of [...(V.passes || []), { t, etapes: V.etapes }]) {
    const eB = etatTrajet(tr, total), eA = etatTrajet(tr, total - rec);
    etapes.forEach((pts, i) => {
      const kA = bornesEtape(tr, i, eA), kB = bornesEtape(tr, i, eB);
      if (kB <= 0) return;
      // surlignage jaune : le chemin des dernières 24 h
      if (kB > kA) couches.push(L.polyline(morceauxCarte(couper(couper(pts, kB)[0], kA)[1]), { color: '#ffd43b', weight: 13, opacity: 0.6, interactive: false, lineCap: 'round' }));
      dessus.push(...traceMode(couper(pts, kB)[0], tr.etapes[i].type, coul));
    });
  }
  couches.push(...dessus);
  // en vert : où il sera à la fin du minuteur en cours
  const resteProg = ctx.programme ? travailRestantMin(ctx.programme, ctx.maintenant) : 0;
  V.minuteur?.remove(); V.minuteur = null;
  if (resteProg > 0 && !et.arrive) {
    const etF = etatTrajet(t, et.minFaites + t.debutMin + resteProg);
    const vert = [];
    V.etapes.forEach((pts, i) => {
      const kA = bornesEtape(t, i, et), kB = bornesEtape(t, i, etF);
      if (kB > kA) vert.push(L.polyline(morceauxCarte(couper(couper(pts, kB)[0], kA)[1]), { color: '#2f9e44', weight: 6, opacity: 0.9, interactive: false }));
    });
    vert.push(L.circleMarker(posCarte(etF.pos), { radius: 7, color: '#fff', weight: 2.5, fillColor: '#2f9e44', fillOpacity: 1 })
      .bindTooltip(`Fin du minuteur : +${km(etF.kmFaits - et.kmFaits)}`, { direction: 'top', offset: [0, -6] }));
    V.minuteur = L.layerGroup(vert).addTo(V.carte);
  }
  V.ctx = ctx; V.t = t; V.et = et;
  V.fait = L.layerGroup(couches).addTo(V.carte);
  const pz = ctx.programme?.pauses?.at(-1);
  const travaille = !!ctx.enCours || (!!ctx.programme && !(pz && pz.a == null));
  const bouge = travaille && !et.arrive && !et.immobile;
  // il regarde dans le sens de la marche (vers l'est par défaut)
  const pts = V.etapes[et.etape], cour = traces.at(-1) || pts;
  const devant = couper(pts, Math.min(t.etapes[et.etape].km, et.fractionEtape * t.etapes[et.etape].km + 2))[0].at(-1);
  const derriere = cour.at(-2) || cour[0];
  const gauche = (devant[1] - derriere[1]) < -1e-6;
  const look = ctx.boutique?.porte || {};
  const m = marqueur(look, { mode: et.enTrain ? 'train' : et.enVol ? 'avion' : et.enMer ? 'mer' : 'pied', bouge, arrive: et.arrive, immobile: et.immobile });
  const html = m.html;
  const icon = L.divIcon({ className: `perso ${m.cls} ${bouge ? 'avance' : ''} ${gauche ? 'gauche' : ''}`, html, iconSize: m.taille, iconAnchor: m.ancre });
  if (!V.perso) V.perso = L.marker(posCarte(et.pos), { icon, zIndexOffset: 1000, keyboard: false }).addTo(V.carte);
  else { V.perso.setLatLng(posCarte(et.pos)); if (V.perso._html !== html + bouge + gauche) V.perso.setIcon(icon); }
  V.perso._html = html + bouge + gauche;
  V.perso.bindTooltip(nomPerso(ctx));
  if (!V.cadre) { V.cadre = true; V.carte.fitBounds(L.latLngBounds(V.etapes.flat().map(posCarte)), { padding: [24, 24] }); }
  else if (V.suivre) V.carte.panTo(posCarte(et.pos), { animate: true });
}

function texteLieu(t, et) {
  const e = t.etapes[et.etape];
  if (et.arrive) return `Arrivé : ${t.arrivee?.nom || e.a}`;
  if (et.enMer) return `En mer, entre ${e.de} et ${e.a}`;
  if (et.enVol) return `En vol, entre ${e.de} et ${e.a}`;
  if (et.immobile) return `En séjour à ${e.de}`;
  if (et.minFaites === 0) return `Au départ : ${t.depart?.nom || e.de}`;
  const pres = et.enTrain ? 'En train, près de ' : 'Près de ', entre = et.enTrain ? 'En train, entre' : 'Entre';
  const k = cleLieu(et.pos);
  if (V.lieux.has(k)) return V.lieux.get(k) ? `${pres}${V.lieux.get(k)}` : `${entre} ${e.de} et ${e.a}`;
  if (V.lieuDemande !== k) {
    V.lieuDemande = k;
    lieuProche(et.pos).then((n) => { V.lieux.set(k, n); const z = document.querySelector('#v-lieu'); if (z && V.lieuDemande === k) z.textContent = n ? `${pres}${n}` : `${entre} ${e.de} et ${e.a}`; });
  }
  return `${entre} ${e.de} et ${e.a}`;
}

function barre(t, et) {
  return t.etapes.map((e, i) => {
    const f = i < et.etape ? 1 : i === et.etape ? et.fractionEtape : 0;
    return `<span class="vb ${e.type}" style="flex:${e.dureeMin}"><i style="width:${(f * 100).toFixed(2)}%"></i></span>`;
  }).join('');
}

function chiffres(t, et, ctx) {
  const r = recentes(ctx);
  const kmR = kmEntre(ctx.voyages, et.minFaites + t.debutMin - r, et.minFaites + t.debutMin);
  return {
    '#v-prog': (() => { const rp = ctx.programme ? travailRestantMin(ctx.programme, ctx.maintenant) : 0; if (!(rp > 0) || et.arrive) return ''; const f = etatTrajet(t, et.minFaites + t.debutMin + rp); return `À la fin du minuteur : +${km(f.kmFaits - et.kmFaits)} (${formatDuree(rp)} de travail)`; })(),
    ...(() => { const k = kmParType(ctx.voyages, et.minFaites + t.debutMin); return { '#v-tot': kmM(k.pied + k.bateau + k.avion + k.train), '#v-tot-pied': kmM(k.pied), '#v-tot-train': kmM(k.train), '#v-tot-mer': kmM(k.bateau), '#v-tot-air': kmM(k.avion) }; })(),
    '#v-24h': r > 0 ? `${km(kmR)} sur les dernières 24 h (${formatDuree(r)} de travail)` : 'Rien sur les dernières 24 h',
    '#v-lieu': texteLieu(t, et),
    '#v-pct': `${et.pct.toFixed(1).replace('.', ',')} %`,
    '#v-km': `${km(et.kmFaits)} sur ${km(et.kmTotal)}`,
    '#v-reste': et.arrive ? 'Trajet terminé' : `Encore ${formatDuree(et.minRestantes)} de travail`,
    '#v-rues': (() => { const r = ruesFaites(t, et.kmFaits); return r ? `Rues terminées : ${r.faites} sur ${r.total} (${Math.floor((r.faites / r.total) * 100)} %)` : ''; })(),
    '#v-etape': et.arrive ? 'Arrivé' : `Étape ${et.etape + 1}/${t.etapes.length} · ${libelleEtape(t.etapes[et.etape])}`,
  };
}

/** Mise à jour légère, chaque seconde pendant le travail. Renvoie false si un rendu complet est nécessaire. */
function texteTours(ctx) {
  const k = kmParType(ctx.voyages, minutesTotal(ctx));
  return toursTerre(k.pied + k.bateau + k.avion + k.train).toLocaleString('fr-FR', { minimumFractionDigits: 10, maximumFractionDigits: 10 });
}

/** Rafraîchi à chaque image : les dernières décimales défilent pendant qu'on travaille. */
export function majTours(zone, ctx) {
  const n = zone.querySelector('#v-tours');
  if (!n) return;
  const txt = texteTours(ctx);
  if (n.textContent !== txt) n.textContent = txt;
}

export function majVoyage(zone, ctx) {
  const t = trajetActif(ctx.voyages);
  if (!t || !V.carte || !zone.querySelector('#v-pct')) return false;
  const et = etatTrajet(t, minutesTotal(ctx));
  if (et.arrive !== (zone.dataset.arrive === '1')) return false;
  for (const [sel, txt] of Object.entries(chiffres(t, et, ctx))) { const n = zone.querySelector(sel); if (n && n.textContent !== txt) n.textContent = txt; }
  const lp = zone.querySelector('#v-prog-l'); if (lp) lp.hidden = !zone.querySelector('#v-prog').textContent;
  zone.querySelector('#v-barre').innerHTML = barre(t, et);
  placerPerso(t, et, ctx);
  return true;
}

async function calculerObligatoire(ctx) {
  if (V.calcul) return;
  V.calcul = true; V.erreur = '';
  try {
    const t = await construireVoyageObligatoire();
    ctx.appliquer([{ op: 'set', cle: 'voyages', valeur: { trajets: [t] } }]);
  } catch { V.erreur = 'Impossible de calculer le trajet pour l\'instant. Vérifie ta connexion.'; }
  V.calcul = false;
  ctx.rafraichir();
}

/** Ce qui est montré aux autres : nom, position, avancée. */
export function infosPartage(ctx) {
  const t = trajetActif(ctx.voyages);
  if (!t) return null;
  const et = etatTrajet(t, minutesTotal(ctx));
  const r = recentes(ctx);
  const total = minutesTotal(ctx);
  const fait = ctx.voyages.trajets.map((tr) => {
    const e = etatTrajet(tr, total);
    return tr.etapes.flatMap((x, i) => { const k = bornesEtape(tr, i, e); return k > 0 ? couper(decoder(x.poly), k)[0] : []; });
  }).filter((p) => p.length > 1).map((p) => encoder(simplifier(p, 0.5)));
  const reste = et.arrive ? '' : encoder(simplifier(t.etapes.flatMap((x, i) => { const k = bornesEtape(t, i, et); return i < et.etape ? [] : couper(decoder(x.poly), k)[1]; }), 0.5));
  const pz = ctx.programme?.pauses?.at(-1);
  const travaille = !!ctx.enCours || (!!ctx.programme && !(pz && pz.a == null) && travailRestantMin(ctx.programme, ctx.maintenant) > 0);
  const segsC = segmentsParJour(ctx.blocs, ctx.enCours, ctx.maintenant);
  const stats = statsCombat(segsC, ctx.aujourdHui);
  stats.frise = friseDe(segsC, stats.s);
  stats.jours = joursDe(segsC);
  if (Array.isArray(ctx.reglages.combatFoyers) && ctx.reglages.combatFoyers.length) stats.foyers = ctx.reglages.combatFoyers;
  // ce qu'on travaille en ce moment, et le détail du jour par matière
  { const pos = ctx.programme ? positionProgramme(ctx.programme, ctx.maintenant) : null;
    const id = ctx.enCours?.matiereId || (pos && !pos.termine && !pos.enPause && pos.etape?.type !== 'pause' ? pos.etape?.matiereId : null);
    stats.matiere = id ? { nom: ctx.nom(id), couleur: ctx.couleur(id) } : null;
    const pm = {};
    for (const x of segsC) if (x.jour === ctx.aujourdHui) { const n = ctx.nom(x.matiereId); pm[n] = Math.round(((pm[n] || 0) + (x.fin - x.debut) / 60e3) * 10) / 10; }
    stats.matieresJour = pm; }
  { const k = kmParType(ctx.voyages, minutesTotal(ctx)); stats.km = { pied: k.pied, train: k.train, bateau: k.bateau, avion: k.avion, total: k.pied + k.train + k.bateau + k.avion }; }
  return { stats, look: ctx.boutique?.porte || {}, travaille, minTotal: Math.round(total * 1000) / 1000, trajetActif: compacterTrajet(t), chemin: { fait, reste }, nom: nomPerso(ctx), trajet: t.nom, pos: et.pos, pct: et.pct, km24: kmEntre(ctx.voyages, total - r, total),
    etape: et.arrive ? `Arrivé : ${t.arrivee?.nom || ''}` : libelleEtape(t.etapes[et.etape]) };
}

function chargerAutres(ctx) {
  if (!ctx.partage) return;
  // mises à jour en direct : un autre commence ou arrête de travailler, change de destination…
  if (!V.abonne) {
    V.abonne = true;
    try {
      ctx.partage.abonner((p) => {
        const n = p.new, id = n?.user_id || p.old?.user_id;
        if (p.eventType === 'DELETE' || !n) V.autres = V.autres.filter((a) => a.user_id !== id);
        else { const i = V.autres.findIndex((a) => a.user_id === id); const fus = i >= 0 ? { ...V.autres[i], ...n } : n; if (i >= 0) V.autres[i] = fus; else V.autres.push(fus); }
        dessinerAutres();
        const z = document.querySelector('#v-autres'); if (z) z.innerHTML = listeAutres();
        majPastilles();
      });
    } catch { /* pas de direct : on relit toutes les minutes */ }
  }
  if (Date.now() - V.autresT < 60e3) return;
  V.autresT = Date.now();
  ctx.partage.lire().then((l) => { V.autres = l; dessinerAutres(); const z = document.querySelector('#v-autres'); if (z) z.innerHTML = listeAutres(); majPastilles(); }).catch(() => {});
}

/** Icône d'un autre voyageur selon son moyen de transport, animée s'il travaille. */
function iconeAutre(a, et) {
  const mode = et?.enTrain ? 'train' : et?.enVol ? 'avion' : et?.enMer ? 'mer' : 'pied';
  const avance = a.travaille && et && !et.arrive;
  const cle = `${mode}:${avance}:${a.gauche}:${JSON.stringify(a.look || {})}`;
  if (a._cle === cle) return null;
  a._cle = cle;
  const m = marqueur(a.look || {}, { mode, bouge: avance, arrive: et?.arrive, immobile: false });
  return L.divIcon({ className: `perso autre ${m.cls} ${avance ? 'avance' : ''} ${a.gauche ? 'gauche' : ''}`, html: bleuir(m.html), iconSize: m.taille, iconAnchor: m.ancre });
}

// voyageurs cochés pour la carte ; liste vide = tout le monde
const voirAutres = () => { try { const v = JSON.parse(localStorage.getItem('chrono.voirAutres') || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const visibles = () => { const v = voirAutres().filter((id) => V.autres.some((a) => a.user_id === id)); return v.length ? V.autres.filter((a) => v.includes(a.user_id)) : V.autres; };
function pastillesAutres() {
  if (!V.autres.length) return '';
  const v = voirAutres().filter((id) => V.autres.some((a) => a.user_id === id));
  return `<span>Voir</span><button class="cc ${v.length ? '' : 'on'}" data-va="tous">Tout le monde</button>${[...V.autres].sort((x, y) => String(x.nom).localeCompare(String(y.nom))).map((a) => `<button class="cc ${v.includes(a.user_id) ? 'on' : ''}" data-va="${esc(a.user_id)}" aria-pressed="${v.includes(a.user_id)}"><span class="coche-cc"></span>${esc(a.nom)}</button>`).join('')}`;
}
function majPastilles() {
  const pv = document.querySelector('#v-voir'), html = pastillesAutres();
  if (pv && pv.dataset.n !== String(V.autres.length)) { pv.dataset.n = V.autres.length; pv.innerHTML = html; V.rebrancher?.(); }
}
const cheminsAutres = () => { try { return localStorage.getItem('chrono.cheminsAutres') !== 'non'; } catch { return true; } };

function dessinerAutres() {
  if (!V.carte) return;
  V.autresCouche?.remove();
  const now = Date.now();
  // chacun sa « voie » : là où plusieurs sont passés, les lignes sont côte à côte
  const ordre = [...V.autres].sort((x, y) => String(x.user_id).localeCompare(String(y.user_id)));
  const voie = (a) => { const i = ordre.indexOf(a); return (i % 2 ? -1 : 1) * Math.ceil((i + 1) / 2) * 4.6; };
  // le décalage se calcule mal sur des points plus proches qu'un pixel : on simplifie selon le zoom
  const tolKm = (156.543 * Math.cos((V.carte.getCenter().lat * Math.PI) / 180) / 2 ** V.carte.getZoom()) * 3;
  const net = (poly) => simplifier(decoder(poly), tolKm);
  for (const a of V.autres) a.marqueur = null;
  const traits = !cheminsAutres() ? [] : visibles().flatMap((a) => { const c = couleurTrace(a.look, true), offset = voie(a); return [
    ...(a.chemin?.fait || []).flatMap((f) => morceauxCarte(net(f))).map((f) => L.polyline(f, { color: c, weight: 3.4, opacity: 0.85, interactive: false, offset })),
    ...(a.chemin?.reste ? morceauxCarte(net(a.chemin.reste)).map((r) => L.polyline(r, { color: c, weight: 2.5, opacity: 0.6, dashArray: '5 7', interactive: false, offset })) : []),
  ]; });
  const marqueurs = visibles().filter((a) => Array.isArray(a.pos)).map((a) => {
    const et = etatAutre(a, now);
    a._cle = null;
    a.marqueur = L.marker(posCarte(et?.pos || a.pos), { icon: iconeAutre(a, et), zIndexOffset: 500, keyboard: false })
      .bindTooltip(esc(a.nom) + (a.travaille ? ` · ${a.stats?.matiere?.nom ? esc(a.stats.matiere.nom) : 'au travail'}` : ''), { permanent: true, direction: 'top', offset: [0, -40], className: `nom-autre ${a.travaille ? 'actif' : ''}` });
    return a.marqueur;
  });
  V.autresCouche = L.layerGroup([...traits, ...marqueurs]).addTo(V.carte);
}

/** Chaque seconde : les autres avancent en direct sur la carte. */
export function majAutres() {
  if (!V.carte || !V.autres.length) return;
  const now = Date.now();
  for (const a of V.autres) {
    if (!a.marqueur) continue;
    const et = etatAutre(a, now);
    if (!et) continue;
    const prev = a.marqueur.getLatLng();
    const pc = posCarte(et.pos), dl = ((((pc[1] - prev.lng) % 360) + 540) % 360) - 180;
    if (Math.abs(dl) > 1e-7) a.gauche = dl < 0;
    a.marqueur.setLatLng(pc);
    const ic = iconeAutre(a, et);
    if (ic) a.marqueur.setIcon(ic);
  }
}
function listeAutres() {
  if (!V.autres.length) return '<p class="h" style="font-size:13px">Personne d\'autre en route pour l\'instant.</p>';
  const km = (x) => `${(x || 0).toLocaleString('fr-FR', { maximumFractionDigits: (x || 0) < 100 ? 1 : 0 })} km`;
  return `<ol class="autres-v">${[...V.autres].sort((a, b) => (b.stats?.km?.total || 0) - (a.stats?.km?.total || 0) || (b.pct || 0) - (a.pct || 0)).map((a) => {
    const k = a.stats?.km;
    const detail = k ? [['À pied', k.pied], ['Train', k.train], ['Bateau', k.bateau], ['Avion', k.avion]].filter(([, v]) => v >= 0.05).map(([n, v]) => `${n} ${km(v)}`).join(' · ') : '';
    return `<li><span class="pt-autre" style="background:${couleurTrace(a.look, true)}"></span><span class="autre-lib"><b>${esc(a.nom)}${a.travaille ? ' <span class="point-actif" title="Au travail"></span>' : ''}</b><span class="h">${esc(a.etape || a.trajet || '')}</span>${detail ? `<span class="h autre-km">${detail}</span>` : ''}${a.travaille && a.stats?.matiere ? `<span class="autre-mat"><span class="pastille-mat" style="background:${esc(a.stats.matiere.couleur || '#999')}"></span>travaille en ${esc(a.stats.matiere.nom)}</span>` : ''}${a.stats?.matieresJour && Object.keys(a.stats.matieresJour).length && a.stats.j === V.auj ? `<span class="h autre-km">Aujourd'hui : ${Object.entries(a.stats.matieresJour).sort((x, y) => y[1] - x[1]).map(([n, m]) => `${esc(n)} ${m >= 60 ? `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, '0')}` : `${Math.round(m)} min`}`).join(' · ')}</span>` : ''}</span><span class="num">${k ? `<b>${km(k.total)}</b>` : ''}<span>${(a.pct || 0).toFixed(1).replace('.', ',')} % du trajet${a.km_24h ? ` · ${Math.round(a.km_24h)} km en 24 h` : ''}</span></span></li>`;
  }).join('')}</ol>${V.autres.some((a) => !a.stats?.km) ? '<p class="h" style="font-size:12px">Les kilomètres de chacun s\'affichent quand il a ouvert la dernière version de l\'appli.</p>' : ''}`;
}

export function rendreVoyage(zone, ctx) {
  V.auj = ctx.aujourdHui;
  if (!V.carte) creerCarte();
  if (!ctx.partage && window.__autresEssai && !V.autres.length) { V.autres = window.__autresEssai; setTimeout(dessinerAutres, 100); }
  const voyages = ctx.voyages;
  const t = trajetActif(voyages);
  const ancien = voyages?.trajets?.find((x) => x.id.startsWith('cargese') && x.id !== VOYAGE_OBLIGATOIRE.id);
  if (ancien) { ctx.appliquer([{ op: 'set', cle: 'voyages', valeur: { ...voyages, trajets: voyages.trajets.map((x) => (x === ancien ? mettreANiveauObligatoire(x) : x)) } }]); }
  const obligatoire = voyages?.trajets?.find((x) => x.id === VOYAGE_OBLIGATOIRE.id || x === ancien);
  if (ctx.confirme && !obligatoire && !V.calcul && !V.erreur) calculerObligatoire(ctx);
  // tracé enregistré en ligne droite faute de réseau : on retente une fois par ouverture
  if (obligatoire?.approx && !obligatoire.interrompu && !V.retente && location.protocol !== 'file:' && !location.search.includes('demo')) {
    V.retente = true;
    construireVoyageObligatoire().then((n) => {
      if (n.approx) return;
      const v = ctx.voyages;
      ctx.appliquer([{ op: 'set', cle: 'voyages', valeur: { ...v, trajets: v.trajets.map((x) => (x.id === n.id ? { ...n, debutMin: x.debutMin } : x)) } }]);
    }).catch(() => {});
  }

  const sansNom = !ctx.reglages.nomPersonnage;
  const nomCarte = sansNom ? `<div class="carte-nom"><div class="sous" style="margin-top:0">Comment s'appelle ton voyageur ?</div>
      <p class="h" style="margin:0 0 8px;font-size:13px">Il avance à 5 km/h chaque fois que tu travailles. Tu pourras changer son nom dans les réglages.</p>
      <div class="deux"><input id="v-nom" maxlength="30" placeholder="Son nom"><button id="v-nom-ok" class="gros" style="min-height:44px;font-size:15px">Valider</button></div></div>` : '';

  if (!t) {
    zone.innerHTML = `<div class="voyage">${nomCarte}<div class="cf"><div class="cf-l">Voyage</div>
      <div class="cf-v" style="font-size:18px">${V.erreur ? esc(V.erreur) : 'Calcul du trajet à pied…'}</div>
      ${V.erreur ? '<button id="v-reessai" style="margin-top:10px">Réessayer</button>' : '<div class="cf-s">ENC Blomet → Toulon → Ajaccio → Cargèse</div>'}</div>
      <div id="v-place"></div></div>`;
    zone.querySelector('#v-place').replaceWith(V.el);
    V.carte.invalidateSize();
    zone.querySelector('#v-reessai')?.addEventListener('click', () => { V.erreur = ''; calculerObligatoire(ctx); ctx.rafraichir(); });
    brancherNom(zone, ctx);
    return;
  }

  const et = etatTrajet(t, minutesTotal(ctx));
  const ch = chiffres(t, et, ctx);
  const longue = t.etapes.length > 14, autour = longue ? [Math.max(0, et.etape - 2), Math.min(t.etapes.length, et.etape + 6)] : [0, t.etapes.length];
  const etapesHtml = (longue && autour[0] > 0 ? `<li class="fait"><span class="pt marche"></span><span class="lib">${autour[0]} étape${autour[0] > 1 ? 's' : ''} déjà faite${autour[0] > 1 ? 's' : ''}</span></li>` : '') + t.etapes.slice(...autour).map((e, j) => {
    const i = j + autour[0];
    const etat = et.arrive || i < et.etape ? 'fait' : i === et.etape ? 'cours' : '';
    return `<li class="${etat}"><span class="pt ${e.type}"></span><span class="lib">${esc(libelleEtape(e))}</span><span class="h">${e.type === 'train' ? km(e.km) + ' · ' + formatDuree(e.dureeMin) + ' de train' : e.type === 'avion' ? km(e.km) + ' · ' + formatDuree(e.dureeMin) + ' de vol' : e.type === 'bateau' ? formatDuree(e.dureeMin) + ' en mer' : e.type === 'sejour' ? formatDuree(e.dureeMin) + ' sur place' : km(e.km) + ' · ' + formatDuree(e.dureeMin)}</span></li>`;
  }).join('') + (longue && autour[1] < t.etapes.length ? `<li><span class="pt marche"></span><span class="lib">… encore ${t.etapes.length - autour[1]} étapes</span></li>` : '');
  const passes = (voyages.trajets || []).slice(0, -1);
  const ouvert = et.arrive || V.formOuvert;
  const optionsHtml = V.options ? (V.options.length ? V.options.map((o, i) => `<div class="option-v" data-i="${i}">
        <div><b>${{ rapide: 'Le plus rapide (combiné)', pied: 'Itinéraire à pied', avion: 'Itinéraire en avion', train: 'Itinéraire en train', bateau: 'Itinéraire avec bateau', sansAvion: 'Sans avion (terre et mer)' }[o.type]}</b><span class="h">${esc(o.resume)}</span>
        <span class="h">${km(o.etapes.reduce((x, e) => x + e.km, 0))} · <b>${formatDuree(o.heures * 60)} de travail</b></span></div>
        <button data-choix="${i}" class="${i === 0 ? 'actif' : ''}">Choisir</button></div>`).join('') : '<p class="h">Aucun itinéraire trouvé vers ce lieu.</p>') : '';
  const suite = `<div class="cf ${et.arrive ? 'arrive-v' : ''} dest-v">
      ${et.arrive ? `<div class="cf-l">${esc(nomPerso(ctx))} est arrivé</div><div class="cf-v" style="font-size:20px">${esc(t.arrivee?.nom || '')}</div>` : ''}
      ${ouvert ? `<div class="sous" ${et.arrive ? '' : 'style="margin-top:0"'}>Nouvelle destination</div>
      <p class="h" style="margin:0 0 8px;font-size:13px">${esc(nomPerso(ctx))} repart de là où il est. Tout le chemin déjà fait est gardé. Ajoute ta destination, et des étapes si tu veux : il passera par chacune, dans l'ordre de la liste.</p>
      ${V.parcours ? `<div class="parcours-v"><div><span class="h">Parcours</span><b>${esc(V.parcours.nom)}</b><span class="h">${V.parcours.forme ? esc(V.parcours.forme) : V.parcours.defi ? `Départ : ${esc(V.liste[0]?.nom || '')}. Toutes les rues, à pied ; le circuit le plus court est calculé automatiquement.` : `${V.liste.length} points${V.parcours.pied ? ', à faire à pied' : ''}${V.parcours.boucle ? ', en boucle' : ''}`}</span></div><button class="petit" id="v-sans-parcours">Retirer</button></div>` : ''}
      ${V.liste.length ? `${V.parcours?.defi || V.parcours?.forme ? '<div hidden>' : V.parcours ? `<details class="points-v" ${V.pointsOuverts ? 'open' : ''}><summary>Voir les ${V.liste.length} points du parcours</summary>` : ''}<ol class="liste-v">${V.liste.map((l, i) => `<li><span class="num">${i + 1}</span><span class="lib"><b>${esc(l.nom)}</b><span class="h">${i === V.liste.length - 1 ? 'Destination' : 'Étape'}</span></span>${i ? `<button class="petit" data-monter="${i}" aria-label="Monter ${esc(l.nom)}">Monter</button>` : ''}<button class="petit" data-suppr="${i}" aria-label="Retirer ${esc(l.nom)}">Retirer</button></li>`).join('')}</ol>${V.parcours?.defi || V.parcours?.forme ? '</div>' : V.parcours ? '</details>' : ''}` : ''}
      <form id="v-form" class="deux"><input id="v-dest" placeholder="${V.liste.length ? 'Ajouter un lieu…' : 'Ville, adresse, lieu…'}" value="${esc(V.recherche)}" maxlength="120"><button type="submit">Chercher</button></form>
      ${V.liste.length ? '' : `<div class="sous">Parcours tout prêts</div><div class="prets-v">${PARCOURS_TOUT_PRETS.map((p, i) => `<button class="pret-v" data-pret="${i}"><b>${esc(p.nom)}</b><span class="h">${esc(p.description)}</span></button>`).join('')}</div>`}
      <details class="code-v" ${V.codeOuvert ? 'open' : ''}><summary>J'ai un code d'itinéraire</summary>
        <p class="h" style="font-size:13px;margin:6px 0">Un parcours tout prêt (marathon, trail, tour d'une ville…) : colle le code qu'on t'a donné.</p>
        <div class="deux"><textarea id="v-code" rows="2" placeholder="CHRONO-…" spellcheck="false" autocapitalize="off"></textarea><button id="v-code-ok">Utiliser</button></div></details>
      <div id="v-res">${!V.options && V.resultats ? (V.resultats.length ? V.resultats.map((r, i) => `<button class="res" data-r="${i}"><b>${esc(r.nom)}</b><span class="h">${esc(r.detail)}</span></button>`).join('') : '<p class="h">Aucun lieu trouvé.</p>') : ''}</div>
      ${V.liste.length && !V.options && !V.calcul ? `<button id="v-calculer">Calculer l'itinéraire${V.liste.length > 1 ? ` (${V.liste.length - 1} étape${V.liste.length > 2 ? 's' : ''})` : ''}</button>` : ''}
      ${V.options ? `<div class="sous">${V.parcours ? esc(V.parcours.nom) : `Vers ${esc(V.choixLieu?.nom || '')}`}${V.parcours ? '' : V.via?.length ? ` par ${esc(V.via.join(', '))}` : ''}</div><div class="options-v">${optionsHtml}</div>` : ''}
      <p class="erreur" id="v-msg" role="status">${V.calcul ? esc(V.calculTexte || 'Calcul des itinéraires…') : esc(V.erreur)}</p>
      ${et.arrive ? '' : '<button id="v-annuler" class="petit">Garder la destination actuelle</button>'}`
    : '<button id="v-changer">Changer de destination</button>'}
    </div>`;

  zone.dataset.arrive = et.arrive ? '1' : '0';
  zone.innerHTML = `<div class="voyage">${nomCarte}
    <div class="cf entete-v">
      <div class="cf-l">${esc(nomPerso(ctx))} · ${esc(t.nom)}</div>
      <div class="cf-v lieu-v" id="v-lieu">${esc(ch['#v-lieu'])}</div>
      <div class="cf-s" id="v-etape">${esc(ch['#v-etape'])}</div>
      ${t.rues ? `<div class="cf-s rues-v" id="v-rues">${esc(ch['#v-rues'])}</div>` : ''}
      <div class="barre-v" id="v-barre">${barre(t, et)}</div>
      <div class="ligne-v"><b id="v-pct">${ch['#v-pct']}</b><span id="v-km">${ch['#v-km']}</span><span id="v-reste">${ch['#v-reste']}</span></div>
      <div class="ligne-v"><span class="rouge-v" style="background:#ffd43b"></span><span id="v-24h">${ch['#v-24h']}</span></div>
      <div class="ligne-v"><span class="rouge-v" style="background:#f2b705"></span><span>${(() => { const pc = pieces(ctx); return et.arrive ? `Arrivé : tes pièces sont dans la boutique (${pc.solde.toLocaleString('fr-FR')} au total)` : `À l'arrivée : +${pc.enAttente.toLocaleString('fr-FR')} pièces pour la boutique`; })()}</span></div>
      <div class="ligne-v" id="v-prog-l" ${ch['#v-prog'] ? '' : 'hidden'}><span class="rouge-v" style="background:#2f9e44"></span><span id="v-prog">${ch['#v-prog']}</span></div>
      <p class="h" style="font-size:12px;margin:6px 0 0">Touche le chemin (ou passe la souris dessus) pour savoir dans combien de temps tu y seras.</p>
      ${t.approx ? '<p class="h" style="font-size:12px;margin:8px 0 0">Tracé approximatif (calcul à pied indisponible). <button class="petit" id="v-recalc">Recalculer</button></p>' : ''}
    </div>
    <div class="cf total-v"><div class="cf-l">Distance totale parcourue</div>
      <div class="tot-tours"><div class="cf-v" id="v-tot">${ch['#v-tot']}</div><div class="tours-v"><b id="v-tours">${texteTours(ctx)}</b> tour de la Terre</div></div>
      <div class="ligne-v"><span>À pied <b id="v-tot-pied">${ch['#v-tot-pied']}</b></span><span>En train <b id="v-tot-train">${ch['#v-tot-train']}</b></span><span>En bateau <b id="v-tot-mer">${ch['#v-tot-mer']}</b></span><span>En avion <b id="v-tot-air">${ch['#v-tot-air']}</b></span></div>
      <button class="petit" id="v-video" style="margin-top:10px">Vidéo récap du voyage</button></div>
    <div class="carte-col"><div class="outils-v"><button id="v-suivre" class="${V.suivre ? 'actif' : ''}">Suivre ${esc(nomPerso(ctx))}</button><button id="v-tout">Tout le trajet</button>${ctx.partage || window.__autresEssai ? `<button id="v-chemins" class="${cheminsAutres() ? 'actif' : ''}" aria-pressed="${cheminsAutres()}">Chemins des autres</button>` : ''}</div>
    <div class="combat-contre voir-autres" id="v-voir">${pastillesAutres()}</div>
    <div id="v-place"></div>
    <div class="legende-v">${(() => { const c = couleurTrace(ctx.boutique?.porte); return `<span><svg width="26" height="10"><path d="M1 5 H25" stroke="${c}" stroke-width="3.4"/></svg>À pied</span><span><svg width="26" height="10"><path d="M1 5 H25" stroke="${c}" stroke-width="7" stroke-dasharray="1.6 4.4"/><path d="M1 5 H25" stroke="${c}" stroke-width="1.8"/></svg>Train</span><span><svg width="26" height="10"><path d="M1 5 Q4 1 7 5 T13 5 T19 5 T25 5" stroke="${c}" stroke-width="2.2" fill="none"/></svg>Bateau</span><span><svg width="26" height="10"><path d="M2 5 H25" stroke="${c}" stroke-width="3.4" stroke-dasharray="0.1 6.5" stroke-linecap="round"/></svg>Avion</span><span><svg width="26" height="10"><path d="M1 5 H25" stroke="#ffd43b" stroke-width="8" opacity=".7"/></svg>Dernières 24 h</span>`; })()}</div></div>
    ${suite}
    <div class="sous">Étapes</div><ol class="etapes-v">${etapesHtml}</ol>
    ${ctx.partage || window.__autresEssai ? `<div class="sous">Les autres voyageurs</div><div id="v-autres">${listeAutres()}</div>${ctx.partageErreur ? `<p class="h" style="font-size:12px">${esc(ctx.partageErreur)}</p>` : ''}${ctx.reglages.voyagePublic === false ? '<p class="h" style="font-size:12px">Tu es invisible pour les autres (réglages).</p>' : ''}` : ''}
    ${passes.length ? `<div class="sous">Trajets précédents</div><ul class="passes-v">${passes.map((p) => `<li>${esc(p.nom)}${p.interrompu ? ' <span class="h">(destination changée)</span>' : ''}</li>`).join('')}</ul>` : ''}
    <p class="h" style="font-size:12px">Une heure de travail = 5 km à pied, ou 25 km en bateau.</p>
  </div>`;
  zone.querySelector('#v-place').replaceWith(V.el);
  V.carte.invalidateSize();
  dessinerTrajet(t, voyages.trajets);
  dessinerApercu();
  placerPerso(t, et, ctx);
  if (!V.autresCouche && V.autres.length) dessinerAutres();
  chargerAutres(ctx);
  requestAnimationFrame(() => V.carte.invalidateSize());

  zone.querySelector('#v-suivre').onclick = (e) => { V.suivre = !V.suivre; e.currentTarget.classList.toggle('actif', V.suivre); if (V.suivre) V.carte.setView(et.pos, Math.max(V.carte.getZoom(), 11)); };
  zone.querySelector('#v-tout').onclick = () => { V.suivre = false; zone.querySelector('#v-suivre').classList.remove('actif'); V.carte.fitBounds(L.latLngBounds(V.etapes.flat().map(posCarte)), { padding: [24, 24] }); };
  zone.querySelector('#v-recalc')?.addEventListener('click', async () => {
    if (t.id !== VOYAGE_OBLIGATOIRE.id || t.interrompu) return;
    const n = await construireVoyageObligatoire();
    if (n.approx) { alertePetite(zone, 'Toujours indisponible, réessaie plus tard.'); return; }
    ctx.appliquer([{ op: 'set', cle: 'voyages', valeur: { ...voyages, trajets: voyages.trajets.map((x) => (x.id === t.id ? { ...n, debutMin: x.debutMin } : x)) } }]);
  });
  const form = zone.querySelector('#v-form');
  if (form) {
    form.onsubmit = async (e) => {
      e.preventDefault();
      V.recherche = zone.querySelector('#v-dest').value.trim();
      if (!V.recherche) return;
      try { V.resultats = await chercherLieux(V.recherche); V.erreur = ''; } catch { V.resultats = null; V.erreur = 'Recherche impossible pour l\'instant.'; }
      ctx.rafraichir();
    };
    zone.querySelectorAll('[data-r]').forEach((b) => b.onclick = () => {
      V.liste = [...V.liste, V.resultats[+b.dataset.r]];
      V.resultats = null; V.recherche = ''; V.options = null; V.erreur = '';
      ctx.rafraichir();
      setTimeout(() => document.querySelector('#v-dest')?.focus(), 50);
    });
    const calculerParcours = async () => {
      const liste = V.liste, P = V.parcours;
      const total = minutesTotal(ctx);
      const ici = posCarte(etatTrajet(t, total).pos);
      const msg = (x) => { V.calculTexte = x; const m = document.querySelector('#v-msg'); if (m) m.textContent = x; };
      V.calcul = true; V.erreur = ''; V.choixLieu = liste.at(-1); V.via = null; V.options = null; V.calculTexte = 'Calcul de l\'itinéraire…'; ctx.rafraichir();
      // le moyen de transport dans lequel on est déjà (on ne se retrouve pas à pied au milieu de l'océan)
      const etIci = etatTrajet(t, total), modeIci = etIci && !etIci.arrive ? t.etapes[etIci.etape]?.type : null;
      const depNom = modeIci === 'avion' ? 'En vol' : modeIci === 'bateau' ? 'En mer' : ((await lieuProche(ici)) || 'Point de départ').split(' (')[0];
      let opts = [];
      V.ruesParcours = null;
      try {
        let aller = null, etapesDefi = null;
        if (P.defi) {
          msg('Téléchargement de toutes les rues (ça peut prendre une minute)…');
          const json = await telechargerRues(P.defi);
          msg('Calcul du circuit qui passe par toutes les rues…');
          await new Promise((ok) => setTimeout(ok, 30));
          const pr = construireParcoursRues(json, liste[0].pos);
          etapesDefi = pr.etapes;
          V.ruesParcours = { liste: pr.rues, km: pr.km, kmRues: pr.kmRues };
          liste[0] = { ...liste[0], pos: pr.depart };
        }
        if (distanceKm(ici, liste[0].pos) > 0.3) {
          msg(`Calcul du trajet jusqu'au départ (${liste[0].nom})…`);
          aller = await itineraires(ici, liste[0], { depNom });
          if (!aller.length) {
            const r = await marcheParcours(ici, liste[0].pos);
            const e = etapeMarche(depNom, liste[0].nom, r.points);
            aller = [{ type: 'pied', etapes: [e], heures: e.dureeMin / 60, approx: r.approx, resume: `À pied jusqu'au départ (${liste[0].nom})` }];
          }
        }
        if (!V.erreur && etapesDefi) opts = avecParcours(aller, etapesDefi, P.nom);
        else if (!V.erreur) {
          const etapes = [];
          for (let i = 1; i < liste.length; i++) {
            msg(`Tracé du parcours : ${i} sur ${liste.length - 1} (${liste[i - 1].nom} → ${liste[i].nom})…`);
            const r = await marcheParcours(liste[i - 1].pos, liste[i].pos);
            etapes.push(etapeMarche(liste[i - 1].nom, liste[i].nom, r.points));
          }
          opts = avecParcours(aller, etapes, P.nom);
        }
      } catch { V.erreur = P.defi ? 'Téléchargement des rues impossible pour l\'instant (serveur occupé ?). Réessaie dans quelques minutes.' : 'Calcul impossible pour l\'instant. Vérifie ta connexion.'; }
      if (V.liste !== liste) return;
      V.calcul = false; V.options = V.erreur ? null : opts; V.depNom = depNom;
      ctx.rafraichir();
    };
    const listeChangee = () => { V.options = null; V.apercu?.remove(); V.apercu = null; V.erreur = ''; ctx.rafraichir(); };
    zone.querySelectorAll('[data-suppr]').forEach((b) => b.onclick = () => { V.liste = V.liste.filter((_, i) => i !== +b.dataset.suppr); listeChangee(); });
    zone.querySelectorAll('[data-monter]').forEach((b) => b.onclick = () => { const i = +b.dataset.monter, l = [...V.liste]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; V.liste = l; listeChangee(); });
    const ptsD = zone.querySelector('.points-v');
    if (ptsD) ptsD.ontoggle = () => { V.pointsOuverts = ptsD.open; };
    const codeD = zone.querySelector('.code-v');
    if (codeD) codeD.ontoggle = () => { V.codeOuvert = codeD.open; };
    zone.querySelector('#v-sans-parcours')?.addEventListener('click', () => { V.parcours = null; V.liste = []; listeChangee(); });
    zone.querySelectorAll('[data-pret]').forEach((b) => b.onclick = () => utiliserParcours(PARCOURS_TOUT_PRETS[+b.dataset.pret]));
    zone.querySelector('#v-code-ok')?.addEventListener('click', () => {
      let p;
      try { p = decoderCode(zone.querySelector('#v-code').value); } catch (e) { V.erreur = e.message; ctx.rafraichir(); return; }
      utiliserParcours(p);
    });
    async function utiliserParcours(p) {
      V.codeOuvert = false; V.options = null; V.resultats = null; V.erreur = '';
      if (p.defi) {
        const d = DEFIS[p.defi];
        if (!d) { V.erreur = 'Ce défi n’existe pas dans cette version : fais « Forcer la mise à jour » dans les Réglages.'; ctx.rafraichir(); return; }
        V.parcours = { nom: d.nom, pied: true, defi: p.defi };
        V.liste = [{ nom: d.depart.nom, detail: '', pos: d.depart.pos }];
        ctx.rafraichir();
        return;
      }
      if (p.forme?.type === 'coeur') {
        V.calcul = true; V.calculTexte = `Localisation de ${p.forme.q}…`; ctx.rafraichir();
        let centre = p.forme.pos;
        try { const r = (await chercherLieux(p.forme.q))[0]; if (r && distanceKm(r.pos, centre) < 5) centre = r.pos; } catch { /* coordonnées du code */ }
        const pts = formeCoeur(centre, p.forme.h || 1.2, 28);
        V.parcours = { nom: p.nom, pied: true, boucle: true, forme: `Un cœur d'environ ${String(p.forme.h || 1.2).replace('.', ',')} km de haut autour de ${p.forme.q}, à pied par les rues.` };
        V.liste = [...pts.map((pos, i) => ({ nom: i ? `Cœur, point ${i + 1}` : 'Haut du cœur', detail: '', pos })), { nom: 'Haut du cœur', detail: '', pos: pts[0] }];
        V.calcul = false; ctx.rafraichir();
        return;
      }
      V.calcul = true; V.calculTexte = 'Localisation des points du parcours…'; ctx.rafraichir();
      const lieux = [];
      // chaque point est recalé sur la carte par son nom quand c'est possible (sinon on garde ses coordonnées)
      for (let i = 0; i < p.lieux.length; i++) {
        const l = p.lieux[i];
        let pos = l.pos;
        if (l.q) {
          const m = document.querySelector('#v-msg'); if (m) m.textContent = `Localisation des points du parcours : ${i + 1} sur ${p.lieux.length}…`;
          try { const r = (await chercherLieux(l.q))[0]; if (r && distanceKm(r.pos, l.pos) < 12) pos = r.pos; } catch { /* coordonnées du code */ }
          await new Promise((ok) => setTimeout(ok, 1100));
        }
        lieux.push({ nom: l.nom, detail: '', pos });
      }
      if (p.boucle) lieux.push({ ...lieux[0] });
      V.parcours = { nom: p.nom, pied: p.pied, boucle: p.boucle };
      V.liste = lieux; V.calcul = false;
      ctx.rafraichir();
    }
    zone.querySelector('#v-calculer')?.addEventListener('click', async () => {
      if (V.parcours?.pied) return calculerParcours();
      const liste = V.liste;
      const total = minutesTotal(ctx);
      const ici = posCarte(etatTrajet(t, total).pos);
      V.calcul = true; V.erreur = ''; V.choixLieu = liste.at(-1); V.via = liste.slice(0, -1).map((l) => l.nom); V.options = null; V.calculTexte = 'Calcul de l\'itinéraire…'; ctx.rafraichir();
      // le moyen de transport dans lequel on est déjà (on ne se retrouve pas à pied au milieu de l'océan)
      const etIci = etatTrajet(t, total), modeIci = etIci && !etIci.arrive ? t.etapes[etIci.etape]?.type : null;
      const depNom = modeIci === 'avion' ? 'En vol' : modeIci === 'bateau' ? 'En mer' : ((await lieuProche(ici)) || 'Point de départ').split(' (')[0];
      const parTroncon = [];
      let de = ici, deNom = depNom, opts = [];
      try {
        for (let i = 0; i < liste.length; i++) {
          if (i === 0 && liste.length > 1 && distanceKm(de, liste[0].pos) < 0.3) { parTroncon.push(null); de = liste[0].pos; deNom = liste[0].nom; continue; }
          if (liste.length > 1) { V.calculTexte = `Calcul de l'itinéraire : tronçon ${i + 1} sur ${liste.length} (vers ${liste[i].nom})…`; const m = document.querySelector('#v-msg'); if (m) m.textContent = V.calculTexte; }
          let o = (i === 0 && (await poursuivre(modeIci, de, liste[i]).catch(() => null))) || await itineraires(de, liste[i], { depNom: deNom });
          if (!o.length && distanceKm(de, liste[i].pos) < 300) {
            // pas d'itinéraire trouvé sur une courte distance : à pied, au plus direct
            const r = await marcheParcours(de, liste[i].pos);
            const e = etapeMarche(deNom, liste[i].nom, r.points);
            o = [{ type: 'pied', etapes: [e], heures: e.dureeMin / 60, approx: r.approx, resume: 'À pied' }];
          }
          if (!o.length) { V.erreur = `Aucun itinéraire trouvé vers ${liste[i].nom}.`; break; }
          parTroncon.push(o);
          de = liste[i].pos; deNom = liste[i].nom;
        }
        if (parTroncon.length === liste.length) { const garde = parTroncon.map((o, i) => [o, liste[i].nom]).filter(([o]) => o); opts = combinerItineraires(garde.map(([o]) => o), garde.map(([, n]) => n)); }
      } catch { V.erreur = 'Calcul impossible pour l\'instant. Vérifie ta connexion.'; }
      if (V.liste !== liste) return;
      V.calcul = false; V.options = V.erreur ? null : opts; V.depNom = depNom;
      ctx.rafraichir();
    });
    zone.querySelectorAll('[data-choix]').forEach((b) => b.onclick = () => {
      const o = V.options[+b.dataset.choix], r = V.choixLieu;
      const total = minutesTotal(ctx);
      const coupe = tronquer(t, total);
      const avant = [...voyages.trajets.slice(0, -1), coupe];
      const ici = posCarte(etatTrajet(t, total).pos);
      const nouveau = { id: ctx.nouvelId(), nom: V.parcours ? V.parcours.nom : `${V.depNom} → ${r.nom}${V.via?.length ? ` par ${V.via.join(', ')}` : ''}`, via: V.via?.length ? V.liste.slice(0, -1).map((l) => ({ nom: l.nom, pos: l.pos })) : undefined, debutMin: debutProchainTrajet({ trajets: avant }), depart: { nom: V.depNom, pos: ici }, arrivee: { nom: r.nom, pos: r.pos }, approx: !!o.approx, etapes: o.etapes };
      if (V.parcours?.defi && V.ruesParcours) nouveau.rues = { liste: V.ruesParcours.liste, debutKm: Math.max(0, o.etapes.reduce((x, e) => x + e.km, 0) - V.ruesParcours.km) };
      V.resultats = null; V.recherche = ''; V.options = null; V.choixLieu = null; V.liste = []; V.via = null; V.parcours = null; V.ruesParcours = null; V.formOuvert = false; V.apercu?.remove(); V.apercu = null; V.cadre = false;
      ctx.appliquer([{ op: 'set', cle: 'voyages', valeur: { ...voyages, trajets: [...avant, nouveau] } }]);
    });
  }
  zone.querySelector('#v-video')?.addEventListener('click', () => ouvrirVideo(ctx));
  const brancherVoir = () => zone.querySelectorAll('[data-va]').forEach((b) => b.onclick = () => {
    const id = b.dataset.va, l = voirAutres().filter((x) => V.autres.some((a) => a.user_id === x));
    try { localStorage.setItem('chrono.voirAutres', JSON.stringify(id === 'tous' ? [] : l.includes(id) ? l.filter((x) => x !== id) : [...l, id])); } catch { /* stockage indisponible */ }
    const z = zone.querySelector('#v-voir'); if (z) { z.innerHTML = pastillesAutres(); brancherVoir(); }
    dessinerAutres();
  });
  brancherVoir();
  V.rebrancher = brancherVoir;
  zone.querySelector('#v-chemins')?.addEventListener('click', (ev) => {
    const on = !cheminsAutres();
    try { localStorage.setItem('chrono.cheminsAutres', on ? 'oui' : 'non'); } catch { /* stockage indisponible */ }
    ev.currentTarget.classList.toggle('actif', on); ev.currentTarget.setAttribute('aria-pressed', on);
    dessinerAutres();
  });
  zone.querySelector('#v-changer')?.addEventListener('click', () => { V.formOuvert = true; ctx.rafraichir(); setTimeout(() => document.querySelector('#v-dest')?.focus(), 50); });
  zone.querySelector('#v-annuler')?.addEventListener('click', () => { V.formOuvert = false; V.options = null; V.liste = []; V.via = null; V.parcours = null; V.resultats = null; V.recherche = ''; V.apercu?.remove(); V.apercu = null; ctx.rafraichir(); });
  brancherNom(zone, ctx);
}

/** Aperçu des itinéraires proposés : violet pour la marche, orange pour la version avec bateau. */
/** Style du chemin parcouru selon le moyen de transport : trait plein, rails, vagues, pointillés. */
function traceMode(pts, type, c) {
  const o = { interactive: false };
  if (type === 'train') return [L.polyline(morceauxCarte(pts), { ...o, color: c, weight: 9, opacity: 0.9, dashArray: '2 6', lineCap: 'butt' }), L.polyline(morceauxCarte(pts), { ...o, color: c, weight: 2.4, opacity: 1 })];
  if (type === 'avion') return [L.polyline(morceauxCarte(pts), { ...o, color: c, weight: 4.4, opacity: 1, dashArray: '0.1 9', lineCap: 'round' })];
  if (type === 'bateau') return [L.polyline(morceauxCarte(pts).map(onduler), { ...o, color: c, weight: 3, opacity: 0.95, lineJoin: 'round' })];
  return [L.polyline(morceauxCarte(pts), { ...o, color: c, weight: 4.5, opacity: 0.95 })];
}
/** Transforme un tracé en vague (calculée en pixels au zoom actuel). */
function onduler(pts) {
  if (!V.carte || pts.length < 2) return pts;
  const z = V.carte.getZoom();
  const P = pts.map((p) => V.carte.project(p, z));
  let total = 0;
  for (let i = 1; i < P.length; i++) total += P[i].distanceTo(P[i - 1]);
  const pas = Math.max(3, total / 4000), lambda = 14, amp = 2.6, out = [];
  let d = 0;
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], L2 = a.distanceTo(b);
    if (!L2) continue;
    const ux = (b.x - a.x) / L2, uy = (b.y - a.y) / L2;
    for (let s = 0; s < L2; s += pas) {
      const off = Math.sin(((d + s) / lambda) * 2 * Math.PI) * amp;
      out.push(V.carte.unproject(L.point(a.x + ux * s - uy * off, a.y + uy * s + ux * off), z));
    }
    d += L2;
  }
  out.push(L.latLng(pts.at(-1)));
  return out;
}

function dessinerApercu() {
  if (V.apercuDe === V.options && (V.apercu || !V.options)) return;
  V.apercu?.remove(); V.apercu = null; V.apercuDe = V.options;
  if (!V.options?.length) return;
  const couches = [];
  V.options.forEach((o) => o.etapes.forEach((e) => couches.push(L.polyline(morceauxCarte(densifier(decoder(e.poly))), { color: o.type === 'rapide' ? ({ train: '#e67700', avion: '#1098ad', bateau: '#1f4fa8' }[e.type] || '#2f9e44') : { pied: '#7048e8', avion: '#1098ad', train: '#e67700', bateau: '#c2255c' }[o.type], weight: 4, opacity: 0.85, dashArray: e.type === 'bateau' ? '2 8' : e.type === 'avion' ? '10 8' : null, interactive: false }))));
  V.apercu = L.layerGroup(couches).addTo(V.carte);
  V.carte.fitBounds(L.latLngBounds(V.options.flatMap((o) => o.etapes.flatMap((e) => decoder(e.poly).map(posCarte)))), { padding: [24, 24] });
}

function alertePetite(zone, txt) { const p = zone.querySelector('.entete-v .h'); if (p) p.textContent = txt; }

function brancherNom(zone, ctx) {
  const ok = zone.querySelector('#v-nom-ok');
  if (!ok) return;
  const valider = () => {
    const v = zone.querySelector('#v-nom').value.trim();
    if (!v) { zone.querySelector('#v-nom').focus(); return; }
    ctx.appliquer([{ op: 'set', cle: 'reglages', valeur: { ...ctx.reglages, nomPersonnage: v } }]);
  };
  ok.onclick = valider;
  zone.querySelector('#v-nom').onkeydown = (e) => { if (e.key === 'Enter') valider(); };
}

/** Fenêtre de fabrication de la vidéo récap : progression, puis aperçu, enregistrement ou partage. */
function ouvrirVideo(ctx) {
  const voile = document.createElement('div');
  voile.className = 'voile';
  voile.innerHTML = `<div class="feuille" role="dialog" aria-modal="true"><h2 style="margin:0">Vidéo récap</h2><div id="vr-corps"></div></div>`;
  document.body.appendChild(voile);
  const corps = voile.querySelector('#vr-corps');
  let annule = false, url = null;
  const fermer = () => { annule = true; if (url) URL.revokeObjectURL(url); voile.remove(); };
  const chemin = cheminMinute(ctx.voyages);
  if (!videoPossible()) { corps.innerHTML = '<p>Ce navigateur ne sait pas fabriquer de vidéo. Mets-le à jour (iPhone : iOS 16.4 ou plus récent).</p><button id="vr-ok">Fermer</button>'; corps.querySelector('#vr-ok').onclick = fermer; return; }
  if (chemin.length < 2) { corps.innerHTML = '<p>Pas encore de chemin parcouru.</p><button id="vr-ok">Fermer</button>'; corps.querySelector('#vr-ok').onclick = fermer; return; }
  corps.innerHTML = `<p class="h" style="margin:0 0 10px;font-size:13px">Vidéo de 15 secondes à 1 minute selon la longueur du voyage : la caméra suit ton personnage de près sur la carte en relief (plus vite en avion ou en train qu’à pied), avec la date et le temps de travail qui défilent. Garde cette page ouverte pendant la fabrication (une à quelques minutes).</p>
    <div class="vr-barre"><div id="vr-rempli"></div></div><p id="vr-etat" class="h" style="font-size:13px">Chargement de la carte…</p><button id="vr-stop" class="petit">Annuler</button>`;
  corps.querySelector('#vr-stop').onclick = fermer;
  const debut = Date.now();
  fabriquerVideo({
    chemin, segments: segs(ctx), minFin: minutesTotal(ctx), couleur: couleurTrace(ctx.boutique?.porte), nom: nomPerso(ctx), look: ctx.boutique?.porte || {},
    annule: () => annule,
    progres: (f) => {
      const r = corps.querySelector('#vr-rempli'), e = corps.querySelector('#vr-etat');
      if (r) r.style.width = `${(f * 100).toFixed(1)} %`.replace(' ', '');
      if (e) { const s = ((Date.now() - debut) / 1000) * (1 / f - 1); e.textContent = `Fabrication… ${Math.floor(f * 100)} %${f > 0.03 ? ` · encore ${s < 60 ? `${Math.ceil(s)} s` : `${Math.ceil(s / 60)} min`}` : ''}`; }
    },
  }).then((blob) => {
    if (annule) return;
    url = URL.createObjectURL(blob);
    const nomFichier = `recap-voyage-${new Date().toISOString().slice(0, 10)}.mp4`;
    const fichier = new File([blob], nomFichier, { type: 'video/mp4' });
    const partage = navigator.canShare?.({ files: [fichier] });
    corps.innerHTML = `<video src="${url}" controls playsinline autoplay muted loop style="width:100%;max-height:60vh;border-radius:12px;background:#000"></video>
      <div class="deux" style="margin-top:10px">${partage ? '<button id="vr-part">Enregistrer ou partager</button>' : ''}<a class="bouton" id="vr-tel" href="${url}" download="${nomFichier}">Télécharger</a></div>
      <button id="vr-ok" class="petit" style="margin-top:8px">Fermer</button>`;
    corps.querySelector('#vr-ok').onclick = fermer;
    corps.querySelector('#vr-part')?.addEventListener('click', () => navigator.share({ files: [fichier], title: 'Mon voyage' }).catch(() => {}));
  }).catch((e) => {
    if (annule) return;
    corps.innerHTML = `<p class="erreur">${esc(e?.message || 'La vidéo n’a pas pu être fabriquée.')}</p><button id="vr-ok">Fermer</button>`;
    corps.querySelector('#vr-ok').onclick = fermer;
  });
}
