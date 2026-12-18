// Statistiques → Combat : ton temps de travail contre celui d'un autre, comme un territoire que chacun gagne sur l'autre.
import { esc } from '../defauts.js';
import { segmentsParJour, bornesPeriode, ajouterJours } from '../temps.js';
import { statsCombat } from '../stats.js';
import { combatAutre } from '../partage.js';
import { couleurTrace } from './apparence.js';
import { seanceEnCours, intensite, LONGUES, conquis, SEUIL_CONQUETE_H, foyerA, ajouterFoyer, friseDe, joursDe, fenetre, minutesA, poidsA, ile, serie, journal, parts as partsDe, derniereAttaque } from '../combat-histoire.js';
import { positionProgramme } from '../programme.js';
import { majCarte, attacherCarte, horlogeCarte, casesDe, CASES_TERRE, cibleValide, geoPour, repartir, versCarte, zoomerCarte, vueEntiere, carteGlissee } from './combat-carte.js';
import { quotas, creerEtat, copierEtat, ajuster } from '../combat-sim.js';

// Dégradé des cases récemment prises : jusqu'où on regarde en arrière, et à quels moments (en heures).
export const RECUL = { hier: { horizon: 0 }, jour: { horizon: 2 }, semaine: { horizon: 5 }, mois: { horizon: 24 }, total: { horizon: 24 } };
// pas de la simulation de l'île
const PAS = { jour: 5 * 60e3, semaine: 30 * 60e3 };

/**
 * La carte avec son histoire : on part du partage au début de la période, puis on rejoue chaque pas.
 * Recalcul complet au plus une fois par minute ; entre deux, on ajuste seulement à l'instant présent.
 */
function simulation(js, periode, f) {
  const ids = [...js.map((j) => j.id), 'libre'], L = CASES_TERRE, now = Math.min(Date.now(), f.fin);
  const cle = [periode, f.debut, ids.join('|'), JSON.stringify(js.map((j) => j.foyers))].join('#');
  // l'île part vierge : elle se conquiert au rythme du travail cumulé de tous
  const partsA = (t) => {
    const fo = ile(js.map((j) => poidsA(j, t, periode, f))), som = fo.reduce((a, b) => a + b, 0);
    if (!(som > 0)) return [...js.map(() => 0), 1];
    const pris = conquis(js, t, periode, f);
    return [...fo.map((x) => x * pris), 1 - pris];
  };
  const foyersA = (t) => [...js.map((j) => foyerA(j.foyers, t)), null];
  const geo = geoPour(ids);
  if (!K.sim || K.sim.cle !== cle || (now - K.sim.calcule > 60e3) || (now < K.sim.calcule)) {
    const pas = PAS[periode] || Math.max(3600e3, (now - f.debut) / 400);
    const initial = creerEtat(repartir(partsA(f.debut), ids), ids.length, geo.terres);
    const etat = copierEtat(initial), journal = [];
    // pas réguliers, plus un pas juste avant chaque changement de foyer : ce qui a été gagné avant reste là où c'était
    const moments = new Set();
    for (let t = f.debut + pas; t < now; t += pas) moments.add(t);
    for (const j of js) for (const fo of j.foyers || []) if (fo[2] > f.debut && fo[2] < now) { moments.add(fo[2] - 1); moments.add(fo[2]); }
    for (const t of [...moments].sort((a, b) => a - b)) ajuster(etat, quotas(partsA(t), L), t, geo, foyersA(t), journal);
    K.sim = { cle, calcule: now, initial, etat, journal };
    K.aff = null;
  }
  if (!K.aff || performance.now() - K.affT > 1000) {
    const aff = copierEtat(K.sim.etat);
    ajuster(aff, quotas(partsA(now), L), now, geo, foyersA(now));
    K.aff = aff; K.affT = performance.now();
  }
  return K.aff;
}

/** Parts de l'île (joueurs puis terres libres) à n + 1 moments de la période, d'après la simulation. */
function serieCarte(f, n = 160) {
  if (!K.sim) return [];
  if (K.sim.serie && K.sim.serie.n === n) return K.sim.serie.pts;
  const e = copierEtat(K.sim.initial), J = K.sim.journal, L = CASES_TERRE, fin = K.sim.calcule, pts = [];
  let i = 0;
  for (let k = 0; k <= n; k++) {
    const t = f.debut + ((fin - f.debut) * k) / n;
    while (i < J.length && J[i][3] <= t) { const [, o, g] = J[i++]; e.cnt[o]--; e.cnt[g]++; }
    pts.push({ t, parts: e.cnt.map((x) => x / L) });
  }
  K.sim.serie = { n, pts };
  return pts;
}

