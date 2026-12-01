import { esc } from '../defauts.js';
import { heureSaisie, instantMetier, jourMetier, intervalleSaisi } from '../temps.js';
import { validerBloc } from '../chrono.js';

let ouvert = null;
export const dialogueOuvert = () => !!ouvert;

export function fermer() { if (ouvert) { ouvert.remove(); ouvert = null; } }

function monter(html) {
  fermer();
  const voile = document.createElement('div');
  voile.className = 'voile';
  voile.innerHTML = `<div class="feuille" role="dialog" aria-modal="true">${html}</div>`;
  voile.addEventListener('click', (e) => { if (e.target === voile) fermer(); });
  document.body.appendChild(voile);
  ouvert = voile;
  const f = voile.querySelector('input,select,button');
  f?.focus();
  return voile;
}

function optionsMatieres(ctx, choisie) {
  const liste = ctx.matieres.filter((m) => !m.archivee || m.id === choisie);
  if (choisie && !liste.some((m) => m.id === choisie)) liste.push({ id: choisie, nom: ctx.nom(choisie) });
  return liste.map((m) => `<option value="${esc(m.id)}" ${m.id === choisie ? 'selected' : ''}>${esc(m.nom)}</option>`).join('');
}

/** Ajout (bloc = null) ou modification d'un bloc. */
export function dialogueBloc(ctx, bloc, jourParDefaut) {
  const jour = bloc ? jourMetier(bloc.debut) : jourParDefaut;
  const v = monter(`
    <h2>${bloc ? 'Modifier le bloc' : 'Ajouter un bloc oublié'}</h2>
    <label class="champ">Matière<select id="d-mat">${optionsMatieres(ctx, bloc?.matiereId || ctx.matieres.find((m) => !m.archivee)?.id)}</select></label>
    <label class="champ">Jour<input id="d-jour" type="date" value="${esc(jour)}" max="${esc(ctx.aujourdHui)}"></label>
    <div class="deux">
      <label class="champ">Début<input id="d-deb" type="time" value="${bloc ? heureSaisie(bloc.debut) : ''}"></label>
      <label class="champ">Fin<input id="d-fin" type="time" value="${bloc ? heureSaisie(bloc.fin) : ''}"></label>
    </div>
    <p class="champ" style="margin:0">Une heure avant 4 h compte pour la nuit qui suit ce jour.</p>
    <p class="erreur" id="d-err" role="alert"></p>
    <div class="boutons">
      ${bloc ? '<button id="d-sup" style="margin-right:auto">Supprimer</button>' : ''}
      <button id="d-ann">Annuler</button>
      <button id="d-ok" class="principal">Enregistrer</button>
    </div>`);
  const $ = (id) => v.querySelector('#' + id);
  const err = $('d-err');
  v.querySelectorAll('input,select').forEach((i) => i.addEventListener('input', () => { err.textContent = ''; }));
  $('d-ann').onclick = fermer;
  if (bloc) {
    let confirmer = false;
    $('d-sup').onclick = () => {
      if (!confirmer) { confirmer = true; $('d-sup').textContent = 'Confirmer la suppression'; $('d-sup').style.color = 'var(--danger)'; return; }
      ctx.appliquer([{ op: 'delete', cle: 'b_' + bloc.id }]);
      fermer();
    };
  }
  $('d-ok').onclick = () => {
    const j = $('d-jour').value, d = $('d-deb').value, f = $('d-fin').value;
    if (!j || !d || !f) { err.textContent = 'Indique le jour, le début et la fin.'; return; }
    const { debut, fin } = intervalleSaisi(j, d, f);
    const nouveau = { id: bloc?.id || ctx.nouvelId(), kind: 'bloc', matiereId: $('d-mat').value, debut, fin };
    const msg = validerBloc(nouveau, ctx.blocs, ctx.enCours, Date.now(), ctx.nom);
    if (msg) { err.textContent = msg; return; }
    ctx.appliquer([{ op: 'set', cle: 'b_' + nouveau.id, valeur: nouveau }]);
    fermer();
  };
}

