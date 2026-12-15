/**
 * B5 — la validation demandée au service (0085, M02.W11).
 *
 * Fragment du catalogue. La table française porte le jeu de clés ;
 * la table anglaise est typée contre elle, une traduction manquante
 * ne compile pas.
 */
export const SERVICE_VALIDATION_FR = {
  'conception.valid.service.queued': 'Validation demandée au service de compilation : en file d’attente.',
  'conception.valid.service.running': 'Le service de compilation valide le graphe.',
  'conception.valid.service.waiting': 'Le service n’a pas encore traité la demande. Elle reste en file ; la soumission du tableau des messages attendra son passage.',
  'conception.valid.service.failed': 'Le service n’a pas pu valider le graphe. Relancez la validation ; si l’échec persiste, signalez-le à l’administrateur.',
  'conception.valid.service.unavailable': 'La demande n’a pas pu être transmise au service. Vérifiez la connexion, puis relancez.',
} as const;

export const SERVICE_VALIDATION_EN: Readonly<Record<keyof typeof SERVICE_VALIDATION_FR, string>> = {
  'conception.valid.service.queued': 'Validation requested from the compiler service: queued.',
  'conception.valid.service.running': 'The compiler service is validating the graph.',
  'conception.valid.service.waiting': 'The service has not processed the request yet. It stays queued; submitting the message schedule waits for its run.',
  'conception.valid.service.failed': 'The service could not validate the graph. Run the validation again; if it keeps failing, tell your administrator.',
  'conception.valid.service.unavailable': 'The request could not reach the service. Check the connection, then run again.',
};