/** État de la carte à l'instant t du rejeu (on rejoue le journal dans l'ordre). */
function etatRejeu(t) {
  if (!K.sim) return null;
  if (!K.rej || K.rej.t > t) K.rej = { etat: copierEtat(K.sim.initial), i: 0, t: -Infinity };
  const { etat } = K.rej, J = K.sim.journal;
  while (K.rej.i < J.length && J[K.rej.i][3] <= t) { const [c, o, g, tt] = J[K.rej.i++]; etat.proprio[c] = g; etat.cnt[o]--; etat.cnt[g]++; etat.change[c] = tt; }
  K.rej.t = t;
  return etat;
}

const K = { autres: [], t: 0, charge: false, erreur: '', rejeu: null, plein: false, cle: '', courbeT: 0 };
const PERIODES = [['hier', 'Hier'], ['jour', "Aujourd'hui"], ['semaine', 'Semaine'], ['mois', 'Mois'], ['total', 'Total']];

function charger(ctx, force = false) {
  if (!ctx.partage) { K.charge = true; if (window.__combatEssai) K.autres = window.__combatEssai; return; }
  if (!force && Date.now() - K.t < 20e3) return;
  K.t = Date.now();
  ctx.partage.lire().then((l) => { K.autres = l.filter((a) => a.stats); K.charge = true; K.erreur = ''; ctx.rafraichir(); })
    .catch(() => { K.charge = true; K.erreur = 'Impossible de récupérer les chiffres de l’autre pour l’instant.'; ctx.rafraichir(); });
}

const duree = (min) => {
  const s = Math.max(0, Math.floor(min * 60));
  return `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')} min ${String(s % 60).padStart(2, '0')} s`;
};
const pct = (x) => `${(x * 100).toLocaleString('fr-FR', { minimumFractionDigits: 5, maximumFractionDigits: 5 })} %`;

