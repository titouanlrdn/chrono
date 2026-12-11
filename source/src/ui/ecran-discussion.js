import { esc } from '../defauts.js';
import { fusionner, preparerTexte, aRepondre, convDe, messagesDe, conversations, LONGUEUR_MAX } from '../chat.js';
import { emotesPossedees } from '../succes.js';
import { SOURCE_EMOTE } from '../succes.js';
import { EMOTES, dessinEmote, texteAvecEmotes } from './emotes.js';
import { bonhomme, habiller } from './apparence.js';
import { ADMIN_UID } from '../admin.js';

// Messages tout faits (un appui les met dans le champ, on peut les modifier avant d'envoyer).
export const TOUT_FAITS = ['Tu es où ?', 'Tu fais une pause à quelle heure ?', 'Pause ?', 'Tu déjeunes à quelle heure ?', 'On bosse ensemble ?', 'Tu travailles quoi ?', 'Je suis à la bibli', "J'arrive"];
export const REPONSES_RAPIDES = ['Oui', 'Non', 'Dans 10 min', 'À 12 h 30', 'Je suis à la bibli', "J'arrive", 'Pas maintenant'];

/** Les phrases choisies dans les réglages, sinon celles par défaut. */
export const listeFaits = (choisies, defaut) => (Array.isArray(choisies) ? choisies : defaut).filter((t) => typeof t === 'string' && t.trim()).slice(0, 15);

// État partagé de la discussion (chargée une fois, puis tenue à jour en direct).
const D = { prio: false, conv: 'tous', personnes: [], lireCtx: null, brouillonBloc: '', envoiBloc: false, chat: null, messages: [], charge: false, erreur: '', brouillon: '', picker: false, envoi: false, avertir: () => {}, choisi: null };

// dernier message lu, conversation par conversation ({ tous: 12, <id>: 30, _: point de départ })
const lireVus = () => { try { const v = localStorage.getItem('chrono.chatVus'); if (v) return JSON.parse(v); const ancien = +localStorage.getItem('chrono.chatVu') || 0; return ancien ? { _: ancien } : {}; } catch { return {}; } };
const ecrireVus = (v) => { try { localStorage.setItem('chrono.chatVus', JSON.stringify(v)); } catch { /* stockage indisponible */ } };
const lireVu = () => lireVus()._ || 0;
const ecrireVu = (id) => ecrireVus({ ...lireVus(), _: id });
const vuDe = (conv) => { const v = lireVus(); return Math.max(v[conv] || 0, v._ || 0); };
const nonLusDe = (conv) => (D.chat ? messagesDe(D.messages, D.chat.uid, conv).filter((m) => m.user_id !== D.chat.uid && m.id > vuDe(conv)).length : 0);

const lireDepart = () => { try { return +localStorage.getItem('chrono.chatDepart') || 0; } catch { return 0; } };
const ecrireDepart = (id) => { try { localStorage.setItem('chrono.chatDepart', String(id)); } catch { /* stockage indisponible */ } };

export const nbNonLus = () => (D.chat ? D.messages.filter((m) => m.user_id !== D.chat.uid && m.id > vuDe(convDe(m, D.chat.uid))).length : 0);

const nomDe = (id) => (id === 'tous' ? 'Tout le monde' : D.personnes.find((p) => p.id === id)?.nom || D.messages.find((m) => m.user_id === id)?.nom || 'Quelqu\'un');
const lookDe = (id) => D.personnes.find((p) => p.id === id)?.look || [...D.messages].reverse().find((m) => m.user_id === id)?.look || {};
function chargerPersonnes() { D.chat?.personnes?.().then((p) => { D.personnes = p; D.avertir(); }).catch(() => {}); }

