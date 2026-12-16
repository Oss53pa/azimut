/**
 * La coquille de l'application — en-tête, barre latérale, recherche, accueil —
 * dessinée sur la maquette « logiciel autonome v2 », et les écrans des
 * modules 13 et 14.
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const SHELL_FR = {
  'shell.shell.brand.home': "Azimut, retour à l'accueil",
  'shell.shell.nav.home': 'Accueil',
  'shell.shell.nav.overview': "Vue d'ensemble",
  'shell.shell.nav.screens': 'Écrans du module {module}',
  'shell.shell.nav.collapse': 'Réduire le menu',
  'shell.shell.nav.platform': 'Plateforme',
  'shell.shell.nav.expand': 'Déplier le menu',

  'shell.shell.project.meta': '{building} · {organization}',
  'shell.shell.project.menu': "Sites de l'organisation",
  'shell.shell.project.portfolio': 'Vue portefeuille, tous les sites',
  'shell.shell.project.all': 'Gérer les sites',

  'shell.shell.search.placeholder': 'Rechercher, aller à…',
  'shell.shell.search.shortcut': 'Ctrl K',
  'shell.shell.search.aria': "Rechercher un module ou un écran",
  'shell.shell.search.empty': 'Aucun module ni écran ne correspond.',
  'shell.shell.search.hint.move': '↑ ↓ pour choisir',
  'shell.shell.search.hint.open': 'Entrée pour ouvrir',
  'shell.shell.search.hint.close': 'Échap',
  'shell.shell.search.kind.module': 'Module',
  'shell.shell.search.kind.screen': 'Écran',
  'shell.shell.search.module': '{number} · {module}',

  'shell.home.greeting': 'Bonjour · {date}',
  'shell.home.subtitle': '{building} · {organization}',
  'shell.home.action.plan': 'Atelier plan et parcours',
  'shell.home.action.signage': 'Atelier signalétique',
  'shell.home.action.deliverables': 'Rédiger le dossier',

  'shell.outline.eyebrow': 'Module {number}',
  'shell.outline.available': 'Ce qui existe déjà',
  'shell.outline.available.none': "Rien, pour l'instant.",
  'shell.outline.planned': 'Écrans à construire',
  'shell.outline.planned.state': 'non construit',
  'shell.outline.open': 'Ouvrir',

  'deliverables.kioskapp.available.destinations': "L'annuaire que la borne interroge.",
  'deliverables.kioskapp.available.floorplans': 'Les plans de niveaux que la borne affiche.',
  'deliverables.kioskapp.planned.portrait': 'Borne, format portrait',
  'deliverables.kioskapp.planned.landscape': 'Borne, format paysage',
  'deliverables.kioskapp.planned.phone': 'Application téléphone',
  'deliverables.kioskapp.planned.fleet': 'Gestion du parc de bornes',
  'deliverables.kioskapp.note': "Le paquet de borne se compile et se vérifie (engine-package), et l'exécutable de borne le joue. Le studio n'a pas encore d'écran pour les prévisualiser ni pour gérer le parc.",

  'deliverables.deliverables.available.proofs': 'Épreuves des faces, à valider avant fabrication.',
  'deliverables.deliverables.available.messages': 'Tableau des messages, en tableur et en document.',
  'deliverables.deliverables.available.checks': 'Relevé des contrôles du site, exportable.',
  'deliverables.deliverables.planned.client': 'Dossier client',
  'deliverables.deliverables.planned.manufacturer': 'Dossier fabricant',
  'deliverables.deliverables.planned.report': 'Rapport client',
  'deliverables.deliverables.planned.compose': 'Composer un dossier',
  'deliverables.deliverables.planned.pieces': 'Pièces jointes',
  'deliverables.deliverables.note': "Aucun moteur n'assemble encore les pièces en dossier. Chacune reste exportable depuis son module.",
} as const;

export const SHELL_EN: Readonly<Record<keyof typeof SHELL_FR, string>> = {
  'shell.shell.brand.home': 'Azimut, back to home',
  'shell.shell.nav.home': 'Home',
  'shell.shell.nav.overview': 'Overview',
  'shell.shell.nav.screens': 'Screens of module {module}',
  'shell.shell.nav.collapse': 'Collapse menu',
  'shell.shell.nav.platform': 'Platform',
  'shell.shell.nav.expand': 'Expand menu',

  'shell.shell.project.meta': '{building} · {organization}',
  'shell.shell.project.menu': 'Organisation sites',
  'shell.shell.project.portfolio': 'Portfolio view, all sites',
  'shell.shell.project.all': 'Manage sites',

  'shell.shell.search.placeholder': 'Search, go to…',
  'shell.shell.search.shortcut': 'Ctrl K',
  'shell.shell.search.aria': 'Search for a module or a screen',
  'shell.shell.search.empty': 'No module or screen matches.',
  'shell.shell.search.hint.move': '↑ ↓ to choose',
  'shell.shell.search.hint.open': 'Enter to open',
  'shell.shell.search.hint.close': 'Esc',
  'shell.shell.search.kind.module': 'Module',
  'shell.shell.search.kind.screen': 'Screen',
  'shell.shell.search.module': '{number} · {module}',

  'shell.home.greeting': 'Hello · {date}',
  'shell.home.subtitle': '{building} · {organization}',
  'shell.home.action.plan': 'Plan and flows workshop',
  'shell.home.action.signage': 'Signage workshop',
  'shell.home.action.deliverables': 'Write the file',

  'shell.outline.eyebrow': 'Module {number}',
  'shell.outline.available': 'What already exists',
  'shell.outline.available.none': 'Nothing yet.',
  'shell.outline.planned': 'Screens to build',
  'shell.outline.planned.state': 'not built',
  'shell.outline.open': 'Open',

  'deliverables.kioskapp.available.destinations': 'The directory the kiosk queries.',
  'deliverables.kioskapp.available.floorplans': 'The floor plans the kiosk displays.',
  'deliverables.kioskapp.planned.portrait': 'Kiosk, portrait format',
  'deliverables.kioskapp.planned.landscape': 'Kiosk, landscape format',
  'deliverables.kioskapp.planned.phone': 'Phone app',
  'deliverables.kioskapp.planned.fleet': 'Kiosk fleet management',
  'deliverables.kioskapp.note': 'The kiosk package compiles and verifies (engine-package), and the kiosk runtime plays it. The studio has no screen yet to preview it or manage the fleet.',

  'deliverables.deliverables.available.proofs': 'Face proofs, to approve before manufacturing.',
  'deliverables.deliverables.available.messages': 'Message schedule, as spreadsheet and document.',
  'deliverables.deliverables.available.checks': 'Site checks report, exportable.',
  'deliverables.deliverables.planned.client': 'Client file',
  'deliverables.deliverables.planned.manufacturer': 'Manufacturer file',
  'deliverables.deliverables.planned.report': 'Client report',
  'deliverables.deliverables.planned.compose': 'Compose a file',
  'deliverables.deliverables.planned.pieces': 'Attachments',
  'deliverables.deliverables.note': 'No engine assembles the pieces into a file yet. Each remains exportable from its module.',
} as const;
