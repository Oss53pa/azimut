/**
 * T-1.3 — le volume d'une empreinte : altitude de base, hauteur, matière.
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const VOLUME_FR = {
  'conception.volume.panel': 'Volumes',
  'conception.volume.note': 'Altitude de base et hauteur, en mètres. Les valeurs proposées viennent du niveau ; la matière se choisit.',
  'conception.volume.footprint': 'Empreinte',
  'conception.volume.footprint.choose': 'Choisir une empreinte',
  'conception.volume.base': 'Altitude de base',
  'conception.volume.height': 'Hauteur',
  'conception.volume.height.hint.next': 'Proposée : écart au niveau suivant du bâtiment.',
  'conception.volume.height.hint.top': 'Dernier niveau du bâtiment : aucune hauteur n’est proposée, saisissez-la.',
  'conception.volume.material': 'Matière',
  'conception.volume.material.choose': 'Choisir une matière',
  'conception.volume.save': 'Enregistrer le volume',
  'conception.volume.saved': 'Volume enregistré. Ctrl+Z l’annule.',
  'conception.volume.none': 'Aucun volume sur ce niveau. Choisissez une empreinte pour lui en donner un.',
  'conception.volume.no_footprint': 'Ce niveau n’a pas encore d’empreinte : tracez-en une, puis donnez-lui un volume.',
  'conception.volume.col.footprint': 'Empreinte',
  'conception.volume.col.base': 'Base (m)',
  'conception.volume.col.height': 'Hauteur (m)',
  'conception.volume.col.material': 'Matière',
  'conception.volume.col.render_order': 'Ordre de tracé',
  'conception.volume.render_order': 'Ordre de tracé',
  'conception.volume.render_order.hint': 'Vide : le tri par profondeur décide. Renseigné, il prime : les volumes ordonnés se tracent après les autres, du plus petit au plus grand.',
  'conception.volume.unnamed': '{kind} sans code, nº {rank}',
} as const;

export const VOLUME_EN: Readonly<Record<keyof typeof VOLUME_FR, string>> = {
  'conception.volume.panel': 'Volumes',
  'conception.volume.note': 'Base elevation and height, in metres. Suggested values come from the level; the material is chosen.',
  'conception.volume.footprint': 'Footprint',
  'conception.volume.footprint.choose': 'Choose a footprint',
  'conception.volume.base': 'Base elevation',
  'conception.volume.height': 'Height',
  'conception.volume.height.hint.next': 'Suggested: gap to the next level of the building.',
  'conception.volume.height.hint.top': 'Top level of the building: no height is suggested, enter it.',
  'conception.volume.material': 'Material',
  'conception.volume.material.choose': 'Choose a material',
  'conception.volume.save': 'Save volume',
  'conception.volume.saved': 'Volume saved. Ctrl+Z undoes it.',
  'conception.volume.none': 'No volume on this level. Choose a footprint to give it one.',
  'conception.volume.no_footprint': 'This level has no footprint yet: draw one, then give it a volume.',
  'conception.volume.col.footprint': 'Footprint',
  'conception.volume.col.base': 'Base (m)',
  'conception.volume.col.height': 'Height (m)',
  'conception.volume.col.material': 'Material',
  'conception.volume.col.render_order': 'Drawing order',
  'conception.volume.render_order': 'Drawing order',
  'conception.volume.render_order.hint': 'Empty: the depth sort decides. When set, it prevails: ordered volumes are drawn after the others, smallest first.',
  'conception.volume.unnamed': '{kind} without code, no. {rank}',
};
