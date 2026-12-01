# Programme de séance : conception (validée par Titouan le 1er décembre 2026)

Intention : préparer à l'avance une séance (étapes matière + durée, pauses + durée) que l'appli enchaîne seule, et retrouver ce temps dans toutes les stats.

- Éditeur (bouton « Programme » sur l'écran Chrono) : étapes matière/durée ou pause/durée, réordonner, supprimer ; modèles enregistrés et relancés en un appui.
- Pendant : gros chrono = temps restant du programme, couleur de la matière en cours (gris en pause) ; dessous, plus petit : « Matière · encore mm:ss » ; barre d'une couleur par étape (pauses grises) qui se vide ; « xx % fait » en dessous.
- Passage automatique d'étape, calculé depuis l'heure de départ (même appli fermée), sans sonnerie ni notification.
- Boutons Pause (décale la suite) et Arrêter (garde le temps fait).
- Stats : chaque étape matière devient un bloc normal ; pauses exclues. Garde-fou 3 h inactif pendant un programme. Lancement immédiat seulement.

Approche : l'état `etat.programme = { id, debut, etapes, pauses: [{de, a|null}] }` ; les blocs sont dérivés (virtuels) pendant le programme et écrits en base (ids déterministes, écriture idempotente) quand il se termine ou est arrêté.
