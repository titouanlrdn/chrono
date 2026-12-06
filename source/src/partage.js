// Partage du voyage avec les autres utilisateurs (table Supabase « voyageurs »).
const r = (x, n) => Math.round(x * 10 ** n) / 10 ** n;

import { etatTrajet, decoder, encoder, simplifier } from './voyage.js';

export function ligneVoyageur({ nom, trajet, pos, pct, km24, etape, chemin, travaille, minTotal, trajetActif, look }) {
  return {
    ...(look ? { look } : {}),
    ...(chemin ? { chemin } : {}), ...(trajetActif ? { trajet_actif: trajetActif } : {}),
    ...(travaille !== undefined ? { travaille: !!travaille } : {}), ...(minTotal !== undefined ? { min_total: minTotal } : {}), nom: String(nom || 'Voyageur').slice(0, 30), trajet: trajet || null, pos: [r(pos[0], 4), r(pos[1], 4)], pct: r(pct || 0, 2), km_24h: r(km24 || 0, 1), etape: etape || null };
}

export function creerPartage(client, uid) {
  return {
    async publier(infos) {
      const { error } = await client.from('voyageurs').upsert({ ...ligneVoyageur(infos), user_id: uid, maj: new Date().toISOString() });
      if (error) throw error;
    },
    async lire() {
      const depuis = new Date(Date.now() - 60 * 86400e3).toISOString();
      const { data, error } = await client.from('voyageurs').select('user_id, nom, trajet, pos, pct, km_24h, etape, maj, chemin, travaille, min_total, trajet_actif, look').neq('user_id', uid).gt('maj', depuis).limit(300);
      if (error) throw error;
      return data || [];
    },
    /** Mises à jour en direct (Supabase Realtime) ; renvoie une fonction pour se désabonner. */
    abonner(cb) {
      if (!client.channel) return () => {};
      const ch = client.channel('voyageurs-direct')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'voyageurs' }, (p) => { if ((p.new?.user_id || p.old?.user_id) !== uid) cb(p); })
        .subscribe();
      return () => client.removeChannel?.(ch);
    },
    async retirer() {
      const { error } = await client.from('voyageurs').delete().eq('user_id', uid);
      if (error) throw error;
    },
  };
}

/** Trajet allégé pour le partage (tracés simplifiés à 200 m). */
export function compacterTrajet(t) {
  return { id: t.id, debutMin: t.debutMin, etapes: t.etapes.map((e) => ({ type: e.type, de: e.de, a: e.a, km: e.km, dureeMin: e.dureeMin, poly: encoder(simplifier(decoder(e.poly), 0.2)) })) };
}

/** Où en est un autre voyageur maintenant : il avance tant qu'il travaille (12 h au plus sans nouvelles). */
export function etatAutre(a, maintenant = Date.now()) {
  if (!a?.trajet_actif?.etapes?.length || a.min_total == null) return null;
  const ecoule = a.travaille ? Math.min(12 * 60, Math.max(0, (maintenant - Date.parse(a.maj)) / 60e3)) : 0;
  return etatTrajet(a.trajet_actif, a.min_total + ecoule);
}
