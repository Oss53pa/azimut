/**
 * D12.1 / partie H — la carte du produit : familles, modules, états.
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const MODULES_FR = {
  // Familles de modules
  'shell.family.conception': 'Conception',
  'shell.family.realisation': 'Réalisation',
  'shell.family.exploitation': 'Exploitation',
  'shell.family.deliverables': 'Livrables',
  'shell.family.steering': 'Pilotage',

  // Navigation — entrées ajoutées par la carte du produit
  'shell.nav.item.productmap': 'Carte du produit',
  'shell.nav.item.sites': 'Sites',
  'shell.nav.item.calibration': 'Calage du plan',
  'shell.nav.item.footprints': 'Empreintes',

  // Modules — noms
  'shell.module.01.name': 'Socle du site',
  'shell.module.02.name': 'Wayfinding',
  'shell.module.03.name': 'Parcours',
  'shell.module.04.name': 'Signalétique',
  'shell.module.05.name': 'Régie publicitaire',
  'shell.module.06.name': 'Enseignes',
  'shell.module.07.name': 'Chantier',
  'shell.module.08.name': 'Maintenance',
  'shell.module.09.name': 'Budget',
  'shell.module.10.name': 'Portefeuille',
  'shell.module.11.name': 'Fonctions transverses',
  'shell.module.12.name': 'Atelier de dessin',
  'shell.module.13.name': 'Bornes et appli',
  'shell.module.14.name': 'Restitutions',

  // Modules — résumés
  'shell.module.01.summary': 'Graphe, destinations, supports, plans de niveaux, contrôles de complétude.',
  'shell.module.02.summary': 'Tableau des messages : génération, péremption ligne à ligne, exports tableur et document.',
  'shell.module.03.summary': "Garde-fous sur les hypothèses de flux et l'export. Calcul d'exposition non construit.",
  'shell.module.04.summary': 'Gabarits, composition de face, rendu SVG, export PDF, épreuves, compilation en lot.',
  'shell.module.05.summary': "Planning d'occupation et contrôle des visuels.",
  'shell.module.06.summary': "Règlement d'enseigne contrôlé par axe : hauteur, débord, matériau, éclairage.",
  'shell.module.07.summary': 'Réserves de pose, allotissement, bascule en support posé.',
  'shell.module.08.summary': 'Couche de divergence, tournées, réconciliation des relevés.',
  'shell.module.09.summary': "Coûts de référence historisés, estimation d'un carnet, multi-devises.",
  'shell.module.10.summary': 'Vue de groupe, comparaison, héritage de chartes.',
  'shell.module.11.summary': 'Droits par module, journal, internationalisation.',
  'shell.module.12.summary': "Édition vectorielle : outils, magnétisme, commandes annulables, habillage.",
  'shell.module.13.summary': 'Paquet de borne compilé et vérifié, exécutable de borne. Application mobile et gestion du parc non construites.',
  'shell.module.14.summary': 'Dossiers client et fabricant, rapport client. Aucun moteur ne les compose encore.',

  // Modules — état du moteur
  'shell.module.engine.complete': 'Moteur complet',
  'shell.module.engine.partial': 'Moteur partiel',
  'shell.module.engine.absent': 'Moteur absent',
  'shell.module.engine.label': 'Moteur',
  'shell.module.source.label': 'Source',

  // Écran « Carte du produit »
  'shell.productmap.title': 'Carte du produit',
  'shell.productmap.subtitle': 'Product map',
  'shell.productmap.eyebrow': 'Partie H · carte complète',
  'shell.productmap.stat.modules': 'Modules',
  'shell.productmap.stat.screens': 'Écrans',
  'shell.productmap.stat.engines.complete': 'Moteurs complets',
  'shell.productmap.stat.engines.partial': 'Moteurs partiels',
  'shell.productmap.stat.engines.absent': 'Moteurs absents',
  'shell.productmap.screens.count': '{count} écran(s)',
  'shell.productmap.open': 'Ouvrir',
  'shell.productmap.note': "L'état affiché est celui du dépôt, pas une intention : un module au moteur absent le reste tant qu'aucun code ne le porte.",
} as const;

export const MODULES_EN: Readonly<Record<keyof typeof MODULES_FR, string>> = {
  'shell.family.conception': 'Design',
  'shell.family.realisation': 'Delivery',
  'shell.family.exploitation': 'Operations',
  'shell.family.deliverables': 'Deliverables',
  'shell.family.steering': 'Steering',

  'shell.nav.item.productmap': 'Product map',
  'shell.nav.item.sites': 'Sites',
  'shell.nav.item.calibration': 'Plan calibration',
  'shell.nav.item.footprints': 'Footprints',

  'shell.module.01.name': 'Site foundation',
  'shell.module.02.name': 'Wayfinding',
  'shell.module.03.name': 'Customer flows',
  'shell.module.04.name': 'Signage production',
  'shell.module.05.name': 'Advertising',
  'shell.module.06.name': 'Tenant signs',
  'shell.module.07.name': 'Worksite',
  'shell.module.08.name': 'Maintenance',
  'shell.module.09.name': 'Budget',
  'shell.module.10.name': 'Portfolio',
  'shell.module.11.name': 'Cross-cutting',
  'shell.module.12.name': 'Drawing workshop',
  'shell.module.13.name': 'Kiosks and app',
  'shell.module.14.name': 'Deliverables',

  'shell.module.01.summary': 'Graph, destinations, supports, floor plans, completeness checks.',
  'shell.module.02.summary': 'Message schedule: generation, line-by-line staleness, spreadsheet and document exports.',
  'shell.module.03.summary': 'Guards on flow hypotheses and export. Exposure computation not built.',
  'shell.module.04.summary': 'Templates, face composition, SVG render, PDF export, proofs, batch compilation.',
  'shell.module.05.summary': 'Placement booking schedule and creative control.',
  'shell.module.06.summary': 'Sign regulation checked axis by axis: height, overhang, material, lighting.',
  'shell.module.07.summary': 'Installation reserves, lots, switch to installed.',
  'shell.module.08.summary': 'Divergence layer, inspection rounds, survey reconciliation.',
  'shell.module.09.summary': 'Historised reference costs, schedule estimation, multi-currency.',
  'shell.module.10.summary': 'Group view, comparison, charter inheritance.',
  'shell.module.11.summary': 'Per-module rights, activity log, internationalisation.',
  'shell.module.12.summary': 'Vector editing: tools, snapping, reversible commands, habillage.',
  'shell.module.13.summary': 'Compiled and verified kiosk package, kiosk runtime. Mobile app and fleet management not built.',
  'shell.module.14.summary': 'Client and manufacturer files, client report. No engine composes them yet.',

  'shell.module.engine.complete': 'Engine complete',
  'shell.module.engine.partial': 'Engine partial',
  'shell.module.engine.absent': 'Engine absent',
  'shell.module.engine.label': 'Engine',
  'shell.module.source.label': 'Source',

  'shell.productmap.title': 'Product map',
  'shell.productmap.subtitle': 'Carte du produit',
  'shell.productmap.eyebrow': 'Part H · full map',
  'shell.productmap.stat.modules': 'Modules',
  'shell.productmap.stat.screens': 'Screens',
  'shell.productmap.stat.engines.complete': 'Complete engines',
  'shell.productmap.stat.engines.partial': 'Partial engines',
  'shell.productmap.stat.engines.absent': 'Absent engines',
  'shell.productmap.screens.count': '{count} screen(s)',
  'shell.productmap.open': 'Open',
  'shell.productmap.note': 'The state shown is the repository’s, not an intention: a module with no engine keeps that label until code carries one.',
};