// adversaires cochés (liste d'identifiants) ; liste vide = tout le monde
const contre = () => { try { const v = JSON.parse(localStorage.getItem('chrono.combatContre') || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const garderContre = (l) => { try { localStorage.setItem('chrono.combatContre', JSON.stringify(l)); } catch { /* stockage indisponible */ } };
const PALETTE = ['#3b6fd8', '#2f9e44', '#f08c00', '#7048e8', '#0c8599', '#e64980', '#5c940d', '#c92a2a', '#1864ab', '#d9480f'];

/** Tous les joueurs (toi d'abord), avec leurs heures de travail, leurs minutes sur la période et leur part. */
function joueurs(ctx) {
  const auj = ctx.aujourdHui, deb = bornesPeriode('semaine', auj).debut, p = ctx.ui.combatPeriode || 'jour', now = Date.now();
  const segs = segmentsParJour(ctx.blocs, ctx.enCours, now), moi = statsCombat(segs, auj);
  const pz = ctx.programme?.pauses?.at(-1);
  const pos = ctx.programme ? positionProgramme(ctx.programme, now) : null;
  const idM = ctx.enCours?.matiereId || (pos && !pos.termine && !pos.enPause && pos.etape?.type !== 'pause' ? pos.etape?.matiereId : null);
  const liste = [{ matiere: idM ? { nom: ctx.nom(idM), couleur: ctx.couleur(idM) } : null, id: 'moi', nom: ctx.reglages.nomPersonnage || 'Toi', look: ctx.boutique?.porte || {}, min: moi[p] || 0, travaille: !!ctx.enCours || (!!ctx.programme && !(pz && pz.a == null)), couleur: couleurTrace(ctx.boutique?.porte), foyers: ctx.reglages.combatFoyers || [], cible: foyerA(ctx.reglages.combatFoyers, now), frise: friseDe(segs, ajouterJours(auj, -1) < deb ? ajouterJours(auj, -1) : deb), jours: joursDe(segs), maj: new Date(now).toISOString() }];
  const prises = new Set([liste[0].couleur]);
  const coches = contre().filter((id) => K.autres.some((a) => a.user_id === id));
  [...K.autres].sort((x, y) => String(x.user_id).localeCompare(String(y.user_id))).forEach((a, i) => {
    if (coches.length && !coches.includes(a.user_id)) return;
    let c = couleurTrace(a.look, true);
    if (prises.has(c)) c = PALETTE.find((x) => !prises.has(x)) || PALETTE[i % PALETTE.length];
    prises.add(c);
    const fr = a.stats?.frise?.filter((x) => x[2] >= deb);
    liste.push({ matiere: a.travaille ? a.stats?.matiere || null : null, id: a.user_id, nom: a.nom, look: a.look || {}, min: (combatAutre(a, now, auj, deb) || {})[p] || 0, travaille: !!a.travaille, couleur: c, foyers: Array.isArray(a.stats?.foyers) ? a.stats.foyers : [], cible: foyerA(a.stats?.foyers, now), frise: fr?.length || a.stats?.frise ? fr : null, jours: a.stats?.jours || null, maj: a.maj });
  });
  const f = fenetre(p, auj, deb, now, liste), tRef = Math.min(now, f.fin);
  for (const j of liste) if (LONGUES.has(p) ? j.jours || j.frise : j.frise) j.min = minutesA(j, tRef, p, f);
  if (p === 'hier') liste.forEach((j) => { j.travaille = false; j.matiere = null; });
  // l'île : temps avec usure, puissance 3 ; le temps brut reste affiché à côté
  const tp = partsDe(liste.map((j) => j.min)), pr = ile(liste.map((j) => poidsA(j, tRef, p, f)));
  // part de l'île entière : la part du conquis × ce qui a été conquis (l'île part vierge)
  const pris = conquis(liste, tRef, p, f);
  liste.forEach((j, k) => { j.tempsPart = tp[k]; j.part = pr[k] * pris; const d = derniereAttaque(j); j.endormi = p !== 'hier' && !j.travaille && (!d || now - d > 24 * 3600e3); j.seance = p === 'hier' ? 0 : seanceEnCours(j, now); j.intensite = intensite(j.seance); });
  return liste;
}

const fen = (ctx, js) => fenetre(ctx.ui.combatPeriode || 'jour', ctx.aujourdHui, bornesPeriode('semaine', ctx.aujourdHui).debut, Date.now(), js);
const dureeH = (min) => (min >= 60 ? `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')}` : `${Math.max(1, Math.round(min))} min`);
const heureCourte = (ms, periode) => {
  const d = new Date(ms);
  if (periode === 'jour' || periode === 'hier') return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
  if (periode === 'semaine') return `${d.toLocaleDateString('fr-FR', { weekday: 'short', timeZone: 'Europe/Paris' })} ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' })}`;
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' });
};

export function contenuCombat(ctx) {
  charger(ctx);
  const ui = ctx.ui;
  ui.combatPeriode ||= 'jour';
  const seg = (liste, cle, val) => `<div class="combat-seg">${liste.map(([v, l]) => `<button data-${cle}="${v}" class="${val === v ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>`;
  if (!K.autres.length) {
    return `<div class="carte combat-vide"><p>${K.charge ? esc(K.erreur || 'Personne d’autre sur la carte pour l’instant.') : 'Chargement…'}</p>
      <p class="h" style="font-size:13px">Le combat partage la carte entre tous ceux qui utilisent l'appli, selon leur temps de travail. Pour y apparaître, il faut un voyage en cours et la case « Les autres voient mon voyage » cochée dans les Réglages.</p></div>`;
  }
  const js = joueurs(ctx), choix = contre(), f = fen(ctx, js), periode = ui.combatPeriode;
  const coches = choix.filter((id) => K.autres.some((a) => a.user_id === id));
  const adversaires = `<div class="combat-contre"><span>Contre</span><button class="cc ${coches.length ? '' : 'on'}" data-cc="tous">Tout le monde</button>${[...K.autres].sort((x, y) => String(x.nom).localeCompare(String(y.nom))).map((a) => `<button class="cc ${coches.includes(a.user_id) ? 'on' : ''}" data-cc="${esc(a.user_id)}" aria-pressed="${coches.includes(a.user_id)}"><span class="coche-cc"></span>${esc(a.nom)}</button>`).join('')}</div>`;
  const nomDe = (j) => (j.id === 'moi' ? 'Tu' : j.nom);
  const ev = journal(js, periode, f, nomDe).map((e) => ({ ...e, texte: e.texte.replace(/^Tu lance/, 'Tu lances').replace(/^Tu passe/, 'Tu passes').replace(/^Tu tient/, 'Tu tiens').replace(/^Tu conquiert/, 'Tu conquiers') }));
  const sansFrise = js.filter((j) => !j.frise && j.id !== 'moi');
  return `${adversaires}<div class="combat-reglages">${seg(PERIODES, 'cp', periode)}</div>
    <div class="carte combat ${K.plein ? 'plein' : ''}">
      <div class="combat-actions"><button class="petit" id="cb-regles">Règles</button>${K.voir != null ? '<button class="petit actif-v" id="cb-direct">Revenir au direct</button>' : ''}<button class="petit" id="cb-rejeu">${K.rejeu ? 'Arrêter le rejeu' : 'Revoir la bataille'}</button><button class="petit ${K.vise ? 'actif-v' : ''}" id="cb-viser">${K.vise ? 'Touche la carte…' : foyerA(ctx.reglages.combatFoyers, Date.now()) ? 'Déplacer mon point stratégique' : 'Poser un point stratégique'}</button>${foyerA(ctx.reglages.combatFoyers, Date.now()) ? '<button class="petit" id="cb-sans-cible">Retirer mon point stratégique</button>' : ''}<button class="petit" id="cb-plein">${K.plein ? 'Quitter le plein écran' : 'Plein écran'}</button></div>
      <div class="combat-scene">
        <div class="combat-terr-boite"><div class="carte-zoom"><canvas id="cb-terr" class="combat-terr"></canvas>
          <div class="zoom-c"><button class="petit" data-zoom="plus" aria-label="Zoomer">+</button><button class="petit" data-zoom="moins" aria-label="Dézoomer">−</button><button class="petit" data-zoom="tout">Vue entière</button></div></div>
          <div class="legende-ages">${periode === 'hier' ? '' : (() => { const h = (RECUL[periode] || RECUL.jour).horizon; const lib = periode === 'total' || periode === 'mois' ? ['à l\'instant', 'il y a 12 h', 'hier'] : [`à l'instant`, `il y a ${h / 2 === 1 ? '1 h' : `${String(h / 2).replace('.', ',')} h`}`, `il y a ${h} h`]; const c = js.find((j) => j.id === 'moi')?.couleur || '#3b6fd8'; return `<span>Pris</span>${lib.map((t, i) => `<span class="lg-a"><i style="background:color-mix(in srgb, ${c} ${[45, 70, 100][i]}%, white)"></i>${t}</span>`).join('')}`; })()}</div>
        </div>
        <div class="combat-cote">
          <div class="combat-joueurs">${js.map((j) => `<div class="cj" data-j="${esc(j.id)}"><span class="cj-pt" style="background:${j.couleur}"></span><span class="cj-nom"><b>${esc(j.nom)}</b><em class="cj-etat" style="color:${j.couleur}"></em><span class="cj-mat"></span><span class="cj-cases"></span></span><span class="cj-chiffres"><b class="cj-pct" style="color:${j.couleur}"></b><span class="cj-tp"></span><span class="cj-t"></span></span></div>`).join('')}</div>
          <p class="combat-msg" id="cb-msg"></p>
        </div>
      </div>
      <div class="sous">Qui domine, au fil ${periode === 'jour' || periode === 'hier' ? 'de la journée' : periode === 'semaine' ? 'de la semaine' : periode === 'mois' ? 'du mois' : 'du temps'}</div>
      <p class="h conquete-c">${(() => { const pc = conquis(js, Math.min(Date.now(), f.fin), periode, f); return pc >= 1 ? `Île entièrement conquise (${SEUIL_CONQUETE_H[periode]} h de travail cumulé atteintes).` : `Île conquise à ${Math.floor(pc * 100)} % : encore ${dureeH((1 - pc) * SEUIL_CONQUETE_H[periode] * 60)} de travail cumulé pour tout prendre.`; })()}</p>
      <canvas id="cb-courbe" class="combat-courbe"></canvas>
      <div class="courbe-axe"><span>${esc(heureCourte(f.debut, periode))}</span><span class="h">glisse le doigt pour remonter le temps</span><span>${periode === 'hier' ? 'fin de journée' : 'maintenant'}</span></div>
      <div class="sous">Journal de bataille</div>
      ${ev.length ? `<ol class="combat-journal">${ev.map((e) => `<li><span class="jt">${esc(heureCourte(e.t, periode))}</span><span class="cj-pt" style="background:${js[e.qui]?.couleur || '#999'}"></span><span>${esc(e.texte)}</span></li>`).join('')}</ol>` : '<p class="h" style="font-size:13px">Rien encore sur cette période.</p>'}
      ${sansFrise.length ? `<p class="h" style="font-size:12px">${esc(sansFrise.map((j) => j.nom).join(', '))} : l'historique heure par heure arrivera quand ${sansFrise.length > 1 ? 'ils auront' : 'il ou elle aura'} ouvert la dernière version de l'appli.</p>` : ''}
    </div>`;
}

export function brancherCombat(el, ctx) {
  el.querySelectorAll('[data-cc]').forEach((b) => b.onclick = () => {
    const id = b.dataset.cc, l = contre().filter((x) => K.autres.some((a) => a.user_id === x));
    garderContre(id === 'tous' ? [] : l.includes(id) ? l.filter((x) => x !== id) : [...l, id]);
    K.cle = ''; ctx.rafraichir();
  });
  el.querySelectorAll('[data-cp]').forEach((b) => b.onclick = () => { ctx.ui.combatPeriode = b.dataset.cp; K.cle = ''; K.rejeu = null; K.voir = null; horlogeCarte(''); ctx.rafraichir(); });
  el.querySelector('#cb-regles')?.addEventListener('click', ouvrirRegles);
  el.querySelector('#cb-rejeu')?.addEventListener('click', () => {
    K.voir = null;
    if (K.rejeu) { K.rejeu = null; horlogeCarte(''); }
    else K.rejeu = { t0: performance.now(), duree: { hier: 14000, jour: 14000, semaine: 20000, mois: 22000, total: 24000 }[ctx.ui.combatPeriode] || 16000 };
    K.cle = ''; ctx.rafraichir();
  });
  el.querySelector('#cb-plein')?.addEventListener('click', () => {
    K.plein = !K.plein;
    try { if (K.plein) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen?.(); } catch { /* plein écran du navigateur indisponible */ }
    K.cle = ''; ctx.rafraichir();
  });
  // stratégie : viser un point de l'île pour y concentrer ses forces
  const viserBtn = el.querySelector('#cb-viser');
  viserBtn?.addEventListener('click', () => { K.vise = !K.vise; ctx.rafraichir(); });
  el.querySelector('#cb-sans-cible')?.addEventListener('click', () => {
    K.vise = false;
    ctx.appliquer([{ op: 'set', cle: 'reglages', valeur: { ...ctx.reglages, combatFoyers: ajouterFoyer(ctx.reglages.combatFoyers, -1, -1, Date.now()) } }]);
  });
  // la courbe sert de ligne du temps : on glisse le doigt pour voir l'île à n'importe quel moment
  const courbe = el.querySelector('#cb-courbe');
  if (courbe) {
    const aller = (e) => {
      const r = courbe.getBoundingClientRect(), a = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      const f = fen(ctx, joueurs(ctx));
      K.rejeu = null;
      K.voir = a > 0.995 ? null : f.debut + (Math.min(Date.now(), f.fin) - f.debut) * a;
      if (K.voir == null) horlogeCarte('');
      majCombat(el, ctx);
    };
    courbe.onpointerdown = (e) => { courbe.setPointerCapture?.(e.pointerId); K.glisse = true; aller(e); };
    courbe.onpointermove = (e) => { if (K.glisse) aller(e); };
    courbe.onpointerup = courbe.onpointercancel = () => { if (!K.glisse) return; K.glisse = false; ctx.rafraichir(); };
  }
  el.querySelector('#cb-direct')?.addEventListener('click', () => { K.voir = null; horlogeCarte(''); K.cle = ''; ctx.rafraichir(); });
  el.querySelectorAll('[data-zoom]').forEach((b) => b.onclick = () => { const z = b.dataset.zoom; if (z === 'plus') zoomerCarte(1.8); else if (z === 'moins') zoomerCarte(1 / 1.8); else vueEntiere(); });
  const terr = el.querySelector('#cb-terr');
  if (terr) {
    terr.classList.toggle('vise', !!K.vise);
    terr.onclick = (e) => {
      if (!K.vise || carteGlissee()) return;
      const r = terr.getBoundingClientRect();
      const [cx, cy] = versCarte((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      const x = Math.min(1, Math.max(0, cx)), y = Math.min(1, Math.max(0, cy));
      K.vise = false;
      ctx.appliquer([{ op: 'set', cle: 'reglages', valeur: { ...ctx.reglages, combatFoyers: ajouterFoyer(ctx.reglages.combatFoyers, Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000, Date.now()) } }]);
    };
  }
  if (!K.ecoutePlein) { K.ecoutePlein = true; document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && K.plein) { K.plein = false; ctx.rafraichir(); } }); }
  const t = el.querySelector('#cb-terr');
  if (t) { K.cle = ''; attacherCarte(t); }
  K.courbeT = 0;
  majCombat(el, ctx);
}

function dessinerCourbe(cv, js, s, curseur) {
  if (!s.length) return;
  const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  const c = cv.getContext('2d'), W = cv.width, H = cv.height;
  c.clearRect(0, 0, W, H);
  const bas = new Array(s.length).fill(0);
  js.forEach((j, k) => {
    c.beginPath();
    s.forEach((p, i) => { const x = (i / (s.length - 1)) * W; c.lineTo(x, H - (bas[i] + p.parts[k]) * H); });
    for (let i = s.length - 1; i >= 0; i--) c.lineTo((i / (s.length - 1)) * W, H - bas[i] * H);
    c.closePath(); c.fillStyle = j.couleur; c.globalAlpha = 0.85; c.fill(); c.globalAlpha = 1;
    s.forEach((p, i) => { bas[i] += p.parts[k]; });
  });
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = dpr; c.setLineDash([4 * dpr, 4 * dpr]);
  c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke(); c.setLineDash([]);
  if (curseur != null) { c.fillStyle = '#fff'; c.fillRect(curseur * W - dpr, 0, 2 * dpr, H); }
}

/** Appelé plusieurs fois par seconde : chiffres, carte, rejeu. */
export function majCombat(el, ctx) {
  const zone = el.querySelector('.combat');
  if (!K.autres.length || !zone) return;
  charger(ctx);
  let js = joueurs(ctx);
  if (zone.querySelectorAll('.cj').length !== js.length) { ctx.rafraichir(); return; }
  const periode = ctx.ui.combatPeriode || 'jour', f = fen(ctx, js);
  // rejeu : la période défile en accéléré
  let curseur = null;
  let etatCarte = null, tVue = null;
  if (K.rejeu) {
    const a = Math.min(1, (performance.now() - K.rejeu.t0) / K.rejeu.duree);
    tVue = a >= 1 ? null : f.debut + (f.fin - f.debut) * (a * a * (3 - 2 * a));
    if (a >= 1) { K.rejeu = null; K.rej = null; setTimeout(() => { horlogeCarte(''); ctx.rafraichir(); }, 1500); }
  } else if (K.voir != null) tVue = Math.max(f.debut, Math.min(Date.now(), f.fin, K.voir));
  if (tVue != null) {
    const t = tVue;
    simulation(js, periode, f);
    etatCarte = etatRejeu(t);
    const mins = js.map((j) => minutesA(j, t, periode, f));
    js = js.map((j, k) => ({ ...j, min: mins[k], part: etatCarte ? etatCarte.cnt[k] / CASES_TERRE : j.part, tempsPart: partsDe(mins)[k], matiere: null, cible: null, endormi: false, travaille: j.frise ? j.frise.some(([d, fi]) => d <= t && t < fi) : false }))
      .map((j) => ({ ...j, intensite: j.travaille ? intensite(seanceEnCours({ travaille: true, frise: (j.frise || []).filter(([d]) => d <= t).map(([d, fi, x]) => [d, Math.min(fi, t), x]) }, t)) : 0 }));
    horlogeCarte(new Date(t).toLocaleString('fr-FR', periode === 'jour' || periode === 'hier' ? { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' } : periode === 'semaine' ? { weekday: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' } : { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }));
    curseur = (t - f.debut) / Math.max(1, Math.min(Date.now(), f.fin) - f.debut);
  }
  // dix minutes plus tôt, pour le compteur de cases conquises
  const t10 = Math.min(Date.now(), f.fin) - 10 * 60e3, pris10 = conquis(js, t10, periode, f);
  const avant = ile(js.map((j) => poidsA(j, t10, periode, f))).map((x) => x * pris10);
  for (const [k, j] of js.entries()) {
    const sel = `[data-j="${CSS.escape(j.id)}"]`;
    const l = zone.querySelector(`.cj${sel}`);
    if (!l) continue;
    l.querySelector('.cj-pct').textContent = pct(j.part);
    l.querySelector('.cj-t').textContent = duree(j.min);
    l.querySelector('.cj-etat').textContent = j.travaille ? 'attaque' : j.endormi ? 'endormi' : '';
    l.querySelector('.cj-mat').innerHTML = j.matiere ? `<span class="pastille-mat" style="background:${esc(j.matiere.couleur || '#999')}"></span>${esc(j.matiere.nom)}` : '';
    l.querySelector('.cj-tp').textContent = `temps ${(j.tempsPart * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;
    const n = casesDe(j.part), dn = tVue != null || periode === 'hier' ? 0 : n - casesDe(avant[k]);
    l.querySelector('.cj-cases').textContent = `${n.toLocaleString('fr-FR')} cases${dn ? ` · ${dn > 0 ? '+' : '−'}${Math.abs(dn).toLocaleString('fr-FR')} en 10 min` : ''}`;
  }
  const t = zone.querySelector('#cb-terr');
  if (t) {
    const etat = etatCarte || simulation(js, periode, f);
    const L = CASES_TERRE, nL = etat.cnt[js.length];
    const jsCarte = [...js.map((j, k) => ({ ...j, part: etat.cnt[k] / L })), { id: 'libre', nom: 'Terres libres', part: nL / L, couleur: '#b8b0a2', look: {} }];
    const cle = jsCarte.map((j, k) => `${j.id}:${etat.cnt[k]}:${j.travaille ? 1 : 0}:${j.endormi ? 1 : 0}:${j.cible ? j.cible.join(',') : ''}:${Math.round((j.intensite || 0) * 40)}`).join('|') + (tVue != null ? 'r' : '');
    if (cle !== K.cle) { K.cle = cle; majCarte(jsCarte, { annonces: false, etat, direct: tVue == null, horizon: tVue != null ? 0 : (RECUL[periode] || RECUL.jour).horizon }); }
  }
  const cv = zone.querySelector('#cb-courbe');
  if (cv && (tVue != null || K.courbeVue || performance.now() - K.courbeT > 30e3 || !K.courbeT)) {
    K.courbeT = performance.now(); K.courbeVue = tVue != null;
    simulation(js, periode, f);
    dessinerCourbe(cv, [...js, { couleur: '#b8b0a2' }], serieCarte(f), curseur);
  }
  const tri = [...js].sort((x, y) => y.min - x.min), att = js.filter((j) => j.travaille);
  const ecart = tri.length > 1 ? tri[0].min - tri[1].min : 0;
  const qui = (l) => {
    const autres = l.filter((j) => j.id !== 'moi').map((j) => j.nom), moi = l.some((j) => j.id === 'moi');
    const noms = autres.length > 1 ? `${autres.slice(0, -1).join(', ')} et ${autres.at(-1)}` : autres[0];
    if (moi && !autres.length) return 'tu gagnes';
    if (moi) return `${noms} et toi gagnez`;
    return `${noms} ${autres.length > 1 ? 'gagnent' : 'gagne'}`;
  };
  const fmt = (e) => (e >= 60 ? `${Math.floor(e / 60)} h ${String(Math.floor(e % 60)).padStart(2, '0')}` : e >= 1 ? `${Math.floor(e)} min` : `${Math.floor(e * 60)} s`);
  zone.querySelector('#cb-msg').textContent = (ecart <= 0 ? 'Égalité en tête.' : `${tri[0].id === 'moi' ? 'Tu mènes' : `${tri[0].nom} mène`} avec ${fmt(ecart)} d'avance`) + (att.length ? ` · ${qui(att)} du terrain.` : '.');
}
export { CASES_TERRE };

/** Les règles du combat, expliquées avec des exemples. */
function ouvrirRegles() {
  const voile = document.createElement('div');
  voile.className = 'voile';
  voile.innerHTML = `<div class="feuille regles-f" role="dialog" aria-modal="true" aria-label="Règles du combat">
    <div class="sons-tete"><h2>Règles du combat</h2><button class="petit" data-f>Fermer</button></div>
    <p>L'île se partage <b>uniquement selon le temps de travail</b> de chacun. Rien d'autre ne compte.</p>
    <h3>1. Ta force</h3>
    <p>Chaque minute travaillée te donne de la force. Cette force <b>s'use avec le temps</b> : environ <b>1 % par heure</b>, la moitié en 3 jours.</p>
    <table class="regles-t"><tr><th>Âge de l'heure travaillée</th><th>Ce qu'elle vaut encore</th></tr>
      <tr><td>à l'instant</td><td>100 %</td></tr><tr><td>1 jour</td><td>79 %</td></tr><tr><td>3 jours</td><td>50 %</td></tr><tr><td>6 jours</td><td>25 %</td></tr><tr><td>2 semaines</td><td>4 %</td></tr></table>
    <h3>2. L'île part vierge</h3>
    <p>Au début de chaque période, l'île est sauvage. Elle se conquiert au rythme du <b>travail cumulé de tout le monde</b> : tant qu'il reste des terres libres, c'est la <b>trêve</b> : personne ne peut prendre de cases à un autre joueur, même avec un point stratégique, on ne fait que coloniser. Les combats commencent quand l'île est pleine : chaque gain se prend alors sur les autres.</p>
    <table class="regles-t"><tr><th>Période</th><th>Île entièrement conquise après</th></tr>
      <tr><td>Aujourd'hui</td><td>2 h de travail cumulé</td></tr><tr><td>Semaine</td><td>10 h</td></tr><tr><td>Mois</td><td>50 h</td></tr><tr><td>Total</td><td>100 h</td></tr></table>
    <p class="h">Le pourcentage de chacun est sa part de l'île entière, terres libres comprises.</p>
    <h3>2 bis. Le partage de l'île</h3>
    <p>La force de chacun est élevée <b>au cube</b>, puis l'île est partagée en proportion. Un petit avantage devient un gros territoire.</p>
    <table class="regles-t"><tr><th>Forces</th><th>Île</th></tr>
      <tr><td>50 / 50</td><td>50 % / 50 %</td></tr><tr><td>55 / 45</td><td>65 % / 35 %</td></tr><tr><td>60 / 40</td><td>77 % / 23 %</td></tr><tr><td>70 / 30</td><td>93 % / 7 %</td></tr></table>
    <p class="h">Le gros pourcentage de chaque joueur est sa part de l'île ; « temps » en dessous est sa vraie part du temps de travail.</p>
    <h3>3. Comment on perd du terrain</h3>
    <p>L'usure frappe tout le monde à la même vitesse : <b>si personne ne travaille, la carte ne bouge pas</b>. Tu perds du terrain quand <b>les autres travaillent et pas toi</b>, ou quand ton travail est plus ancien que le leur.</p>
    <p>Exemple : vous avez chacun travaillé 10 h. Tu t'arrêtes, l'autre fait 2 h par jour.</p>
    <table class="regles-t"><tr><th></th><th>Ta force</th><th>Sa force</th><th>Île</th></tr>
      <tr><td>Départ</td><td>10</td><td>10</td><td>50 / 50</td></tr><tr><td>3 jours après</td><td>5</td><td>10</td><td>11 / 89</td></tr><tr><td>6 jours après</td><td>2,5</td><td>9,8</td><td>2 / 98</td></tr></table>
    <h3>4. Ta stratégie : poser un point stratégique</h3>
    <p>Sans point stratégique, <b>tu n'avances que sur ta frontière</b>, depuis ton territoire principal. Tes morceaux isolés au milieu du territoire ennemi (les enclaves) restent figés : ils ne grandissent plus. À l'inverse, <b>les enclaves ennemies coincées chez toi tombent en premier</b>, sauf celle où l'adversaire a posé son point stratégique.</p>
    <p>Touche <b>Poser un point stratégique</b> puis un endroit de l'île : tu y plantes un petit drapeau. Un premier soldat y part, et d'autres le rejoignent à mesure que la poche grandit. Tes cases actuelles ne bougent pas, mais <b>toutes les cases que tu gagnes ensuite naissent autour de ce point</b> et s'étendent depuis là, de façon organique, même en plein territoire ennemi. Tes soldats y foncent.</p>
    <p>Le prix : <b>ton front principal n'est plus renforcé</b>. Quand les autres gagnent du terrain sur toi, c'est là qu'ils t'enfoncent, et ils visent en priorité les joueurs qui ont posé un point stratégique.</p>
    <p>Le nombre de cases reste fixé uniquement par ton temps de travail. Tu peux déplacer ton point stratégique (les nouvelles cases naissent alors au nouvel endroit) ou le retirer (tu repousses de nouveau sur ta frontière ; la poche créée reste mais ne grandit plus).</p>
    <h3>5. Les périodes</h3>
    <ul><li><b>Aujourd'hui</b> : seules les heures de la journée comptent ; l'usure joue à peine.</li>
      <li><b>Semaine</b> : les heures depuis lundi ; celles du lundi pèsent moins le dimanche.</li>
      <li><b>Mois</b> : les heures depuis le 1er du mois.</li>
      <li><b>Total</b> : tout l'historique ; ce que tu as fait il y a un mois ne vaut presque plus rien.</li></ul>
    <h3>6. Sur la carte</h3>
    <ul><li><b>Attaque</b> : celui qui travaille a un front qui brille, des étincelles qui partent vers les autres, et sa matière en cours s'affiche.</li>
      <li><b>Endormi</b> : sans travail depuis plus d'un jour, ses frontières se fissurent (seulement visuel).</li>
      <li><b>Revoir la bataille</b> : la période défile en accéléré, case par case, avec les points stratégiques de chacun.</li>
      <li><b>Contre</b> : coche les joueurs à affronter ; « Tout le monde » les met tous sur l'île.</li></ul>
  </div>`;
  document.body.appendChild(voile);
  voile.addEventListener('click', (e) => { if (e.target === voile || e.target.closest('[data-f]')) voile.remove(); });
}
