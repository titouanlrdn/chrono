// Vidéo récap façon Strava : carte en relief, caméra qui suit le tracé, date et temps de travail qui défilent.
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { instantAuMinute, cumulJusqua, teteAuMinute, planVideo } from '../recap.js';
import { toursTerre } from '../voyage.js';
import { imagesVideo } from './apparence.js';

const L = 720, H = 1280, FPS = 30;
const CDN = 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js';
const STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const RELIEF = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
const STYLE_SECOURS = {
  version: 8,
  sources: { osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 19 } },
  layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
};

export const videoPossible = () => typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';

function chargerMaplibre() {
  if (window.maplibregl) return Promise.resolve(window.maplibregl);
  return new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = CDN; s.onload = () => ok(window.maplibregl); s.onerror = () => ko(new Error('Carte 3D indisponible (pas de connexion ?)'));
    document.head.appendChild(s);
  });
}

async function choisirCodec() {
  for (const [codec, mux] of [['avc1.640028', 'avc'], ['avc1.4d0028', 'avc'], ['avc1.42002a', 'avc'], ['vp09.00.40.08', 'vp9']]) {
    const config = { codec, width: L, height: H, bitrate: 6_000_000, framerate: FPS };
    try { if ((await VideoEncoder.isConfigSupported(config)).supported) return { config, mux }; } catch { /* suivant */ }
  }
  throw new Error('Ton navigateur ne sait pas encoder de vidéo.');
}

const attendre = (map) => new Promise((ok) => {
  const t = setTimeout(ok, 8000);
  map.once('idle', () => { clearTimeout(t); ok(); });
  map.triggerRepaint();
});

const dateLongue = (ms) => new Date(ms).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });
const heures = (min) => `${Math.floor(min / 60)} h ${String(Math.floor(min % 60)).padStart(2, '0')}`;
const kms = (k) => `${k.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;
const MODES = { marche: 'À pied', bateau: 'En bateau', avion: 'En avion', train: 'En train', sejour: 'À l’arrêt' };

function texte(c, t, x, y, { taille = 30, poids = 600, couleur = '#fff', align = 'left', alpha = 1 } = {}) {
  c.globalAlpha = alpha; c.fillStyle = couleur; c.textAlign = align;
  c.font = `${poids} ${taille}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 8; c.fillText(t, x, y); c.shadowBlur = 0; c.globalAlpha = 1;
}

function habillage(c, { m, date, k, type, nom, couleur, finale }) {
  let g = c.createLinearGradient(0, 0, 0, 360);
  g.addColorStop(0, 'rgba(10,8,6,.72)'); g.addColorStop(1, 'rgba(10,8,6,0)');
  c.fillStyle = g; c.fillRect(0, 0, L, 360);
  g = c.createLinearGradient(0, H - 220, 0, H);
  g.addColorStop(0, 'rgba(10,8,6,0)'); g.addColorStop(1, 'rgba(10,8,6,.7)');
  c.fillStyle = g; c.fillRect(0, H - 220, L, 220);
  texte(c, nom.toUpperCase(), 44, 74, { taille: 24, poids: 700, alpha: 0.85 });
  texte(c, date, 44, 124, { taille: 40, poids: 700 });
  texte(c, 'Temps de travail', 44, 186, { taille: 22, poids: 500, alpha: 0.8 });
  let t = 64;
  const largeurs = () => { c.font = `800 ${t}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; return c.measureText(heures(m)).width + c.measureText(kms(k)).width; };
  while (t > 30 && largeurs() > L - 88 - 36) t -= 2;
  texte(c, heures(m), 44, 252, { taille: t, poids: 800 });
  texte(c, 'Distance', L - 44, 186, { taille: 22, poids: 500, alpha: 0.8, align: 'right' });
  texte(c, kms(k), L - 44, 252, { taille: t, poids: 800, align: 'right' });
  c.fillStyle = couleur; c.beginPath(); c.roundRect(44, H - 104, 190, 52, 26); c.fill();
  texte(c, MODES[type] || 'À pied', 139, H - 68, { taille: 26, poids: 700, align: 'center' });
  texte(c, 'chrono', L - 44, H - 66, { taille: 28, poids: 800, align: 'right', alpha: 0.85 });
  if (finale > 0) texte(c, `soit ${toursTerre(k).toLocaleString('fr-FR', { maximumFractionDigits: 4 })} tour de la Terre`, L - 44, 300, { taille: 24, poids: 600, align: 'right', alpha: finale });

}

async function chargerImages(look) {
  const charge = async (im) => {
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(im.svg)}`;
    await img.decode();
    return { ...im, img };
  };
  const brut = imagesVideo(look);
  return {
    marche: await Promise.all(brut.marche.map(charge)),
    arret: await charge(brut.arret), train: await charge(brut.train), avion: await charge(brut.avion), bateau: await charge(brut.bateau),
  };
}

