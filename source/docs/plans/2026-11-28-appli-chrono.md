# Appli chrono de travail : plan de construction

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Une page web (artifact Claude) de chrono de travail quotidien par matière, avec statistiques, trophées et bibliothèque, synchronisée entre ordinateur et téléphone.

**Architecture:** La logique pure (temps, chrono, stats, trophées, livres) vit dans des modules ES testés avec `node --test`. Une couche `store` parle à la base Claude (`claude.use("db")`) avec une file d'attente hors ligne. L'interface est du JS sans framework ; `esbuild` regroupe tout en un script IIFE inliné dans un seul `dist/index.html`, publié comme artifact avec les capacités `db` et `user`.

**Tech Stack:** JavaScript (ES2022), Node 20+ (`node --test`), esbuild, SVG/HTML/CSS faits main (aucune bibliothèque de graphiques), API `Intl` pour le fuseau Europe/Paris.

**Spec:** `docs/2026-11-28-appli-chrono-design.md`

## Global Constraints

- Une seule page HTML autonome (HTML, CSS, JS inlinés) ; capacités déclarées : `{db:{}, user:{}}`.
- Données sous la collection `data/users/<uid>` (privée) ; `<uid> = await user.id()`.
- Fuseau Europe/Paris ; **journée = de 4 h 00 à 4 h 00** ; semaine du lundi au dimanche ; **année = année scolaire du 1er septembre au 31 août**.
- **Aucune notification**, aucune demande de permission de notification.
- Rien de punitif : pas de couleur rouge sur les séries cassées, pas de message culpabilisant.
- Interface en français ; mode clair et sombre (`prefers-color-scheme`) ; cibles tactiles ≥ 44 px.
- Le chrono stocke une heure de départ, jamais un compteur : temps affiché = `Date.now() - debut` + blocs terminés.
- Garde-fou : bloc en cours > `seuilGardeFou` (défaut **3 h**, réglable) à l'ouverture → question « Tu as arrêté à quelle heure ? ».
- Livres : un livre par matière et par jour ; **< 5 min : pas de livre** (compte dans les stats) ; **< 30 min : brochure** ; épaisseur selon le temps, minimum visible ; hauteur pseudo-aléatoire stable ; **une étagère par semaine**, groupées par mois.
- Jour travaillé (séries, calendrier) : **≥ 30 min**. Alerte matière délaissée : **4 jours** sans travail sur une matière ayant un objectif.
- Matières par défaut (dans cet ordre) : Macroéconomie `#1D9E75`, Microéconomie `#639922`, Mathématiques `#534AB7`, Gestion `#D4537E`, Culture générale `#BA7517`, Anglais `#185FA5`, Espagnol `#A32D2D`, Macroéconomie Assas `#5DCAA5`, Microéconomie Assas `#97C459`, Maths Assas `#AFA9EC`, Statistique Assas `#D85A30`. Les cours d'Assas reprennent la teinte claire de la matière équivalente.
- Pas de git dans ce projet (pas de commit demandé) : les étapes « Commit » sont remplacées par « Vérifier que toute la suite passe ».

## Review Focus

