# Note à l'éditeur du cahier : la séquence de jalonnement, saisie ou résultat ?

Note d'arrêt au titre de A2.2, points 3 et 5. Elle a été rencontrée quand un
écran de saisie du jalonnement a été demandé.

## Constat

Deux passages du cahier ne disent pas la même chose de `wayfinding_sequence`.

- H2.4 : « Le module produit, pour chaque parcours et chaque profil : la
  séquence des points de décision, dans l'ordre de rencontre ; le niveau
  d'information attendu à chaque point ; la continuité du message. » La
  séquence est un résultat.
- H11 et N2.2 déclarent une table `wayfinding_sequence (profile_id, ordinal,
  node_id, expected_level)`, propriété du module 02. Rien n'y dit si une ligne
  est calculée et enregistrée, ou saisie.
- N2.5 classe l'écran « Plan de jalonnement » dans la famille Atelier, qui est
  celle des écrans de saisie.

Aujourd'hui, l'écran Jalonnement calcule la séquence à la volée : parcours du
profil entre chaque entrée et chaque destination, puis les points de décision
rencontrés, puis ce que le tableau des messages y annonce. Il ne lit ni n'écrit
`wayfinding_sequence`. Aucun écran n'écrit cette table.

Saisir à la main l'ordre et les points doublerait ce calcul. Ce serait une
donnée dupliquée pour les besoins d'un rendu, ce que INV-1 interdit. Les deux
versions pourraient aussi se contredire sans que rien ne le signale.

## Ce qui est fait en attendant

Rien n'est construit. L'écran Jalonnement reste calculé.

Une décision prise juste avant dépend de la réponse. La migration 0110 a fait
passer la clé étrangère `wayfinding_sequence → travel_profile` de CASCADE à
RESTRICT : un profil qui porte des lignes de jalonnement ne se retire plus. La
raison donnée était que ces lignes seraient une saisie. Si elles sont un
résultat qui se recalcule, cette protection n'a plus d'objet, et la cascade
de 0006 pourrait être rétablie.

## Questions

1. `wayfinding_sequence` est-elle le résultat enregistré du calcul de H2.4, ou
   une saisie de l'atelier ?
2. Si c'est un résultat : à quel moment s'enregistre-t-il (à la génération du
   tableau des messages, à la validation, à la demande), et que se passe-t-il
   quand le graphe ou le profil change ? Les règles M02.W8 et M02.W11
   s'appliquent-elles ?
3. Le « niveau d'information attendu » (`expected_level`) est-il calculé, et
   depuis quoi, ou déclaré par l'opérateur point par point ?
4. Si une partie se saisit, que fait l'atelier quand la saisie et le parcours
   calculé ne coïncident plus ? Faut-il un code d'anomalie (partie D2) ?
