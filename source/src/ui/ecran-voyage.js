import L from 'leaflet';
import { esc } from '../defauts.js';
import { segmentsParJour, formatDuree } from '../temps.js';
import { travailRestantMin } from '../programme.js';
import { decoder, couper, etatTrajet, minutesTravaillees, trajetActif, debutProchainTrajet, etapeMarche, mettreANiveauObligatoire, minutesDepuis, bornesEtape, minutesAuPoint, densifier, tronquer, encoder, simplifier, kmParType, VOYAGE_OBLIGATOIRE } from '../voyage.js';
import { compacterTrajet, etatAutre } from '../partage.js';
import { construireVoyageObligatoire, chercherLieux, lieuProche, itineraires } from '../routage.js';

// Petit bonhomme rouge façon figurine, vu de trois quarts du dessus (lumière en haut à gauche).
const DEFS = `<defs>
  <radialGradient id="bh-tete" cx="38%" cy="28%" r="78%"><stop offset="0" stop-color="#ffb3bb"/><stop offset=".22" stop-color="#ff5b6d"/><stop offset=".62" stop-color="#df1d37"/><stop offset="1" stop-color="#8d0719"/></radialGradient>
  <radialGradient id="bh-corps" cx="35%" cy="22%" r="85%"><stop offset="0" stop-color="#ff7a88"/><stop offset=".5" stop-color="#e0213a"/><stop offset="1" stop-color="#8a0618"/></radialGradient>
  <radialGradient id="bh-epaules" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#ff8f9b"/><stop offset="1" stop-color="#e0263e"/></radialGradient>
  <linearGradient id="bh-membre" x1="0" x2="1"><stop offset="0" stop-color="#ff5d6e"/><stop offset=".55" stop-color="#d51b34"/><stop offset="1" stop-color="#8f0a1d"/></linearGradient>
  <linearGradient id="bh-coque" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5d6e"/><stop offset=".6" stop-color="#d41a33"/><stop offset="1" stop-color="#7d0616"/></linearGradient>
  <linearGradient id="bh-pont" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e3c4"/><stop offset="1" stop-color="#d9b98a"/></linearGradient>
  <radialGradient id="bh-ombre"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>`;
const jambe = (cls, hx, hy, fx, fy, fond) => `<g class="${cls}">
  <path d="M${hx} ${hy} L${fx} ${fy}" stroke="${fond ? '#9c0c20' : 'url(#bh-membre)'}" stroke-width="5.2" stroke-linecap="round"/>
  <ellipse cx="${fx + 1.6}" cy="${fy + 0.6}" rx="3.6" ry="2.2" fill="${fond ? '#8a0a1c' : '#c4142d'}"/></g>`;
const bras = (cls, sx, sy, mx, my, fond) => `<g class="${cls}">
  <path d="M${sx} ${sy} L${mx} ${my}" stroke="${fond ? '#a10e23' : 'url(#bh-membre)'}" stroke-width="4.2" stroke-linecap="round"/>
  <circle cx="${mx}" cy="${my}" r="2.4" fill="${fond ? '#930b1f' : '#d81d36'}"/></g>`;
const BONHOMME = (pose) => `<svg class="bh ${pose}" viewBox="0 0 48 58" width="40" height="48" aria-hidden="true">${DEFS}
  <ellipse cx="24" cy="50" rx="14" ry="5.5" fill="url(#bh-ombre)"/>
  <g class="corps-bh">
    ${bras('bras bd', 30.5, 27, 34, 37, true)}
    ${jambe('jambe jd', 27, 38, 28.5, 47, true)}
    ${jambe('jambe jg', 21, 38, 19.5, 47.5, false)}
    <path d="M15.5 27 Q15 41 24 41.5 Q33 41 32.5 27 Z" fill="url(#bh-corps)"/>
    <ellipse cx="24" cy="26.5" rx="9.2" ry="4.6" fill="url(#bh-epaules)"/>
    ${pose === 'accueil' ? bras('bras bg', 17, 27, 9, 30, false) : bras('bras bg', 17, 27, 14, 37.5, false)}
    <ellipse cx="24" cy="24.6" rx="5" ry="2.3" fill="#7d0616" opacity=".35"/>
    <circle cx="24" cy="15" r="10" fill="url(#bh-tete)"/>
    <ellipse cx="20.5" cy="10" rx="3.6" ry="2.2" fill="#fff" opacity=".55" transform="rotate(-25 20.5 10)"/>
  </g></svg>`;
