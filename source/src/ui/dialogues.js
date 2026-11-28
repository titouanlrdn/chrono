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
