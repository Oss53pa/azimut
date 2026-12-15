/**
 * S6.8, décision Q3 — l'annulation refusée parce que l'objet a changé
 * ailleurs.
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const UNDO_CONFLICT_FR = {
  'shell.undo.conflict.undo': 'Annulation refusée : l’objet {table} {id} a changé sur un autre poste depuis votre geste.',
  'shell.undo.conflict.redo': 'Rétablissement refusé : l’objet {table} {id} a changé sur un autre poste depuis l’annulation.',
  'shell.undo.conflict.row_missing': 'Il a été supprimé ailleurs.',
  'shell.undo.conflict.row_exists': 'Il existe de nouveau, recréé ailleurs.',
  'shell.undo.conflict.row_changed': 'Les deux versions, colonne par colonne :',
  'shell.undo.conflict.unlocated': 'La base a refusé l’écriture, mais le site relu ne dit pas quel objet a changé : une ligne liée a pu être écrite ailleurs.',
  'shell.undo.conflict.unlocated.title': 'Annulation ou rétablissement refusé : le site a changé sur un autre poste.',
  'shell.undo.conflict.column': 'Colonne',
  'shell.undo.conflict.current': 'Version actuelle',
  'shell.undo.conflict.wanted': 'Ce que votre geste écrirait',
  'shell.undo.conflict.hint': 'Rien n’a été écrit, et le geste reste dans la pile. L’écarter rend les gestes précédents à l’annulation.',
  'shell.undo.conflict.discard': 'Écarter ce geste',
  'shell.undo.conflict.dismiss': 'Fermer',
} as const;

export const UNDO_CONFLICT_EN: Readonly<Record<keyof typeof UNDO_CONFLICT_FR, string>> = {
  'shell.undo.conflict.undo': 'Undo refused: object {table} {id} changed on another workstation since your action.',
  'shell.undo.conflict.redo': 'Redo refused: object {table} {id} changed on another workstation since the undo.',
  'shell.undo.conflict.row_missing': 'It was deleted elsewhere.',
  'shell.undo.conflict.row_exists': 'It exists again, recreated elsewhere.',
  'shell.undo.conflict.row_changed': 'Both versions, column by column:',
  'shell.undo.conflict.unlocated': 'The database refused the write, but the reloaded site does not show which object changed: a linked row may have been written elsewhere.',
  'shell.undo.conflict.unlocated.title': 'Undo or redo refused: the site changed on another workstation.',
  'shell.undo.conflict.column': 'Column',
  'shell.undo.conflict.current': 'Current version',
  'shell.undo.conflict.wanted': 'What your action would write',
  'shell.undo.conflict.hint': 'Nothing was written, and the action stays in the stack. Discarding it makes the previous actions undoable.',
  'shell.undo.conflict.discard': 'Discard this action',
  'shell.undo.conflict.dismiss': 'Close',
};
