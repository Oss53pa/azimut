# Matrice d'avancement — incréments 0, 1 et 2

Établie le 25 novembre 2026, mise à jour le même jour après l'ajout des sites
`ref-health`, `ref-transit` et `ref-campus` (C1), sur la branche `claude/azimut-partie-g-points-ouverts-cqpff0`
(commit b80e26d, CI 225 verte). Confrontée au cahier des charges consolidé, partie B,
et à lui seul. Elle ne fait pas foi : le cahier seul fait foi.

Règle de lecture, celle de `matrice-tranche-1.md` : **une exigence sans preuve par un
essai est absente**, même si du code paraît la couvrir.

- **tenue** : chaque critère d'acceptation est prouvé par un essai ;
- **partielle** : du code existe, au moins un critère n'est pas prouvé ;
- **absente** : rien ne la porte ;
- **hors dépôt** : critère qu'aucun fichier ne peut prouver (déploiement, matériel,
  tiers, client réel).

Méthode : lecture des tâches, de leurs renvois, et des fichiers d'essai, par trois
relectures indépendantes, puis contre-vérification des verdicts les plus lourds.
Les suites n'ont pas été rejouées pour cette matrice ; elles passent en CI (run 225).

---

## Synthèse

| Incrément | Tâches | Tenues | Partielles | Absentes | Avancement prouvé | Critère de sortie |
| --- | --- | --- | --- | --- | --- | --- |
| 0. Fondations | 16 | 9 | 7 | 0 | ≈ 72 % | chaîne et étanchéité en place |
| 1. Audit de signalétique | 19 | 17 | 2 | 0 | ≈ 95 % | hors dépôt, non atteint |
| 2. Production des supports | 20 | 13 | 5 | 2 | ≈ 66 % | hors dépôt, non atteint |
| **0 à 2** | **55** | **39** | **14** | **2** | **≈ 78 %** | |

Pondération : chaque tâche reçoit la part de ses critères prouvés, puis la moyenne est
pondérée par le nombre de tâches. Les chiffres retenus restent sous le barème simple
(tenue 1, partielle 0,5 : 69 %, 95 %, 72 %) parce que plusieurs partielles sont
presque vides. Révisés le 28 novembre 2026 après les lots T-1.13, T-1.14, T-1.15,
T-2.7, T-2.10 et T-2.13, puis après T-1.3, T-0.10, T-2.1, T-1.2c, T-1.10, T-1.9, T-1.11 et T-2.4 ; au premier relevé : 60 %, 75 %, 50 à 55 %, total 62 %. Révisés le 16 décembre 2026 : T-0.5 et T-0.6 tenues.

---

## Incrément 0. Fondations

