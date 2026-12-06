// Grandes gares (France surtout, et grandes villes d'Europe), coordonnées approximatives.
const G = (nom, lat, lng) => ({ nom, pos: [lat, lng] });
export const GARES = [
  // Paris et Île-de-France
  G('Paris-Montparnasse', 48.8412, 2.3203), G('Paris-Gare-de-Lyon', 48.8443, 2.3744), G('Paris-Nord', 48.8809, 2.3553),
  G('Paris-Est', 48.8768, 2.3592), G('Paris-Saint-Lazare', 48.8763, 2.3253), G('Paris-Austerlitz', 48.8424, 2.3657),
  G('Versailles-Chantiers', 48.7953, 2.1352), G('Marne-la-Vallée-Chessy', 48.8701, 2.7826), G('Massy-TGV', 48.7256, 2.2607),
  // France
  G('Lyon-Part-Dieu', 45.7606, 4.8593), G('Marseille-Saint-Charles', 43.3027, 5.3805), G('Toulon', 43.1281, 5.9298),
  G('Nice-Ville', 43.7046, 7.2618), G('Avignon-TGV', 43.9216, 4.7861), G('Aix-en-Provence-TGV', 43.4553, 5.3174),
  G('Montpellier-Saint-Roch', 43.6046, 3.8805), G('Nîmes', 43.8323, 4.3660), G('Perpignan', 42.6960, 2.8795),
  G('Toulouse-Matabiau', 43.6114, 1.4537), G('Bordeaux-Saint-Jean', 44.8259, -0.5562), G('Nantes', 47.2172, -1.5418),
  G('Rennes', 48.1035, -1.6723), G('Brest', 48.3880, -4.4795), G('Le Mans', 47.9956, 0.1925), G('Tours', 47.3897, 0.6941),
  G('Poitiers', 46.5822, 0.3334), G('La Rochelle', 46.1528, -1.1453), G('Limoges', 45.8361, 1.2678), G('Clermont-Ferrand', 45.7787, 3.1003),
  G('Dijon', 47.3233, 5.0274), G('Besançon', 47.2469, 6.0221), G('Strasbourg', 48.5850, 7.7346), G('Metz', 49.1097, 6.1771),
  G('Nancy', 48.6898, 6.1743), G('Reims', 49.2590, 4.0244), G('Lille-Flandres', 50.6364, 3.0703), G('Lille-Europe', 50.6393, 3.0756),
  G('Amiens', 49.8903, 2.3082), G('Rouen', 49.4489, 1.0942), G('Le Havre', 49.4930, 0.1250), G('Caen', 49.1767, -0.3485),
  G('Cherbourg', 49.6334, -1.6215), G('Orléans', 47.9076, 1.9046), G('Grenoble', 45.1913, 5.7146), G('Chambéry', 45.5714, 5.9193),
  G('Annecy', 45.9020, 6.1218), G('Bourg-Saint-Maurice', 45.6187, 6.7710), G('Saint-Étienne', 45.4434, 4.3994), G('Valence-TGV', 44.9915, 4.9784),
  G('Pau', 43.2915, -0.3698), G('Biarritz', 43.4593, -1.5452), G('Lourdes', 43.1004, -0.0420), G('Mulhouse', 47.7424, 7.3428),
  // Europe
  G('Londres-Saint-Pancras', 51.5320, -0.1263), G('Bruxelles-Midi', 50.8359, 4.3355), G('Amsterdam-Centraal', 52.3791, 4.9003),
  G('Cologne', 50.9430, 6.9589), G('Francfort', 50.1070, 8.6638), G('Berlin', 52.5251, 13.3694), G('Munich', 48.1402, 11.5600),
  G('Hambourg', 53.5530, 10.0067), G('Zurich', 47.3779, 8.5403), G('Genève-Cornavin', 46.2102, 6.1424), G('Bâle', 47.5476, 7.5896),
  G('Vienne', 48.1853, 16.3762), G('Prague', 50.0832, 14.4353), G('Milan-Centrale', 45.4864, 9.2048), G('Turin', 45.0622, 7.6786), G('Gênes-Piazza-Principe', 44.4176, 8.9213), G('Bologne', 44.5058, 11.3430), G('Vérone', 45.4290, 10.9823), G('Pise', 43.7085, 10.3986),
  G('Rome-Termini', 41.9009, 12.5016), G('Florence', 43.7764, 11.2479), G('Venise-Santa-Lucia', 45.4410, 12.3209), G('Naples', 40.8530, 14.2720),
  G('Barcelone-Sants', 41.3792, 2.1405), G('Madrid-Atocha', 40.4065, -3.6893), G('Séville', 37.3919, -5.9750), G('Valence (Espagne)', 39.4659, -0.3775),
  G('Lisbonne', 38.7140, -9.1226), G('Porto', 41.1490, -8.5856), G('Copenhague', 55.6726, 12.5646), G('Stockholm', 59.3303, 18.0585),
  G('Oslo', 59.9110, 10.7528), G('Varsovie', 52.2289, 21.0034), G('Budapest', 47.5002, 19.0838), G('Édimbourg', 55.9521, -3.1891),
];