/** Lance la discussion : premier chargement, écoute en direct et relève de secours toutes les 30 s. */
export function demarrerChat(chat, avertir, lireCtx) {
  D.chat = chat; D.avertir = () => { avertir(); majBlocage(); }; D.lireCtx = lireCtx;
  const recevoir = (nouveaux) => {
    if (!nouveaux.length) return;
    const avant = D.messages.length;
    D.messages = fusionner(D.messages, nouveaux).slice(-300);
    if (D.messages.length !== avant) D.avertir();
  };
  chat.charger().then((m) => { D.messages = m; D.charge = true; D.erreur = ''; if (!lireVu() && m.length) ecrireVu(m.at(-1).id); if (!lireDepart()) ecrireDepart(m.at(-1)?.id || 1); D.avertir(); })
    .catch(() => { D.erreur = 'Discussion indisponible pour l\'instant.'; D.charge = true; D.avertir(); });
  try { chat.ecouter((m) => recevoir([m]), (id) => { D.messages = D.messages.filter((x) => x.id !== id); D.avertir(); }); } catch { /* le direct est un bonus */ }
  chargerPersonnes();
  setInterval(chargerPersonnes, 5 * 60e3);
  setInterval(() => {
    if (!D.charge || document.hidden) return;
    chat.apres(D.messages.at(-1)?.id || 0).then(recevoir).catch(() => {});
  }, 30e3);
}

const heure = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const jourDe = (iso) => {
  const d = new Date(iso), auj = new Date();
  const hier = new Date(); hier.setDate(auj.getDate() - 1);
  if (d.toDateString() === auj.toDateString()) return 'Aujourd\'hui';
  if (d.toDateString() === hier.toDateString()) return 'Hier';
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
};

function avatar(m, taille = '') {
  const look = m.look || {};
  const svg = bonhomme(look, 'accueil').replace('viewBox="0 0 48 58" width="40" height="48"', 'viewBox="7 -1 34 32" width="30" height="28"');
  return `<span class="avatar-d">${habiller(svg, look).replace(/id="bh-/g, `id="d${m.id}-`).replace(/url\(#bh-/g, `url(#d${m.id}-`)}</span>`;
}

function listeHtml(uid) {
  if (!D.charge) return '<p class="h vide-d">Chargement…</p>';
  if (D.erreur) return `<p class="erreur vide-d">${esc(D.erreur)}</p>`;
  const liste = messagesDe(D.messages, uid, D.conv);
  if (!liste.length) return `<p class="h vide-d">${D.conv === 'tous' ? 'Aucun message. Lance la conversation !' : `Écris à ${esc(nomDe(D.conv))} : seuls vous deux verrez ces messages.`}</p>`;
  let jour = '', prec = null;
  const admin = uid === ADMIN_UID;
  return liste.map((m) => {
    const j = jourDe(m.cree);
    const sep = j !== jour ? `<div class="jour-d">${esc(j)}</div>` : '';
    if (j !== jour) prec = null;
    jour = j;
    const moi = m.user_id === uid;
    const suite = prec && prec.user_id === m.user_id && new Date(m.cree) - new Date(prec.cree) < 5 * 60e3;
    prec = m;
    const peutSuppr = moi || admin;
    return `${sep}<div class="msg-d ${moi ? 'moi' : ''} ${suite ? 'suite' : ''} ${m.prioritaire ? 'prio' : ''}" data-id="${m.id}">
      ${moi ? '' : suite ? '<span class="avatar-d vide"></span>' : avatar(m)}
      <div class="bulle-d">
        ${!moi && !suite ? `<div class="nom-d">${esc(m.nom)}</div>` : ''}
        <div class="texte-d">${texteAvecEmotes(esc(m.texte).replace(/\n/g, '<br>'))}</div>
        <div class="meta-d">${m.prioritaire ? '<b class="prio-m">Prioritaire</b> · ' : ''}${heure(m.cree)}${peutSuppr && D.choisi === m.id ? ` · <button class="suppr-d" data-suppr="${m.id}">Supprimer</button>` : ''}</div>
      </div></div>`;
  }).join('');
}

