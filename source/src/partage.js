// Partage du voyage avec les autres utilisateurs (table Supabase « voyageurs »).
const r = (x, n) => Math.round(x * 10 ** n) / 10 ** n;

export function ligneVoyageur({ nom, trajet, pos, pct, km24, etape, chemin }) {
  return { ...(chemin ? { chemin } : {}), nom: String(nom || 'Voyageur').slice(0, 30), trajet: trajet || null, pos: [r(pos[0], 4), r(pos[1], 4)], pct: r(pct || 0, 2), km_24h: r(km24 || 0, 1), etape: etape || null };
}

export function creerPartage(client, uid) {
  return {
    async publier(infos) {
      const { error } = await client.from('voyageurs').upsert({ ...ligneVoyageur(infos), user_id: uid, maj: new Date().toISOString() });
      if (error) throw error;
    },
    async lire() {
      const depuis = new Date(Date.now() - 60 * 86400e3).toISOString();
      const { data, error } = await client.from('voyageurs').select('user_id, nom, trajet, pos, pct, km_24h, etape, maj, chemin').neq('user_id', uid).gt('maj', depuis).limit(300);
      if (error) throw error;
      return data || [];
    },
    async retirer() {
      const { error } = await client.from('voyageurs').delete().eq('user_id', uid);
      if (error) throw error;
    },
  };
}
