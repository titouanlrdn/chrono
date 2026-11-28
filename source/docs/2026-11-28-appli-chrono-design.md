# Appli chrono de travail : document de conception

Date : 28 novembre 2026. Auteur de la demande : Titouan (prépa D2, ENC Blomet).

## 1. Intention

Titouan veut **mesurer son vrai temps de travail** en prépa, matière par matière, et **rester motivé** sur la durée (une année scolaire, jusqu'au concours de l'ENS). L'appli doit être très simple à utiliser pendant la journée (un seul chrono, on change de matière, on met en pause) et donner envie de travailler grâce aux statistiques, aux trophées et à une bibliothèque qui se remplit avec le temps de travail.

Elle s'ouvre par un lien, ajouté à l'écran d'accueil du téléphone, et sur l'ordinateur. Ce n'est pas une appli native.

## 2. Objectifs

- Un **chrono par jour**, avec pause et changement de matière, qui affiche **en permanence le total de la journée**.
- Une **barre du jour colorée** qui montre le temps écoulé et la part de chaque matière, les pauses apparaissant comme des trous.
- **Ajouter, modifier ou supprimer des blocs après coup** (oubli de lancer le chrono, oubli de mettre en pause).
- Des **statistiques par semaine, mois, année et depuis le début**, avec répartition par matière.
- Des **objectifs hebdomadaires par matière**, des **trophées** et une **bibliothèque** qui grandit au fil du travail.
- **Le même compte sur l'ordinateur et le téléphone**, synchronisé.

## 3. Non-objectifs (version 1)

- Pas de Pomodoro, pas de chrono libre séparé, pas de compte à rebours : le chrono du jour les remplace.
- Pas de mode épreuve ou concours, pas de mode kholle (version 2 éventuelle).
- Pas de mode groupe avec Geoffroy et Roméo (version 2 éventuelle). La conception des données ne doit pas l'empêcher.
- Pas de notes de concentration dans la version 1 (voir § 9, choix du concepteur).

## 4. Anti-objectifs (ce qui serait un échec même si ça marche)

- **Aucune notification**, sous aucune forme. Titouan l'a dit explicitement.
- **Rien de punitif** : un jour sans travail ne fait rien perdre (pas de livre abîmé, pas de série affichée en rouge, pas de message culpabilisant).
- **Perdre du temps compté** : fermer l'ordinateur, l'onglet ou mettre le téléphone en veille ne doit jamais arrêter ni fausser le chrono.
- Une interface lente ou chargée pendant la journée : lancer, mettre en pause et changer de matière doivent se faire en un ou deux appuis.

## 5. Contraintes