/** Le personnage (ou son véhicule) posé sur la tête du tracé : il marche à pied, prend le train, le bateau ou l'avion. */
function dessinerPerso(c, images, type, bouge, i, pt, gauche) {
  let im, k = 2.6, dy = 0;
  if (type === 'train') { im = images.train; k = 2.3; dy = bouge ? -Math.abs(Math.sin(i * 0.9)) * 1.5 : 0; }
  else if (type === 'avion') { im = images.avion; k = 2.4; dy = Math.sin(i / 9) * 4; }
  else if (type === 'bateau') { im = images.bateau; k = 2.4; dy = Math.sin(i / 7) * 3; }
  else if (type === 'marche' && bouge) im = images.marche[(i >> 1) % 8];
  else im = images.arret;
  c.save();
  c.translate(pt.x, pt.y + dy);
  if (gauche) c.scale(-1, 1);
  c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 6; c.shadowOffsetY = 3;
  c.drawImage(im.img, -im.ax * k, -im.ay * k, im.l * k, im.h * k);
  c.restore();
}

/**
 * Fabrique la vidéo MP4 (720×1280, 30 i/s). `progres(f)` reçoit l'avancement entre 0 et 1.
 * Renvoie un Blob, ou lève une erreur. `annule()` est consulté à chaque image.
 */
