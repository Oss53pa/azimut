/**
 * T-2.4 et E11 — la dérogation de format d'un support, dans l'écran des faces.
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const DIMENSIONS_FR = {
  'conception.dims.title': 'Format du support',
  'conception.dims.mode': 'Dimensions',
  'conception.dims.mode.computed': 'Calculées (contenu, distance de lecture, langue la plus longue)',
  'conception.dims.mode.overridden': 'Saisies (dérogation de format)',
  'conception.dims.width': 'Largeur',
  'conception.dims.height': 'Hauteur',
  'conception.dims.hint': 'Une dérogation vaut pour toutes les faces du support. Si le format saisi n’est pas conforme, la compilation lève une anomalie bloquante.',
  'conception.dims.save': 'Enregistrer le format',
  'conception.dims.saved': 'Format du support enregistré.',
  'conception.unit.millimetre': 'mm',
} as const;

export const DIMENSIONS_EN: Readonly<Record<keyof typeof DIMENSIONS_FR, string>> = {
  'conception.dims.title': 'Support format',
  'conception.dims.mode': 'Dimensions',
  'conception.dims.mode.computed': 'Computed (content, reading distance, longest language)',
  'conception.dims.mode.overridden': 'Entered (format override)',
  'conception.dims.width': 'Width',
  'conception.dims.height': 'Height',
  'conception.dims.hint': 'An override applies to every face of the support. If the entered format does not comply, compilation raises a blocking anomaly.',
  'conception.dims.save': 'Save format',
  'conception.dims.saved': 'Support format saved.',
  'conception.unit.millimetre': 'mm',
};