1. **Bloc qui franchit 4 h du matin** (travail de 3 h 30 à 4 h 30) : compté 30 min sur chaque journée, dans la barre du jour, les stats et les livres. → Task 1 `segmentsParJour coupe à 4 h`.
2. **Changement d'heure** (25 oct. 2026, 28 mars 2027) : durées exactes, bornes de journée à 4 h locale. → Task 1 `bornes du jour les jours de changement d'heure`.
3. **Deux appareils** : pause sur le téléphone alors que l'ordinateur affiche un état périmé ; une seconde pause ne doit pas créer de bloc en double ni de bloc négatif. → Task 2 `pause sans bloc en cours ne fait rien`, Task 3 `ids générés côté client, set idempotent`.
4. **Modification invalide** : fin avant début, fin dans le futur, chevauchement avec un autre bloc ou avec le bloc en cours → refusée avec un message. → Task 2 `validerBloc`.
5. **Reconnexion avec file d'attente non vide**, y compris après rechargement de la page : chaque écriture rejouée une seule fois, dans l'ordre. → Task 3 `file rejouée après rechargement`.

---

## Structure des fichiers

```
appli-chrono/
  package.json            scripts: test, build
  build.mjs               esbuild → dist/index.html
  src/
    temps.js              jour métier 4 h, bornes de périodes, découpage des blocs (pur)
    chrono.js             transitions du chrono, garde-fou, validation des blocs (pur)
    store.js              adaptateur db + file hors ligne + repli
    stats.js              agrégats par période, comparaisons, séries, calendrier, objectifs, alertes (pur)
    trophees.js           définitions et progression des trophées (pur)
    livres.js             livres et étagères à partir des blocs (pur)
    ui/
      app.js              démarrage, onglets, abonnement aux données, tic d'horloge
      ecran-chrono.js
      ecran-stats.js
      ecran-biblio.js
      reglages.js
      dialogues.js        ajout/modif de bloc, garde-fou, confirmations
      style.css
    index.template.html
  tests/*.test.mjs
  dist/index.html
```

Types partagés (JSDoc, utilisés partout) :

```js
/** @typedef {{id:string, kind:'bloc', matiereId:string, debut:number, fin:number}} Bloc   // ms epoch */
/** @typedef {{enCours: null | {id:string, matiereId:string, debut:number}}} Etat */
/** @typedef {{id:string, nom:string, couleur:string, archivee:boolean, objectifMin:number|null}} Matiere */
/** @typedef {{matieres:Matiere[], seuilGardeFouMin:number}} Reglages */
/** @typedef {{jour:string, matiereId:string, debut:number, fin:number, blocId:string}} Segment   // jour = 'YYYY-MM-DD' métier */
```

---

### Task 1: Temps métier (journée à 4 h, périodes, découpage)

**Files:**
- Create: `package.json`, `src/temps.js`, `tests/temps.test.mjs`

**Interfaces:**
- Produces:
  - `jourMetier(ms: number): string` → `'YYYY-MM-DD'` (date Paris de l'instant décalé de 4 h).
  - `debutJour(jour: string): number` → ms de 4 h 00 Paris ce jour-là ; `finJour(jour) = debutJour(jour+1)`.
  - `ajouterJours(jour: string, n: number): string`
  - `bornesPeriode(type: 'semaine'|'mois'|'annee', jour: string): {debut: string, fin: string}` (jours métier inclusifs ; année = 1er sept. → 31 août).
  - `periodePrecedente(type, jour): {debut, fin}`
  - `segmentsParJour(blocs: Bloc[], enCours?: {matiereId, debut, id}|null, maintenant?: number): Segment[]` — coupe chaque bloc aux bornes de 4 h ; le bloc en cours finit à `maintenant`.
  - `dureeMin(segments: Segment[]): number`
  - `formatDuree(min: number): string` → `'5 h 42'`, `'47 min'`, `'0 min'`.

- [ ] **Step 1: Initialiser le projet** — `package.json` avec `"type":"module"`, scripts `"test": "node --test tests/"`, `"build": "node build.mjs"` ; `npm i -D esbuild`.
- [ ] **Step 2: Écrire les tests qui échouent** dans `tests/temps.test.mjs` :
  - `jourMetier à 3 h 59 = veille` : `jourMetier(Date.parse('2026-11-28T03:59:00+01:00')) === '2026-11-27'` ; à 04:00 → `'2026-11-28'`.
  - `bornes du jour les jours de changement d'heure` : `finJour('2026-10-24') - debutJour('2026-10-24') === 25*3600e3` ; `finJour('2027-03-27') - debutJour('2027-03-27') === 23*3600e3` ; `debutJour('2026-11-28') === Date.parse('2026-11-28T04:00:00+01:00')`.
  - `segmentsParJour coupe à 4 h` : bloc 03:30→04:30 le 28/11 → deux segments de 30 min, jours `'2026-11-27'` et `'2026-11-28'`.
  - `bloc en cours compté jusqu'à maintenant` : `enCours.debut = maintenant - 47 min` → un segment de 47 min.
  - `bornesPeriode` : semaine du `'2026-11-28'` (samedi) = `{debut:'2026-11-23', fin:'2026-11-29'}` ; mois = `{'2026-11-01','2026-11-30'}` ; année du `'2027-02-10'` = `{'2026-09-01','2027-08-31'}` ; `periodePrecedente('semaine','2026-11-28').debut === '2026-11-16'`.
  - `formatDuree(342) === '5 h 42'`, `formatDuree(47) === '47 min'`, `formatDuree(60) === '1 h 00'`.