export async function fabriquerVideo({ chemin, segments, minFin, couleur, nom, look = {}, progres = () => {}, annule = () => false }) {
  const essai = window.__recapEssai || {};
  const style = essai.style || STYLE;
  const maplibregl = await chargerMaplibre();
  const { config, mux } = await choisirCodec();
  if (essai.chemin) ({ chemin, segments, minFin } = essai);
  const images = await chargerImages(look);
  const plan = planVideo(chemin, minFin, { largeur: L, hauteur: H, ...(essai.images || {}) });
  const boite = document.createElement('div');
  boite.style.cssText = `position:fixed;left:-${L + 200}px;top:0;width:${L}px;height:${H}px;pointer-events:none`;
  document.body.appendChild(boite);
  const ll = ([lat, lng]) => [lng, lat];
  const map = new maplibregl.Map({
    container: boite, style, interactive: false, attributionControl: false, pixelRatio: 1, preserveDrawingBuffer: true, fadeDuration: 0,
    center: ll(plan[0].centre), zoom: plan[0].zoom, maxPitch: 75,
  });
  let encodeur = null;
  try {
    await new Promise((ok, ko) => {
      let secours = false;
      map.once('load', ok);
      map.on('error', (e) => {
        if (!map.loaded() && !secours && style !== STYLE_SECOURS && /style|Failed to fetch|404/i.test(String(e?.error?.message || ''))) { secours = true; map.setStyle(STYLE_SECOURS); map.once('styledata', ok); }
      });
      setTimeout(() => ko(new Error('La carte ne se charge pas (connexion ?)')), 30000);
    });
    if (!essai.sansRelief) try {
      map.addSource('relief', { type: 'raster-dem', tiles: [RELIEF], encoding: 'terrarium', tileSize: 256, maxzoom: 12 });
      map.addSource('ombres', { type: 'raster-dem', tiles: [RELIEF], encoding: 'terrarium', tileSize: 256, maxzoom: 12 });
      const premier = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
      map.addLayer({ id: 'ombrage', type: 'hillshade', source: 'ombres', paint: { 'hillshade-exaggeration': 0.35, 'hillshade-shadow-color': '#5b4a3a' } }, premier);
      map.setTerrain({ source: 'relief', exaggeration: 1.5 });
    } catch { /* sans relief */ }
    map.addSource('trace', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [] } } });
    map.addSource('tete', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'Point', coordinates: ll(chemin[0].p) } } });
    map.addLayer({ id: 'trace-bord', type: 'line', source: 'trace', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 10, 'line-opacity': 0.9 } });
    map.addLayer({ id: 'trace', type: 'line', source: 'trace', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': couleur, 'line-width': 6 } });
    map.addLayer({ id: 'tete-halo', type: 'circle', source: 'tete', paint: { 'circle-radius': 16, 'circle-color': couleur, 'circle-opacity': 0.3, 'circle-pitch-alignment': 'map' } });

    const sortie = document.createElement('canvas'); sortie.width = L; sortie.height = H;
    const c = sortie.getContext('2d');
    const cible = new ArrayBufferTarget();
    const muxer = new Muxer({ target: cible, video: { codec: mux, width: L, height: H, frameRate: FPS }, fastStart: 'in-memory' });
    let erreur = null;
    encodeur = new VideoEncoder({ output: (morceau, meta) => muxer.addVideoChunk(morceau, meta), error: (e) => { erreur = e; } });
    encodeur.configure(config);
    let gauche = false;
    const [lo, hi] = chemin.reduce(([a, b], x) => [Math.min(a, x.p[1]), Math.max(b, x.p[1])], [Infinity, -Infinity]), nc = Math.ceil((hi - lo) / 360) + 1;
    const copies = Array.from({ length: 2 * nc + 1 }, (_, i) => (i - nc) * 360);
    let nFin = 0;
    while (nFin < plan.length && plan[plan.length - 1 - nFin].m === plan.at(-1).m) nFin++;
    for (let i = 0; i < plan.length; i++) {
      if (annule()) throw new Error('annulé');
      if (erreur) throw erreur;
      const f = plan[i];
      const parcouru = cumulJusqua(chemin, f.m), tete = teteAuMinute(chemin, f.m);
      // le tracé est recopié tous les 360° : après un tour du monde, on retombe sur le début du chemin
      const ligneLL = parcouru.map(ll);
      map.getSource('trace').setData({ type: 'Feature', geometry: { type: 'MultiLineString', coordinates: parcouru.length > 1 ? copies.map((d) => ligneLL.map(([x, y]) => [x + d, y])) : [] } });
      map.getSource('tete').setData({ type: 'Feature', geometry: { type: 'MultiPoint', coordinates: copies.map((d) => [tete.p[1] + d, tete.p[0]]) } });
      map.jumpTo({ center: ll(f.centre), zoom: f.zoom, bearing: f.cap, pitch: f.inclinaison });
      await attendre(map);
      c.drawImage(map.getCanvas(), 0, 0, L, H);
      const cLng = map.getCenter().lng, proche = ([la, ln]) => [ln + 360 * Math.round((cLng - ln) / 360), la];
      const pt = map.project(proche(tete.p));
      const dv = teteAuMinute(chemin, f.m + 1).p;
      const devant = map.project([proche(tete.p)[0] + (dv[1] - tete.p[1]), dv[0]]);
      if (Math.abs(devant.x - pt.x) > 2) gauche = devant.x < pt.x;
      const bouge = i > 0 && f.m !== plan[i - 1].m;
      dessinerPerso(c, images, tete.type, bouge, i, pt, gauche);
      const j = i - (plan.length - nFin);
      habillage(c, { m: f.m, date: dateLongue(instantAuMinute(segments, f.m)), k: tete.k, type: tete.type, nom, couleur, finale: Math.max(0, Math.min(1, (j - nFin * 0.6) / 15)) });
      const image = new VideoFrame(sortie, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
      encodeur.encode(image, { keyFrame: i % 60 === 0 });
      image.close();
      while (encodeur.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 5));
      progres((i + 1) / plan.length);
    }
    await encodeur.flush();
    muxer.finalize();
    return new Blob([cible.buffer], { type: 'video/mp4' });
  } finally {
    try { if (encodeur && encodeur.state !== 'closed') encodeur.close(); } catch { /* déjà fermé */ }
    map.remove(); boite.remove();
  }
}
