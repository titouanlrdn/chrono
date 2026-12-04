import L from 'leaflet';
import { esc } from '../defauts.js';
import { segmentsParJour, formatDuree } from '../temps.js';
import { decoder, couper, etatTrajet, minutesTravaillees, trajetActif, debutProchainTrajet, etapeMarche, mettreANiveauObligatoire, VOYAGE_OBLIGATOIRE } from '../voyage.js';
import { construireVoyageObligatoire, routeAPied, chercherLieux, lieuProche } from '../routage.js';

// Petit bonhomme rouge façon figurine : tête ronde, corps arrondi, membres animés pendant le travail.
const DEFS = `<defs>
  <radialGradient id="bh-tete" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ff8a96"/><stop offset=".45" stop-color="#ea2a43"/><stop offset="1" stop-color="#a50d22"/></radialGradient>
  <linearGradient id="bh-corps" x1="0" x2="1"><stop offset="0" stop-color="#ff6676"/><stop offset=".5" stop-color="#e3223b"/><stop offset="1" stop-color="#9e0b1f"/></linearGradient>
  <linearGradient id="bh-coque" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6b7a"/><stop offset=".55" stop-color="#df1f38"/><stop offset="1" stop-color="#93091c"/></linearGradient></defs>`;
const membre = (cls, x1, y1, x2, y2, w, c = '#d81b34') => `<g class="${cls}"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/><line x1="${x1 - w * 0.18}" y1="${y1}" x2="${x2 - w * 0.18}" y2="${y2 - 1}" stroke="#ff7d8b" stroke-width="${w * 0.28}" stroke-linecap="round" opacity=".55"/></g>`;
const BONHOMME = (pose) => `<svg class="bh ${pose}" viewBox="0 0 40 60" width="32" height="48" aria-hidden="true">${DEFS}
  <ellipse cx="20" cy="57" rx="10" ry="2.4" fill="#000" opacity=".25"/>
  <g class="corps-bh">
    ${membre('bras bd', 25.5, 22, 28.5, 34, 4.6, '#b8112a')}
    ${membre('jambe jd', 23, 37, 23.5, 52, 5.6, '#b8112a')}
    <ellipse class="pied-d" cx="25" cy="53.6" rx="4" ry="2" fill="#a80e25"/>
    ${membre('jambe jg', 17, 37, 16.5, 52, 5.6)}
    <ellipse class="pied-g" cx="15.2" cy="53.6" rx="4" ry="2" fill="#d01a33"/>
    <rect x="13" y="18" width="14" height="21" rx="6.5" fill="url(#bh-corps)"/>
    ${pose === 'accueil' ? membre('bras bg', 14.5, 22, 7, 30, 4.6) : membre('bras bg', 14.5, 22, 11.5, 34, 4.6)}
    <circle cx="20" cy="10" r="8" fill="url(#bh-tete)"/>
    <ellipse cx="17" cy="6.8" rx="2.6" ry="1.6" fill="#fff" opacity=".45"/>
  </g></svg>`;
const BATEAU = `<svg class="bh bateau-bh" viewBox="0 0 60 52" width="50" height="44" aria-hidden="true">${DEFS}
  <g class="houle-bh">
    <line x1="30" y1="6" x2="30" y2="34" stroke="#8a5a2b" stroke-width="2" stroke-linecap="round"/>
    <path d="M31 7 Q44 18 43 31 L31 31 Z" fill="#fbf9f4" stroke="#d9d2c4" stroke-width=".8"/>
    <path d="M29 10 Q20 20 21 31 L29 31 Z" fill="#f3e9da"/>
    <circle cx="38" cy="25" r="4.2" fill="url(#bh-tete)"/><ellipse cx="36.8" cy="23.6" rx="1.3" ry=".8" fill="#fff" opacity=".5"/>
    <path d="M6 32 H54 Q50 44 40 45 H18 Q9 44 6 32 Z" fill="url(#bh-coque)"/>
    <path d="M9 34 H51" stroke="#ff9aa6" stroke-width="1.4" stroke-linecap="round" opacity=".7"/>
  </g>
  <path class="vagues-bh" d="M2 47c4 0 4-2 8-2s4 2 8 2 4-2 8-2 4 2 8 2 4-2 8-2 4 2 8 2 4-2 8-2" fill="none" stroke="#5bb8f0" stroke-width="1.8" stroke-linecap="round"/></svg>`;