- [ ] **Step 3: Lancer** `npm test` → échec (module absent).
- [ ] **Step 4: Implémenter `src/temps.js`.** Lire l'heure Paris avec `Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris', hourCycle:'h23', …}).formatToParts`. Pour `debutJour`, convertir une heure murale Paris en ms par estimation puis correction de décalage :
  ```js
  function parisVersMs(y, m, d, h) {
    let guess = Date.UTC(y, m - 1, d, h);
    for (let i = 0; i < 2; i++) {
      const p = partiesParis(guess);                       // {y,m,d,h,min}
      const vu = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min);
      guess += Date.UTC(y, m - 1, d, h) - vu;
    }
    return guess;
  }
  ```
  Les jours sont manipulés comme chaînes `'YYYY-MM-DD'` via `Date.UTC` (sans fuseau) pour `ajouterJours`.
- [ ] **Step 5: Lancer** `npm test` → PASS.

---

### Task 2: Logique du chrono, garde-fou, validation

**Files:**
- Create: `src/chrono.js`, `tests/chrono.test.mjs`

**Interfaces:**
- Consumes: `segmentsParJour`, `jourMetier` (Task 1).
- Produces (fonctions pures ; chacune renvoie `{etat: Etat, ecritures: Ecriture[]}` avec `Ecriture = {op:'set', cle:string, valeur:object} | {op:'delete', cle:string}`, `cle` = clé du document dans `data/users/<uid>`) :
  - `lancer(etat, matiereId, maintenant, nouvelId)`
  - `pause(etat, maintenant)` — ferme le bloc en cours (bloc `id = enCours.id`) ; **no-op si `enCours` est null** ; si durée < 1 s, pas de bloc.
  - `changerMatiere(etat, matiereId, maintenant, nouvelId)` — ferme puis ouvre ; no-op si même matière.
  - `besoinGardeFou(etat, maintenant, seuilMin): boolean`
  - `corrigerArret(etat, heureArret)` — ferme le bloc en cours à `heureArret`.
  - `validerBloc(bloc, autresBlocs, enCours, maintenant): string|null` → message d'erreur ou null.
  - `resumeJour(blocs, enCours, jour, maintenant): {totalMin:number, parMatiere: Record<string,number>, segments: Segment[]}`
  - Clés : bloc → `'b_' + id` ; état → `'etat'` ; réglages → `'reglages'`.

- [ ] **Step 1: Écrire les tests qui échouent** :
  - `lancer puis pause crée un bloc` : `ecritures` = `[{op:'set', cle:'b_x1', valeur:{kind:'bloc', id:'x1', matiereId:'eco', debut:T, fin:T+60e3*30}}, {op:'set', cle:'etat', valeur:{enCours:null}}]`.
  - `pause sans bloc en cours ne fait rien` : `pause({enCours:null}, T).ecritures.length === 0`.
  - `changerMatiere ferme et rouvre` : deux blocs adjacents, `fin` du premier === `debut` du second.
  - `besoinGardeFou` : vrai à 3 h 01 avec seuil 180, faux à 2 h 59, faux sans bloc en cours.
  - `validerBloc` : `fin <= debut` → `'La fin doit être après le début.'` ; `fin > maintenant` → `'Ce bloc finit dans le futur.'` ; chevauchement → `'Ce bloc chevauche un autre bloc (Éco, 14 h 00 – 15 h 30).'` (format `HH h MM`), chevauchement avec le bloc en cours aussi refusé ; blocs bord à bord acceptés.
  - `resumeJour` : totalMin et parMatiere incluent le bloc en cours.
- [ ] **Step 2: Lancer** `npm test` → échec.
- [ ] **Step 3: Implémenter `src/chrono.js`** (le message de chevauchement reçoit le nom de matière via un paramètre optionnel `nomMatiere: (id)=>string`).
- [ ] **Step 4: Lancer** `npm test` → PASS.

---

### Task 3: Store (base Claude + file hors ligne)

**Files:**
- Create: `src/store.js`, `tests/store.test.mjs`

**Interfaces:**
- Consumes: format `Ecriture` (Task 2).
- Produces:
  - `creerStore({db, uid, stockage}): Store` — `stockage` est un objet type `localStorage` (injecté pour les tests).
  - `store.ecouter(cb: (donnees: {blocs: Bloc[], etat: Etat, reglages: Reglages|null}) => void): () => void` — un seul `onSnapshot` sur `db.collection('data/users/'+uid)` ; applique par-dessus les écritures en attente (affichage optimiste).
  - `store.appliquer(ecritures: Ecriture[]): void` — met en file (`stockage`, clé `'chrono.file'`), applique localement, puis vide la file dans l'ordre ; en cas d'échec, garde la file et réessaie toutes les 15 s et sur l'événement `online`.
  - `store.enLigne: boolean`, `store.enAttente: number`.
  - `nouvelId(): string` — `crypto.randomUUID()`.

- [ ] **Step 1: Écrire les tests qui échouent** avec une fausse db en mémoire (même API : `collection(p).doc(k).set/delete`, `collection(p).onSnapshot`) :
  - `appliquer écrit dans la db` : après `appliquer([set b_1])`, la fausse db contient `b_1`.
  - `db en panne : file conservée` : `set` lève une erreur → `store.enAttente === 1` et `stockage['chrono.file']` contient l'écriture.
  - `file rejouée après rechargement` : un nouveau `creerStore` avec le même `stockage` et une db qui marche rejoue l'écriture une seule fois, dans l'ordre.
  - `ids générés côté client, set idempotent` : rejouer deux fois le même `set b_1` laisse un seul document.
  - `affichage optimiste` : `ecouter` reçoit le bloc en attente avant la confirmation de la db.
- [ ] **Step 2: Lancer** `npm test` → échec.
- [ ] **Step 3: Implémenter `src/store.js`.** Repli : si `db` est `null` (déconnecté), l'interface affiche « Connecte-toi à Claude pour utiliser l'appli. » (géré en Task 4, le store n'est pas créé).
- [ ] **Step 4: Lancer** `npm test` → PASS.

---

### Task 4: Interface de base et écran Chrono (première version testable)

**Files:**
- Create: `src/ui/app.js`, `src/ui/ecran-chrono.js`, `src/ui/dialogues.js`, `src/ui/style.css`, `src/index.template.html`, `build.mjs`

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces: `dist/index.html` ; `monterApp(racine: HTMLElement)` ; chaque écran expose `rendre(conteneur, donnees, actions)` où `actions = {appliquer(ecritures), ouvrirDialogue(type, params)}`.

- [ ] **Step 1: `build.mjs`** : esbuild `src/ui/app.js` → IIFE minifié, CSS lu tel quel, injectés dans `index.template.html` (`<!-- CSS -->`, `<!-- JS -->`) → `dist/index.html`. Lancer `npm run build` → le fichier existe.
- [ ] **Step 2: `app.js`** : `await claude.use('db')` et `use('user')` (délai 10 s → message « Connexion impossible. Recharge la page. ») ; si `null` → message de connexion ; sinon `creerStore`, `ecouter`, réglages par défaut écrits si absents ; tic d'horloge `requestAnimationFrame` limité à 1 fois/s ; trois onglets bas : Chrono, Stats, Bibliothèque, icône réglages en haut. Indicateur discret « hors ligne · n en attente » quand `store.enAttente > 0`.
- [ ] **Step 3: Écran Chrono** conforme à la maquette validée : date, total du jour en grand (`formatDuree`), pastille de la matière en cours avec temps du bloc, barre du jour (de `debut` du premier segment à maintenant, trous = pauses, repères horaires), pastilles total par matière, boutons Lancer / Pause-Reprendre / Matière (sélecteur des matières non archivées), « Ajouter un bloc oublié », liste des blocs du jour (appui → modifier / supprimer). Navigation vers un jour passé (flèches ‹ › sur la date) avec mêmes fonctions de modification.
- [ ] **Step 4: Dialogues** : ajout/modification de bloc (matière, jour, heure début, heure fin ; erreurs de `validerBloc` affichées sous le champ), suppression avec confirmation, garde-fou à l'ouverture (« Ton chrono tourne en Éco depuis 4 h 12. Tu as arrêté à quelle heure ? » ; boutons « Valider l'heure » et « Je travaille toujours »).
- [ ] **Step 5: Publier** `dist/index.html` comme artifact « Chrono de travail », puis `declare_capabilities({db:{}, user:{}})`.
- [ ] **Step 6: Vérifier dans le navigateur intégré** : lancer, changer de matière, pause, recharger la page → total conservé ; ajouter un bloc qui chevauche → message d'erreur. Puis **demander à Titouan** de l'ajouter à l'écran d'accueil du téléphone et de confirmer que la connexion Claude tient et que le chrono lancé sur un appareil apparaît sur l'autre. Bloquant pour la suite si la connexion ne tient pas.

---

### Task 5: Statistiques

**Files:**
- Create: `src/stats.js`, `tests/stats.test.mjs`, `src/ui/ecran-stats.js`

**Interfaces:**
- Consumes: Task 1 (`segmentsParJour`, `bornesPeriode`, `periodePrecedente`).
- Produces:
  - `statsPeriode(segments, type, jour, aujourdHui): {totalMin, moyenneJourMin, parMatiere: Record<string,number>, histogramme: {label:string, min:number}[], comparaisonPct: number|null}` — histogramme : jours pour semaine/mois, mois pour année, mois pour « tout » ; pour une période en cours, moyenne sur les jours écoulés et comparaison sur la même portion de la période précédente.
  - `statsTout(segments, aujourdHui)` — même forme, depuis le premier jour enregistré, `comparaisonPct: null`.
  - `minutesParJour(segments): Map<string, number>`
  - `serieActuelle(parJour, aujourdHui): number` et `meilleureSerie(parJour): number` — jour compté si ≥ 30 min ; aujourd'hui pas encore à 30 min ne casse pas la série.
  - `calendrier(parJour, aujourdHui, semaines=26): {jour, min, niveau:0|1|2|3|4}[]` — niveaux : 0, <1 h, <3 h, <5 h, ≥5 h.
  - `progressionObjectifs(segments, matieres, jour): {matiereId, faitMin, objectifMin}[]`
  - `matieresDelaissees(segments, matieres, aujourdHui): string[]` — objectif non nul et aucun segment depuis ≥ 4 jours.
  - `bilanSemaine(segments, jour)` = `statsPeriode('semaine')` de la semaine précédente + celle d'avant (affiché le lundi et le dimanche).

- [ ] **Step 1: Tests qui échouent** : totaux et répartition sur un jeu fixe de 3 jours ; moyenne de la semaine en cours un mercredi = total / 3 ; comparaison partielle (lun.–mer. contre lun.–mer.) ; `comparaisonPct === null` si la période précédente vaut 0 ; série : 3 jours ≥ 30 min puis un jour à 20 min → série 0 le lendemain, mais aujourd'hui à 10 min ne casse pas la série d'hier ; `calendrier` niveaux aux bornes (59 min → 1, 60 min → 2) ; `matieresDelaissees` à 4 jours exactement → incluse, 3 jours → non ; **aucune donnée** → tous les totaux à 0, pas d'erreur.
- [ ] **Step 2: Lancer** `npm test` → échec. **Step 3: Implémenter `src/stats.js`.** **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Écran Stats** conforme à la maquette : sélecteur Semaine/Mois/Année/Tout, total, moyenne, comparaison (texte neutre « +12 % » / « −8 % », gris, jamais rouge), barre de répartition, histogramme en barres HTML, objectifs de la semaine, calendrier en carrés + série actuelle et meilleure série, encart bilan de la semaine, encart matières délaissées (« Pas de Droit depuis 5 jours »), section Trophées (remplie en Task 6). État vide : « Lance ton premier chrono pour voir tes statistiques. »
- [ ] **Step 6: Build, republier, vérifier** dans le navigateur intégré avec quelques blocs ajoutés à la main.

---

### Task 6: Trophées

**Files:**
- Create: `src/trophees.js`, `tests/trophees.test.mjs`
- Modify: `src/ui/ecran-stats.js` (section Trophées)

**Interfaces:**
- Consumes: `minutesParJour`, `meilleureSerie` (Task 5) ; `nbLivres` (Task 7, passé en paramètre, 0 tant que Task 7 n'existe pas).
- Produces: `calculerTrophees({segments, matieres, nbLivres}): {id, famille, titre, debloque:boolean, actuel:number, cible:number}[]`

Paliers : heures totales 10, 50, 100, 250, 500, 750, 1 000, 1 500 ; série 3, 7, 14, 30, 60, 100 jours ; journée 4, 6, 8, 10 h ; par matière non archivée 25, 50, 100, 200 h ; livres 10, 50, 100, 250, 500. Titres : `'1 000 heures'`, `'30 jours d'affilée'`, `'Journée de 8 h'`, `'100 h de Macroéconomie'`, `'100 livres'`.

