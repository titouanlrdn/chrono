// Discussion : messages partagés entre tous les comptes (table Supabase « messages »).
export const LONGUEUR_MAX = 500;

/** Nettoie un message avant l'envoi ; renvoie null s'il est vide. */
export function preparerTexte(t) {
  const s = String(t || '').replace(/\s+$/g, '').replace(/^\s+/g, '').slice(0, LONGUEUR_MAX);
  return s ? s : null;
}

/** Messages triés du plus ancien au plus récent, sans doublon. */
export function fusionner(liste, nouveaux) {
  const parId = new Map(liste.map((m) => [m.id, m]));
  for (const m of nouveaux) parId.set(m.id, m);
  return [...parId.values()].sort((a, b) => a.id - b.id);
}

/** Nombre de messages des autres arrivés après le dernier vu. */
export const nonLus = (messages, uid, dernierVu) => messages.filter((m) => m.id > (dernierVu || 0) && m.user_id !== uid).length;

export function creerChat(client, uid) {
  const COLS = 'id, user_id, nom, texte, look, cree';
  return {
    uid,
    async charger(limite = 150) {
      const { data, error } = await client.from('messages').select(COLS).order('id', { ascending: false }).limit(limite);
      if (error) throw error;
      return (data || []).reverse();
    },
    async apres(id) {
      const { data, error } = await client.from('messages').select(COLS).gt('id', id || 0).order('id').limit(200);
      if (error) throw error;
      return data || [];
    },
    async envoyer({ nom, texte, look }) {
      const { data, error } = await client.from('messages').insert({ nom: String(nom).slice(0, 30), texte, look: look || null }).select(COLS).single();
      if (error) throw error;
      return data;
    },
    async supprimer(id) {
      const { error } = await client.from('messages').delete().eq('id', id);
      if (error) throw error;
    },
    ecouter(surNouveau, surRetrait) {
      const canal = client.channel('discussion')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (p) => surNouveau(p.new))
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, (p) => surRetrait(p.old?.id))
        .subscribe();
      return () => client.removeChannel(canal);
    },
  };
}

/** Version hors ligne pour la démo. */
export function creerChatDemo() {
  const t = Date.now();
  let msgs = [
    { id: 1, user_id: 'x', nom: 'Joane', texte: 'Qui bosse ce soir ?', cree: new Date(t - 3600e3).toISOString() },
    { id: 2, user_id: 'x', nom: 'Joane', texte: ':poulet:', cree: new Date(t - 3500e3).toISOString() },
    { id: 3, user_id: 'demo', nom: 'Moi', texte: 'Moi, micro jusqu\'à 22 h :feu:', cree: new Date(t - 3000e3).toISOString() },
  ];
  let n = 4;
  return {
    uid: 'demo',
    async charger() { return msgs.slice(); },
    async apres(id) { return msgs.filter((m) => m.id > id); },
    async envoyer({ nom, texte, look }) { const m = { id: n++, user_id: 'demo', nom, texte, look, cree: new Date().toISOString() }; msgs.push(m); return m; },
    async supprimer(id) { msgs = msgs.filter((m) => m.id !== id); },
    ecouter(surNouveau) {
      // essai : window.__messageEssai('Salut') simule un message reçu
      if (typeof window !== 'undefined') window.__messageEssai = (texte, nom = 'Joane') => { const m = { id: n++, user_id: 'x', nom, texte, cree: new Date().toISOString() }; msgs.push(m); surNouveau(m); };
      return () => {};
    },
  };
}

/**
 * Messages reçus auxquels on n'a pas encore répondu : ceux des autres arrivés après
 * notre dernier message (ou après le point de départ, pour ne pas rouvrir l'historique).
 */
export function aRepondre(messages, uid, depart) {
  let dernier = depart || 0;
  for (const m of messages) if (m.user_id === uid && m.id > dernier) dernier = m.id;
  return messages.filter((m) => m.user_id !== uid && m.id > dernier);
}
