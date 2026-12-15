# T-0.15 — Table préfixe → domaine

Table validée par Oss53pa et appliquée aux 2565 clés. Document de travail, pas une spécification. D12.1 impose des clés `domaine.écran.élément`.
Aujourd'hui, le premier segment des 2565 clés du studio est un nom d'écran ; aucun ne porte de domaine.
Le domaine proposé reprend la famille de module de `product-map.ts`. On y ajoute `shell` pour le cadre commun, qui n'appartient à aucune famille.

Règle de renommage : `<préfixe>.<reste>` devient `<domaine>.<préfixe>.<reste>`.
Exemples : `proofs.title` devient `conception.proofs.title` ; `nav.sites` devient `shell.nav.sites`.

Les codes d'anomalie (catalogue D2) ont leur propre table et ne sont pas touchés.

## conception

| Préfixe | Fichier source | Écran |
|---|---|---|
| sites, gate, repo, record, level, report | data-source, workshop-structure, level-report | ouverture et fiche de site |
| foundation, calibration, calib, measured, footprints, fp, unit, dims | foundation-*, workshop-*, dimensions | atelier de fondation |
| cellop, carnet, closures | cell-operations, carnet-import, closures | cellules, reprise de carnet, fermetures |
| graph, valid, validation, signage, route, schedule, volume | signage, workshop-*, route, wayfinding, volume | graphe et parcours |
| destinations, supports, templates, faces, floorplans, status, typology | catalogue, views, support-typology | catalogue |
| hierarchy, naming, zones, wfregistry, coverage, placement, staggering | wayfinding-registry, wayfinding-register | jalonnement |
| profiles, msgtable, faceblocks, supportfaces, charter, ink | flows-register, message-table, face-blocks, support-faces, signage-charter, ink | messages et faces |
| wallplans, evacuation, proofs, review | signage-register, proof-issue, review | plans muraux, épreuves |
| editor, scene, propagation, decoration | editor, propagation, decoration-store | éditeur |
| occupants, sitesheet, register | register | fiche de site |

## realisation

| Préfixe | Fichier source |
|---|---|
| worksite, worksitelots, worksiteslots, worksitereserves | production, production-register |
| budgetrefs, budgettrack | budget-register |

## exploitation

| Préfixe | Fichier source |
|---|---|
| operations, maint, fleet, workorders, recorded | production, operations-maintenance |
| opsrounds, opsincidents, opsdiv | operations-register |
| ads, adinventory, adcreatives, tenant, tenantrules, instruction, demo, registry | commerce, commerce-register, tenant-register, production-data |

## steering

| Préfixe | Fichier source |
|---|---|
| dashboard, portfolio, budget, crosscutting, flows | direction |
| clients | clients |

## deliverables

| Préfixe | Fichier source |
|---|---|
| deliverables, kioskapp | shell |

## shell (cadre commun, hors famille)

| Préfixe | Fichier source |
|---|---|
| shell, home, outline, header, nav, severity, family, productmap, module | shell, chrome, modules |
| auth, session, form, undo, sync, presence | auth, session, form-notices, undo-conflict, sync-status, presence |

## Questions à trancher

1. **Périmètre.** Il faut préfixer les 2565 clés, pas seulement les 445 clés qui n'ont que deux segments.
   Si l'on ne renomme que les 445, `proofs.title` devient `conception.proofs.title`, mais `proofs.col.action` ne change pas.
   « proofs » se lirait alors comme un domaine, et la règle D12 serait violée sans qu'aucun test ne le voie.
2. **`flows`** (flux de visiteurs, dans `direction.ts`) : je le classe en `steering` avec le reste de la direction. À confirmer.
3. **`clients`** : pilotage (entités juridiques de l'organisation) ou `shell` ?
4. **Préfixes doublons** : `calib`/`calibration` et `fp`/`footprints` désignent les mêmes écrans sous deux noms.
   Le renommage peut les fusionner, ou les garder tels quels pour limiter le lot à une opération mécanique.
   Je recommande de les garder tels quels.
