# Onglet « Forage » : document de conception

Date : 30 novembre 2026. Demande de Titouan.

## 1. Intention

Un petit jeu incrémental branché sur le temps de travail : un bonhomme creuse vers le centre de la Terre pendant que le chrono tourne. Il donne un objectif lointain (le centre, puis l'autre côté de la Terre) qui avance à chaque séance, avec des couches réalistes, des trouvailles et des outils qui font accélérer.

## 2. Objectifs

- Nouvel onglet **Forage** dans l'appli existante.
- Coupe de la Terre qui défile, bonhomme qui creuse quand le chrono tourne et s'assoit en pause.
- Barre de progression : km parcourus / 6 371 km ; phrase sur la couche actuelle (nom, profondeur, température, anecdote).
- Trouvailles automatiques selon la couche ; boutique d'outils qui multiplient la vitesse ; deux équipements obligatoires pour franchir certaines couches.
- Panneau « Vitesse » : km par heure de travail, multiplicateur de l'outil, prochain achat et ce qu'il manque.
- Après le centre : la remontée jusqu'aux îles des Antipodes (antipode de Versailles, Pacifique sud, au sud-est de la Nouvelle-Zélande).

## 3. Contrainte centrale (décidée par Titouan)

**En jouant de façon optimale (chaque outil acheté dès qu'il est abordable), il faut exactement 1 000 h de travail pour atteindre le centre.** Départ lent, accélération par les outils. Un joueur qui achète en retard met plus de 1 000 h.

## 4. Non-objectifs et anti-objectifs

- Aucune action de jeu qui avance sans travail : pas de clic pour creuser, pas de mini-jeu. Seules les heures de travail font avancer.
- Rien de punitif : on ne remonte jamais, on ne perd jamais de trouvailles.
- Pas de notification.
- Le jeu ne doit pas devenir une distraction : un achat prend quelques secondes, l'onglet se consulte, il ne se « joue » pas.

## 5. Approche

**Progression entièrement recalculée** à partir des blocs de travail (déjà synchronisés) et de la liste des achats (horodatés, stockés dans le document `jeu` de l'utilisateur). Aucune position stockée : même résultat sur tous les appareils, rien à perdre, rien à tricher, et une modification d'un bloc passé se répercute.

Approche écartée : stocker la profondeur et l'inventaire et les mettre à jour en direct. Fragile entre deux appareils et en hors ligne, et incohérent si on modifie un bloc passé.

## 6. Modèle

Le temps de travail cumulé `h` (en heures, tous blocs, toutes matières, bloc en cours compris) est l'horloge du jeu.

### 6.1 Couches (épaisseurs réelles) et vitesses de base

`vitesse affichée = vitesseBase(couche) × multiplicateur(outil)` en km par heure de travail.

| Couche | Profondeur | vitesseBase | Heures (jeu optimal) |
|---|---|---|---|
| Croûte | 0 – 35 km | 35 / 325 | 0 – 150 h |
| Manteau lithosphérique | 35 – 200 km | 165 / 610 | 150 – 300 h |
| Asthénosphère et zone de transition | 200 – 660 km | 460 / 1150 | 300 – 500 h |
| Manteau inférieur | 660 – 2 890 km | 2230 / 2200 | 500 – 750 h |
| Noyau externe | 2 890 – 5 150 km | 2260 / 1800 | 750 – 900 h |
| Noyau interne | 5 150 – 6 371 km | 1221 / 1200 | 900 – 1 000 h |

Les dénominateurs sont ∫ multiplicateur dt sur la fenêtre d'heures de la couche dans le jeu optimal (voir 6.2). Remontée vers les Antipodes : couches traversées en ordre inverse, mêmes vitesses de base.

### 6.2 Outils (jeu optimal = achat à l'heure indiquée)

| Outil | Multiplicateur | Acheté à (optimal) |
|---|---|---|
| Pioche en bois | ×1 | départ |
| Pioche en pierre | ×1,5 | 10 h |
| Pioche en fer | ×2 | 40 h |
| Pioche en acier | ×3 | 100 h |
| Foret à pointe de diamant | ×5 | 220 h |
| Foreuse | ×8 | 450 h |
| Tunnelier | ×12 | 700 h |

Équipements obligatoires (le bonhomme s'arrête à la frontière tant qu'ils manquent ; les trouvailles continuent d'arriver) :
- **Combinaison thermique** : pour entrer dans l'asthénosphère (200 km), achetable avant 300 h dans le jeu optimal.
- **Scaphandre anti-pression** : pour entrer dans le noyau (2 890 km), achetable avant 750 h dans le jeu optimal.

### 6.3 Trouvailles

Gagnées par heure de travail, selon la couche (pas par km, pour que les dates d'achat optimales soient fixes) : charbon, fer, or, argent dans la croûte ; diamants dans le manteau lithosphérique ; péridots dans l'asthénosphère et le manteau ; fer-nickel dans le noyau. Valeurs fractionnaires cumulées, affichées arrondies vers le bas.

Les **coûts** sont choisis par le constructeur pour que, dans le jeu optimal, chaque outil devienne abordable exactement à l'heure du tableau 6.2 et chaque équipement avant sa frontière ; un test le vérifie.

## 7. Écran

- Coupe verticale dessinée (SVG) centrée sur le bonhomme ; textures par couche (terre et roches, roche verte et diamants, magma, roche rougeoyante, fer liquide, fer solide brillant). Repères à leur profondeur (mine la plus profonde ~4 km, forage de Kola 12,3 km, Moho 35 km, diamants 150–200 km, etc.).
- Barre « 2 214 km / 6 371 km » ; phrase de couche ; panneau Vitesse ; inventaire ; boutique (achat en un appui, coût affiché, bouton actif seulement si abordable) ; message d'arrêt à une frontière si un équipement manque.
- Animation de creusage seulement quand le chrono tourne ; respecte « réduire les animations ».

## 8. Données

Document `jeu` dans la table existante : `{ achats: [{ id: 'pierre', h: 10.3 }, …] }`. `h` = heures de travail cumulées au moment de l'achat. Un achat n'est possible que si l'inventaire calculé à cet instant le permet ; un achat ne s'annule pas.

## 9. Choix du concepteur

- Une heure de travail compte pareil quelle que soit la matière.
- Les heures d'avant l'ouverture de l'onglet comptent : le bonhomme démarre à la profondeur que tes heures déjà faites lui donnent, avec les trouvailles correspondantes, sans outils achetés.
- Une seule partie ; pas de bouton de remise à zéro dans cette version.
- Style dessiné plat et coloré, cohérent avec la bibliothèque.
