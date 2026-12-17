# Note à l'éditeur du cahier : un site qui ne déclare aucun profil de parcours

Note d'arrêt au titre de A2.2, points 2 et 3. Elle a été rencontrée en ouvrant
un site neuf sur l'écran du tableau des messages (module 02, H2.5).

## Constat

Le tableau des messages ne se calcule pas sans profil : les points de décision
dépendent d'un `travel_profile` (A5.5), et une ligne sans point de décision ne
peut pas exister (M02.W4). Un site qui vient d'être créé n'a aucun profil. Il
n'a donc aucune ligne, aucune face composable et aucune épreuve.

Le cahier traite un seul cas voisin, celui où le module 03 n'est pas souscrit :

- fiche du module 03, « Si absent » : « Le wayfinding calcule ses points de
  décision avec un profil par défaut unique, non paramétrable, et le signale » ;
- N2.6 : « sans module 03, un profil par défaut unique, non paramétrable,
  signalé à l'écran » ;
- L6 : « Profil unique par défaut pour le wayfinding ».

Il ne dit rien du site dont l'organisation a souscrit le module 03 mais qui n'a
encore déclaré aucun profil. Ce cas est le premier que rencontre tout site neuf,
souscription ou non.

Le cahier ne dit pas non plus ce qu'est ce profil par défaut :

- ses arêtes exclues, ses pondérations, `require_accessible` et `honor_hours` ;
- s'il est une ligne de `travel_profile` créée avec le site, ou une valeur
  calculée qui n'est jamais enregistrée ;
- s'il vient d'un paquet de règles, comme toute valeur d'origine normative
  (INV-5), ou d'une constante du produit.

## Ce qui est fait en attendant

L'écran du tableau des messages et celui des épreuves affichaient le code
`GRAPH.PROFILE_NOT_ACCESSIBLE`, en bloquant. D2 réserve ce code à un audit
d'accessibilité lancé sur un profil non accessible. Le code a été retiré. Les
deux écrans affichent maintenant un avertissement sans code, « Le site ne déclare
aucun profil de déplacement », comme le font déjà le jalonnement et l'audit de
couverture.

Aucun profil par défaut n'est appliqué. Aucun code d'anomalie n'est ajouté au
catalogue.

L'application ne propose aujourd'hui aucun écran pour créer un profil : l'écran
des profils affiche ceux qui existent. Un site neuf reste donc sans tableau des
messages tant que la question n'est pas tranchée, ou que T-1.9 ne livre pas la
saisie des profils.

## Questions

1. Un site sans profil déclaré, module 03 souscrit, reçoit-il le profil par
   défaut prévu pour l'absence du module 03 ? Ou reste-t-il sans tableau des
   messages jusqu'à la déclaration d'un profil ?
2. Quel est le contenu de ce profil par défaut, et d'où vient-il : un paquet de
   règles, ou une définition du produit ?
3. Est-il enregistré comme une ligne de `travel_profile`, ou calculé sans être
   enregistré ? S'il est enregistré, à quel moment, et que devient-il quand le
   premier profil est déclaré ?
4. Le signalement à l'écran prévu par N2.6 porte-t-il un code d'anomalie
   (partie D2) ? Si oui, lequel, et avec quelle gravité ?
