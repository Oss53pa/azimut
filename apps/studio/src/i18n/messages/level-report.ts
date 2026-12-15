/**
 * T-1.2c — report de niveau, dans l'atelier des empreintes.
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const LEVEL_REPORT_FR = {
  'report.panel': 'Report de niveau',
  'report.note': 'Recopie les circulations et les noyaux verticaux de ce niveau, avec leur code et leur volume. Le graphe se trace à part.',
  'report.target': 'Niveau d’arrivée',
  'report.choose': 'Choisir un niveau',
  'report.run': 'Reporter vers ce niveau',
  'report.done': 'Circulations et noyaux reportés. Ctrl+Z annule le report.',
  'report.single': 'Ce site n’a qu’un niveau : il n’y a rien vers quoi reporter.',
} as const;

export const LEVEL_REPORT_EN: Readonly<Record<keyof typeof LEVEL_REPORT_FR, string>> = {
  'report.panel': 'Copy to another level',
  'report.note': 'Copies this level’s circulations and vertical cores, with their code and volume. The graph is drawn separately.',
  'report.target': 'Target level',
  'report.choose': 'Choose a level',
  'report.run': 'Copy to this level',
  'report.done': 'Circulations and cores copied. Ctrl+Z undoes the copy.',
  'report.single': 'This site has a single level: there is nowhere to copy to.',
};