const BATEAU = `<svg class="bh bateau-bh" viewBox="0 0 64 58" width="54" height="49" aria-hidden="true">${DEFS}
  <ellipse cx="32" cy="47" rx="27" ry="7" fill="url(#bh-ombre)"/>
  <path class="vagues-bh" d="M2 50c4 0 4-2 8-2s4 2 8 2 4-2 8-2 4 2 8 2 4-2 8-2 4 2 8 2 4-2 8-2 4 2 8 2" fill="none" stroke="#e8f4fd" stroke-width="1.8" stroke-linecap="round" opacity=".9"/>
  <g class="houle-bh">
    <path d="M5 33 Q8 47 32 47 Q54 47 60 31 Z" fill="url(#bh-coque)"/>
    <path d="M5 33 Q30 20 60 31 Q56 41 32 41 Q10 41 5 33 Z" fill="url(#bh-pont)"/>
    <path d="M5 33 Q30 20 60 31" fill="none" stroke="#ff8f9b" stroke-width="1.6" stroke-linecap="round"/>
    <ellipse cx="32" cy="36" rx="3" ry="1.4" fill="#5a3a1a" opacity=".5"/>
    <path d="M32 36 L33 5" stroke="#7a4f24" stroke-width="2" stroke-linecap="round"/>
    <path d="M34 7 Q49 18 50 31 L34 34 Z" fill="#fffdf8"/><path d="M34 7 Q49 18 50 31" fill="none" stroke="#e2dccf" stroke-width="1"/>
    <path d="M31 9 Q20 20 20 33 L31 35 Z" fill="#efe6d6"/>
    <circle cx="44" cy="35" r="5.2" fill="url(#bh-tete)"/><ellipse cx="42.4" cy="32.6" rx="1.8" ry="1.1" fill="#fff" opacity=".55"/>
  </g></svg>`;

const AVION = `<svg class="bh avion-bh" viewBox="0 0 64 52" width="56" height="46" aria-hidden="true">${DEFS}
  <ellipse class="ombre-av" cx="32" cy="47" rx="16" ry="3.5" fill="url(#bh-ombre)"/>
  <g class="vol-bh">
    <path d="M27 24 L14 38 Q12 41 16 40 L36 27 Z" fill="#b8112a"/>
    <path d="M10 22 L4 13 Q3 11 6 12 L16 20 Z" fill="#b8112a"/>
    <path d="M6 22 Q6 17 13 17 L50 17 Q60 18 61 22 Q60 26 50 27 L13 27 Q6 27 6 22 Z" fill="url(#bh-coque)"/>
    <path d="M12 19.2 L50 19.2 Q57 19.6 59 21" fill="none" stroke="#ff9aa6" stroke-width="1.4" stroke-linecap="round" opacity=".8"/>
    <path d="M27 20 L40 6 Q42 3 44 5 L36 21 Z" fill="url(#bh-corps)"/>
    <path d="M52 19.5 Q57 20 58.5 22 L52 22 Z" fill="#cfe7f7"/>
    ${[20, 26, 32, 38, 44].map((x) => `<circle cx="${x}" cy="21.8" r="1.2" fill="#fde8ea"/>`).join('')}
    <ellipse cx="5.5" cy="22" rx="1.4" ry="2.4" fill="#ffd8a8" class="flamme"/>
  </g></svg>`;

const TRAIN = `<svg class="bh train-bh" viewBox="0 0 70 50" width="60" height="43" aria-hidden="true">${DEFS}
  <ellipse cx="35" cy="44" rx="30" ry="4" fill="url(#bh-ombre)"/>
  <g class="rails-bh"><path d="M2 41 H68" stroke="#6b645c" stroke-width="1.6"/>${[6, 16, 26, 36, 46, 56, 66].map((x) => `<path d="M${x} 39 v4" stroke="#8a8278" stroke-width="2"/>`).join('')}</g>
  <g class="roule-bh">
    <path d="M6 16 Q6 10 13 10 L52 10 Q64 11 66 24 L66 32 Q66 36 62 36 L10 36 Q6 36 6 32 Z" fill="url(#bh-coque)"/>
    <path d="M10 12 L52 12 Q61 13 63.5 21" fill="none" stroke="#ff9aa6" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>
    <path d="M55 15 Q61.5 16.5 63.6 23 L55 23 Z" fill="#cfe7f7"/>
    ${[12, 22, 32, 42].map((x) => `<rect x="${x}" y="16" width="7" height="7" rx="1.5" fill="#cfe7f7"/>`).join('')}
    <path d="M6 27 H66" stroke="#fbf9f4" stroke-width="2.2"/>
    <circle cx="16" cy="37.5" r="3.2" fill="#3b3631"/><circle cx="28" cy="37.5" r="3.2" fill="#3b3631"/>
    <circle cx="46" cy="37.5" r="3.2" fill="#3b3631"/><circle cx="58" cy="37.5" r="3.2" fill="#3b3631"/>
  </g></svg>`;

