/**
 * L'écran demandé alors qu'aucun site n'est ouvert.
 *
 * La barre latérale et la recherche restent actives sans site : un clic sur
 * un écran qui porte sur un site n'est pas ignoré, il est retenu. Le choix du
 * site le nomme, et l'ouverture d'un site y mène au lieu du socle.
 */
import type { ViewId } from '../views.js';

/** L'écran où l'ouverture d'un site mène quand rien n'a été demandé. */
export const DEFAULT_OPEN_VIEW: ViewId = 'foundation';

/**
 * Ce qui reste demandé après un clic sur `view`. Avec un site chargé, rien :
 * l'écran s'affiche. Les membres ne portent sur aucun site : ils s'affichent
 * toujours, et ne sont jamais retenus.
 */
export function requestedAfterNavigate(siteReady: boolean, view: ViewId): ViewId | null {
  return !siteReady && view !== 'members' ? view : null;
}

/** L'écran où mène l'ouverture d'un site : le demandé, sinon le socle. */
export function viewAfterOpen(requested: ViewId | null): ViewId {
  return requested ?? DEFAULT_OPEN_VIEW;
}