- [ ] **Step 1: Tests qui échouent** : 612 h → `'500 heures'` débloqué, `'750 heures'` non avec `actuel 612, cible 750` ; meilleure série (pas actuelle) utilisée pour la régularité ; journée de 8 h 05 débloque 4, 6, 8 h ; matière archivée → pas de trophée de matière.
- [ ] **Step 2–4:** échec → implémenter → PASS.
- [ ] **Step 5: Affichage** : trophées débloqués en couleur, suivants grisés avec barre de progression « 612 / 750 h », regroupés par famille ; seul le prochain palier non débloqué de chaque famille est affiché grisé.

---

### Task 7: Bibliothèque

**Files:**
- Create: `src/livres.js`, `tests/livres.test.mjs`, `src/ui/ecran-biblio.js`

**Interfaces:**
- Consumes: `segmentsParJour`, `bornesPeriode` (Task 1).
- Produces:
  - `construireLivres(segments): Livre[]` avec `Livre = {jour, matiereId, minutes, epaisseur, hauteur, brochure:boolean, ordre:number}` — un par (jour, matière) si `minutes >= 5` ; `epaisseur = clamp(5, 5 + minutes/8, 26)` px ; `hauteur = 60 + (hash(jour+matiereId) % 31)` px ; `brochure = minutes < 30` ; `ordre` = heure du premier segment de la matière ce jour-là.
  - `etageres(livres, aujourdHui): {mois: string, semaines: {debut: string, livres: Livre[]}[]}[]` — semaines du lundi, plus récentes en haut, mois de rattachement = mois du lundi ; la semaine en cours toujours présente même vide.
  - `hash(s: string): number` (FNV-1a 32 bits).

