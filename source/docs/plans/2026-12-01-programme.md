# Programme de séance : plan

Spec : docs/2026-12-01-programme-design.md. Exécution native, TDD.

1. `src/programme.js` (pur) + `tests/programme.test.mjs` :
   - `positionProgramme(prog, now) -> {index, etape, resteEtapeMs, resteTotalMs, fait (0..1), termine, enPause, ecouleMs}`
   - `blocsProgramme(prog, jusqua) -> Bloc[]` (étapes matière seulement, découpées par les pauses manuelles, ids `${prog.id}-${i}-${k}`)
   - `lancerProgramme(etat, etapes, now, id)`, `pauseProgramme(etat, now)`, `reprendreProgramme(etat, now)`, `terminerProgramme(etat, now)` -> `{etat, ecritures}` (même format que chrono.js)
   - Tests : avancement simple ; étape pause ; pause manuelle décale ; fin ; blocs découpés par une pause manuelle ; arrêt anticipé ; lancement pendant un chrono en cours ferme le bloc.
2. Intégration : blocs virtuels dans le contexte, fin automatique (écriture une seule fois), garde-fou ignoré.
3. Écran : vue programme sur Chrono, éditeur + modèles (reglages.modeles), styles, captures, déploiement.
