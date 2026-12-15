/**
 * D12.1 — reprise d'une session locale après incident (E5.4).
 *
 * Fragment à part : `data-source.ts` approche des 400 lignes que A2.4 fixe
 * pour un fichier, et la reprise n'est pas un sujet d'accès au dépôt.
 */
export const SESSION_FR = {
  'shell.session.resume.title': 'Reprendre le travail en cours',
  'shell.session.resume.body': 'Un travail non synchronisé est enregistré sur ce poste pour ce site. Il vient d’une session interrompue, ou d’un autre onglet.',
  'shell.session.resume.count': '{rows} éléments enregistrés localement, dont {queued} en attente d’envoi.',
  'shell.session.resume.warning': 'Les deux états ne sont pas fusionnés. Vous choisissez lequel garder.',
  'shell.session.resume.accept': 'Reprendre le travail local',
  'shell.session.resume.discard': 'Repartir de l’état enregistré',
  'shell.session.load.failed': 'Le site enregistré n’a pas pu être lu. L’atelier ne montre que ce qui vient de ce poste : ce qui est absent de l’écran peut exister en base.',
} as const;

export const SESSION_EN: Readonly<Record<keyof typeof SESSION_FR, string>> = {
  'shell.session.resume.title': 'Resume work in progress',
  'shell.session.resume.body': 'Unsynchronised work for this site is saved on this workstation. It comes from an interrupted session, or from another tab.',
  'shell.session.resume.count': '{rows} items saved locally, {queued} of them waiting to be sent.',
  'shell.session.resume.warning': 'The two states are not merged. You choose which one to keep.',
  'shell.session.resume.accept': 'Resume local work',
  'shell.session.resume.discard': 'Start from the stored state',
  'shell.session.load.failed': 'The stored site could not be read. The workshop shows only what comes from this workstation: what is missing from the screen may exist in the repository.',
};
