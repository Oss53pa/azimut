/**
 * T-1.13 — la reprise d'un carnet de supports existant.
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const CARNET_IMPORT_FR = {
  'conception.carnet.panel': 'Reprendre un carnet existant',
  'conception.carnet.note': 'Tableur CSV en UTF-8, colonnes de D4.1. Les lignes valides s’importent, les autres restent au rapport.',
  'conception.carnet.file': 'Fichier du carnet',
  'conception.carnet.decimal': 'Séparateur décimal',
  'conception.carnet.decimal.point': 'Point (12.5)',
  'conception.carnet.decimal.comma': 'Virgule (12,5)',
  'conception.carnet.summary': '{total} ligne(s) : {ready} prête(s), {pending} en attente, {rejected} rejetée(s).',
  'conception.carnet.col.row': 'Ligne',
  'conception.carnet.col.reference': 'Référence',
  'conception.carnet.col.status': 'État',
  'conception.carnet.col.detail': 'Détail',
  'conception.carnet.status.ready': 'prête',
  'conception.carnet.status.pending': 'en attente',
  'conception.carnet.status.rejected': 'rejetée',
  'conception.carnet.import': 'Importer les {count} ligne(s) prête(s)',
  'conception.carnet.done': 'Carnet importé : les lignes prêtes sont écrites.',
  'conception.carnet.readonly': 'Aucun dépôt n’est configuré : le rapport se lit, rien ne s’écrit.',
  'conception.carnet.kept': 'Contenu constaté et substrat restent au rapport ; ils ne sont pas enregistrés.',
} as const;

export const CARNET_IMPORT_EN: Readonly<Record<keyof typeof CARNET_IMPORT_FR, string>> = {
  'conception.carnet.panel': 'Take over an existing sign schedule',
  'conception.carnet.note': 'UTF-8 CSV spreadsheet, D4.1 columns. Valid rows are imported, the others stay in the report.',
  'conception.carnet.file': 'Schedule file',
  'conception.carnet.decimal': 'Decimal separator',
  'conception.carnet.decimal.point': 'Point (12.5)',
  'conception.carnet.decimal.comma': 'Comma (12,5)',
  'conception.carnet.summary': '{total} row(s): {ready} ready, {pending} pending, {rejected} rejected.',
  'conception.carnet.col.row': 'Row',
  'conception.carnet.col.reference': 'Reference',
  'conception.carnet.col.status': 'Status',
  'conception.carnet.col.detail': 'Detail',
  'conception.carnet.status.ready': 'ready',
  'conception.carnet.status.pending': 'pending',
  'conception.carnet.status.rejected': 'rejected',
  'conception.carnet.import': 'Import the {count} ready row(s)',
  'conception.carnet.done': 'Schedule imported: the ready rows are written.',
  'conception.carnet.readonly': 'No repository is configured: the report can be read, nothing is written.',
  'conception.carnet.kept': 'Observed content and substrate stay in the report; they are not stored.',
};