/** Garde-fou : le chrono tourne depuis trop longtemps. */
export function dialogueGardeFou(ctx, enCours, { onArret, onContinuer }) {
  const v = monter(`
    <h2>Tu travailles toujours ?</h2>
    <p class="texte">Ton chrono tourne en <strong>${esc(ctx.nom(enCours.matiereId))}</strong> depuis ${esc(ctx.duree(Date.now() - enCours.debut))}. Tu as arrêté à quelle heure ?</p>
    <label class="champ">Heure d'arrêt<input id="g-h" type="time" value="${heureSaisie(Date.now())}"></label>
    <p class="erreur" id="g-err" role="alert"></p>
    <div class="boutons">
      <button id="g-cont">Je travaille toujours</button>
      <button id="g-ok" class="principal">Valider l'heure</button>
    </div>`);
  const $ = (id) => v.querySelector('#' + id);
  $('g-h').addEventListener('input', () => { $('g-err').textContent = ''; });
  $('g-cont').onclick = () => { onContinuer(); fermer(); };
  $('g-ok').onclick = () => {
    const h = $('g-h').value;
    if (!h) { $('g-err').textContent = 'Indique une heure.'; return; }
    const jour = jourMetier(enCours.debut);
    let t = instantMetier(jour, h);
    if (t <= enCours.debut) t = instantMetier(jourMetier(Date.now()), h);
    if (t <= enCours.debut) { $('g-err').textContent = 'Cette heure est avant le début du bloc.'; return; }
    if (t > Date.now()) { $('g-err').textContent = 'Cette heure est dans le futur.'; return; }
    onArret(t);
    fermer();
  };
}

export function dialogueSimple(titre, htmlCorps, boutons) {
  const v = monter(`<h2>${esc(titre)}</h2>${htmlCorps}<div class="boutons">${boutons.map((b, i) => `<button data-i="${i}" class="${b.principal ? 'principal' : ''}">${esc(b.texte)}</button>`).join('')}</div>`);
  v.querySelectorAll('.boutons button').forEach((el) => { el.onclick = () => { const b = boutons[+el.dataset.i]; if (b.action?.(v) !== false) fermer(); }; });
  return v;
}