const ROUGES = ['7d0616', '8a0618', '8a0a1c', '8d0719', '8f0a1d', '930b1f', '9c0c20', 'a10e23', 'c4142d', 'd41a33', 'd51b34', 'd81d36', 'df1d37', 'e0213a', 'e0263e', 'ff5b6d', 'ff5d6e', 'ff7a88', 'ff8f9b', 'ffb3bb'];
/** Même figurine en bleu, pour les autres voyageurs (identifiants de dégradés distincts). */
const bleuir = (svg) => svg.replace(/bh-/g, 'bb-').replace(new RegExp(`#(${ROUGES.join('|')})`, 'g'), (_, h) => `#${h.slice(4)}${h.slice(2, 4)}${h.slice(0, 2)}`);

const V = {
  carte: null, el: null, signature: null, route: null, fait: null, perso: null, etapes: [],
  cadre: false, suivre: false, autres: [], autresT: 0, autresCouche: null, calcul: false, erreur: '', lieux: new Map(), lieuDemande: null, resultats: null, recherche: '',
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
  V.carte = L.map(V.el, { zoomControl: true, attributionControl: true, worldCopyJump: false }).setView([45.5, 4.5], 5);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(V.carte);
  V.carte.attributionControl.setPrefix(false);
  V.carte.on('dragstart', () => { V.suivre = false; });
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
  V.passes.forEach(({ etapes }) => { const p = etapes.at(-1)?.at(-1); if (p) L.circleMarker(p, { radius: 4, color: '#1c1917', weight: 2, fillColor: '#fbf9f4', fillOpacity: 1 }).addTo(V.route); });
  t.etapes.forEach((e, i) => {
    L.polyline(V.etapes[i], e.type === 'train'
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
    vus.add(k);
    L.circleMarker(p, { radius: i === 0 || i === points.length - 1 ? 6 : 4.5, color: '#1c1917', weight: 2, fillColor: i === points.length - 1 ? '#3fa34d' : '#fbf9f4', fillOpacity: 1 })
      .bindTooltip(etapes[i]).addTo(V.route);
  });
  // zone large et invisible pour survoler ou toucher le chemin
  t.etapes.forEach((e, i) => {
    const zone = L.polyline(V.etapes[i], { color: '#000', weight: 22, opacity: 0, lineCap: 'round' }).addTo(V.route);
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
  const couches = [];
  for (const { t: tr, etapes } of [...(V.passes || []), { t, etapes: V.etapes }]) {
    const eA = etatTrajet(tr, total - rec), eB = etatTrajet(tr, total);
    etapes.forEach((pts, i) => {
      const kA = bornesEtape(tr, i, eA), kB = bornesEtape(tr, i, eB);
      if (kA > 0) couches.push(L.polyline(couper(pts, kA)[0], { color: COULEUR_FAIT[tr.etapes[i].type] || '#1c1917', weight: 4.5, opacity: 0.9, interactive: false }));
      if (kB > kA) couches.push(L.polyline(couper(couper(pts, kB)[0], kA)[1], { color: '#e0213a', weight: 5.5, opacity: 0.95, interactive: false }));
    });
  }
  // en vert : où il sera à la fin du minuteur en cours
  const resteProg = ctx.programme ? travailRestantMin(ctx.programme, ctx.maintenant) : 0;
  V.minuteur?.remove(); V.minuteur = null;
  if (resteProg > 0 && !et.arrive) {
    const etF = etatTrajet(t, et.minFaites + t.debutMin + resteProg);
    const vert = [];
    V.etapes.forEach((pts, i) => {
      const kA = bornesEtape(t, i, et), kB = bornesEtape(t, i, etF);
      if (kB > kA) vert.push(L.polyline(couper(couper(pts, kB)[0], kA)[1], { color: '#2f9e44', weight: 6, opacity: 0.9, interactive: false }));
    });
    vert.push(L.circleMarker(etF.pos, { radius: 7, color: '#fff', weight: 2.5, fillColor: '#2f9e44', fillOpacity: 1 })
      .bindTooltip(`Fin du minuteur : +${km(etF.kmFaits - et.kmFaits)}`, { direction: 'top', offset: [0, -6] }));
    V.minuteur = L.layerGroup(vert).addTo(V.carte);
  }
  V.ctx = ctx; V.t = t; V.et = et;
  V.fait = L.layerGroup(couches).addTo(V.carte);
  const html = et.enTrain ? TRAIN : et.enVol ? AVION : et.enMer ? BATEAU : BONHOMME(et.arrive || et.immobile ? 'accueil' : 'marche');
  const pz = ctx.programme?.pauses?.at(-1);
  const travaille = !!ctx.enCours || (!!ctx.programme && !(pz && pz.a == null));
  const bouge = travaille && !et.arrive && !et.immobile;
  // il regarde dans le sens de la marche (vers l'est par défaut)
  const pts = V.etapes[et.etape], cour = traces.at(-1) || pts;
  const devant = couper(pts, Math.min(t.etapes[et.etape].km, et.fractionEtape * t.etapes[et.etape].km + 2))[0].at(-1);
  const derriere = cour.at(-2) || cour[0];
  const gauche = (devant[1] - derriere[1]) < -1e-6;
  const icon = et.enTrain
    ? L.divIcon({ className: `perso rail ${bouge ? 'avance' : ''} ${gauche ? 'gauche' : ''}`, html, iconSize: [60, 43], iconAnchor: [30, 38] })
    : et.enVol
    ? L.divIcon({ className: `perso air ${bouge ? 'avance' : ''} ${gauche ? 'gauche' : ''}`, html, iconSize: [56, 46], iconAnchor: [28, 40] })
    : et.enMer
    ? L.divIcon({ className: `perso mer ${bouge ? 'avance' : ''} ${gauche ? 'gauche' : ''}`, html, iconSize: [54, 49], iconAnchor: [27, 41] })
    : L.divIcon({ className: `perso ${bouge ? 'avance' : ''} ${gauche ? 'gauche' : ''}`, html, iconSize: [40, 48], iconAnchor: [20, 41] });
  if (!V.perso) V.perso = L.marker(et.pos, { icon, zIndexOffset: 1000, keyboard: false }).addTo(V.carte);
  else { V.perso.setLatLng(et.pos); if (V.perso._html !== html + bouge + gauche) V.perso.setIcon(icon); }
  V.perso._html = html + bouge + gauche;
  V.perso.bindTooltip(nomPerso(ctx));
  if (!V.cadre) { V.cadre = true; V.carte.fitBounds(L.latLngBounds(V.etapes.flat()), { padding: [24, 24] }); }
  else if (V.suivre) V.carte.panTo(et.pos, { animate: true });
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
    '#v-etape': et.arrive ? 'Arrivé' : `Étape ${et.etape + 1}/${t.etapes.length} · ${libelleEtape(t.etapes[et.etape])}`,
  };
}

/** Mise à jour légère, chaque seconde pendant le travail. Renvoie false si un rendu complet est nécessaire. */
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
  return { travaille, minTotal: Math.round(total * 1000) / 1000, trajetActif: compacterTrajet(t), chemin: { fait, reste }, nom: nomPerso(ctx), trajet: t.nom, pos: et.pos, pct: et.pct, km24: kmEntre(ctx.voyages, total - r, total),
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
      });
    } catch { /* pas de direct : on relit toutes les minutes */ }
  }
  if (Date.now() - V.autresT < 60e3) return;
  V.autresT = Date.now();
  ctx.partage.lire().then((l) => { V.autres = l; dessinerAutres(); const z = document.querySelector('#v-autres'); if (z) z.innerHTML = listeAutres(); }).catch(() => {});
}

