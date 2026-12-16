import { MAX_EMAIL_LENGTH } from './sign-in-input.js';

/**
 * AUTH.7 — l'adresse d'une invitation, bornée et mise sous la forme que la
 * base exige (0107 : minuscules, sans espace autour). La base la vérifie
 * elle-même ; ce contrôle évite seulement d'envoyer ce qui ne peut pas passer.
 */
export type InviteRefusal = 'email_required' | 'email_invalid';

export function inviteEmailInput(
  email: string,
): { readonly ok: true; readonly value: string } | { readonly ok: false; readonly refusal: InviteRefusal } {
  const address = email.trim().toLowerCase();
  if (address === '') return { ok: false, refusal: 'email_required' };
  if (address.length > MAX_EMAIL_LENGTH || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
    return { ok: false, refusal: 'email_invalid' };
  }
  return { ok: true, value: address };
}

/**
 * AUTH.7 — le mot de passe choisi à l'acceptation d'une invitation ou après
 * une réinitialisation.
 *
 * Contrôle de commodité, non de protection : la longueur minimale et la
 * robustesse sont tenues par le service d'authentification, en
 * configuration, et la fonction serveur valide le corps qu'elle reçoit. Ici,
 * seulement ce qu'il serait absurde d'envoyer : rien, deux saisies qui
 * diffèrent, ou plus que ce que le service sait conserver.
 */

/**
 * Le service condense le mot de passe par bcrypt, qui n'en lit que les
 * 72 premiers octets, et refuse au-delà. Contrainte de l'algorithme, non
 * valeur réglementaire.
 */
export const MAX_NEW_PASSWORD_BYTES = 72;

export type NewPasswordRefusal = 'required' | 'mismatch' | 'too_long';

export type NewPasswordCheck =
  | { readonly ok: true; readonly value: string }
  | { readonly ok: false; readonly refusal: NewPasswordRefusal };

export function newPasswordInput(password: string, confirmation: string): NewPasswordCheck {
  if (password.length === 0) return { ok: false, refusal: 'required' };
  if (new TextEncoder().encode(password).length > MAX_NEW_PASSWORD_BYTES) return { ok: false, refusal: 'too_long' };
  if (password !== confirmation) return { ok: false, refusal: 'mismatch' };
  return { ok: true, value: password };
}