| Tâche | État | Preuve | Reste |
| --- | --- | --- | --- |
| T-0.1 Squelette | tenue | CI `typecheck`, `lint`, `scripts/check-deps.js` ; imports du code source lus et tenus déclarés, cas négatifs éprouvés (`check-deps.test`) | — |
| T-0.2 Chaîne | partielle | `ci.yml`, neuf étapes dans l'ordre ; `tests/db-suites-guarded.test.ts` : toute variable qu'une suite sur base lit est vérifiée par une garde armée en CI | aucune preuve d'échec si une étape manque |
| T-0.3 Base et migrations | partielle | migrations appliquées sur base vide en CI ; `scripts/migrations-aller-retour.sh`, étape de la CI : tout à l'aller, tout au retour, de nouveau à l'aller, schéma identique (3 408 éléments) — il a trouvé et fait corriger deux retours cassés (0006, 0025) | `db:reset` n'est éprouvé que dans ses refus |
| T-0.4 Schéma A5.1, A5.2 | partielle | `a5-jsonb-validation.db`, `a5-positions-point.db`, `a6-2-roles.db` (rôle `marketing`, 0075), `a5-contraintes-insertion.db` (volume, code d'unité, nature d'empreinte, langues, origine, calage, sens et boucle d'arête, liaison verticale) | `edge.width_m > 0` et une borne sur `ordinal` n'existent pas en base, et A5 ne les pose pas |
| T-0.5 Authentification et rôles | tenue | `auth-2-connexion-reelle.db`, `a6-2-vendor.db`, `a6-3-double-authentification.db` ; sans rattachement, rien lu, écrit, modifié ni supprimé : `t-0-5-sans-rattachement.db` ; changement de rôle journalisé, et rien quand le rôle ne change pas : `a12-3-journal-evenements.db` (0083) | invitation, activation, réinitialisation et départ (O3, lot AUTH.7) relèvent de L4.1, incrément 4, et sont faits depuis le 16 décembre 2026 (base, fonction serveur, écrans) ; ASVS niveau 2 (A6.3) n'est prouvé par aucun essai et ne peut l'être que par un audit, hors dépôt |
| T-0.6 Cloisonnement | tenue | `test:rls` en CI ; table sans politique : couverture lue au catalogue (`a6-1-catalogue.db`), échec démontré sur une table ajoutée (`a6-1-couverture-vivante.db`) ; aucun essai ne change la posture du schéma (`no-rls-posture-change`). Cas limites : clé étrangère et message d'erreur, refus identique à celui d'un identifiant absent (`a6-1-cles-et-signatures.db`, clés `(org_id, id)` de 0076 exigées au catalogue) ; compteur agrégé (`a6-1-cles-et-signatures.db`, `a10-4-etancheite-postgrest.db` par `count=exact`) ; temps de réponse, travail de la vérification de clé identique compteur par compteur, contre-épreuve faite sur une clé simple (`a6-1-temps-de-reponse.db`) | le temps de réponse n'est éprouvé que par connexion directe, pas par PostgREST |
| T-0.7 Jetons de thème | tenue | `no-hardcoded-colors` (hex à 3, 4, 6, 8 chiffres, `rgb()` d'interface, `hsl()`, couleurs nommées en valeur de style, cas négatifs éprouvés), `contrast.test.ts` | — |
| T-0.8 Paquets de règles | tenue | `loader-guard`, `resolve-rule` | deux codes pour un même défaut selon la voie de chargement |
| T-0.9 Génération PDF | partielle | déterminisme : `export-pdf.test.ts` | conformité PDF/X par outil tiers absente ; décision à confirmer par Oss53pa |
| T-0.10 Trousse de test | tenue | les huit sites en mémoire, empreintes figées (`sites.test.ts`), `svg-compare` ; en base : `t-0-10-sites-en-base.db`, chaque site écrit puis relu par `loadSiteData`, empreinte identique, listes triées (A9) ; `ref-broken` refusé par la base, décision d'Oss53pa | — |
| T-0.11 Service de compilation | tenue | `db-queue.db.test.ts`, `worker.test.ts` | ni conteneur (A3.1) ni déploiement — prérequis de toute fusion |
| T-0.12 Auto-hébergement | partielle, faible | base nue, PostgREST et service d'authentification en CI | aucun passage quotidien ; e2e non joués sur l'instance ; ni Storage ni fonctions |
| T-0.13 Composants et états | partielle | liste fermée de F6 recopiée (`components/ui/f6.ts`, 38 entrées) et tenue par `f6-liste-fermee` ; gabarits d'écran (registre, en-tête, indicateurs, états de F7, note, grille) rangés sous `app/templates` (F15) ; sept états par propriétés communes et feuille d'états (`states.ts`, `states.css`) ; galerie (`galerie.html`, construite pour les essais seulement) ; non-régression par état et par langue : balisage (`f6-galerie-balisage`, dans `test:visual`) et styles calculés dans le navigateur (`t-0-13-galerie-f6`), geste réel égal à l'état forcé sur un seul élément non sélectionné, focus distinct de la sélection ; instantanés nommés par cellule ; zone de travail sous `viewport/workspace` (F15), tenue par la même liste fermée, sans conversion de repère propre (E3.1, essai statique) ; une seule transformation de vue, celle de `core-model`, dont `viewport/view-transform` n'est que la façade, rotation horaire selon D6.2 autour du centre de vue, tenue pour tout le studio par `transformation-unique` ; les 38 entrées construites | vue branchée dans `InkWorkZone` (image) et `GraphView` (groupe d'objets), flèches et « + » éprouvés à l'écran (`t-0-13-zone-clavier`) ; cadre de sélection, poignées et guides branchés dans l'éditeur d'habillage : les poignées redimensionnent l'habillage non tourné, côté opposé fixe, au clavier (0,01 m, 0,1 m avec Maj) et au pointeur en une seule annulation, retournement refusé et annoncé ; les guides sont les alignements sur les sommets voisins (E8.1), calculés, jamais mémorisés (décisions du 16/12/2026) ; éprouvés à l'écran (`t-0-13-editeur-poignees`) ; flèches : déplacement de l'habillage sélectionné de 0,01 m, 0,1 m avec Maj (E6.2), quantifié au millimètre, une poignée qui a pris la touche la garde ; empreintes et graphe non déplacés au clavier, et l'annonce le dit ; canevas de l'éditeur passé de `img` à `group` pour que ses objets et poignées restent lisibles (E6.3) ;  règles et minicarte absentes de F5.1, leur place dans les écrans attend une décision ; clavier de la minicarte non éprouvé ; types de fixation de `support.mounting` non énumérés par le cahier, l'échantillon de galerie n'en montre que trois ; `components/` hors `ui` porte encore des pièces d'application (F15) |
| T-0.14 Icônes | tenue | `no-emoji-icons`, `icon-set` : tracé seul sans remplissage ni couleur propre, grille de 16 au demi-pixel, taille unique, texte de remplacement à chaque appel, jeu incorporé | — |
| T-0.15 Bilinguisme | tenue | `i18n-errors`, `no-hardcoded-strings`, `a11y-axe` (fr, en), `messages` (trois segments, domaine = famille ou `shell`) | — |
| T-0.16 Métriques de police | partielle | `font-metrics` : lecteur OpenType/WOFF2 (head, hhea, OS/2, cmap, hmtx, kern, paires GPOS), table empreinte, mesure depuis la table seule ; `g5-1-mesure-reference` (e2e) : concordance au dixième de pixel sur 200 px avec le rendu du navigateur, dérive détectée ; `t-0-16-registre-polices.db` (0103) : registre, auteur de la déclaration posé par la base, fichier et métriques réservés au service ; `font-embedding`, `font-registry` | lien `charter_typeface.font_asset_id` posé (0104, décision du 16 décembre 2026) ; invalidation tenue en base (0105, `t-0-16-registre-polices.db`) : des métriques nouvelles font passer chaque charte qui désigne la police à la version suivante de `charter_version` (O16), une seule fois ; la compilation lit la charte du site (`loadSiteCharter`, `t-0-16-charte-compilation.db`) et l'empreinte de face porte sa version O16 (`resolved-face-hash`) ; `FONT.NOT_EMBEDDABLE` refuse l'épreuve (`distributed`) et le paquet de borne (`kiosk_package`) avant toute écriture (`issue-proof`, `kiosk-package-job`) ; toute modification de couleurs, polices, règles ou lexique d'une charte la fait passer à la version suivante, une fois par instruction, réécriture à l'identique exclue (0106, `t-0-16-version-contenu-charte.db`) | extraction des métriques à l'import par le service ; polices variables refusées |

## Incrément 1. Audit de signalétique

| Tâche | État | Preuve | Reste |
| --- | --- | --- | --- |
| T-1.1 Import et calage | tenue | `plan-calibration`, `plan-import`, `affine-calibration` ; cas limites « sans échelle » et « échelle non uniforme » démontrés : deux points supposent une échelle uniforme, l'affine la corrige (décision d'Oss53pa : rien de plus ; `t-1-1-cas-limites`) | — |
| T-1.2 Empreintes | tenue | `footprint-input`, `validate-geometry`, `n1-3-no-pixels-in-schema` | édition des sommets d'un polygone existant |
| T-1.2b Commandes et annulation | tenue | `e4-4-rejeu-commandes` (état complet après annulation et après rétablissement), `command-store`, S6.8 | — |
| T-1.2c Outils métier | tenue | axe : `graph-axis`, `m4-axe.spec` ; division et fusion de polygones quelconques (`cell-split-merge`), attributs conservés ou arbitrés et contrôles de saisie (`cell-operations`) ; décalage parallèle : cloison `partition` (0096, décision d'Oss53pa) ; report de niveau des circulations et noyaux, code et volume compris (`level-report`) ; dans l'atelier (`t-1-2c-division-fusion.spec`, `t-1-2c-report-niveau.spec`), par le journal (`t-1-2c-cellules.db`) | décalage sur un axe brisé (jonctions d'angle absentes) ; l'union générique d'E7.4 (`boolean-ops`), inemployée, est fausse |
| T-1.2d Magnétisme | tenue (moteur) | `snap.test.ts`, `snap-integration` | branché dans l'éditeur d'habillage seul, pas dans M3 et M4 |
| T-1.3 Volumes | tenue | moteur : `validate-geometry` ; saisie : `volume-input` (base du niveau, hauteur par écart au niveau suivant, aucune sur le dernier), `t-1-3-volumes.spec` ; base : `a5-contraintes-insertion.db` (hauteur, matière hors liste), `t-1-3-matiere.db` (liste et fichier concordent), `t-1-3-volume.db` (création, modification, refus par le journal) | — |
| T-1.4 Graphe | tenue | `graph-input`, `m4-proprietes.spec` | — |
| T-1.5 Liaisons verticales | tenue | `checks-structure`, `t-1-5-liaison-verticale.spec` | — |
| T-1.6 Complétude | tenue | `n1-7-3-cas-et-contre-exemple`, `validate-graph` | — |
| T-1.7 Annuaire | tenue | `validate-directory`, `validate-graph` | — |
| T-1.8 Bibliothèques | partielle | moteur : `library-safety-guards`, `inv3-…` ; base : `a5-contraintes-insertion.db` (modification et suppression refusées, import refusé) | jeux sectoriels préchargés absents |
| T-1.9 Profils | tenue | `c1-sites-sante-transport-campus.test.ts` : les deux propriétés sur chacun des sept sites de référence valides, de chaque entrée à chaque destination ; chaque site valide porte les deux profils, et l'essai échoue si l'un manque au lieu de se sauter | — |
| T-1.10 Moteur de parcours | tenue | `compute-route` (chemin constant, coûts égaux, graphe non connexe, inatteignable), `edge-closures` (arête fermée à l'heure demandée), `route-cache` : une arête modifiée recalcule les parcours de son site et laisse ceux d'un autre en cache, lecture et recalcul distingués par l'identité de l'objet | — (le premier relevé lisait « le cache concerné » comme une région du graphe ; D7.1 fixe l'empreinte sur le site entier et le profil) |
| T-1.11 Points de décision | tenue | `t-1-11-points-de-decision` : la liste exacte sur chacun des huit sites, relue contre le graphe ; `decision-points` : couloir traversé, entrée à deux issues, sens unique ; règle du demi-tour (décision d'Oss53pa du 15 décembre 2026) | — |
| T-1.12 Audits | tenue | `audit.test.ts`, `audit-accessibility-evacuation` | — |
| T-1.13 Reprise de carnet | partielle | `import-supports`, `carnet-import`, `carnet-file`, `t-1-13-carnet.db`, `t-1-13-reprise-carnet.spec` : rapport ligne à ligne, lignes valides écrites, azimut absent en attente, encodage non UTF-8 refusé (`docs/decoupage-reprise-carnet.md`) | la photographie, lot à part (QI4) |
| T-1.14 Rapprochement | tenue | `reconciliation` ; export : `reconciliation-export.test.ts` (identifiant sur chaque ligne, reproductible, aucune formule de tableur), `t-1-14-export-rapprochement.spec` (téléchargement depuis l'écran) | — |
| T-1.15 Écran de conception | tenue | `a11y-axe.spec` : M1 à M5, R, et les cinq écrans d'audit (occupants, supports, audit, profils, évacuation), en français et en anglais | — |
| T-1.16 Présence et verrou (S6) | tenue | `s6-4-verrou-ferme.db`, `s6-7-presence.db`, `s6-10-convergence.db` | contradictions T-1.16, G4.2, S-20 à reporter par l'éditeur |

Critère de sortie, « deux audits vendus et payés » : hors dépôt. La chaîne de l'audit
n'est pas complète dans le studio (import du carnet, rapprochement exportable).

## Incrément 2. Production des supports

| Tâche | État | Preuve | Reste |
| --- | --- | --- | --- |
| T-2.1 Typologies | tenue | `validate-supports` ; `t-2-1-typologie-ajoutee.db` : une typologie posée en donnée seule, relue en base avec ses faces (0095), acceptée par le contrôle, deux faces au tableau des messages, rendue à la taille qu'elle déclare | aucun écran de saisie des typologies, et N4.5 n'en prévoit pas |
| T-2.2 Gabarits | tenue | `compile-template` ; gabarits D8.2 rangés par organisation dans `face_template`, définition contrôlée par la base (0099, décision d'Oss53pa ; `t-2-2-gabarit-face.db`) ; dérivation par face de typologie (`derive-face-templates`) | aucun écran de saisie des gabarits ; un gabarit qu'aucune typologie ni aucune face ne nomme n'est pas proposé au formulaire de face |
| T-2.3 Résolution | tenue | `compute-staleness`, `content-hash-peremption`, `resolve-face` | — |
| T-2.4 Dimensions | tenue | `required-face-format`, `face-format` ; dérogation de format dans l'écran des faces (`dimensions-override`, `DimensionsForm`), écrite par le module 04 et relue par le journal (`t-2-4-format.db`) ; contraintes de base (0097) ; relue par le chargeur du compilateur, elle lève LAYOUT.DIMENSIONS_OVERRIDDEN_NONCONFORM quand le format n'est pas conforme, et seulement alors (`t-2-4-derogation.db`) ; l'archive de livraison refuse dès qu'une face porte une anomalie bloquante, n'écrit rien et nomme chaque face et chaque anomalie (M04.G8, décision d'Oss53pa ; `build-delivery-archive`) | un refus est rejoué par la file comme une panne, faute d'échec définitif |
| T-2.5 Contrôles | partielle | lisibilité, contraste, lexique, destinations | adjacence chromatique (attend une règle de paquet, A2.2) ; garde générique sur `ruleRef` |
| T-2.6 Registre de sécurité | partielle | `inv3-registre-securite-cloisonne` | un code distinct par nature de tentative : le catalogue n'en a pas (A2.2, catalogue) |
| T-2.7 Isométrie | tenue | `painter-sort`, `hit-zones` ; `render-iso.test.ts` : un changement d'occupant laisse les zones cliquables identiques, et aucune table ne stocke de zone | — |
| T-2.8 Plan simplifié | tenue | `render-simplified-plan` : contraste par le paquet de règles avant dessin, densité mesurée sur tous les niveaux de référence (moins d'éléments que le plan technique, une étiquette par destination au plus) ; `t-2-8-plan-simplifie-disponible` : pas d'isométrie sans plan simplifié | `renderSimplifiedPlan` est dans `engine-layout`, non dans `engine-iso` (A7.3) |
| T-2.9 Plans muraux | tenue | `build-wall-plans`, `render-oriented-plan` | — |
| T-2.10 Évacuation | tenue | `render-evacuation-plan.test.ts` : sans paquet rattaché, le moteur refuse en `RULES.PACK_NOT_BOUND` et ne produit rien | — |
| T-2.11 Tactile et braille | absente | — | standard de transcription non tranché (C4, A2.2) |
| T-2.12 PDF | partielle | déterminisme : `export-pdf` | validateur tiers en CI ; profils par substrat |
| T-2.13 Quantitatif | tenue | `compute-quantities`, CSV ; `t-2-13-quantitatif.db.test.ts` : total, faces et niveaux égaux au décompte de la base ; `export-quantities.test.ts` : une entrée mal formée fait échouer le travail au lieu d'être écartée | — |
| T-2.14 Versions et BAT | tenue (critère) | `a12-3-insertion-seule.db` ; épreuve au modèle d'A5.6 et transitions de D9.1 gardées en base, décision écrite qui fait la transition, rejet motivé (0098, `t-2-14-circuit-bat.db`) ; travail `issue_proof` : toutes les faces composées et contrôlées, refus sans rien écrire sur une anomalie bloquante (M04.G8), un PDF par face dans un dossier, empreinte du support composée de celles des faces, version du gabarit = son empreinte (décisions d'Oss53pa ; `issue-proof`, `t-2-14-emission.db`) ; demande d'émission depuis l'écran des épreuves, suivie jusqu'à son issue (`proof-issue-request`) ; brouillon ouvert depuis le studio, numéroté par la base, une seule version ouverte par support, numéro unique et figé (0100, décision d'Oss53pa) ; `approval` alignée sur A5.6 (`user_id`, `signature_hash` = empreinte figée de la version en revue, recopiée par la base, 0101, décision d'Oss53pa) ; décision du représentant du maître d'ouvrage depuis l'écran des épreuves (`proof-decision`) | le travail n'est pas enregistré dans le service (hébergement du compilateur différé) |
| T-2.15 Rendu de face | tenue | `tests/visual.test.ts` : chaque gabarit de chaque site de référence, à chaque point de décision, dans chaque langue active (124 instantanés, 7 sites) ; un gabarit ou un site ajouté entre dans la matrice sans retouche | le dépôt ne porte qu'un gabarit ; `ref-broken`, graphe volontairement incohérent, n'en porte pas |
| T-2.16 Compilation en lot | partielle | `batch.test.ts` (gestionnaire factice) | mesure sur 300 compilations réelles |
| T-2.17 Habillage | tenue | `s7-habillage-hors-calcul`, `e9-3-habillage.db`, `s6-1b-habillage.db` | — (étendre le garde aux applications interdirait de dessiner l'habillage sur les plans produits : M01.S7 l'exclut des calculs, non du rendu) |
| T-2.18 Annotations et symboles | absente | — | table `annotation` (E9.3) ; bibliothèque de symboles sans modèle (A2.2) |
| T-2.19 Composition de page | tenue | `plan-legend` : légende des seules catégories présentes, rose depuis la rotation ; `layout-composition` : `composePage` ne prend de la composition que des positions et des marges ; `t-2-19-composition.db` (0102) : forme fermée de `elements` refusant tout contenu, format selon la cible, rattachement au site, cloisonnement | aucun rendu ne dessine encore la page composée ; la correspondance format → millimètres n'est écrite nulle part au cahier, la taille de page est une entrée |
| T-2.20 Import d'actifs | partielle | `asset-sanitizer` | `imported_asset`, outil serveur isolé, garde au rendu |

Critère de sortie, « un carnet complet accepté par un fabricant réel et posé » : hors
dépôt, et non atteignable en l'état (braille, PDF validé, composition, actifs).

---

## Questions à trancher (A2.2), relevées par l'audit

1. Standard de transcription braille (C4) — T-2.11.
2. Règle d'adjacence chromatique, à fournir par un paquet — T-2.5.
3. Codes distincts par nature de tentative sur le registre de sécurité, absents du
   catalogue — T-2.6.
4. Bibliothèque de symboles d'habillage, sans table en E9.3 — T-2.18.
5. ~~Règle du degré 2 des points de décision.~~ Tranchée le 15 décembre 2026 : le
   demi-tour n'est pas un choix ; un nœud de passage n'est pas un point de décision.
6. ~~Essais qui lèvent `FORCE ROW LEVEL SECURITY` pour poser leur décor.~~ Tranchée
   le 28 novembre 2026 : rôle de décor du banc, `azimut_fixture`, créé hors migrations
   par `scripts/role-decor.sh` ; les 23 fichiers concernés basculent vers lui par
   `SET LOCAL ROLE` ; `tests/no-rls-posture-change.test.ts` interdit tout retour.
7. « Service ouvert en continu » (C1, `ref-health`) : une plage horaire ne
   s'écrit que de 00:00 à 23:59, sans 24:00 ni franchissement de minuit, et un
   bâtiment sans horaires déclarés n'est pas un bâtiment ouvert sans
   interruption. Le modèle ne sait pas le dire ; l'hôpital ne déclare rien.
8. « Pointes de charge » et « flux séparés » (C1, `ref-transit`, `ref-health`) :
   le graphe ne porte que la capacité des liaisons verticales, et un profil
   n'exclut que des natures de nœud, jamais une arête. Les hypothèses de flux
   (`flow_hypothesis`, module 03) ne sont pas dans `SiteData`.
