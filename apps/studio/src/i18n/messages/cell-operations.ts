/**
 * T-1.2c — division et fusion de cellules, dans l'atelier des empreintes.
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const CELL_OPERATIONS_FR = {
  'cellop.panel': 'Diviser, fusionner, cloisonner',
  'cellop.note': 'La pièce la plus grande garde l’empreinte d’origine ; à la fusion, vous choisissez l’empreinte dont les attributs restent. Une cloison se trace par son axe et son épaisseur.',
  'cellop.choose': 'Choisir une empreinte',
  'cellop.divide.title': 'Division',
  'cellop.divide.footprint': 'Empreinte à diviser',
  'cellop.divide.ax': 'Coupe, point 1 · X',
  'cellop.divide.ay': 'Coupe, point 1 · Y',
  'cellop.divide.bx': 'Coupe, point 2 · X',
  'cellop.divide.by': 'Coupe, point 2 · Y',
  'cellop.divide.code': 'Code de la pièce nouvelle',
  'cellop.divide.run': 'Diviser',
  'cellop.divide.done': 'Empreinte divisée. Ctrl+Z l’annule.',
  'cellop.fuse.title': 'Fusion',
  'cellop.fuse.keep': 'Empreinte conservée (ses attributs restent)',
  'cellop.fuse.absorb': 'Empreinte absorbée (retirée avec son volume)',
  'cellop.fuse.run': 'Fusionner',
  'cellop.fuse.done': 'Empreintes fusionnées. Ctrl+Z l’annule.',
  'cellop.none': 'Ce niveau n’a pas encore d’empreinte à code : tracez-en une pour la diviser ou la fusionner.',
  'cellop.partition.title': 'Cloison',
  'cellop.partition.ax': 'Axe, début · X',
  'cellop.partition.ay': 'Axe, début · Y',
  'cellop.partition.bx': 'Axe, fin · X',
  'cellop.partition.by': 'Axe, fin · Y',
  'cellop.partition.thickness': 'Épaisseur',
  'cellop.partition.run': 'Tracer la cloison',
  'cellop.partition.done': 'Cloison tracée. Ctrl+Z l’annule.',
} as const;

export const CELL_OPERATIONS_EN: Readonly<Record<keyof typeof CELL_OPERATIONS_FR, string>> = {
  'cellop.panel': 'Divide, merge, partition',
  'cellop.note': 'The larger piece keeps the original footprint; when merging, you choose the footprint whose attributes remain. A partition is drawn from its axis and thickness.',
  'cellop.choose': 'Choose a footprint',
  'cellop.divide.title': 'Division',
  'cellop.divide.footprint': 'Footprint to divide',
  'cellop.divide.ax': 'Cut, point 1 · X',
  'cellop.divide.ay': 'Cut, point 1 · Y',
  'cellop.divide.bx': 'Cut, point 2 · X',
  'cellop.divide.by': 'Cut, point 2 · Y',
  'cellop.divide.code': 'Code of the new piece',
  'cellop.divide.run': 'Divide',
  'cellop.divide.done': 'Footprint divided. Ctrl+Z undoes it.',
  'cellop.fuse.title': 'Merge',
  'cellop.fuse.keep': 'Kept footprint (its attributes remain)',
  'cellop.fuse.absorb': 'Absorbed footprint (removed with its volume)',
  'cellop.fuse.run': 'Merge',
  'cellop.fuse.done': 'Footprints merged. Ctrl+Z undoes it.',
  'cellop.none': 'This level has no coded footprint yet: draw one to divide or merge it.',
  'cellop.partition.title': 'Partition',
  'cellop.partition.ax': 'Axis, start · X',
  'cellop.partition.ay': 'Axis, start · Y',
  'cellop.partition.bx': 'Axis, end · X',
  'cellop.partition.by': 'Axis, end · Y',
  'cellop.partition.thickness': 'Thickness',
  'cellop.partition.run': 'Draw partition',
  'cellop.partition.done': 'Partition drawn. Ctrl+Z undoes it.',
};
