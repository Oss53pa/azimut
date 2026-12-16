/**
 * D12.1 — Chrome de l'application : navigation, barre d'en-tête, libellés de sévérité.
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const CHROME_FR = {
  // Navigation chrome
  'shell.nav.aria.main': 'Navigation principale',
  'shell.nav.section.general': 'Général',
  'shell.nav.section.data': 'Données',
  'shell.nav.section.renders': 'Rendus',
  'shell.nav.section.quality': 'Qualité',
  'shell.nav.item.editor': 'Tracé',
  'shell.nav.item.graph': 'Graphe',
  'shell.nav.item.destinations': 'Occupants',
  'shell.nav.item.supports': 'Supports',
  'shell.nav.item.templates': 'Gabarits',
  'shell.nav.item.floorplans': 'Plans de niveaux',
  'shell.nav.item.faces': 'Faces',
  'shell.nav.item.checks': 'Contrôles',
  'shell.nav.item.proofs': 'BAT',

  // Header bar
  'shell.header.product': 'Azimut',
  'shell.header.building.fallback': 'Site',
  'shell.header.publish.ready': 'Aucune anomalie bloquante ouverte.',
  'shell.narrow.title': 'Fenêtre trop étroite',
  'shell.narrow.intro': 'L’application de conception demande une fenêtre d’au moins {min} pixels de large. Agrandissez la fenêtre, ou ouvrez Azimut sur un poste de travail.',
  'shell.narrow.current': 'Largeur actuelle : {width} pixels, pour {min} demandés. Rien n’est perdu : le travail en cours reprend dès que la fenêtre est assez large.',
  'shell.header.publish.blocked': 'Publication refusée : {count} anomalie(s) bloquante(s) ouverte(s).',
  'shell.header.publish.unreadable': 'Publication refusée : le vocabulaire du site n’a pas pu être lu. Un registre illisible n’est pas un registre vide.',
  'shell.header.publish.loading': 'Publication en attente : le vocabulaire du site est en cours de lecture.',
  'shell.header.publish.unchecked': '{count} contrôle(s) n’ont pas pu être exercés, faute de paquet de règles.',
  'shell.header.action.openaudit': "Ouvrir l'audit",
  'shell.header.action.publish': 'Publier',

  // Severity labels (shared)
  'shell.severity.blocking': 'Bloquant',
  'shell.severity.warning': 'Avertissement',
  'shell.severity.info': 'Information',
} as const;

export const CHROME_EN: Readonly<Record<keyof typeof CHROME_FR, string>> = {
  'shell.nav.aria.main': 'Main navigation',
  'shell.nav.section.general': 'General',
  'shell.nav.section.data': 'Data',
  'shell.nav.section.renders': 'Renders',
  'shell.nav.section.quality': 'Quality',
  'shell.nav.item.editor': 'Drawing',
  'shell.nav.item.graph': 'Graph',
  'shell.nav.item.destinations': 'Occupants',
  'shell.nav.item.supports': 'Supports',
  'shell.nav.item.templates': 'Templates',
  'shell.nav.item.floorplans': 'Floor plans',
  'shell.nav.item.faces': 'Faces',
  'shell.nav.item.checks': 'Checks',
  'shell.nav.item.proofs': 'Proofs',

  'shell.header.product': 'Azimut',
  'shell.header.building.fallback': 'Site',
  'shell.header.publish.ready': 'No open blocking anomaly.',
  'shell.narrow.title': 'Window too narrow',
  'shell.narrow.intro': 'The design application needs a window at least {min} pixels wide. Widen the window, or open Azimut on a workstation.',
  'shell.narrow.current': 'Current width: {width} pixels, for {min} required. Nothing is lost: work in progress resumes as soon as the window is wide enough.',
  'shell.header.publish.blocked': 'Publishing refused: {count} open blocking anomaly(ies).',
  'shell.header.publish.unreadable': 'Publishing refused: the site vocabulary could not be read. An unreadable registry is not an empty one.',
  'shell.header.publish.loading': 'Publishing on hold: the site vocabulary is still loading.',
  'shell.header.publish.unchecked': '{count} check(s) could not be run, for want of a rules pack.',
  'shell.header.action.openaudit': 'Open audit',
  'shell.header.action.publish': 'Publish',

  'shell.severity.blocking': 'Blocking',
  'shell.severity.warning': 'Warning',
  'shell.severity.info': 'Info',
};
