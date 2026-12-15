/**
 * T-1.2c — division et fusion de cellules, dans l'atelier des empreintes.
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const CELL_OPERATIONS_FR = {
  'conception.cellop.panel': 'Diviser, fusionner, cloisonner',
  'conception.cellop.note': 'La pièce la plus grande garde l’empreinte d’origine ; à la fusion, vous choisissez l’empreinte dont les attributs restent. Une cloison se trace par son axe et son épaisseur.',
  'conception.cellop.choose': 'Choisir une empreinte',
  'conception.cellop.divide.title': 'Division',
  'conception.cellop.divide.footprint': 'Empreinte à diviser',
  'conception.cellop.divide.ax': 'Coupe, point 1 · X',
  'conception.cellop.divide.ay': 'Coupe, point 1 · Y',
  'conception.cellop.divide.bx': 'Coupe, point 2 · X',
  'conception.cellop.divide.by': 'Coupe, point 2 · Y',
  'conception.cellop.divide.code': 'Code de la pièce nouvelle',
  'conception.cellop.divide.run': 'Diviser',
  'conception.cellop.divide.done': 'Empreinte divisée. Ctrl+Z l’annule.',
  'conception.cellop.fuse.title': 'Fusion',
  'conception.cellop.fuse.keep': 'Empreinte conservée (ses attributs restent)',
  'conception.cellop.fuse.absorb': 'Empreinte absorbée (retirée avec son volume)',
  'conception.cellop.fuse.run': 'Fusionner',
  'conception.cellop.fuse.done': 'Empreintes fusionnées. Ctrl+Z l’annule.',
  'conception.cellop.none': 'Ce niveau n’a pas encore d’empreinte à code : tracez-en une pour la diviser ou la fusionner.',
  'conception.cellop.partition.title': 'Cloison',
  'conception.cellop.partition.ax': 'Axe, début · X',
  'conception.cellop.partition.ay': 'Axe, début · Y',
  'conception.cellop.partition.bx': 'Axe, fin · X',
  'conception.cellop.partition.by': 'Axe, fin · Y',
  'conception.cellop.partition.thickness': 'Épaisseur',
  'conception.cellop.partition.run': 'Tracer la cloison',
  'conception.cellop.partition.done': 'Cloison tracée. Ctrl+Z l’annule.',
} as const;

export const CELL_OPERATIONS_EN: Readonly<Record<keyof typeof CELL_OPERATIONS_FR, string>> = {
  'conception.cellop.panel': 'Divide, merge, partition',
  'conception.cellop.note': 'The larger piece keeps the original footprint; when merging, you choose the footprint whose attributes remain. A partition is drawn from its axis and thickness.',
  'conception.cellop.choose': 'Choose a footprint',
  'conception.cellop.divide.title': 'Division',
  'conception.cellop.divide.footprint': 'Footprint to divide',
  'conception.cellop.divide.ax': 'Cut, point 1 · X',
  'conception.cellop.divide.ay': 'Cut, point 1 · Y',
  'conception.cellop.divide.bx': 'Cut, point 2 · X',
  'conception.cellop.divide.by': 'Cut, point 2 · Y',
  'conception.cellop.divide.code': 'Code of the new piece',
  'conception.cellop.divide.run': 'Divide',
  'conception.cellop.divide.done': 'Footprint divided. Ctrl+Z undoes it.',
  'conception.cellop.fuse.title': 'Merge',
  'conception.cellop.fuse.keep': 'Kept footprint (its attributes remain)',
  'conception.cellop.fuse.absorb': 'Absorbed footprint (removed with its volume)',
  'conception.cellop.fuse.run': 'Merge',
  'conception.cellop.fuse.done': 'Footprints merged. Ctrl+Z undoes it.',
  'conception.cellop.none': 'This level has no coded footprint yet: draw one to divide or merge it.',
  'conception.cellop.partition.title': 'Partition',
  'conception.cellop.partition.ax': 'Axis, start · X',
  'conception.cellop.partition.ay': 'Axis, start · Y',
  'conception.cellop.partition.bx': 'Axis, end · X',
  'conception.cellop.partition.by': 'Axis, end · Y',
  'conception.cellop.partition.thickness': 'Thickness',
  'conception.cellop.partition.run': 'Draw partition',
  'conception.cellop.partition.done': 'Partition drawn. Ctrl+Z undoes it.',
};
