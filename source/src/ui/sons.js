// Ambiances sonores pour se concentrer, entièrement fabriquées dans le navigateur (Web Audio) :
// bruits blanc, rose, brun, pluie, vagues, forêt, feu de cheminée. Plusieurs peuvent être mélangées.

export const SONS = [
  { id: 'blanc', nom: 'Bruit blanc', desc: 'Neutre, couvre les voix' },
  { id: 'rose', nom: 'Bruit rose', desc: 'Plus doux que le blanc' },
  { id: 'brun', nom: 'Bruit brun', desc: 'Grave et enveloppant' },
  { id: 'pluie', nom: 'Pluie', desc: 'Averse régulière' },
  { id: 'vagues', nom: 'Plage', desc: 'Vagues qui vont et viennent' },
  { id: 'foret', nom: 'Forêt', desc: 'Vent dans les arbres, oiseaux' },
  { id: 'feu', nom: 'Feu de cheminée', desc: 'Grondement et crépitements' },
];

const CLE = 'chrono.sons';
const defaut = () => ({ actifs: [], vol: {}, general: 0.7, avecChrono: false, joue: false });
export function etatSons() {
  try { return { ...defaut(), ...JSON.parse(localStorage.getItem(CLE) || '{}') }; } catch { return defaut(); }
}
const sauver = (e) => { try { localStorage.setItem(CLE, JSON.stringify(e)); } catch { /* stockage indisponible */ } };

let A = null, maitre = null, tampons = null;
const enCours = new Map(); // id → { gain, arreter }
let planif = null;

function bruit(type, secondes = 8) {
  const n = A.sampleRate * secondes, b = A.createBuffer(1, n, A.sampleRate), d = b.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, dernier = 0, max = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    let v = w;
    if (type === 'rose') {
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      v = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926;
    } else if (type === 'brun') { dernier = (dernier + 0.02 * w) / 1.02; v = dernier; }
    d[i] = v; max = Math.max(max, Math.abs(v));
  }
  // fondu aux extrémités pour une boucle sans clic, puis normalisation
  const f = Math.floor(A.sampleRate * 0.05);
  for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * k + d[n - f + i] * (1 - k); }
  for (let i = 0; i < n; i++) d[i] /= max || 1;
  return b;
}

function source(type) {
  const s = A.createBufferSource();
  s.buffer = tampons[type]; s.loop = true;
  s.loopStart = Math.random() * 3; // départs décalés pour ne pas superposer la même boucle
  s.start(0, s.loopStart);
  return s;
}
const filtre = (type, f, q = 0.7) => { const x = A.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
const gainDe = (v) => { const g = A.createGain(); g.gain.value = v; return g; };
const chaine = (...n) => { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n.at(-1); };
const hasard = (a, b) => a + Math.random() * (b - a);

/** Petit éclat de bruit (goutte, crépitement) joué à l'instant t. */
function eclat(sortie, t, { duree, freq, q = 1, gain, type = 'bandpass' }) {
  const s = A.createBufferSource(); s.buffer = tampons.blanc;
  const f = filtre(type, freq, q), g = A.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  chaine(s, f, g, sortie);
  s.start(t, Math.random() * 6, duree + 0.05);
}

/** Chant d'oiseau : quelques notes glissantes. */
function oiseau(sortie, t) {
  const base = hasard(2200, 3800), notes = Math.floor(hasard(2, 6)), pan = A.createStereoPanner ? A.createStereoPanner() : null;
  if (pan) { pan.pan.value = hasard(-0.8, 0.8); pan.connect(sortie); }
  for (let i = 0; i < notes; i++) {
    const o = A.createOscillator(), g = A.createGain(), t0 = t + i * hasard(0.09, 0.16), d = hasard(0.05, 0.11);
    o.type = 'sine';
    o.frequency.setValueAtTime(base * hasard(0.9, 1.1), t0);
    o.frequency.exponentialRampToValueAtTime(base * hasard(1.15, 1.5), t0 + d);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.05, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g); g.connect(pan || sortie);
    o.start(t0); o.stop(t0 + d + 0.02);
  }
}

