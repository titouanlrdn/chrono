import L from 'leaflet';
import { esc } from '../defauts.js';
import { segmentsParJour, formatDuree } from '../temps.js';
import { decoder, couper, etatTrajet, minutesTravaillees, trajetActif, debutProchainTrajet, etapeMarche, VOYAGE_OBLIGATOIRE } from '../voyage.js';
import { construireVoyageObligatoire, routeAPied, chercherLieux, lieuProche } from '../routage.js';

const ICONE_MARCHE = `<svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#fbf9f4" stroke="#1c1917" stroke-width="2"/>
  <g fill="none" stroke="#1c1917" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="17" cy="8.5" r="2.2" fill="#1c1917" stroke="none"/>
  <path d="M16.5 12l-1.5 6 3 3 1 5M15 18l-3 6M16.5 12l3.5 3 3 .5M16.5 12l-3.5 2.5-1.5 3"/></g></svg>`;
const ICONE_BATEAU = `<svg viewBox="0 0 32 32" width="36" height="36" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#e8f1fb" stroke="#1f4fa8" stroke-width="2"/>
  <path d="M7 19h18l-3 5H10z" fill="#1f4fa8"/><path d="M16 6v12M16 7l7 9h-7z" fill="#fbf9f4" stroke="#1f4fa8" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M6 26.5c2 0 2-1 4-1s2 1 4 1 2-1 4-1 2 1 4 1 2-1 4-1" fill="none" stroke="#5bb8f0" stroke-width="1.4" stroke-linecap="round"/></svg>`;
const ICONE_ARRIVE = `<svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#fbf9f4" stroke="#1c1917" stroke-width="2"/>
  <path d="M11 25V7" stroke="#1c1917" stroke-width="2.2" stroke-linecap="round"/><path d="M11 8h11l-2.5 3.5L22 15H11z" fill="#3fa34d"/></svg>`;

const V = {
  carte: null, el: null, signature: null, route: null, fait: null, perso: null, etapes: [],
  cadre: false, suivre: false, calcul: false, erreur: '', lieux: new Map(), lieuDemande: null, resultats: null, recherche: '',
};

