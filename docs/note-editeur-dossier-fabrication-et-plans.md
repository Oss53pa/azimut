# Note à l'éditeur du cahier : dossier de fabrication et plans d'information

Note d'arrêt au titre de A2.2, cas 2 (choix de modèle de données non prévu en
A5). Elle naît de la confrontation du cahier avec un dossier de référence
réel fourni par l'utilisatrice : un dossier de fabrication signalétique, des
répertoires et des plans « Vous êtes ici ». Ces documents ne sont pas dans le
dépôt et n'y entreront pas (données client réelles, CLAUDE.md) ; la note n'en
reprend que la structure.

Les décisions ci-dessous sont celles de l'utilisatrice, le 16/12/2026 ; les deux séries sont tranchées. Elles
n'ont pas valeur de cahier tant que l'éditeur ne les y a pas reportées. Aucun
code n'en dépend encore.

## Constat

Environ deux tiers du dossier de référence sont couverts par le cahier :
implantation, contenu des faces résolu depuis le tableau des messages,
dimensions, quantitatif, versions et bon à tirer, plans muraux orientés
(D6), annuaire, cellules vacantes, composition de page. Le dernier tiers, qui
fait d'un ensemble de faces un dossier qu'un fabricant accepte, n'y est pas.

## Série A — dossier de fabrication (tranchée)

**A1. Familles de supports.** Un champ `famille` sur le type de support. La
liste des familles est une donnée de l'organisation, non une constante ; la
couleur d'une famille vient des jetons de thème. Une famille « réglementaire »
(horaires, places réservées) reste distincte du registre de sécurité, dont le
cloisonnement (INV-3) ne change pas.

**A2. Mode de pose.** Deux niveaux. Un mode fermé : mur, sol, plafond,
vitrage. Une fixation précise, choisie dans une liste gérée comme donnée :
applique, drapeau, suspendu, sur mât, totem sur platine, scellé, lesté,
vitrophanie, marquage au sol. La liste de départ est à valider par
l'utilisatrice. Remplit `support.mounting` (A5.6), dont le contenu n'est pas
défini.

**A3. Bloc fabrication.** Panneau (matériau, épaisseur, finition, teinte),
accroche, lettrage (procédé), impression, pose (hauteur, scellement),
éclairage. Valeurs par défaut sur le type de support, remplaçables support par
support, sur le modèle de `dimensions_source` (`computed`, `overridden`). Une
teinte RAL est une référence en texte transmise au fabricant, comme une
couleur de charte (A11, « la référence fait foi »).

**A4. Réserves.** Une liste de réserves par support, attachée à la version
soumise au bon à tirer, chacune `open` ou `lifted`. Bloc explicitement libre
au sens de INV-2. Une réserve ouverte avertit, n'empêche pas le bon à tirer.

**A5. Cartouche de signatures.** Rien n'est saisi. Conception et maîtrise
d'ouvrage viennent de l'approbation de la version (T-2.14) ; le fabricant, de
son acceptation enregistrée quand le lot lui est confié (module 07).

**A6. Livrable.** Un livrable nommé « dossier de fabrication », compilé d'un
bloc : plans d'implantation, catalogue des types, puis une fiche par support
(situation, repérage, support coté, faces, fabrication, réserves, cartouche).
Mise en page par la composition de page (T-2.19). Nommage selon D11.

## Série B — plans d'information et répertoires (tranchée)

**B7. Placement des noms sur le plan simplifié.** Cascade déterministe, dans
cet ordre : horizontal dans la cellule, tourné de 90°, nom court (B8), numéro
seul renvoyant au répertoire. Un chevauchement qui subsiste est une anomalie
bloquante : il empêche le bon à tirer. Aucune retouche à la main (INV-1) ;
seule une indication facultative d'orientation ou d'ancrage, stockée comme
donnée sur la cellule, oriente la cascade. Le code d'anomalie et la règle de
chevauchement (marge, mesure par les métriques de police de G5.1) sont à
définir.

**B8. Nom court.** Un champ facultatif `short_name` sur chaque destination de
l'annuaire, saisi, de longueur maximale à fixer, employé seulement quand le
nom complet ne tient pas. Aucune abréviation automatique.

**B9. Destination la plus proche d'une catégorie.** Une ligne de message peut
désigner une catégorie au lieu d'une destination. À la compilation, le calcul
de parcours retient pour chaque support la destination de cette catégorie la
plus proche, pour le profil en vigueur, et en tire la flèche. Égalité de coût
départagée par identifiant (INV-4). Touche la génération du tableau des
messages (partie H, M02.W6 de la partie N) et la question du profil de
référence déjà ouverte dans `note-editeur-points-ouverts-stylet-tableau.md`.

**B10. Entrée la plus proche.** Même mécanisme que B9, avec la catégorie
« entrée » ; le parcours retenu est tracé sur le plan « Vous êtes ici », dans
le style d'un jeton de thème, et recalculé quand une entrée change.

**B11. Catégories et couleurs.** Deux niveaux. Les catégories fines de
l'annuaire organisent le répertoire ; chacune est rattachée à un grand groupe
qui porte la couleur du plan. La couleur vient de la charte du client, jamais
du registre de sécurité (INV-3). Un seul classement par destination : aucune
liste propre aux plans.

## Ce que l'éditeur doit trancher

Le report de A1 à A6 dans les parties A5 (modèle), N4 (module 04), D11
(nommage) et F (écrans), et la place de ces données dans la propriété scindée
de la partie L (implantation au module 02, fabrication au module 04).

Le report de B7 à B11 dans les parties D (plan simplifié, orientation D6), H
(tableau des messages), A5 (annuaire : `short_name`, groupe de catégorie) et
dans le dictionnaire des anomalies (chevauchement de noms). Les valeurs
laissées ouvertes : longueur maximale du nom court, marge de chevauchement,
liste de départ des fixations (A2).
