/**
 * Donne à une table Supabase `docs (user_id, cle, valeur)` la même interface
 * que la base Claude utilisée par store.js : collection().doc(k).set/delete/get
 * et collection().onSnapshot(next, error) avec { docs: [{id, exists, data()}], metadata }.
 */
export function appliquerChangement(map, p) {
  if (p.eventType === 'DELETE') { if (p.old?.cle) map.delete(p.old.cle); }
  else if (p.new?.cle) map.set(p.new.cle, p.new.valeur);
}

const snapDe = (map, fromCache) => ({
  docs: [...map].map(([id, v]) => ({ id, exists: true, data: () => v, metadata: { fromCache, hasPendingWrites: false } })),
  metadata: { fromCache, hasPendingWrites: false },
});

export function creerDbSupabase(client, uid, { stockage = null, intervalle = 60000, cleCache = 'chrono.cache' } = {}) {
  const lireCache = () => { try { const v = stockage?.getItem(cleCache); return v ? new Map(Object.entries(JSON.parse(v))) : null; } catch { return null; } };
  const ecrireCache = (map) => { try { stockage?.setItem(cleCache, JSON.stringify(Object.fromEntries(map))); } catch {} };

  async function toutLire() {
    const map = new Map();
    for (let debut = 0; ; debut += 1000) {
      const { data, error } = await client.from('docs').select('cle, valeur').eq('user_id', uid).order('cle').range(debut, debut + 999);
      if (error) throw error;
      for (const l of data) map.set(l.cle, l.valeur);
      if (data.length < 1000) return map;
    }
  }

  const doc = (k) => ({
    id: k,
    async set(valeur) {
      const { error } = await client.from('docs').upsert({ user_id: uid, cle: k, valeur });
      if (error) throw error;
    },
    async delete() {
      const { error } = await client.from('docs').delete().eq('user_id', uid).eq('cle', k);
      if (error) throw error;
    },
    async get() {
      const { data, error } = await client.from('docs').select('valeur').eq('user_id', uid).eq('cle', k).maybeSingle();
      if (error) throw error;
      return { id: k, exists: !!data, data: () => data?.valeur };
    },
  });

  function onSnapshot(next, erreur) {
    let map = lireCache();
    let actif = true;
    if (map) { const m0 = map; queueMicrotask(() => actif && m0 === map && next(snapDe(m0, true))); }
    const rafraichir = async () => {
      try {
        const m = await toutLire();
        if (!actif) return;
        map = m;
        ecrireCache(map);
        next(snapDe(map, false));
      } catch (e) {
        if (actif && !map) erreur?.({ code: 'unavailable', message: String(e?.message || e) });
      }
    };
    const canal = client.channel('docs-' + uid)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: 'user_id=eq.' + uid }, (p) => {
        if (!map) return;
        appliquerChangement(map, p);
        ecrireCache(map);
        next(snapDe(map, false));
      })
      .subscribe((statut) => { if (statut === 'SUBSCRIBED') rafraichir(); });
    rafraichir();
    const t = intervalle ? setInterval(rafraichir, intervalle) : null;
    const auRetour = () => { if (!document.hidden) rafraichir(); };
    globalThis.document?.addEventListener?.('visibilitychange', auRetour);
    globalThis.addEventListener?.('online', rafraichir);
    return () => {
      actif = false;
      if (t) clearInterval(t);
      globalThis.document?.removeEventListener?.('visibilitychange', auRetour);
      globalThis.removeEventListener?.('online', rafraichir);
      client.removeChannel(canal);
    };
  }

  return { collection: () => ({ doc, onSnapshot }), doc: (p) => doc(p.split('/').pop()) };
}
