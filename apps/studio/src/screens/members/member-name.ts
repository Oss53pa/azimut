/** AUTH.7 — le nom d'un membre à l'écran : son nom affiché, ou le début de son identifiant. */
import type { Member } from '../../auth/accounts-api.js';
import type { Translate } from '../../i18n/i18n-context.js';

export function memberName(member: Member, t: Translate): string {
  return member.displayName ?? t('shell.members.unnamed', { id: member.userId.slice(0, 8) });
}