- **Hébergement** : une page Claude (artifact) publiée par Claude, avec la capacité `db` (base de données) et `user`. Le compte est le compte Claude de Titouan : il doit être connecté à Claude dans le navigateur du téléphone et de l'ordinateur.
- **Données privées** : tout est stocké sous `data/users/<id>/`, privé même vis-à-vis du propriétaire de la page. Ça laisse la porte ouverte à un futur mode groupe (d'autres utilisateurs, chacun avec ses données).
- **Une seule page HTML autonome** (HTML, CSS et JS dans un seul fichier).
- **Utilisable sur téléphone** (cibles tactiles assez grandes, écran étroit) et sur **ordinateur** (plus large).
- Mode clair et mode sombre.
- Langue : français.
- **Sans réseau** : seule la **perte de connexion pendant que l'appli est ouverte** est couverte. Le chrono continue de s'afficher correctement, et les actions faites hors ligne sont mises en file d'attente (stockage local) puis enregistrées quand la connexion revient. **Ouvrir l'appli sans connexion n'est pas requis** : Titouan l'a accepté pour garder l'approche 1.
- **Pas d'historique à importer** : Titouan part de zéro, le jour du lancement. Pas d'import en version 1 ; les journées passées peuvent être ajoutées à la main avec « Ajouter un bloc oublié ».
- À vérifier tôt pendant la construction : que la connexion Claude tient quand la page est ouverte depuis l'écran d'accueil du téléphone.

## 6. Approches envisagées

1. **Page Claude avec base de données** (retenue). Le compte est le compte Claude, rien à créer, synchronisation automatique, Claude peut publier et modifier la page seul, prépare le mode groupe. Contreparties : il faut être connecté à Claude dans le navigateur, et l'appli dépend de Claude.
2. **Site indépendant** (GitHub Pages + Supabase). Vraie appli autonome avec compte e-mail, meilleur hors ligne, partageable à n'importe qui. Contreparties : Titouan doit créer les comptes, la mise en place est plus longue et chaque modification passe par un déploiement.
3. **Google Sheets comme base de données** : écartée, lente et bricolée.

**Choix de Titouan : l'approche 1**, la plus rapide à mettre en place, qui couvre tout ce qu'il a demandé.

## 7. Ce que Titouan a décidé

### 7.1 Le chrono du jour

- Un seul chrono par journée. Bouton **Lancer** ; une fois lancé : **Pause / Reprendre** et **Changer de matière**.
- Le **total de la journée** est affiché en grand en permanence, ainsi que la matière en cours et le temps du bloc en cours.
- Sous le total, la **barre du jour colorée** : elle va du début de la journée de travail jusqu'à maintenant. Chaque bloc a la couleur de sa matière, les pauses sont des trous. Sous la barre, les heures repères.
- Sous la barre, le **total par matière du jour** (pastilles colorées).
- Bouton **Ajouter un bloc oublié** (matière, début, fin).

### 7.2 Fonctionnement technique du chrono (validé par Titouan)

- Le chrono stocke **l'heure de départ** du bloc en cours dans la base, jamais un compteur. Le temps affiché = maintenant moins l'heure de départ, plus les blocs terminés.
- Conséquences : fermer l'ordinateur ou l'onglet ne change rien ; le chrono lancé sur l'ordinateur apparaît en marche sur le téléphone et peut y être mis en pause ou changé de matière.

### 7.3 Le garde-fou contre l'oubli (validé)

- Si l'appli est ouverte et que le bloc en cours tourne **depuis plus de 3 h d'affilée** sur la même matière, elle demande « Tu as arrêté à quelle heure ? ». Titouan donne l'heure ; le bloc est coupé à cette heure (ou il répond qu'il travaille toujours).
- Pas de notification : la question n'apparaît qu'à l'ouverture de l'appli.

### 7.4 Modifier après coup

- Ajouter un bloc oublié, **modifier** un bloc (matière, début, fin), **supprimer** un bloc. Accessible depuis la journée en cours et depuis n'importe quel jour passé.

### 7.5 Statistiques

- Quatre périodes : **Semaine, Mois, Année, Tout**.
- Pour chaque période : total d'heures, moyenne par jour, comparaison avec la période précédente, répartition par matière (barre colorée), histogramme dans le temps.
- **Objectifs hebdomadaires par matière** avec barres de progression.
- Calendrier en carrés type GitHub (un carré par jour, intensité selon les heures), série de jours d'affilée.
- Bilan de la semaine (total, répartition, comparaison avec la semaine précédente), visible dans l'appli (pas de notification).
- Alerte « matière délaissée » quand une matière n'a pas été travaillée depuis plusieurs jours, affichée dans l'appli.

### 7.6 Trophées

