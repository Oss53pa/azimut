/**
 * AUTH.7 — ce que les pages publiques disent d'un échec : la robustesse
 * insuffisante se dit, les autres motifs se taisent derrière un message
 * générique.
 */
import type { UiMessageKey } from '../i18n/messages.js';
import type { AccountFailure } from './accounts-api.js';

/** Le message d'un échec de la fonction serveur, sans en dire plus qu'elle. */
export function acceptFailureKey(failure: AccountFailure): UiMessageKey {
  switch (failure) {
    case 'weak_password': return 'shell.password.weak';
    case 'rate_limited': return 'shell.members.failure.rate_limited';
    case 'invalid':
    case 'refused':
    case 'last_admin': return 'shell.invitation.failed';
    default: return 'shell.invitation.unavailable';
  }
}

/** Le message d'un refus du service : la robustesse se dit, le reste non. */
export function recoveryFailureKey(code: string | undefined): UiMessageKey {
  return code === 'weak_password' ? 'shell.password.weak' : 'shell.recovery.failed';
}