- [ ] **Step 1: Tests qui échouent** : 4 min → aucun livre ; 15 min → brochure, épaisseur ≥ 5 ; 2 h → pas brochure, épaisseur 20 ; deux sessions d'éco le même jour → un seul livre avec minutes additionnées ; hauteur identique sur deux appels ; ordre des livres par jour puis heure de première session ; regroupement : semaine du lundi 30/11/2026 rattachée à décembre ; aucune donnée → une étagère vide (semaine en cours).
- [ ] **Step 2–4:** échec → implémenter → PASS.
- [ ] **Step 5: Écran Bibliothèque** en SVG, rendu réaliste conforme à la maquette validée (meuble en bois, une étagère par semaine, titres de mois, bandes sur la tranche des livres et étiquette claire sur les livres épais, brochure = sans bandes et légèrement plus basse) ; sur écran ≥ 900 px, deux semaines côte à côte. **Survol ou appui sur un livre** → bulle « Éco · 2 h 15 · mardi 18 novembre ». En-tête : nombre de livres et heures totales. Passer `nbLivres` à `calculerTrophees`. État vide : « Ta bibliothèque se remplira au fil de ton travail. »
- [ ] **Step 6: Build, republier, vérifier** la bulle au survol et au toucher dans le navigateur intégré.

