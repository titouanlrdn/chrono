// Ambiances sonores pour se concentrer, entièrement fabriquées dans le navigateur (Web Audio) :
// bruits blanc, rose, brun, pluie, vagues, forêt, feu de cheminée. Plusieurs peuvent être mélangées.

export const SONS = [
  { id: 'blanc', groupe: 'Bruits', nom: 'Bruit blanc', desc: 'Neutre, couvre les voix' },
  { id: 'rose', groupe: 'Bruits', nom: 'Bruit rose', desc: 'Plus doux que le blanc' },
  { id: 'brun', groupe: 'Bruits', nom: 'Bruit brun', desc: 'Grave et enveloppant' },
  { id: 'pluie', groupe: 'Nature', nom: 'Pluie', desc: 'Averse régulière' },
  { id: 'vagues', groupe: 'Nature', nom: 'Plage', desc: 'Vagues qui vont et viennent' },
  { id: 'foret', groupe: 'Nature', nom: 'Forêt', desc: 'Vent dans les arbres, oiseaux' },
  { id: 'feu', groupe: 'Nature', nom: 'Feu de cheminée', desc: 'Grondement et crépitements' },
  { id: 'cafe', groupe: 'Nature', nom: 'Café', desc: 'Brouhaha de voix lointaines, tasses, machine à café' },
  { id: 'piano', groupe: 'Mélodies', nom: 'Piano doux', desc: 'Notes lentes, jamais deux fois pareil' },
  { id: 'nappes', groupe: 'Mélodies', nom: 'Nappes', desc: 'Accords longs et planants' },
  { id: 'boite', groupe: 'Mélodies', nom: 'Boîte à musique', desc: 'Petite ritournelle cristalline' },
  { id: 'theta', groupe: 'Fréquences', nom: 'Thêta 6 Hz', desc: 'Battements binauraux, détente (casque)' },
  { id: 'alpha', groupe: 'Fréquences', nom: 'Alpha 10 Hz', desc: 'Battements binauraux, calme concentré (casque)' },
  { id: 'beta', groupe: 'Fréquences', nom: 'Bêta 18 Hz', desc: 'Battements binauraux, vigilance (casque)' },
  { id: 'gamma', groupe: 'Fréquences', nom: 'Gamma 40 Hz', desc: 'Battements binauraux (casque)' },
  { id: 'f432', groupe: 'Fréquences', nom: '432 Hz', desc: 'Son pur et doux' },
  { id: 'f528', groupe: 'Fréquences', nom: '528 Hz', desc: 'Son pur et doux' },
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

// ——— Musique : réverbération, notes, accords ———
let reverb = null;
function reverberation() {
  if (reverb) return reverb;
  const n = A.sampleRate * 3.2, b = A.createBuffer(2, n, A.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
  reverb = A.createConvolver(); reverb.buffer = b;
  return reverb;
}
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
/** Sortie avec un peu de réverbération. */
function avecEcho(sortie, part = 0.45) {
  const sec = gainDe(1 - part * 0.5), mouille = gainDe(part), entree = A.createGain();
  entree.connect(sec); sec.connect(sortie);
  const r = A.createConvolver(); r.buffer = reverberation().buffer;
  entree.connect(r); r.connect(mouille); mouille.connect(sortie);
  return entree;
}
function notePiano(sortie, t, midi, force = 0.12) {
  const f = hz(midi), g = A.createGain(), pan = A.createStereoPanner ? A.createStereoPanner() : null;
  if (pan) { pan.pan.value = Math.max(-0.6, Math.min(0.6, (midi - 66) / 20)); pan.connect(sortie); }
  const lp = filtre('lowpass', Math.min(6000, f * 6)); lp.connect(g); g.connect(pan || sortie);
  const d = 2.2 + (84 - midi) / 20;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(force, t + 0.006); g.gain.exponentialRampToValueAtTime(force * 0.35, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  for (const [k, v, type] of [[1, 1, 'sine'], [2, 0.25, 'sine'], [3, 0.08, 'triangle']]) {
    const o = A.createOscillator(), og = gainDe(v); o.type = type; o.frequency.value = f * k * (k > 1 ? 1.001 : 1);
    o.connect(og); og.connect(lp); o.start(t); o.stop(t + d + 0.1);
  }
}
function noteBoite(sortie, t, midi, force = 0.07) {
  const f = hz(midi);
  for (const [k, v] of [[1, 1], [4.2, 0.18], [2, 0.3]]) {
    const o = A.createOscillator(), g = A.createGain(); o.type = 'sine'; o.frequency.value = f * k;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(force * v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6 / k ** 0.3);
    o.connect(g); g.connect(sortie); o.start(t); o.stop(t + 1.8);
  }
}
// Accords (do majeur) : I, vi, IV, V, en notes MIDI
const ACCORDS = [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67], [52, 55, 59, 64], [53, 57, 60, 65]];
const PENTA = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81];
const unParmi = (l) => l[Math.floor(Math.random() * l.length)];

function binaural(sortie, porteuse, battement) {
  const out = [];
  for (const [cote, f] of [[-1, porteuse], [1, porteuse + battement]]) {
    const o = A.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const g = gainDe(0.16);
    if (A.createStereoPanner) { const p = A.createStereoPanner(); p.pan.value = cote; chaine(o, g, p, sortie); } else chaine(o, g, sortie);
    o.start(); out.push(o);
  }
  return { arreter: () => out.forEach((o) => o.stop()) };
}
function sonPur(sortie, f) {
  const o = A.createOscillator(); o.type = 'sine'; o.frequency.value = f;
  const g = gainDe(0.12), trem = A.createOscillator(), tg = gainDe(0.02);
  trem.frequency.value = 0.15; trem.connect(tg); tg.connect(g.gain);
  chaine(o, g, sortie); o.start(); trem.start();
  return { arreter: () => { o.stop(); trem.stop(); } };
}

Object.assign(AMBIANCES, {
  piano: (sortie) => {
    const e = avecEcho(sortie, 0.5);
    let prochain = A.currentTime + 0.3, accord = 0, changement = A.currentTime;
    return {
      planifier: (jusqua) => {
        while (prochain < jusqua) {
          if (prochain >= changement) { accord = (accord + unParmi([1, 2, 3])) % 4; changement = prochain + hasard(6, 10); notePiano(e, prochain, ACCORDS[accord][0] - 12, 0.08); }
          const tons = [...ACCORDS[accord].map((n) => n + 12), ...PENTA.slice(2, 8)];
          notePiano(e, prochain, unParmi(tons), hasard(0.06, 0.12));
          if (Math.random() < 0.2) notePiano(e, prochain + hasard(0.15, 0.3), unParmi(tons), 0.05);
          prochain += unParmi([0.6, 0.9, 1.2, 1.2, 1.8, 2.4]);
        }
      },
      arreter: () => {},
    };
  },
  nappes: (sortie) => {
    const e = avecEcho(sortie, 0.6);
    const lp = filtre('lowpass', 900, 0.4); lp.connect(e);
    const lfo = A.createOscillator(), lg = gainDe(350); lfo.frequency.value = 0.05; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    let prochain = A.currentTime, i = 0;
    return {
      planifier: (jusqua) => {
        while (prochain < jusqua) {
          const d = 9, accord = ACCORDS[[0, 5, 2, 3, 1, 4][i++ % 6]];
          for (const n of accord) for (const det of [-6, 6]) {
            const o = A.createOscillator(), g = A.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(n - 12); o.detune.value = det;
            g.gain.setValueAtTime(0, prochain); g.gain.linearRampToValueAtTime(0.018, prochain + 3); g.gain.setValueAtTime(0.018, prochain + d - 1); g.gain.linearRampToValueAtTime(0, prochain + d + 3);
            o.connect(g); g.connect(lp); o.start(prochain); o.stop(prochain + d + 3.1);
          }
          prochain += d;
        }
      },
      arreter: () => lfo.stop(),
    };
  },
  boite: (sortie) => {
    const e = avecEcho(sortie, 0.35);
    const air = Array.from({ length: 8 }, () => unParmi(PENTA) + 12);
    let prochain = A.currentTime + 0.2, pas = 0;
    return {
      planifier: (jusqua) => {
        while (prochain < jusqua) {
          if (pas % 32 === 0 && pas) air[Math.floor(Math.random() * 8)] = unParmi(PENTA) + 12; // l'air évolue doucement
          noteBoite(e, prochain, air[pas % 8]);
          if (pas % 4 === 0) noteBoite(e, prochain, ACCORDS[Math.floor(pas / 8) % 4][0], 0.05);
          pas++; prochain += 0.32;
        }
      },
      arreter: () => {},
    };
  },
  cafe: (sortie) => {
    const salle = avecEcho(sortie, 0.55);
    const fond = source('brun'); chaine(fond, filtre('bandpass', 300, 0.6), gainDe(0.18), salle);
    // des « tables » de gens qui parlent : une vraie voix synthétique (cordes vocales + résonances des voyelles),
    // syllabe par syllabe, avec une intonation, assez loin pour qu'on ne comprenne aucun mot
    const VOYELLES = [[730, 1090, 2440], [530, 1840, 2480], [270, 2290, 3010], [570, 840, 2410], [300, 870, 2240], [400, 2000, 2550], [500, 1500, 2500], [660, 1700, 2400]];
    const tables = Array.from({ length: 6 }, (_, k) => {
      const grave = k % 2 === 0, hauteur = grave ? hasard(95, 130) : hasard(180, 240);
      const o = A.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hauteur;
      const env = A.createGain(); env.gain.value = 0;
      const somme = A.createGain(), lp = filtre('lowpass', hasard(1600, 2400), 0.5), sortieT = gainDe(hasard(0.5, 1.1));
      const formants = [[0, 1, 9], [1, 0.55, 12], [2, 0.22, 14]].map(([i, v, q]) => { const f = filtre('bandpass', VOYELLES[0][i], q); chaine(env, f, gainDe(v * 3), somme); return f; });
      const pan = A.createStereoPanner ? A.createStereoPanner() : null;
      if (pan) pan.pan.value = hasard(-0.85, 0.85);
      o.connect(env); chaine(somme, lp, sortieT, ...(pan ? [pan] : []), salle);
      o.start();
      return { o, env, formants, hauteur, souffle: pan || sortieT, prochain: A.currentTime + hasard(0, 4), niveau: hasard(0.05, 0.11) };
    });
    const consonne = (dest, t, v) => {
      const b0 = A.createBufferSource(); b0.buffer = tampons.blanc; const g = A.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + hasard(0.03, 0.07));
      chaine(b0, filtre('bandpass', hasard(2500, 6000), 1.5), g, dest); b0.start(t, Math.random() * 6, 0.1);
    };
    let tasse = A.currentTime + hasard(1, 4), machine = A.currentTime + hasard(20, 50);
    return {
      planifier: (jusqua) => {
        for (const t of tables) {
          while (t.prochain < jusqua) {
            // une phrase : 4 à 18 syllabes, intonation qui descend (ou remonte pour une question), puis un silence
            const n = Math.floor(hasard(4, 18)), question = Math.random() < 0.2;
            let x = t.prochain;
            for (let k = 0; k < n; k++) {
              const d = hasard(0.1, 0.24), v = t.niveau * hasard(0.6, 1), voy = unParmi(VOYELLES);
              const pente = question && k > n - 3 ? 1.25 : 1 - (k / n) * 0.18;
              t.o.frequency.setTargetAtTime(t.hauteur * pente * hasard(0.93, 1.08), x, 0.04);
              t.formants.forEach((f, i) => f.frequency.setTargetAtTime(voy[i] * hasard(0.95, 1.05), x, 0.03));
              if (Math.random() < 0.55) consonne(t.souffle, x - 0.03, v * 0.25);
              t.env.gain.setTargetAtTime(v, x, 0.025);
              t.env.gain.setTargetAtTime(v * 0.1, x + d * 0.8, 0.03);
              x += d + (Math.random() < 0.15 ? hasard(0.1, 0.25) : hasard(0.01, 0.05));
            }
            t.env.gain.setTargetAtTime(0, x, 0.06);
            t.prochain = x + hasard(0.3, 3.5);
          }
        }
        while (tasse < jusqua) {
          // cuillère ou tasse : sons métalliques brefs, aux partiels inharmoniques
          const f = hasard(1800, 3500), v = hasard(0.02, 0.06);
          for (const k of [1, 2.76, 5.4]) {
            const o = A.createOscillator(), g = A.createGain(); o.frequency.value = f * k;
            g.gain.setValueAtTime(0, tasse); g.gain.linearRampToValueAtTime(v / k, tasse + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, tasse + 0.35 / k);
            o.connect(g); g.connect(salle); o.start(tasse); o.stop(tasse + 0.4);
          }
          if (Math.random() < 0.3) tasse += hasard(0.12, 0.3); else tasse += hasard(1.5, 7);
        }
        while (machine < jusqua) {
          // percolateur : souffle de vapeur de quelques secondes
          const s0 = A.createBufferSource(); s0.buffer = tampons.rose; const g = A.createGain(), d = hasard(2, 4);
          g.gain.setValueAtTime(0, machine); g.gain.linearRampToValueAtTime(0.05, machine + 0.3); g.gain.setValueAtTime(0.05, machine + d); g.gain.linearRampToValueAtTime(0, machine + d + 0.6);
          chaine(s0, filtre('highpass', 1800), g, salle); s0.start(machine, hasard(0, 3), d + 1);
          machine += hasard(30, 80);
        }
      },
      arreter: () => { fond.stop(); tables.forEach((t) => t.o.stop()); },
    };
  },
  theta: (sortie) => binaural(sortie, 180, 6),
  alpha: (sortie) => binaural(sortie, 200, 10),
  beta: (sortie) => binaural(sortie, 220, 18),
  gamma: (sortie) => binaural(sortie, 250, 40),
  f432: (sortie) => sonPur(sortie, 432),
  f528: (sortie) => sonPur(sortie, 528),
});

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
      ${[...new Set(SONS.map((x) => x.groupe))].map((gr) => `<div class="sons-groupe">${echap(gr)}</div><div class="sons-liste">${SONS.filter((x) => x.groupe === gr).map((s) => {
        const on = e.actifs.includes(s.id);
        return `<div class="son ${on ? 'on' : ''}"><button class="son-choix" data-s="choix" data-id="${s.id}" aria-pressed="${on}"><span class="coche"></span><span><b>${echap(s.nom)}</b><span class="h">${echap(s.desc)}</span></span></button>
          ${on ? `<input type="range" min="0" max="1" step="0.01" value="${e.vol[s.id] ?? 0.6}" data-s="vol" data-id="${s.id}" aria-label="Volume ${echap(s.nom)}">` : ''}</div>`;
      }).join('')}</div>`).join('')}
      <label class="sons-ligne">Volume général <input type="range" min="0" max="1" step="0.01" value="${e.general}" data-s="general" aria-label="Volume général"></label>
      <label class="sons-ligne case"><input type="checkbox" data-s="chrono" ${e.avecChrono ? 'checked' : ''}> Démarrer et arrêter avec le chrono (et le minuteur)</label>
      <p class="h" style="font-size:12px;margin:6px 0 0">Plusieurs sons peuvent se mélanger. Les battements binauraux ne marchent qu'avec un casque ou des écouteurs ; leurs effets sur la concentration ne sont pas prouvés. Sur iPhone, le son se coupe quand l'écran se verrouille : garde l'appli ouverte.</p>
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
