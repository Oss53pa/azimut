/**
 * F5.2 — l'état de synchronisation dans la barre d'état de l'atelier.
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const SYNC_STATUS_FR = {
  'shell.sync.label': 'Synchronisation',
  'shell.sync.local': 'locale, aucune base configurée',
  'shell.sync.pending': '{count} geste(s) en attente d’envoi',
  'shell.sync.direct': 'sans suivi, aucune session ouverte',
  'shell.sync.unreachable': 'journal injoignable, les écritures des autres n’arrivent plus',
  'shell.sync.synced': 'à jour',
} as const;

export const SYNC_STATUS_EN: Readonly<Record<keyof typeof SYNC_STATUS_FR, string>> = {
  'shell.sync.label': 'Synchronisation',
  'shell.sync.local': 'local, no database configured',
  'shell.sync.pending': '{count} action(s) waiting to be sent',
  'shell.sync.direct': 'not followed, no session open',
  'shell.sync.unreachable': 'journal unreachable, others’ writes no longer arrive',
  'shell.sync.synced': 'up to date',
};