---

### Task 8: Réglages, export et vérification finale

**Files:**
- Create: `src/ui/reglages.js`
- Modify: `src/ui/app.js`

**Interfaces:**
- Consumes: Tasks 1–7.
- Produces: écran Réglages qui écrit le document `reglages`.

- [ ] **Step 1: Réglages** : liste des matières (renommer, choisir la couleur dans une palette de 10 teintes, archiver/désarchiver, ajouter) ; objectif hebdomadaire par matière en heures (vide = aucun) ; seuil du garde-fou (1 à 8 h) ; bouton **Exporter mes données** (fichier `chrono-AAAA-MM-JJ.json` contenant blocs, état et réglages, via un lien `blob:` téléchargé).
- [ ] **Step 2: Archiver une matière** la retire des sélecteurs mais conserve son historique, sa couleur dans les stats et ses livres.
- [ ] **Step 3: Vérification finale** dans le navigateur intégré, scénario complet : lancer, changer de matière, pause, fermer l'onglet, rouvrir (temps conservé) ; garde-fou avec un bloc en cours vieux de 4 h (ajouté via la db) ; ajout d'un bloc oublié la veille ; stats des quatre périodes ; bibliothèque et bulle ; export. `npm test` → toute la suite passe.
- [ ] **Step 4: Republier** et envoyer le lien à Titouan.