function pickerHtml(ctx) {
  const a = new Set(emotesPossedees(ctx.boutique));
  return `<div class="picker-d">${Object.entries(EMOTES).map(([id, nom]) => a.has(id)
    ? `<button class="em-btn" data-emote="${id}" title="${esc(nom)}">${dessinEmote(id)}<span>${esc(nom)}</span></button>`
    : `<button class="em-btn verrou" data-emote-verrou="${id}" title="${esc(nom)} : ${esc(SOURCE_EMOTE[id] || 'succès')}">${dessinEmote(id)}<span>${esc(SOURCE_EMOTE[id] || 'Succès')}</span></button>`).join('')}
    <p class="h" style="grid-column:1/-1;font-size:12px;margin:4px 0 0">Les emotes grisées se gagnent dans Activité → Succès.</p></div>`;
}

function marquerLu() {
  const d = messagesDe(D.messages, D.chat?.uid, D.conv).at(-1);
  if (d && d.id > vuDe(D.conv)) ecrireVus({ ...lireVus(), [D.conv]: d.id });
}

function barreHtml() {
  const uid = D.chat.uid, ordre = conversations(D.messages, uid).map((c) => c.id);
  const ids = ['tous', ...ordre.filter((x) => x !== 'tous'), ...D.personnes.map((p) => p.id).filter((x) => !ordre.includes(x)).sort((a, b) => nomDe(a).localeCompare(nomDe(b), 'fr'))];
  return `<div class="convs-d" role="tablist">${[...new Set(ids)].map((id) => {
    const n = id === D.conv ? 0 : nonLusDe(id);
    return `<button role="tab" aria-selected="${id === D.conv}" class="conv-d ${id === D.conv ? 'actif' : ''}" data-conv="${esc(id)}">
      ${id === 'tous' ? '<span class="tous-d">Tous</span>' : avatar({ id: 'c' + id.slice(0, 8), look: lookDe(id) })}
      <span class="nom-c">${esc(id === 'tous' ? 'Tout le monde' : nomDe(id))}</span>${n ? `<span class="nb-c">${n}</span>` : ''}</button>`;
  }).join('')}</div>`;
}

export function majDiscussion(zone, ctx) {
  const liste = zone.querySelector('.liste-d');
  if (!liste) return false;
  const enBas = liste.scrollHeight - liste.scrollTop - liste.clientHeight < 80;
  liste.innerHTML = listeHtml(D.chat?.uid);
  if (enBas) liste.scrollTop = liste.scrollHeight;
  marquerLu();
  const barre = zone.querySelector('.convs-d');
  if (barre) { const x = barre.scrollLeft; barre.outerHTML = barreHtml(); const nb = zone.querySelector('.convs-d'); nb.scrollLeft = x; nb.querySelectorAll('[data-conv]').forEach((b) => b.onclick = () => { D.conv = b.dataset.conv; D.choisi = null; rendreDiscussion(zone, ctx); }); }
  brancherListe(zone, ctx);
  return true;
}

function brancherListe(zone, ctx) {
  zone.querySelectorAll('.msg-d').forEach((el) => el.onclick = (e) => {
    if (e.target.closest('[data-suppr]')) return;
    const id = +el.dataset.id;
    D.choisi = D.choisi === id ? null : id;
    majDiscussion(zone, ctx);
  });
  zone.querySelectorAll('[data-suppr]').forEach((b) => b.onclick = async () => {
    const id = +b.dataset.suppr;
    if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = 'Confirmer'; return; }
    try { await D.chat.supprimer(id); D.messages = D.messages.filter((m) => m.id !== id); D.choisi = null; majDiscussion(zone, ctx); }
    catch { b.textContent = 'Échec'; }
  });
}

