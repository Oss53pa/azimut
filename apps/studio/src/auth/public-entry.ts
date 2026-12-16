/**
 * AUTH.7 — les deux entrées qui précèdent toute session : le lien
 * d'invitation et le lien de réinitialisation du mot de passe.
 *
 * Le jeton d'invitation voyage dans le fragment (`/invitation#<jeton>`) : le
 * fragment n'est envoyé à aucun serveur, ni en requête ni en en-tête
 * `Referer`, et ne paraît donc dans aucun journal d'accès. Le lien de
 * réinitialisation revient du service d'authentification avec la session
 * dans le fragment, comme le service la rend. L'un et l'autre sont effacés de
 * la barre d'adresse sitôt lus (`forgetFragment`), pour ne pas rester dans
 * l'historique d'un poste partagé.
 *
 * Module pur : il lit les chaînes qu'on lui donne, rien d'autre.
 */
import { INVITATION_TOKEN } from './accounts-api.js';

export const INVITATION_PATH = '/invitation';

export type PublicEntry =
  | { readonly kind: 'invitation'; readonly token: string }
  | { readonly kind: 'recovery'; readonly accessToken: string; readonly refreshToken: string }
  | { readonly kind: 'recovery-invalid' };

const JWT = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const REFRESH = /^[A-Za-z0-9_-]{1,512}$/;

/** L'entrée publique que porte l'adresse, ou `null` : l'application ordinaire. */
export function publicEntryOf(pathname: string, hash: string): PublicEntry | null {
  const fragment = hash.startsWith('#') ? hash.slice(1) : hash;
  if (pathname.replace(/\/+$/, '') === INVITATION_PATH) {
    // Un jeton mal formé ne sort pas d'ici : l'écran dit le lien sans valeur,
    // sans rien demander à la base.
    return { kind: 'invitation', token: INVITATION_TOKEN.test(fragment) ? fragment : '' };
  }
  if (fragment === '') return null;
  const params = new URLSearchParams(fragment);
  if (params.get('type') === 'recovery') {
    const accessToken = params.get('access_token') ?? '';
    const refreshToken = params.get('refresh_token') ?? '';
    return JWT.test(accessToken) && REFRESH.test(refreshToken)
      ? { kind: 'recovery', accessToken, refreshToken }
      : { kind: 'recovery-invalid' };
  }
  // Un lien expiré ou déjà employé revient avec une erreur et sans session.
  if (params.has('error_code') || params.has('error')) return { kind: 'recovery-invalid' };
  return null;
}

/** Le lien à transmettre à l'invité. */
export function invitationLink(origin: string, token: string): string {
  return `${origin}${INVITATION_PATH}#${token}`;
}

/** Efface le fragment de la barre d'adresse sans recharger ni empiler d'entrée. */
export function forgetFragment(): void {
  if (typeof history === 'undefined' || typeof location === 'undefined' || location.hash === '') return;
  history.replaceState(null, '', `${location.pathname}${location.search}`);
}