- Trophées par paliers, visibles grisés tant qu'ils ne sont pas débloqués, avec progression (« 612 / 1 000 h »).
- Familles : total d'heures (10, 100, 500, 1 000 h…), régularité (7, 30, 100 jours d'affilée), journées (6 h, 8 h en une journée), par matière (100 h d'éco…), bibliothèque (100 livres…).

### 7.7 La bibliothèque (remplace la forêt, choix de Titouan)

- Rendu **réaliste** : meuble et étagères en bois, livres colorés par matière, de tailles variées.
- **Un livre par matière et par jour** : tout le temps passé sur une matière dans la journée forme un seul livre.
- **Épaisseur = temps** passé sur la matière ce jour-là, avec une épaisseur minimale pour rester visible et touchable au doigt. **Hauteur aléatoire** mais stable (toujours la même pour un livre donné), pour le réalisme.
- **Une étagère par semaine**, regroupées par mois avec un titre (« Novembre »). On fait défiler pour remonter le temps. Sur ordinateur, deux semaines côte à côte. L'étagère de la semaine en cours se remplit au fil des jours.
- **Moins de 30 min** : brochure (couverture souple, pas de bandes sur la tranche).
- **Moins de 5 min** : pas de livre, mais le temps compte dans les statistiques.
- **Survol à la souris ou appui sur un livre** : une bulle affiche la matière, le temps passé et la date (« Éco · 2 h 15 · mardi 18 novembre »).
- Rien de punitif : un jour sans travail n'ajoute simplement aucun livre.

### 7.8 Navigation

- Trois onglets en bas : **Chrono, Stats, Bibliothèque** (les trophées sont dans Stats ou Bibliothèque, au choix du concepteur), plus un accès aux **réglages**.

## 8. Règles de calcul

- **La journée se termine à 4 h du matin**, pas à minuit : une session à 0 h 30 compte dans la veille. Un bloc qui franchit 4 h est coupé en deux.
- **« Année » = année scolaire**, du 1er septembre au 31 août.
- **Semaine** : du lundi au dimanche.
- Tout se calcule à partir des blocs (matière, début, fin), dans le fuseau horaire Europe/Paris.

## 9. Choix du concepteur (à corriger si besoin)

- **Matières et couleurs réglables** : Titouan crée, renomme, recolore et archive ses matières dans les réglages. Matières par défaut (décidées par Titouan) : Macroéconomie, Microéconomie, Mathématiques, Gestion, Culture générale, Anglais, Espagnol, Macroéconomie Assas, Microéconomie Assas, Statistique Assas, Maths Assas. Choix du concepteur : les cours d'Assas reprennent la teinte claire de la matière équivalente. Une matière archivée garde son historique.
- **Note de concentration retirée de la version 1** : elle avait été proposée, mais avec un chrono du jour où l'on change souvent de matière, la demander à chaque changement alourdit l'usage. À rajouter plus tard si Titouan le souhaite.
- Seuil du garde-fou : 3 h, réglable dans les réglages.
- Objectifs hebdomadaires : réglés dans les réglages, par matière, facultatifs.
- Alerte « matière délaissée » : à partir de 4 jours sans travail sur une matière qui a un objectif hebdomadaire.
- **Export** des données en JSON depuis les réglages, en sécurité.
- **Jour travaillé** (pour les séries et le calendrier) : au moins 30 min dans la journée.
- **Moyenne par jour** : total divisé par le nombre de jours écoulés dans la période (jours sans travail compris). Pour la période en cours, la comparaison se fait avec la même portion de la période précédente (par exemple lundi à mercredi contre lundi à mercredi).
- **Blocs qui se chevauchent** après une modification : refusé, avec un message expliquant le chevauchement.
- **Ordre des livres** sur une étagère : par jour, puis par heure de début de la première session de la matière ce jour-là.

## 10. Laissé au constructeur

- Structure exacte des documents en base (une proposition : `data/users/<id>/blocs/<id>` pour les blocs, `data/users/<id>/etat` pour le bloc en cours, `data/users/<id>/reglages` pour matières et objectifs).
- Gestion des conflits entre deux appareils (dernière écriture gagnante suffit pour un seul utilisateur).
- Bibliothèque graphique éventuelle pour les histogrammes, détails visuels, animations.
- Seuils exacts des trophées au-delà de ceux listés.
