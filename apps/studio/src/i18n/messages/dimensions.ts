/**
 * T-2.4 et E11 — la dérogation de format d'un support, dans l'écran des faces.
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const DIMENSIONS_FR = {
  'dims.title': 'Format du support',
  'dims.mode': 'Dimensions',
  'dims.mode.computed': 'Calculées (contenu, distance de lecture, langue la plus longue)',
  'dims.mode.overridden': 'Saisies (dérogation de format)',
  'dims.width': 'Largeur',
  'dims.height': 'Hauteur',
  'dims.hint': 'Une dérogation vaut pour toutes les faces du support. Si le format saisi n’est pas conforme, la compilation lève une anomalie bloquante.',
  'dims.save': 'Enregistrer le format',
  'dims.saved': 'Format du support enregistré.',
  'unit.millimetre': 'mm',
} as const;

export const DIMENSIONS_EN: Readonly<Record<keyof typeof DIMENSIONS_FR, string>> = {
  'dims.title': 'Support format',
  'dims.mode': 'Dimensions',
  'dims.mode.computed': 'Computed (content, reading distance, longest language)',
  'dims.mode.overridden': 'Entered (format override)',
  'dims.width': 'Width',
  'dims.height': 'Height',
  'dims.hint': 'An override applies to every face of the support. If the entered format does not comply, compilation raises a blocking anomaly.',
  'dims.save': 'Save format',
  'dims.saved': 'Support format saved.',
  'unit.millimetre': 'mm',
};