/** Éditeur de programme de séance, avec modèles enregistrés dans les réglages. */
export function dialogueProgramme(ctx, onLancer) {
  const actives = ctx.matieres.filter((m) => !m.archivee);
  let etapes = [{ type: 'matiere', matiereId: actives[0]?.id, min: 60 }];
  const modeles = () => ctx.reglages.modeles || [];
  const v = monter('<div id="pg"></div>');
  const zone = v.querySelector('#pg');
  const options = (e) => `<option value="__pause" ${e.type === 'pause' ? 'selected' : ''}>Pause</option>` +
    actives.map((m) => `<option value="${esc(m.id)}" ${e.type === 'matiere' && e.matiereId === m.id ? 'selected' : ''}>${esc(m.nom)}</option>`).join('');
  const total = () => etapes.reduce((t, e) => t + (+e.min || 0), 0);
  const fmt = (min) => (min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}` : `${min} min`);
  function dessiner(msg = '') {
    zone.innerHTML = `
      <h2>Programme de séance</h2>
      ${modeles().length ? `<label class="champ">Partir d'un modèle<select id="pg-mod"><option value="">—</option>${modeles().map((m, i) => `<option value="${i}">${esc(m.nom)} (${fmt(m.etapes.reduce((t, e) => t + e.min, 0))})</option>`).join('')}</select></label>` : ''}
      <div class="pg-liste">${etapes.map((e, i) => `
        <div class="pg-etape" data-i="${i}">
          <span class="pastille" style="background:${e.type === 'pause' ? '#B4B2A9' : esc(ctx.couleur(e.matiereId))}"></span>
          <select data-ch="quoi" aria-label="Matière ou pause">${options(e)}</select>
          <label class="pg-min"><input type="number" min="1" max="600" step="5" inputmode="numeric" value="${e.min}" data-ch="min" aria-label="Durée en minutes"><span>min</span></label>
          <button class="petit" data-op="haut" aria-label="Monter" ${i ? '' : 'disabled'}>↑</button>
          <button class="petit" data-op="suppr" aria-label="Supprimer">✕</button>
        </div>`).join('')}</div>
      <div class="deux"><button id="pg-ajout">+ Matière</button><button id="pg-pause">+ Pause</button></div>
      <p class="texte">Durée totale : <strong>${fmt(total())}</strong></p>
      <details><summary class="h" style="cursor:pointer">Enregistrer comme modèle</summary>
        <div class="deux" style="margin-top:8px"><input id="pg-nom" placeholder="Nom du modèle" maxlength="40"><button id="pg-sauve">Enregistrer</button></div>
        ${modeles().length ? `<div class="h" style="font-size:13px;margin-top:8px">Supprimer un modèle : ${modeles().map((m, i) => `<button class="lien" data-supmod="${i}">${esc(m.nom)}</button>`).join(' ')}</div>` : ''}
      </details>
      <p class="erreur" id="pg-err" role="alert">${esc(msg)}</p>
      <div class="boutons"><button id="pg-ann">Annuler</button><button id="pg-go" class="principal">Lancer maintenant</button></div>`;
  }
  const sauverModeles = (liste) => ctx.appliquer([{ op: 'set', cle: 'reglages', valeur: { ...ctx.reglages, modeles: liste } }]);
  zone.addEventListener('change', (ev) => {
    const row = ev.target.closest('.pg-etape');
    if (ev.target.id === 'pg-mod' && ev.target.value !== '') { etapes = structuredClone(modeles()[+ev.target.value].etapes); dessiner(); return; }
    if (!row) return;
    const e = etapes[+row.dataset.i];
    if (ev.target.dataset.ch === 'quoi') { if (ev.target.value === '__pause') { e.type = 'pause'; delete e.matiereId; } else { e.type = 'matiere'; e.matiereId = ev.target.value; } }
    if (ev.target.dataset.ch === 'min') e.min = Math.max(1, Math.min(600, Math.round(+ev.target.value || 0)));
    dessiner();
  });
  zone.addEventListener('click', (ev) => {
    const t = ev.target;
    const row = t.closest('.pg-etape');
    if (row && t.dataset.op === 'suppr') { etapes.splice(+row.dataset.i, 1); dessiner(); return; }
    if (row && t.dataset.op === 'haut') { const i = +row.dataset.i; [etapes[i - 1], etapes[i]] = [etapes[i], etapes[i - 1]]; dessiner(); return; }
    if (t.id === 'pg-ajout') { etapes.push({ type: 'matiere', matiereId: actives[0]?.id, min: 45 }); dessiner(); return; }
    if (t.id === 'pg-pause') { etapes.push({ type: 'pause', min: 10 }); dessiner(); return; }
    if (t.id === 'pg-ann') { fermer(); return; }
    if (t.dataset.supmod !== undefined) { const l = modeles().filter((_, i) => i !== +t.dataset.supmod); ctx.reglages.modeles = l; sauverModeles(l); dessiner(); return; }
    if (t.id === 'pg-sauve') {
      const nom = zone.querySelector('#pg-nom').value.trim();
      if (!nom) { dessiner('Donne un nom au modèle.'); return; }
      const l = [...modeles().filter((m) => m.nom !== nom), { nom, etapes: structuredClone(etapes) }];
      ctx.reglages.modeles = l; sauverModeles(l); dessiner(); return;
    }
    if (t.id === 'pg-go') {
      if (!etapes.some((e) => e.type === 'matiere')) { dessiner('Ajoute au moins une matière.'); return; }
      onLancer(structuredClone(etapes)); fermer();
    }
  });
  dessiner();
}
