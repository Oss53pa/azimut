/**
 * D12.1 — Écrans de consultation du socle et de la signalétique.
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const VIEWS_FR = {
  // Supports
  'conception.supports.title': 'Carnet de supports',
  'conception.supports.col.key': 'Clé',
  'conception.supports.col.name': 'Nom',
  'conception.supports.col.faces': 'Faces',
  'conception.supports.col.defaultdims': 'Dimensions par défaut',

  // Templates
  'conception.templates.title': 'Gabarits de face',

  // Destinations
  'conception.destinations.title': 'Occupants',
  'conception.destinations.subtitle': "Points d'intérêt et occupants du site",
  'conception.destinations.col.level': 'Niveau',
  'conception.destinations.col.node': 'Nœud',
  'conception.destinations.col.status': 'Statut',
  'conception.destinations.col.priority': 'Priorité',
  'conception.status.occupied': 'Occupé',
  'conception.status.vacant': 'Vacant',
  'conception.status.reserved': 'Réservé',
  'conception.status.underfitout': 'En aménagement',

  // Faces
  'conception.faces.title': 'Rendus de faces',
  'conception.faces.subtitle': 'Aperçu SVG des faces résolues pour chaque gabarit.',
  'conception.faces.empty.notemplate': 'Aucun gabarit de face configuré.',
  'conception.faces.meta': 'Type : {type} · Face : {side} · blocs : {blocks}',
  'conception.faces.previewnode': 'Nœud : {label} ({kind})',
  'conception.faces.noprofile': 'Aucun profil de parcours disponible.',
  'conception.faces.nopreview': 'Aperçu indisponible pour ce gabarit.',

  // Proofs
  'conception.proofs.title': 'Bons à tirer',
  'conception.proofs.col.template': 'Gabarit',
  'conception.proofs.col.warnings': 'Avertissements',

  // Floor plans
  'conception.floorplans.title': 'Plans de niveaux',
  'conception.floorplans.viewport.aria': 'Plan du niveau {level}',
  'conception.floorplans.empty': 'Sélectionnez un niveau.',
  'conception.floorplans.selection': 'Sélection : {ids}',
} as const;

export const VIEWS_EN: Readonly<Record<keyof typeof VIEWS_FR, string>> = {

  'conception.supports.title': 'Support inventory',
  'conception.supports.col.key': 'Key',
  'conception.supports.col.name': 'Name',
  'conception.supports.col.faces': 'Faces',
  'conception.supports.col.defaultdims': 'Default dimensions',

  'conception.templates.title': 'Face templates',

  'conception.destinations.title': 'Occupants',
  'conception.destinations.subtitle': 'Points of interest and site occupants',
  'conception.destinations.col.level': 'Level',
  'conception.destinations.col.node': 'Node',
  'conception.destinations.col.status': 'Status',
  'conception.destinations.col.priority': 'Priority',
  'conception.status.occupied': 'Occupied',
  'conception.status.vacant': 'Vacant',
  'conception.status.reserved': 'Reserved',
  'conception.status.underfitout': 'Under fit-out',

  'conception.faces.title': 'Face renders',
  'conception.faces.subtitle': 'SVG preview of resolved faces for each template.',
  'conception.faces.empty.notemplate': 'No face template configured.',
  'conception.faces.meta': 'Type: {type} · Face: {side} · blocks: {blocks}',
  'conception.faces.previewnode': 'Node: {label} ({kind})',
  'conception.faces.noprofile': 'No travel profile available.',
  'conception.faces.nopreview': 'Preview unavailable for this template.',

  'conception.proofs.title': 'Proofs',
  'conception.proofs.col.template': 'Template',
  'conception.proofs.col.warnings': 'Warnings',

  'conception.floorplans.title': 'Floor plans',
  'conception.floorplans.viewport.aria': 'Plan of level {level}',
  'conception.floorplans.empty': 'Select a level.',
  'conception.floorplans.selection': 'Selection: {ids}',
};
