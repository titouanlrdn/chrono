import { esc, PALETTE } from '../defauts.js';
import { TOUT_FAITS, REPONSES_RAPIDES, listeFaits } from './ecran-discussion.js';

export function rendreReglages(el, ctx) {
  const r = ctx.reglages;
  const sauver = (modif) => {
    const nouveau = structuredClone({ ...r, seuilGardeFouMin: r.seuilGardeFouMin ?? 180 });
    modif(nouveau);
    ctx.appliquer([{ op: 'set', cle: 'reglages', valeur: nouveau }]);
  };
  const ligne = (m, i) => `
    <div class="mat ${m.archivee ? 'archivee' : ''}" data-i="${i}">
      <input type="color" value="${esc(m.couleur)}" data-champ="couleur" aria-label="Couleur de ${esc(m.nom)}" list="palette">
      <input type="text" value="${esc(m.nom)}" data-champ="nom" aria-label="Nom" maxlength="40">
      <button data-act="archiver" class="petit">${m.archivee ? 'Réactiver' : 'Archiver'}</button>
    </div>`;
  const actives = r.matieres.map((m, i) => [m, i]).filter(([m]) => !m.archivee);
  const archivees = r.matieres.map((m, i) => [m, i]).filter(([m]) => m.archivee);

  el.innerHTML = `<div class="reglages">
    <div class="titre" style="margin-top:0">Réglages</div>
    <datalist id="palette">${PALETTE.map((c) => `<option value="${c}">`).join('')}</datalist>
    <div class="sous">Matières</div>
    <p class="h" style="font-size:13px;margin:0 0 8px">Couleur et nom. Une matière archivée disparaît du chrono mais garde son historique.</p>
    <div class="liste">${actives.map(([m, i]) => ligne(m, i)).join('')}</div>
    <div class="deux" style="margin-top:8px"><input id="r-nouv" placeholder="Nouvelle matière" maxlength="40"><button id="r-ajout">Ajouter</button></div>
    ${archivees.length ? `<div class="sous">Matières archivées</div><div class="liste">${archivees.map(([m, i]) => ligne(m, i)).join('')}</div>` : ''}
    <div class="sous">Voyage</div>
    <label class="interrupteur"><input type="checkbox" id="r-public" ${r.voyagePublic === false ? '' : 'checked'}> Les autres voient mon voyage sur leur carte</label>
    <label class="champ">Nom du personnage<input id="r-perso" value="${esc(r.nomPersonnage || '')}" placeholder="Donne-lui un nom" maxlength="30"></label>
    <div class="sous">Garde-fou</div>
    <label class="champ">Te demander si tu travailles toujours après
      <select id="r-seuil">${[1, 2, 3, 4, 5, 6, 8].map((h) => `<option value="${h * 60}" ${h * 60 === (r.seuilGardeFouMin ?? 180) ? 'selected' : ''}>${h} h sur la même matière</option>`).join('')}</select></label>
    <div class="sous">Sauvegarde</div>
    <p class="h" style="font-size:13px;margin:0 0 8px">Copie toutes tes données (blocs et réglages) pour les garder ailleurs, par exemple dans une note.</p>
    <div class="deux"><button id="r-export">Télécharger mes données</button><button id="r-copie">Copier mes données</button></div>
    <p class="h" id="r-msg" style="font-size:13px" role="status"></p>
    <textarea id="r-txt" hidden readonly style="width:100%;height:120px;font:12px monospace;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink)"></textarea>
    <div class="sous">Importer des données</div>
    <p class="h" style="font-size:13px;margin:0 0 8px">Colle ici le texte copié depuis l'ancienne version (bouton « Copier mes données »). Les blocs déjà présents ne sont pas dupliqués.</p>
    <textarea id="r-imp" placeholder='{"blocs": [...]}' style="width:100%;height:90px;font:12px monospace;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink);padding:8px"></textarea>
    <label class="champ" style="flex-direction:row;display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" id="r-imp-reg" checked style="width:auto;min-height:0"> Reprendre aussi les matières</label>
    <button id="r-importer">Importer</button>
    <p class="erreur" id="r-imp-msg" role="status"></p>
    <div class="sous">Application</div>
    <p class="h" style="font-size:13px;margin:0 0 8px">Version du ${esc(typeof __VERSION__ !== 'undefined' ? __VERSION__ : 'dev')}</p>
    <div style="display:flex;align-items:center;gap:10px"><button id="r-maj">Forcer la mise à jour</button><span class="h" style="font-size:13px">${typeof __NUMERO__ !== 'undefined' && __NUMERO__ ? 'Version ' + esc(__NUMERO__) : ''}</span></div>
    <div class="sous">Discussion</div>
    <label class="champ">Messages tout faits <span class="h" style="font-size:12px">· un par ligne</span>
      <textarea id="r-faits" rows="6" class="zone-r">${esc(listeFaits(r.messagesTousFaits, TOUT_FAITS).join('\n'))}</textarea></label>
    <label class="champ">Réponses rapides aux messages prioritaires <span class="h" style="font-size:12px">· une par ligne</span>
      <textarea id="r-reponses" rows="5" class="zone-r">${esc(listeFaits(r.reponsesRapides, REPONSES_RAPIDES).join('\n'))}</textarea></label>
    <button id="r-faits-defaut" class="petit">Remettre les phrases par défaut</button>
    <p class="h" id="r-faits-msg" role="status" style="font-size:13px"></p>
    <div class="sous">Compte</div>
    <button id="r-deco">Se déconnecter</button>
    ${ctx.admin ? `<div class="sous">Comptes</div>
    <p class="h" style="font-size:13px;margin:0 0 8px">Réservé à toi. Déconnecter quelqu'un le sort de l'appli sur tous ses appareils et le retire des cartes de tout le monde ; il retrouve tout son historique en se reconnectant.</p>
    <div id="r-comptes"><p class="h" style="font-size:13px">Chargement…</p></div>` : ''}
    <button id="r-retour" style="margin-top:18px;width:100%">Retour au chrono</button>
  </div>`;

  el.querySelectorAll('.mat').forEach((ligneEl) => {
    const i = +ligneEl.dataset.i;
    ligneEl.querySelectorAll('[data-champ]').forEach((inp) => inp.addEventListener('change', () => {
      const ch = inp.dataset.champ;
      if (ch === 'nom' && !inp.value.trim()) { inp.value = r.matieres[i].nom; return; }
      sauver((n) => {
        if (ch === 'couleur') n.matieres[i].couleur = inp.value;
        if (ch === 'nom') n.matieres[i].nom = inp.value.trim();
      });
    }));
    ligneEl.querySelector('[data-act=archiver]').onclick = () => {
      if (!r.matieres[i].archivee && ctx.enCours?.matiereId === r.matieres[i].id) { el.querySelector('#r-msg').textContent = 'Mets le chrono en pause avant d\'archiver la matière en cours.'; return; }
      sauver((n) => { n.matieres[i].archivee = !n.matieres[i].archivee; });
    };
  });
  el.querySelector('#r-ajout').onclick = () => {
    const nom = el.querySelector('#r-nouv').value.trim();
    if (!nom) { el.querySelector('#r-msg').textContent = 'Écris le nom de la matière.'; return; }
    const utilisees = new Set(r.matieres.map((m) => m.couleur.toUpperCase()));
    const couleur = PALETTE.find((c) => !utilisees.has(c.toUpperCase())) || PALETTE[r.matieres.length % PALETTE.length];
    sauver((n) => n.matieres.push({ id: 'm-' + ctx.nouvelId().slice(0, 8), nom, couleur, archivee: false, objectifMin: null }));
  };
  el.querySelector('#r-public').onchange = (e) => sauver((n) => { n.voyagePublic = e.target.checked; });
  el.querySelector('#r-perso').onchange = (e) => { const v = e.target.value.trim(); if (v) sauver((n) => { n.nomPersonnage = v; }); else e.target.value = r.nomPersonnage || ''; };
  el.querySelector('#r-seuil').onchange = (e) => sauver((n) => { n.seuilGardeFouMin = +e.target.value; });
  const exporter = () => JSON.stringify({ exporte: new Date().toISOString(), blocs: ctx.blocs, etat: { enCours: ctx.enCours }, reglages: r }, null, 1);
  el.querySelector('#r-export').onclick = () => {
    const url = URL.createObjectURL(new Blob([exporter()], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = `chrono-${ctx.aujourdHui}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    el.querySelector('#r-msg').textContent = `Fichier préparé : ${ctx.blocs.length} blocs.`;
  };
  el.querySelector('#r-importer').onclick = () => {
    const msg = el.querySelector('#r-imp-msg');
    let d;
    try { d = JSON.parse(el.querySelector('#r-imp').value); } catch { msg.textContent = 'Le texte collé n\'est pas valide. Recopie-le en entier.'; return; }
    const blocs = Array.isArray(d?.blocs) ? d.blocs.filter((b) => b && typeof b.id === 'string' && typeof b.matiereId === 'string' && Number.isFinite(b.debut) && Number.isFinite(b.fin) && b.fin > b.debut) : null;
    if (!blocs) { msg.textContent = 'Aucun bloc trouvé dans ce texte.'; return; }
    const ecritures = blocs.map((b) => ({ op: 'set', cle: 'b_' + b.id, valeur: { kind: 'bloc', id: b.id, matiereId: b.matiereId, debut: b.debut, fin: b.fin } }));
    if (el.querySelector('#r-imp-reg').checked && Array.isArray(d.reglages?.matieres)) ecritures.push({ op: 'set', cle: 'reglages', valeur: { ...r, matieres: d.reglages.matieres, seuilGardeFouMin: d.reglages.seuilGardeFouMin ?? 180 } });
    ctx.appliquer(ecritures);
    msg.style.color = 'var(--ink)';
    msg.textContent = `${blocs.length} bloc${blocs.length > 1 ? 's' : ''} importé${blocs.length > 1 ? 's' : ''}.`;
    el.querySelector('#r-imp').value = '';
  };
  el.querySelector('#r-deco').onclick = () => ctx.deconnecter();
  const lignes = (v) => v.split('\n').map((x) => x.trim().slice(0, 80)).filter(Boolean).slice(0, 15);
  const majFaits = (cle, v) => { sauver((n) => { n[cle] = lignes(v); }); };
  el.querySelector('#r-faits').onchange = (e) => majFaits('messagesTousFaits', e.target.value);
  el.querySelector('#r-reponses').onchange = (e) => majFaits('reponsesRapides', e.target.value);
  el.querySelector('#r-faits-defaut').onclick = () => sauver((n) => { delete n.messagesTousFaits; delete n.reponsesRapides; });
  if (ctx.admin) brancherComptes(el.querySelector('#r-comptes'), ctx.admin);
  el.querySelector('#r-maj').onclick = async () => {
    try { for (const r of (await navigator.serviceWorker?.getRegistrations()) || []) await r.unregister(); } catch {}
    try { for (const k of await caches.keys()) await caches.delete(k); } catch {}
    location.replace(location.pathname + '?maj=' + Date.now() + location.hash);
  };
  el.querySelector('#r-copie').onclick = async () => {
    const json = exporter();
    const txt = el.querySelector('#r-txt');
    try { await navigator.clipboard.writeText(json); el.querySelector('#r-msg').textContent = `Copié : ${ctx.blocs.length} blocs. Colle-le où tu veux.`; }
    catch { txt.hidden = false; txt.value = json; txt.select(); el.querySelector('#r-msg').textContent = 'Copie automatique impossible : sélectionne le texte ci-dessous et copie-le.'; }
  };
  el.querySelector('#r-retour').onclick = () => { location.hash = 'chrono'; };
}

function quand(iso) {
  if (!iso) return 'jamais connecté';
  const d = new Date(iso);
  return 'dernière connexion ' + d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

async function brancherComptes(box, admin) {
  const charger = async (msg = '') => {
    let comptes;
    try { comptes = await admin.comptes(); }
    catch (e) { box.innerHTML = `<p class="erreur">Impossible de charger les comptes (${esc(e.message || 'erreur')}).</p>`; return; }
    box.innerHTML = comptes.map((c) => `<div class="compte-adm" style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--line)">
      <div style="flex:1;min-width:0"><div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.email || c.id)}${c.moi ? ' <span class="h">(toi)</span>' : ''}</div>
      <div class="h" style="font-size:12px">${esc(quand(c.derniere))}</div></div>
      ${c.moi ? '' : `<button data-virer="${esc(c.id)}" data-mail="${esc(c.email || '')}">Déconnecter</button>`}
    </div>`).join('') + `<p class="h" id="r-adm-msg" role="status" style="font-size:13px">${esc(msg)}</p>`;
    box.querySelectorAll('[data-virer]').forEach((b) => {
      b.onclick = async () => {
        if (b.dataset.etat !== 'sur') { b.dataset.etat = 'sur'; b.textContent = 'Confirmer'; b.style.background = '#c0392b'; b.style.color = '#fff'; return; }
        b.disabled = true; b.textContent = '…';
        try { await admin.expulser(b.dataset.virer); charger(`${b.dataset.mail || 'Ce compte'} est déconnecté. Il disparaît des cartes ; son historique est intact.`); }
        catch (e) { charger(`Échec : ${e.message || 'erreur'}`); }
      };
    });
  };
  charger();
}
