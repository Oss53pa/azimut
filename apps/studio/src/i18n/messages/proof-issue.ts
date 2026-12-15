/**
 * T-2.14, lot 3 — l'émission d'épreuve demandée au service (0092, D9.1).
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const PROOF_ISSUE_FR = {
  'proofs.col.action': 'Épreuve',
  'proofs.issue.action': 'Émettre l’épreuve',
  'proofs.issue.queued': 'Émission demandée au service de compilation : en file d’attente.',
  'proofs.issue.running': 'Le service compose les faces et contrôle la version.',
  'proofs.issue.waiting': 'Le service n’a pas encore traité la demande. Elle reste en file ; la version restera brouillon jusqu’à son passage.',
  'proofs.issue.failed': 'Le service a refusé ou n’a pas pu émettre l’épreuve. Une anomalie bloquante sur une face suffit à la refuser : corrigez-la dans les contrôles, puis relancez.',
  'proofs.issue.unavailable': 'La demande n’a pas pu être transmise au service. Vérifiez la connexion, puis relancez.',
  'proofs.issue.issued': 'Épreuve émise : la version est en revue, son empreinte est figée.',
  'proofs.issue.offline': 'L’émission d’épreuve demande une session ouverte sur la base.',
  'proofs.panel.newversion': 'Nouvelle version',
  'proofs.panel.newversion.note': 'Un brouillon par support ; la base attribue le numéro.',
  'proofs.version.support': 'Support',
  'proofs.version.support.placeholder': 'Choisir un support',
  'proofs.version.support.hint': 'Seuls les supports sans brouillon ni version en revue sont proposés.',
  'proofs.version.open': 'Ouvrir un brouillon',
  'proofs.version.opened': 'Brouillon ouvert : il peut partir en épreuve.',
} as const;

export const PROOF_ISSUE_EN: Readonly<Record<keyof typeof PROOF_ISSUE_FR, string>> = {
  'proofs.col.action': 'Proof',
  'proofs.issue.action': 'Issue proof',
  'proofs.issue.queued': 'Proof requested from the compiler service: queued.',
  'proofs.issue.running': 'The service is composing the faces and checking the version.',
  'proofs.issue.waiting': 'The service has not processed the request yet. It stays queued; the version stays draft until it runs.',
  'proofs.issue.failed': 'The service refused or could not issue the proof. One blocking anomaly on a face is enough to refuse it: fix it in the checks, then try again.',
  'proofs.issue.unavailable': 'The request could not reach the service. Check the connection, then try again.',
  'proofs.issue.issued': 'Proof issued: the version is in review and its fingerprint is frozen.',
  'proofs.issue.offline': 'Issuing a proof needs an open database session.',
  'proofs.panel.newversion': 'New version',
  'proofs.panel.newversion.note': 'One draft per support; the database assigns the number.',
  'proofs.version.support': 'Support',
  'proofs.version.support.placeholder': 'Choose a support',
  'proofs.version.support.hint': 'Only supports without a draft or a version in review are offered.',
  'proofs.version.open': 'Open a draft',
  'proofs.version.opened': 'Draft opened: it can go to proof.',
};