// Chaque ambiance : construit son graphe vers `sortie`, renvoie { planifier(jusqua), arreter() }.
const AMBIANCES = {
  blanc: (sortie) => { const s = source('blanc'); chaine(s, gainDe(0.22), sortie); return { arreter: () => s.stop() }; },
  rose: (sortie) => { const s = source('rose'); chaine(s, gainDe(0.32), sortie); return { arreter: () => s.stop() }; },
  brun: (sortie) => { const s = source('brun'); chaine(s, filtre('lowpass', 900), gainDe(0.7), sortie); return { arreter: () => s.stop() }; },
  pluie: (sortie) => {
    const s = source('rose');
    chaine(s, filtre('highpass', 500), filtre('lowpass', 6500), gainDe(0.32), sortie);
    const g = source('brun'); chaine(g, filtre('lowpass', 300), gainDe(0.18), sortie);
    let prochain = A.currentTime;
    return {
      planifier: (jusqua) => { while (prochain < jusqua) { eclat(sortie, prochain, { duree: hasard(0.01, 0.04), freq: hasard(2500, 7000), q: 2, gain: hasard(0.02, 0.09) }); prochain += hasard(0.004, 0.03); } },
      arreter: () => { s.stop(); g.stop(); },
    };
  },
  vagues: (sortie) => {
    const env = A.createGain(); env.gain.value = 0.05; env.connect(sortie);
    const s = source('brun'); chaine(s, filtre('lowpass', 1000), gainDe(1), env);
    const e = A.createGain(); e.gain.value = 0.05; e.connect(sortie);
    const ecume = source('blanc'); chaine(ecume, filtre('highpass', 2500), gainDe(0.12), e);
    let prochain = A.currentTime;
    return {
      planifier: (jusqua) => {
        while (prochain < jusqua) {
          const monte = hasard(2.5, 4), redescend = hasard(4, 6.5), fort = hasard(0.55, 0.9);
          for (const [g, k] of [[env.gain, 1], [e.gain, 0.8]]) {
            g.setValueAtTime(0.06 * k, prochain);
            g.linearRampToValueAtTime(fort * k, prochain + monte);
            g.exponentialRampToValueAtTime(0.06 * k, prochain + monte + redescend);
          }
          prochain += monte + redescend - hasard(0.3, 1.2);
        }
      },
      arreter: () => { s.stop(); ecume.stop(); },
    };
  },
  foret: (sortie) => {
    const vent = A.createGain(); vent.gain.value = 0.12; vent.connect(sortie);
    const s = source('rose'); chaine(s, filtre('bandpass', 700, 0.4), gainDe(0.9), vent);
    const f = source('rose'); chaine(f, filtre('highpass', 3000), gainDe(0.05), sortie);
    let rafale = A.currentTime, chant = A.currentTime + hasard(1, 3);
    return {
      planifier: (jusqua) => {
        while (rafale < jusqua) { const d = hasard(3, 7); vent.gain.linearRampToValueAtTime(hasard(0.06, 0.22), rafale + d); rafale += d; }
        while (chant < jusqua) { oiseau(sortie, chant); chant += hasard(1.5, 6); }
      },
      arreter: () => { s.stop(); f.stop(); },
    };
  },
  feu: (sortie) => {
    const s = source('brun'); chaine(s, filtre('lowpass', 450), gainDe(0.55), sortie);
    const souffle = source('rose'); chaine(souffle, filtre('bandpass', 1200, 0.5), gainDe(0.04), sortie);
    let prochain = A.currentTime;
    return {
      planifier: (jusqua) => {
        while (prochain < jusqua) {
          if (Math.random() < 0.12) eclat(sortie, prochain, { duree: hasard(0.03, 0.08), freq: hasard(500, 1100), q: 1.5, gain: hasard(0.15, 0.35) });
          else eclat(sortie, prochain, { duree: hasard(0.003, 0.012), freq: hasard(1500, 5000), q: 0.8, gain: hasard(0.05, 0.25), type: 'highpass' });
          prochain += Math.random() < 0.15 ? hasard(0.02, 0.06) : hasard(0.05, 0.45);
        }
      },
      arreter: () => { s.stop(); souffle.stop(); },
    };
  },
};

function demarrerMoteur() {
  if (!A) {
    A = new (window.AudioContext || window.webkitAudioContext)();
    maitre = A.createGain(); maitre.connect(A.destination);
    tampons = { blanc: bruit('blanc'), rose: bruit('rose'), brun: bruit('brun') };
  }
  if (A.state === 'suspended') A.resume();
  if (!planif) planif = setInterval(() => { const t = A.currentTime + 2; for (const x of enCours.values()) x.planifier?.(t); }, 250);
}

function appliquer(e) {
  const veut = e.joue ? new Set(e.actifs) : new Set();
  if (veut.size) demarrerMoteur();
  if (!A) return;
  maitre.gain.setTargetAtTime(e.general, A.currentTime, 0.1);
  for (const [id, x] of enCours) {
    if (!veut.has(id)) {
      x.gain.gain.setTargetAtTime(0, A.currentTime, 0.15);
      setTimeout(() => { try { x.arreter(); } catch { /* déjà arrêté */ } x.gain.disconnect(); }, 900);
      enCours.delete(id);
    }
  }
  for (const id of veut) {
    const v = e.vol[id] ?? 0.6;
    if (enCours.has(id)) { enCours.get(id).gain.gain.setTargetAtTime(v, A.currentTime, 0.1); continue; }
    const g = A.createGain(); g.gain.value = 0; g.connect(maitre);
    const x = AMBIANCES[id](g);
    x.planifier?.(A.currentTime + 2);
    g.gain.setTargetAtTime(v, A.currentTime, 0.4);
    enCours.set(id, { ...x, gain: g });
  }
  if (!veut.size && planif) { clearInterval(planif); planif = null; }
}

