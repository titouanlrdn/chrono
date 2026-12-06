const CLE_FILE = 'chrono.file';

export function nouvelId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

const avecDelai = (p, ms) => new Promise((ok, ko) => {
  const t = setTimeout(() => ko(new Error('délai')), ms);
  p.then((v) => { clearTimeout(t); ok(v); }, (e) => { clearTimeout(t); ko(e); });
});

/**
 * File d'attente de lots d'écritures. Un lot peut porter une condition
 * `{enCoursId}` : il n'est appliqué que si le bloc en cours sur le serveur
 * est toujours celui que l'appareil croyait (sinon l'action est périmée).
 */
export function creerStore({ db, uid, stockage, reessai = true, delaiEcriture = 10000, delaiReabonnement = 5000 }) {
  const col = db.collection('data/users/' + uid);
  let file = [];
  try {
    file = JSON.parse(stockage.getItem(CLE_FILE) || '[]').map((x) => (x.op ? { lot: [x], cond: null } : x));
  } catch { file = []; }
  let serveur = new Map();
  let confirme = false;
  let ecouteur = null;
  let enCoursDeVidage = null;
  const store = { enLigne: true, erreur: null };
  Object.defineProperty(store, 'enAttente', { get: () => file.reduce((n, x) => n + x.lot.length, 0) });

  const sauver = () => { try { stockage.setItem(CLE_FILE, JSON.stringify(file)); } catch {} };

  function vue() {
    const docs = new Map(serveur);
    for (const { lot } of file) for (const w of lot) w.op === 'set' ? docs.set(w.cle, w.valeur) : docs.delete(w.cle);
    const blocs = [], perdus = [];
    for (const [k, v] of docs) {
      if (k.startsWith('b_') && v && v.kind === 'bloc') blocs.push(v);
      else if (k.startsWith('p_') && v && v.kind === 'perdu') perdus.push(v);
    }
    blocs.sort((a, b) => a.debut - b.debut);
    return { blocs, perdus, etat: docs.get('etat') || { enCours: null }, reglages: docs.get('reglages') || null, voyages: docs.get('voyages') || null, boutique: docs.get('boutique') || null, confirme };
  }
  const publier = () => { if (ecouteur) ecouteur(vue()); };

  function abonner() {
    return col.onSnapshot((snap) => {
      const m = new Map();
      for (const d of snap.docs) if (d.exists !== false) m.set(d.id, d.data());
      serveur = m;
      if (!snap.metadata?.fromCache) confirme = true;
      store.enLigne = true;
      store.erreur = null;
      publier();
    }, (e) => {
      store.erreur = e?.code || 'unavailable';
      store.enLigne = false;
      if (store.surErreur) store.surErreur(store.erreur);
      publier();
      if (!['revoked', 'invalid_argument', 'not_granted', 'capability_disabled', 'capability_removed'].includes(store.erreur))
        setTimeout(abonner, delaiReabonnement);
    });
  }

  store.ecouter = (cb) => { ecouteur = cb; abonner(); };

  async function conditionTenue(cond) {
    if (!cond) return true;
    const snap = await avecDelai(col.doc('etat').get(), delaiEcriture);
    const id = snap.exists ? (snap.data()?.enCours?.id ?? null) : null;
    return id === cond.enCoursId;
  }

  store.vider = () => {
    if (enCoursDeVidage) return enCoursDeVidage;
    enCoursDeVidage = (async () => {
      while (file.length) {
        const entree = file[0];
        try {
          if (await conditionTenue(entree.cond)) {
            while (entree.lot.length) {
              const w = entree.lot[0];
              const ref = col.doc(w.cle);
              await avecDelai(w.op === 'set' ? ref.set(w.valeur) : ref.delete(), delaiEcriture);
              entree.lot.shift();
              sauver();
            }
          }
        } catch {
          store.enLigne = false;
          publier();
          return;
        }
        file.shift();
        sauver();
      }
      store.enLigne = true;
      publier();
    })().finally(() => { enCoursDeVidage = null; });
    return enCoursDeVidage;
  };

  store.appliquer = async (ecritures, cond = null) => {
    if (!ecritures.length) return;
    file.push({ lot: [...ecritures], cond });
    sauver();
    publier();
    await (enCoursDeVidage || Promise.resolve());
    await store.vider();
  };

  if (reessai) {
    setInterval(() => { if (file.length) store.vider(); }, 15000);
    globalThis.addEventListener?.('online', () => store.vider());
    if (file.length) store.vider();
  }
  return store;
}
