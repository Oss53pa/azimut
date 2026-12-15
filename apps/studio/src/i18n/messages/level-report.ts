/**
 * T-1.2c — report de niveau, dans l'atelier des empreintes.
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const LEVEL_REPORT_FR = {
  'conception.report.panel': 'Report de niveau',
  'conception.report.note': 'Recopie les circulations et les noyaux verticaux de ce niveau, avec leur code et leur volume. Le graphe se trace à part.',
  'conception.report.target': 'Niveau d’arrivée',
  'conception.report.choose': 'Choisir un niveau',
  'conception.report.run': 'Reporter vers ce niveau',
  'conception.report.done': 'Circulations et noyaux reportés. Ctrl+Z annule le report.',
  'conception.report.single': 'Ce site n’a qu’un niveau : il n’y a rien vers quoi reporter.',
} as const;

export const LEVEL_REPORT_EN: Readonly<Record<keyof typeof LEVEL_REPORT_FR, string>> = {
  'conception.report.panel': 'Copy to another level',
  'conception.report.note': 'Copies this level’s circulations and vertical cores, with their code and volume. The graph is drawn separately.',
  'conception.report.target': 'Target level',
  'conception.report.choose': 'Choose a level',
  'conception.report.run': 'Copy to this level',
  'conception.report.done': 'Circulations and cores copied. Ctrl+Z undoes the copy.',
  'conception.report.single': 'This site has a single level: there is nowhere to copy to.',
};
