/** Compte qui peut déconnecter les autres (vérifié aussi côté serveur). */
export const ADMIN_UID = 'c2cf1eca-8de8-478a-9b24-8ff94f193b66';

/** Les écritures en attente n'appartiennent qu'au compte qui les a faites. */
export function fileAGarder(proprietaire, uid) {
  return !proprietaire || proprietaire === uid;
}

/** Outils réservés au compte admin ; null pour tous les autres. */
export function creerAdmin(client, uid) {
  if (uid !== ADMIN_UID) return null;
  return {
    async comptes() {
      const { data, error } = await client.rpc('liste_comptes');
      if (error) throw error;
      return (data || []).map((c) => ({ id: c.id, email: c.email, derniere: c.derniere_connexion, expulseLe: c.expulse_le, moi: c.id === uid }));
    },
    async expulser(cible) {
      const { error } = await client.rpc('expulser', { cible });
      if (error) throw error;
    },
  };
}