/** Change l'état (et le son) : `modif` reçoit une copie de l'état à modifier. */
export function reglerSons(modif) {
  const e = etatSons();
  modif(e);
  sauver(e);
  appliquer(e);
  return e;
}

export const sonsJouent = () => { const e = etatSons(); return e.joue && e.actifs.length > 0; };

/** Option « avec le chrono » : appelé régulièrement avec l'état de travail. */
let dernierTravail = null;
export function suivreTravail(travaille) {
  const e = etatSons();
  if (!e.avecChrono || !e.actifs.length || travaille === dernierTravail) { dernierTravail = travaille; return false; }
  dernierTravail = travaille;
  if (e.joue === travaille) return false;
  reglerSons((x) => { x.joue = travaille; });
  return true;
}

const echap = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Fenêtre « Ambiance sonore » : choix des sons, volumes, lecture, option avec le chrono. */
export function ouvrirSons(surChangement = () => {}) {
  const voile = document.createElement('div');
  voile.className = 'voile';
  document.body.appendChild(voile);
  const fermer = () => voile.remove();
  voile.addEventListener('click', (ev) => { if (ev.target === voile) fermer(); });
  const rendre = () => {
    const e = etatSons(), joue = e.joue && e.actifs.length > 0;
    voile.innerHTML = `<div class="feuille sons-f" role="dialog" aria-modal="true" aria-label="Ambiance sonore">
      <div class="sons-tete"><h2>Ambiance sonore</h2><button class="petit" data-s="fermer">Fermer</button></div>
      <button class="sons-lire ${joue ? 'joue' : ''}" data-s="lire" ${e.actifs.length ? '' : 'disabled'}>${joue ? 'Pause' : e.actifs.length ? 'Lecture' : 'Choisis un ou plusieurs sons'}</button>
      <div class="sons-liste">${SONS.map((s) => {
        const on = e.actifs.includes(s.id);
        return `<div class="son ${on ? 'on' : ''}"><button class="son-choix" data-s="choix" data-id="${s.id}" aria-pressed="${on}"><span class="coche"></span><span><b>${echap(s.nom)}</b><span class="h">${echap(s.desc)}</span></span></button>
          ${on ? `<input type="range" min="0" max="1" step="0.01" value="${e.vol[s.id] ?? 0.6}" data-s="vol" data-id="${s.id}" aria-label="Volume ${echap(s.nom)}">` : ''}</div>`;
      }).join('')}</div>
      <label class="sons-ligne">Volume général <input type="range" min="0" max="1" step="0.01" value="${e.general}" data-s="general" aria-label="Volume général"></label>
      <label class="sons-ligne case"><input type="checkbox" data-s="chrono" ${e.avecChrono ? 'checked' : ''}> Démarrer et arrêter avec le chrono (et le minuteur)</label>
      <p class="h" style="font-size:12px;margin:6px 0 0">Plusieurs sons peuvent se mélanger. Sur iPhone, le son se coupe quand l'écran se verrouille : garde l'appli ouverte.</p>
    </div>`;
  };
  voile.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-s]');
    if (!b) return;
    const s = b.dataset.s;
    if (s === 'fermer') { fermer(); return; }
    if (s === 'lire') reglerSons((e) => { e.joue = !e.joue; });
    if (s === 'choix') reglerSons((e) => { const id = b.dataset.id; if (e.actifs.includes(id)) { e.actifs = e.actifs.filter((x) => x !== id); if (!e.actifs.length) e.joue = false; } else { e.actifs = [...e.actifs, id]; e.joue = true; } });
    if (s === 'lire' || s === 'choix') { rendre(); surChangement(); }
  });
  voile.addEventListener('input', (ev) => {
    const r = ev.target.closest('[data-s]');
    if (!r) return;
    if (r.dataset.s === 'vol') reglerSons((e) => { e.vol[r.dataset.id] = +r.value; });
    if (r.dataset.s === 'general') reglerSons((e) => { e.general = +r.value; });
  });
  voile.addEventListener('change', (ev) => {
    const r = ev.target.closest('[data-s="chrono"]');
    if (r) reglerSons((e) => { e.avecChrono = r.checked; });
  });
  rendre();
}

/** À appeler pendant un geste (clic) : débloque le son pour que l'option « avec le chrono » puisse démarrer ensuite. */
export function preparerAudio() {
  const e = etatSons();
  if (e.avecChrono && e.actifs.length) demarrerMoteur();
}