/** Icône d'un autre voyageur selon son moyen de transport, animée s'il travaille. */
function iconeAutre(a, et) {
  const mode = et?.enTrain ? 'train' : et?.enVol ? 'avion' : et?.enMer ? 'mer' : 'pied';
  const avance = a.travaille && et && !et.arrive;
  const cle = `${mode}:${avance}:${a.gauche}`;
  if (a._cle === cle) return null;
  a._cle = cle;
  const html = bleuir(mode === 'train' ? TRAIN : mode === 'avion' ? AVION : mode === 'mer' ? BATEAU : BONHOMME(et?.arrive ? 'accueil' : 'marche'));
  const cls = `perso autre ${avance ? 'avance' : ''} ${a.gauche ? 'gauche' : ''} ${{ train: 'rail', avion: 'air', mer: 'mer', pied: '' }[mode]}`;
  const taille = { train: [[60, 43], [30, 38]], avion: [[56, 46], [28, 40]], mer: [[54, 49], [27, 41]], pied: [[40, 48], [20, 41]] }[mode];
  return L.divIcon({ className: cls, html, iconSize: taille[0], iconAnchor: taille[1] });
}

function dessinerAutres() {
  if (!V.carte) return;
  V.autresCouche?.remove();
  const now = Date.now();
  const traits = V.autres.flatMap((a) => [
    ...(a.chemin?.fait || []).map((f) => L.polyline(densifier(decoder(f)), { color: '#3b6fd8', weight: 3, opacity: 0.75, interactive: false })),
    ...(a.chemin?.reste ? [L.polyline(densifier(decoder(a.chemin.reste)), { color: '#3b6fd8', weight: 2.5, opacity: 0.6, dashArray: '5 7', interactive: false })] : []),
  ]);
  const marqueurs = V.autres.filter((a) => Array.isArray(a.pos)).map((a) => {
    const et = etatAutre(a, now);
    a._cle = null;
    a.marqueur = L.marker(et?.pos || a.pos, { icon: iconeAutre(a, et), zIndexOffset: 500, keyboard: false })
      .bindTooltip(esc(a.nom) + (a.travaille ? ' · au travail' : ''), { permanent: true, direction: 'top', offset: [0, -40], className: `nom-autre ${a.travaille ? 'actif' : ''}` });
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
    if (Math.abs(prev.lng - et.pos[1]) > 1e-7) a.gauche = et.pos[1] < prev.lng;
    a.marqueur.setLatLng(et.pos);
    const ic = iconeAutre(a, et);
    if (ic) a.marqueur.setIcon(ic);
  }
}
function listeAutres() {
  if (!V.autres.length) return '<p class="h" style="font-size:13px">Personne d\'autre en route pour l\'instant.</p>';
  return `<ol class="autres-v">${[...V.autres].sort((a, b) => (b.pct || 0) - (a.pct || 0)).map((a) => `<li><b>${esc(a.nom)}${a.travaille ? ' <span class="point-actif" title="Au travail"></span>' : ''}</b><span class="h">${esc(a.etape || a.trajet || '')}</span><span class="num">${(a.pct || 0).toFixed(1).replace('.', ',')} %${a.km_24h ? ` · ${Math.round(a.km_24h)} km en 24 h` : ''}</span></li>`).join('')}</ol>`;
}

export function rendreVoyage(zone, ctx) {
  if (!V.carte) creerCarte();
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
  const etapesHtml = t.etapes.map((e, i) => {
    const etat = et.arrive || i < et.etape ? 'fait' : i === et.etape ? 'cours' : '';
    return `<li class="${etat}"><span class="pt ${e.type}"></span><span class="lib">${esc(libelleEtape(e))}</span><span class="h">${e.type === 'train' ? km(e.km) + ' · ' + formatDuree(e.dureeMin) + ' de train' : e.type === 'avion' ? km(e.km) + ' · ' + formatDuree(e.dureeMin) + ' de vol' : e.type === 'bateau' ? formatDuree(e.dureeMin) + ' en mer' : e.type === 'sejour' ? formatDuree(e.dureeMin) + ' sur place' : km(e.km) + ' · ' + formatDuree(e.dureeMin)}</span></li>`;
  }).join('');
  const passes = (voyages.trajets || []).slice(0, -1);
  const ouvert = et.arrive || V.formOuvert;
  const optionsHtml = V.options ? (V.options.length ? V.options.map((o, i) => `<div class="option-v" data-i="${i}">
        <div><b>${{ rapide: 'Le plus rapide (combiné)', pied: 'Itinéraire à pied', avion: 'Itinéraire en avion', train: 'Itinéraire en train', bateau: 'Itinéraire avec bateau' }[o.type]}</b><span class="h">${esc(o.resume)}</span>
        <span class="h">${km(o.etapes.reduce((x, e) => x + e.km, 0))} · <b>${formatDuree(o.heures * 60)} de travail</b></span></div>
        <button data-choix="${i}" class="${i === 0 ? 'actif' : ''}">Choisir</button></div>`).join('') : '<p class="h">Aucun itinéraire trouvé vers ce lieu.</p>') : '';
  const suite = `<div class="cf ${et.arrive ? 'arrive-v' : ''} dest-v">
      ${et.arrive ? `<div class="cf-l">${esc(nomPerso(ctx))} est arrivé</div><div class="cf-v" style="font-size:20px">${esc(t.arrivee?.nom || '')}</div>` : ''}
      ${ouvert ? `<div class="sous" ${et.arrive ? '' : 'style="margin-top:0"'}>Nouvelle destination</div>
      <p class="h" style="margin:0 0 8px;font-size:13px">${esc(nomPerso(ctx))} repart de là où il est. Tout le chemin déjà fait est gardé.</p>
      <form id="v-form" class="deux"><input id="v-dest" placeholder="Ville, adresse, lieu…" value="${esc(V.recherche)}" maxlength="120"><button type="submit">Chercher</button></form>
      <div id="v-res">${!V.options && V.resultats ? (V.resultats.length ? V.resultats.map((r, i) => `<button class="res" data-r="${i}"><b>${esc(r.nom)}</b><span class="h">${esc(r.detail)}</span></button>`).join('') : '<p class="h">Aucun lieu trouvé.</p>') : ''}</div>
      ${V.options ? `<div class="sous">Vers ${esc(V.choixLieu?.nom || '')}</div><div class="options-v">${optionsHtml}</div>` : ''}
      <p class="erreur" id="v-msg" role="status">${V.calcul ? 'Calcul des itinéraires…' : esc(V.erreur)}</p>
      ${et.arrive ? '' : '<button id="v-annuler" class="petit">Garder la destination actuelle</button>'}`
    : '<button id="v-changer">Changer de destination</button>'}
    </div>`;

  zone.dataset.arrive = et.arrive ? '1' : '0';
  zone.innerHTML = `<div class="voyage">${nomCarte}
    <div class="cf entete-v">
      <div class="cf-l">${esc(nomPerso(ctx))} · ${esc(t.nom)}</div>
      <div class="cf-v lieu-v" id="v-lieu">${esc(ch['#v-lieu'])}</div>
      <div class="cf-s" id="v-etape">${esc(ch['#v-etape'])}</div>
      <div class="barre-v" id="v-barre">${barre(t, et)}</div>
      <div class="ligne-v"><b id="v-pct">${ch['#v-pct']}</b><span id="v-km">${ch['#v-km']}</span><span id="v-reste">${ch['#v-reste']}</span></div>
      <div class="ligne-v"><span class="rouge-v"></span><span id="v-24h">${ch['#v-24h']}</span></div>
      <div class="ligne-v" id="v-prog-l" ${ch['#v-prog'] ? '' : 'hidden'}><span class="rouge-v" style="background:#2f9e44"></span><span id="v-prog">${ch['#v-prog']}</span></div>
      <p class="h" style="font-size:12px;margin:6px 0 0">Touche le chemin (ou passe la souris dessus) pour savoir dans combien de temps tu y seras.</p>
      ${t.approx ? '<p class="h" style="font-size:12px;margin:8px 0 0">Tracé approximatif (calcul à pied indisponible). <button class="petit" id="v-recalc">Recalculer</button></p>' : ''}
    </div>
    <div class="cf total-v"><div class="cf-l">Distance totale parcourue</div>
      <div class="cf-v" id="v-tot">${ch['#v-tot']}</div>
      <div class="ligne-v"><span>À pied <b id="v-tot-pied">${ch['#v-tot-pied']}</b></span><span>En train <b id="v-tot-train">${ch['#v-tot-train']}</b></span><span>En bateau <b id="v-tot-mer">${ch['#v-tot-mer']}</b></span><span>En avion <b id="v-tot-air">${ch['#v-tot-air']}</b></span></div></div>
    <div class="outils-v"><button id="v-suivre" class="${V.suivre ? 'actif' : ''}">Suivre ${esc(nomPerso(ctx))}</button><button id="v-tout">Tout le trajet</button></div>
    <div id="v-place"></div>
    ${suite}
    <div class="sous">Étapes</div><ol class="etapes-v">${etapesHtml}</ol>
    ${ctx.partage ? `<div class="sous">Les autres voyageurs</div><div id="v-autres">${listeAutres()}</div>${ctx.partageErreur ? `<p class="h" style="font-size:12px">${esc(ctx.partageErreur)}</p>` : ''}${ctx.reglages.voyagePublic === false ? '<p class="h" style="font-size:12px">Tu es invisible pour les autres (réglages).</p>' : ''}` : ''}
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
  zone.querySelector('#v-tout').onclick = () => { V.suivre = false; zone.querySelector('#v-suivre').classList.remove('actif'); V.carte.fitBounds(L.latLngBounds(V.etapes.flat()), { padding: [24, 24] }); };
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
    zone.querySelectorAll('[data-r]').forEach((b) => b.onclick = async () => {
      const r = V.resultats[+b.dataset.r];
      const total = minutesTotal(ctx);
      const ici = etatTrajet(t, total).pos;
      V.calcul = true; V.erreur = ''; V.choixLieu = r; V.options = null; ctx.rafraichir();
      const depNom = (await lieuProche(ici)) || 'Point de départ';
      let opts = [];
      try { opts = await itineraires(ici, r, { depNom: depNom.split(' (')[0] }); } catch { V.erreur = 'Calcul impossible pour l\'instant. Vérifie ta connexion.'; }
      V.calcul = false; V.options = opts; V.depNom = depNom.split(' (')[0];
      ctx.rafraichir();
    });
    zone.querySelectorAll('[data-choix]').forEach((b) => b.onclick = () => {
      const o = V.options[+b.dataset.choix], r = V.choixLieu;
      const total = minutesTotal(ctx);
      const coupe = tronquer(t, total);
      const avant = [...voyages.trajets.slice(0, -1), coupe];
      const ici = etatTrajet(t, total).pos;
      const nouveau = { id: ctx.nouvelId(), nom: `${V.depNom} → ${r.nom}`, debutMin: debutProchainTrajet({ trajets: avant }), depart: { nom: V.depNom, pos: ici }, arrivee: { nom: r.nom, pos: r.pos }, approx: !!o.approx, etapes: o.etapes };
      V.resultats = null; V.recherche = ''; V.options = null; V.choixLieu = null; V.formOuvert = false; V.apercu?.remove(); V.apercu = null; V.cadre = false;
      ctx.appliquer([{ op: 'set', cle: 'voyages', valeur: { ...voyages, trajets: [...avant, nouveau] } }]);
    });
  }
  zone.querySelector('#v-changer')?.addEventListener('click', () => { V.formOuvert = true; ctx.rafraichir(); setTimeout(() => document.querySelector('#v-dest')?.focus(), 50); });
  zone.querySelector('#v-annuler')?.addEventListener('click', () => { V.formOuvert = false; V.options = null; V.resultats = null; V.recherche = ''; V.apercu?.remove(); V.apercu = null; ctx.rafraichir(); });
  brancherNom(zone, ctx);
}

/** Aperçu des itinéraires proposés : violet pour la marche, orange pour la version avec bateau. */
function dessinerApercu() {
  if (V.apercuDe === V.options && (V.apercu || !V.options)) return;
  V.apercu?.remove(); V.apercu = null; V.apercuDe = V.options;
  if (!V.options?.length) return;
  const couches = [];
  V.options.forEach((o) => o.etapes.forEach((e) => couches.push(L.polyline(densifier(decoder(e.poly)), { color: o.type === 'rapide' ? ({ train: '#e67700', avion: '#1098ad', bateau: '#1f4fa8' }[e.type] || '#2f9e44') : { pied: '#7048e8', avion: '#1098ad', train: '#e67700', bateau: '#c2255c' }[o.type], weight: 4, opacity: 0.85, dashArray: e.type === 'bateau' ? '2 8' : e.type === 'avion' ? '10 8' : null, interactive: false }))));
  V.apercu = L.layerGroup(couches).addTo(V.carte);
  V.carte.fitBounds(L.latLngBounds(V.options.flatMap((o) => o.etapes.flatMap((e) => decoder(e.poly)))), { padding: [24, 24] });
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