const nomPerso = (ctx) => ctx.reglages.nomPersonnage || 'Le voyageur';
const minutesTotal = (ctx) => minutesTravaillees(segmentsParJour(ctx.blocs, ctx.enCours, ctx.maintenant));
const libelleEtape = (e) => (e.type === 'bateau' ? `Ferry de nuit : ${e.de} → ${e.a}` : `À pied : ${e.de} → ${e.a}`);
const km = (x) => `${Math.round(x).toLocaleString('fr-FR')} km`;
const cleLieu = (p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;

function creerCarte() {
  V.el = document.createElement('div');
  V.el.className = 'carte-voyage';
  V.carte = L.map(V.el, { zoomControl: true, attributionControl: true, worldCopyJump: false }).setView([45.5, 4.5], 5);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(V.carte);
  V.carte.attributionControl.setPrefix(false);
  V.carte.on('dragstart', () => { V.suivre = false; });
}

function dessinerTrajet(t) {
  const sig = t.id + ':' + t.etapes.map((e) => e.poly.length).join(',');
  if (sig === V.signature) return;
  V.signature = sig;
  V.route?.remove();
  V.route = L.layerGroup().addTo(V.carte);
  V.etapes = t.etapes.map((e) => decoder(e.poly));
  t.etapes.forEach((e, i) => {
    L.polyline(V.etapes[i], e.type === 'bateau'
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
  V.cadre = false;
}

function placerPerso(t, et, ctx) {
  const traces = V.etapes.map((pts, i) => (i < et.etape ? pts : i === et.etape ? couper(pts, et.fractionEtape * t.etapes[i].km)[0] : null)).filter(Boolean);
  V.fait?.remove();
  V.fait = L.layerGroup(traces.map((pts, i) => L.polyline(pts, { color: t.etapes[i].type === 'bateau' ? '#1f4fa8' : '#1c1917', weight: 4.5, opacity: 0.9 }))).addTo(V.carte);
  const html = et.arrive ? ICONE_ARRIVE : et.enMer ? ICONE_BATEAU : ICONE_MARCHE;
  const pz = ctx.programme?.pauses?.at(-1);
  const travaille = !!ctx.enCours || (!!ctx.programme && !(pz && pz.a == null));
  const icon = L.divIcon({ className: `perso ${travaille && !et.arrive ? 'avance' : ''} ${et.enMer ? 'mer' : ''}`, html, iconSize: [36, 36], iconAnchor: [18, 18] });
  if (!V.perso) V.perso = L.marker(et.pos, { icon, zIndexOffset: 1000, keyboard: false }).addTo(V.carte);
  else { V.perso.setLatLng(et.pos); if (V.perso._html !== html + travaille) V.perso.setIcon(icon); }
  V.perso._html = html + travaille;
  V.perso.bindTooltip(nomPerso(ctx));
  if (!V.cadre) { V.cadre = true; V.carte.fitBounds(L.latLngBounds(V.etapes.flat()), { padding: [24, 24] }); }
  else if (V.suivre) V.carte.panTo(et.pos, { animate: true });
}

function texteLieu(t, et) {
  const e = t.etapes[et.etape];
  if (et.arrive) return `Arrivé : ${t.arrivee?.nom || e.a}`;
  if (et.enMer) return `En mer, entre ${e.de} et ${e.a}`;
  if (et.minFaites === 0) return `Au départ : ${t.depart?.nom || e.de}`;
  const k = cleLieu(et.pos);
  if (V.lieux.has(k)) return V.lieux.get(k) ? `Près de ${V.lieux.get(k)}` : `Entre ${e.de} et ${e.a}`;
  if (V.lieuDemande !== k) {
    V.lieuDemande = k;
    lieuProche(et.pos).then((n) => { V.lieux.set(k, n); const z = document.querySelector('#v-lieu'); if (z && V.lieuDemande === k) z.textContent = n ? `Près de ${n}` : `Entre ${e.de} et ${e.a}`; });
  }
  return `Entre ${e.de} et ${e.a}`;
}

function barre(t, et) {
  return t.etapes.map((e, i) => {
    const f = i < et.etape ? 1 : i === et.etape ? et.fractionEtape : 0;
    return `<span class="vb ${e.type}" style="flex:${e.dureeMin}"><i style="width:${(f * 100).toFixed(2)}%"></i></span>`;
  }).join('');
}

function chiffres(t, et) {
  return {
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
  for (const [sel, txt] of Object.entries(chiffres(t, et))) { const n = zone.querySelector(sel); if (n && n.textContent !== txt) n.textContent = txt; }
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

export function rendreVoyage(zone, ctx) {
  if (!V.carte) creerCarte();
  const voyages = ctx.voyages;
  const t = trajetActif(voyages);
  const obligatoire = voyages?.trajets?.find((x) => x.id === VOYAGE_OBLIGATOIRE.id);
  if (ctx.confirme && !obligatoire && !V.calcul && !V.erreur) calculerObligatoire(ctx);
  // tracé enregistré en ligne droite faute de réseau : on retente une fois par ouverture
  if (obligatoire?.approx && !V.retente && location.protocol !== 'file:') {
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
      ${V.erreur ? '<button id="v-reessai" style="margin-top:10px">Réessayer</button>' : '<div class="cf-s">ENC Blomet → Toulon → Cargèse → Marseille</div>'}</div>
      <div id="v-place"></div></div>`;
    zone.querySelector('#v-place').replaceWith(V.el);
    V.carte.invalidateSize();
    zone.querySelector('#v-reessai')?.addEventListener('click', () => { V.erreur = ''; calculerObligatoire(ctx); ctx.rafraichir(); });
    brancherNom(zone, ctx);
    return;
  }

  const et = etatTrajet(t, minutesTotal(ctx));
  const ch = chiffres(t, et);
  const etapesHtml = t.etapes.map((e, i) => {
    const etat = et.arrive || i < et.etape ? 'fait' : i === et.etape ? 'cours' : '';
    return `<li class="${etat}"><span class="pt ${e.type}"></span><span class="lib">${esc(libelleEtape(e))}</span><span class="h">${e.type === 'bateau' ? formatDuree(e.dureeMin) + ' en mer' : km(e.km) + ' · ' + formatDuree(e.dureeMin)}</span></li>`;
  }).join('');
  const passes = (voyages.trajets || []).slice(0, -1);
  const suite = et.arrive ? `<div class="cf arrive-v">
      <div class="cf-l">${esc(nomPerso(ctx))} est arrivé</div>
      <div class="cf-v" style="font-size:20px">${esc(t.arrivee?.nom || '')}</div>
      <div class="sous">Nouveau trajet</div>
      <p class="h" style="margin:0 0 8px;font-size:13px">Il repartira d'ici, à pied, avec tes prochaines heures de travail.</p>
      <form id="v-form" class="deux"><input id="v-dest" placeholder="Ville, adresse, lieu…" value="${esc(V.recherche)}" maxlength="120"><button type="submit">Chercher</button></form>
      <div id="v-res">${V.resultats ? (V.resultats.length ? V.resultats.map((r, i) => `<button class="res" data-r="${i}"><b>${esc(r.nom)}</b><span class="h">${esc(r.detail)}</span></button>`).join('') : '<p class="h">Aucun lieu trouvé.</p>') : ''}</div>
      <p class="erreur" id="v-msg" role="status">${V.calcul ? 'Calcul de l\'itinéraire…' : esc(V.erreur)}</p></div>` : '';

  zone.dataset.arrive = et.arrive ? '1' : '0';
  zone.innerHTML = `<div class="voyage">${nomCarte}
    <div class="cf entete-v">
      <div class="cf-l">${esc(nomPerso(ctx))} · ${esc(t.nom)}</div>
      <div class="cf-v lieu-v" id="v-lieu">${esc(ch['#v-lieu'])}</div>
      <div class="cf-s" id="v-etape">${esc(ch['#v-etape'])}</div>
      <div class="barre-v" id="v-barre">${barre(t, et)}</div>
      <div class="ligne-v"><b id="v-pct">${ch['#v-pct']}</b><span id="v-km">${ch['#v-km']}</span><span id="v-reste">${ch['#v-reste']}</span></div>
      ${t.approx ? '<p class="h" style="font-size:12px;margin:8px 0 0">Tracé approximatif (calcul à pied indisponible). <button class="petit" id="v-recalc">Recalculer</button></p>' : ''}
    </div>
    <div class="outils-v"><button id="v-suivre" class="${V.suivre ? 'actif' : ''}">Suivre ${esc(nomPerso(ctx))}</button><button id="v-tout">Tout le trajet</button></div>
    <div id="v-place"></div>
    ${suite}
    <div class="sous">Étapes</div><ol class="etapes-v">${etapesHtml}</ol>
    ${passes.length ? `<div class="sous">Trajets terminés</div><ul class="passes-v">${passes.map((p) => `<li>${esc(p.nom)}</li>`).join('')}</ul>` : ''}
    <p class="h" style="font-size:12px">Une heure de travail = 5 km à pied. Les ferries de nuit avancent avec ton travail : 10 h 11 pour Toulon → Ajaccio, 13 h pour Ajaccio → Marseille.</p>
  </div>`;
  zone.querySelector('#v-place').replaceWith(V.el);
  V.carte.invalidateSize();
  dessinerTrajet(t);
  placerPerso(t, et, ctx);
  requestAnimationFrame(() => V.carte.invalidateSize());

  zone.querySelector('#v-suivre').onclick = (e) => { V.suivre = !V.suivre; e.currentTarget.classList.toggle('actif', V.suivre); if (V.suivre) V.carte.setView(et.pos, Math.max(V.carte.getZoom(), 11)); };
  zone.querySelector('#v-tout').onclick = () => { V.suivre = false; zone.querySelector('#v-suivre').classList.remove('actif'); V.carte.fitBounds(L.latLngBounds(V.etapes.flat()), { padding: [24, 24] }); };
  zone.querySelector('#v-recalc')?.addEventListener('click', async () => {
    if (t.id !== VOYAGE_OBLIGATOIRE.id) return;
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
      const depart = V.etapes.at(-1).at(-1);
      V.calcul = true; V.erreur = ''; ctx.rafraichir();
      const route = await routeAPied(depart, r.pos);
      V.calcul = false;
      if (route.approx) { V.erreur = 'Itinéraire à pied introuvable vers ce lieu. Essaie une autre destination.'; ctx.rafraichir(); return; }
      const de = t.arrivee?.nom?.split(',')[0] || 'Départ';
      const nouveau = { id: ctx.nouvelId(), nom: `${de} → ${r.nom}`, debutMin: debutProchainTrajet(voyages), depart: { nom: de, pos: depart }, arrivee: { nom: r.nom, pos: r.pos }, approx: false, etapes: [etapeMarche(de, r.nom, route.points)] };
      V.resultats = null; V.recherche = '';
      ctx.appliquer([{ op: 'set', cle: 'voyages', valeur: { ...voyages, trajets: [...voyages.trajets, nouveau] } }]);
    });
  }
  brancherNom(zone, ctx);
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