export function rendreDiscussion(zone, ctx) {
  if (!D.chat) { zone.innerHTML = '<div class="discussion"><p class="h vide-d">La discussion a besoin d\'une connexion.</p></div>'; return; }
  const nom = ctx.reglages.nomPersonnage;
  if (!nom) {
    zone.innerHTML = `<div class="discussion"><div class="cf"><div class="cf-l">Discussion</div>
      <p class="h">Choisis le nom que les autres verront (c'est aussi le nom de ton voyageur).</p>
      <form id="d-nom" style="display:flex;gap:8px"><input id="d-nom-v" maxlength="30" placeholder="Ton prénom ou un surnom" style="flex:1" required><button class="achat">Valider</button></form></div></div>`;
    zone.querySelector('#d-nom').onsubmit = (e) => {
      e.preventDefault();
      const v = zone.querySelector('#d-nom-v').value.trim();
      if (v) ctx.appliquer([{ op: 'set', cle: 'reglages', valeur: { ...ctx.reglages, nomPersonnage: v } }]);
    };
    return;
  }
  const actif = document.activeElement?.id === 'd-texte';
  zone.innerHTML = `<div class="discussion">
    ${barreHtml()}
    ${D.conv !== 'tous' ? `<p class="prive-d">Conversation privée avec <b>${esc(nomDe(D.conv))}</b> · personne d'autre ne la voit</p>` : ''}
    <div class="liste-d" aria-live="polite">${listeHtml(D.chat.uid)}</div>
    ${D.picker ? pickerHtml(ctx) : ''}
    <div class="faits-d">${listeFaits(ctx.reglages.messagesTousFaits, TOUT_FAITS).map((t) => `<button type="button" class="fait-d" data-fait="${esc(t)}">${esc(t)}</button>`).join('')}</div>
    <form class="saisie-d" id="d-form">
      <button type="button" class="icone em-ouvrir ${D.picker ? 'actif' : ''}" id="d-emotes" aria-label="Emotes" title="Emotes">${dessinEmote('poulet')}</button>
      <textarea id="d-texte" rows="1" maxlength="${LONGUEUR_MAX}" placeholder="${D.conv === 'tous' ? 'Écris à tout le monde…' : `Écris à ${esc(nomDe(D.conv))}…`}">${esc(D.brouillon)}</textarea>
      <button type="button" class="prio-d ${D.prio ? 'actif' : ''}" id="d-prio" aria-pressed="${D.prio}" title="Prioritaire : bloque l'écran ${D.conv === 'tous' ? 'des autres' : 'de la personne'} jusqu'à sa réponse">${D.prio ? 'Prioritaire' : 'Normal'}</button>
      <button class="achat envoi-d" id="d-envoi" ${D.envoi ? 'disabled' : ''}>Envoyer</button>
    </form>
    ${D.prio ? `<p class="prio-info">Ce message s'affichera en grand sur l'écran ${D.conv === 'tous' ? 'de tout le monde' : `de ${esc(nomDe(D.conv))}`} et le bloquera jusqu'à sa réponse.</p>` : ''}
    <p class="erreur" id="d-err" role="alert"></p>
  </div>`;
  const liste = zone.querySelector('.liste-d');
  liste.scrollTop = liste.scrollHeight;
  marquerLu();
  brancherListe(zone, ctx);
  const ta = zone.querySelector('#d-texte');
  const ajuster = () => { ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; };
  ajuster();
  if (actif) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
  ta.oninput = () => { D.brouillon = ta.value; ajuster(); };
  ta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !matchMedia('(pointer:coarse)').matches) { e.preventDefault(); zone.querySelector('#d-form').requestSubmit(); } };
  zone.querySelector('#d-emotes').onclick = () => { D.picker = !D.picker; rendreDiscussion(zone, ctx); };
  zone.querySelectorAll('[data-fait]').forEach((b) => b.onclick = () => {
    D.brouillon = b.dataset.fait;
    const t = zone.querySelector('#d-texte'); t.value = D.brouillon; ajuster(); t.focus(); t.setSelectionRange(t.value.length, t.value.length);
  });
  zone.querySelector('#d-prio').onclick = () => { D.prio = !D.prio; rendreDiscussion(zone, ctx); };
  zone.querySelectorAll('[data-conv]').forEach((b) => b.onclick = () => { D.conv = b.dataset.conv; D.choisi = null; D.avertir(); rendreDiscussion(zone, ctx); });
  zone.querySelectorAll('[data-emote]').forEach((b) => b.onclick = () => {
    const tok = `:${b.dataset.emote}:`;
    D.brouillon = D.brouillon ? D.brouillon.replace(/\s*$/, ' ') + tok : tok;
    rendreDiscussion(zone, ctx);
    zone.querySelector('#d-texte')?.focus();
  });
  zone.querySelectorAll('[data-emote-verrou]').forEach((b) => b.onclick = () => {
    zone.querySelector('#d-err').textContent = `${EMOTES[b.dataset.emoteVerrou]} : à gagner avec le succès « ${SOURCE_EMOTE[b.dataset.emoteVerrou]} ».`;
  });
  zone.querySelector('#d-form').onsubmit = async (e) => {
    e.preventDefault();
    const possedees = new Set(emotesPossedees(ctx.boutique));
    // une emote pas encore gagnée reste du texte
    const texte = preparerTexte(D.brouillon.replace(/:([a-z]+):/g, (m, id) => (EMOTES[id] && !possedees.has(id) ? id : m)));
    if (!texte || D.envoi) return;
    D.envoi = true;
    try {
      const m = await D.chat.envoyer({ nom, texte, look: ctx.boutique?.porte || {}, destinataire: D.conv === 'tous' ? null : D.conv, prioritaire: D.prio });
      D.messages = fusionner(D.messages, [m]);
      D.brouillon = ''; D.picker = false; D.prio = false;
      majBlocage();
    } catch (err) { D.envoi = false; zone.querySelector('#d-err').textContent = 'Message pas envoyé. Réessaie.'; return; }
    D.envoi = false;
    rendreDiscussion(zone, ctx);
    zone.querySelector('#d-texte')?.focus();
  };
}

// ——— Message reçu : il s'affiche en grand et bloque l'appli tant qu'on n'a pas répondu ———
export function majBlocage() {
  const ctx = D.lireCtx?.();
  const tous = D.chat && D.charge && ctx ? aRepondre(D.messages, D.chat.uid, lireDepart()) : [];
  let el = document.getElementById('blocage-d');
  if (!tous.length) { if (el) { el.remove(); document.body.classList.remove('bloque-d'); } return; }
  // une conversation à la fois : celle du message en attente le plus ancien
  const conv = convDe(tous[0], D.chat.uid), attente = tous.filter((m) => convDe(m, D.chat.uid) === conv);
  if (el && el.dataset.conv !== conv) { el.remove(); el = null; }
  const nouveau = !el;
  if (nouveau) {
    el = document.createElement('div');
    el.id = 'blocage-d';
    el.dataset.conv = conv;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'bl-titre');
    el.innerHTML = `<div class="carte-bl">
      <div class="titre-bl" id="bl-titre"></div>
      <div class="msgs-bl"></div>
      <div class="faits-d">${listeFaits(ctx.reglages.reponsesRapides, REPONSES_RAPIDES).map((t) => `<button type="button" class="fait-d" data-bl-fait="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      <div class="rapide-bl"></div>

      <form class="saisie-d" id="bl-form">
        ${ctx.reglages.nomPersonnage ? '' : '<input id="bl-nom" maxlength="30" placeholder="Ton nom (visible par les autres)" required>'}
        <textarea id="bl-texte" rows="2" maxlength="${LONGUEUR_MAX}" placeholder="${conv === 'tous' ? 'Ta réponse à tout le monde…' : 'Ta réponse, en privé…'}"></textarea>
        <button class="achat envoi-d">Répondre</button>
      </form>
      <p class="erreur" id="bl-err" role="alert"></p>
      <p class="h" style="font-size:12px;margin:2px 0 0;text-align:center">Le chrono continue de tourner. Tu retrouves l'appli dès que tu as répondu.</p>
    </div>`;
    document.body.appendChild(el);
    document.body.classList.add('bloque-d');
    const ta = el.querySelector('#bl-texte');
    ta.value = D.brouillonBloc;
    ta.oninput = () => { D.brouillonBloc = ta.value; };
    el.querySelectorAll('[data-bl-fait]').forEach((b) => b.onclick = () => { D.brouillonBloc = b.dataset.blFait; ta.value = D.brouillonBloc; ta.focus(); });
    el.querySelector('#bl-form').onsubmit = async (e) => {
      e.preventDefault();
      const c = D.lireCtx();
      let nom = c.reglages.nomPersonnage;
      const champNom = el.querySelector('#bl-nom');
      if (!nom && champNom) { nom = champNom.value.trim(); if (!nom) return; c.appliquer([{ op: 'set', cle: 'reglages', valeur: { ...c.reglages, nomPersonnage: nom } }]); }
      const possedees = new Set(emotesPossedees(c.boutique));
      const texte = preparerTexte(D.brouillonBloc.replace(/:([a-z]+):/g, (m, id) => (EMOTES[id] && !possedees.has(id) ? id : m)));
      if (!texte || D.envoiBloc) return;
      D.envoiBloc = true;
      try {
        const m = await D.chat.envoyer({ nom, texte, look: c.boutique?.porte || {}, destinataire: conv === 'tous' ? null : conv });
        D.messages = fusionner(D.messages, [m]);
        D.brouillonBloc = '';
        D.envoiBloc = false;
        D.avertir();
      } catch { D.envoiBloc = false; el.querySelector('#bl-err').textContent = 'Réponse pas envoyée. Vérifie ta connexion et réessaie.'; }
    };
    setTimeout(() => ta.focus(), 50);
  }
  const noms = [...new Set(attente.map((m) => m.nom))];
  el.querySelector('#bl-titre').textContent = conv === 'tous' ? `${noms.join(', ')} ${noms.length > 1 ? "t'ont" : "t'a"} écrit` : `${noms[0]} t'a écrit en privé`;
  el.querySelector('#bl-titre').insertAdjacentHTML('afterbegin', '<span class="prio-t">Message prioritaire</span>');
  el.querySelector('.msgs-bl').innerHTML = attente.slice(-6).map((m) => `<div class="msg-bl"><b>${esc(m.nom)}</b><span class="h"> · ${heure(m.cree)}</span><div class="texte-bl">${texteAvecEmotes(esc(m.texte).replace(/\n/g, '<br>'))}</div></div>`).join('')
    + (attente.length > 6 ? `<p class="h" style="font-size:12px">+ ${attente.length - 6} message${attente.length - 6 > 1 ? 's' : ''} plus ancien${attente.length - 6 > 1 ? 's' : ''}</p>` : '');
  const ems = emotesPossedees(ctx.boutique);
  el.querySelector('.rapide-bl').innerHTML = ems.map((id) => `<button type="button" class="em-btn" data-bl-emote="${id}" title="${esc(EMOTES[id])}">${dessinEmote(id)}</button>`).join('');
  el.querySelectorAll('[data-bl-emote]').forEach((b) => b.onclick = () => {
    const ta = el.querySelector('#bl-texte');
    D.brouillonBloc = (D.brouillonBloc ? D.brouillonBloc.replace(/\s*$/, ' ') : '') + `:${b.dataset.blEmote}:`;
    ta.value = D.brouillonBloc; ta.focus();
  });
  if (!nouveau) el.querySelector('.msgs-bl').scrollTop = 1e6;
}