const V = {
  carte: null, el: null, signature: null, route: null, fait: null, perso: null, etapes: [],
  cadre: false, suivre: false, calcul: false, erreur: '', lieux: new Map(), lieuDemande: null, resultats: null, recherche: '',
};

const nomPerso = (ctx) => ctx.reglages.nomPersonnage || 'Le voyageur';
const minutesTotal = (ctx) => minutesTravaillees(segmentsParJour(ctx.blocs, ctx.enCours, ctx.maintenant));
const libelleEtape = (e) => (e.type === 'bateau' ? `Ferry de nuit : ${e.de} → ${e.a}` : e.type === 'sejour' ? `Séjour à ${e.de}` : `À pied : ${e.de} → ${e.a}`);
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
  const html = et.enMer ? BATEAU : BONHOMME(et.arrive || et.immobile ? 'accueil' : 'marche');
  const pz = ctx.programme?.pauses?.at(-1);
  const travaille = !!ctx.enCours || (!!ctx.programme && !(pz && pz.a == null));
  const bouge = travaille && !et.arrive && !et.immobile;
  const icon = et.enMer
    ? L.divIcon({ className: `perso mer ${bouge ? 'avance' : ''}`, html, iconSize: [50, 44], iconAnchor: [25, 38] })
    : L.divIcon({ className: `perso ${bouge ? 'avance' : ''}`, html, iconSize: [32, 48], iconAnchor: [16, 46] });
  if (!V.perso) V.perso = L.marker(et.pos, { icon, zIndexOffset: 1000, keyboard: false }).addTo(V.carte);
  else { V.perso.setLatLng(et.pos); if (V.perso._html !== html + bouge) V.perso.setIcon(icon); }
  V.perso._html = html + bouge;
  V.perso.bindTooltip(nomPerso(ctx));
  if (!V.cadre) { V.cadre = true; V.carte.fitBounds(L.latLngBounds(V.etapes.flat()), { padding: [24, 24] }); }
  else if (V.suivre) V.carte.panTo(et.pos, { animate: true });
}

function texteLieu(t, et) {
  const e = t.etapes[et.etape];
  if (et.arrive) return `Arrivé : ${t.arrivee?.nom || e.a}`;
  if (et.enMer) return `En mer, entre ${e.de} et ${e.a}`;
  if (et.immobile) return `En séjour à ${e.de}`;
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
  const ancien = voyages?.trajets?.find((x) => x.id.startsWith('cargese-marseille') && x.id !== VOYAGE_OBLIGATOIRE.id);
  if (ancien) { ctx.appliquer([{ op: 'set', cle: 'voyages', valeur: { ...voyages, trajets: voyages.trajets.map((x) => (x === ancien ? mettreANiveauObligatoire(x) : x)) } }]); }
  const obligatoire = voyages?.trajets?.find((x) => x.id === VOYAGE_OBLIGATOIRE.id || x === ancien);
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
    return `<li class="${etat}"><span class="pt ${e.type}"></span><span class="lib">${esc(libelleEtape(e))}</span><span class="h">${e.type === 'bateau' ? formatDuree(e.dureeMin) + ' en mer' : e.type === 'sejour' ? formatDuree(e.dureeMin) + ' sur place' : km(e.km) + ' · ' + formatDuree(e.dureeMin)}</span></li>`;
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
    <p class="h" style="font-size:12px">Une heure de travail = 5 km à pied. Les ferries de nuit avancent avec ton travail : 10 h 11 pour Toulon → Ajaccio, 13 h pour Ajaccio → Marseille. À Cargèse, il reste 5 h sur place.</p>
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
