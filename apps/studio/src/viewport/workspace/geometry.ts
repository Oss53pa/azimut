import type { Point } from '@azimut/core-model';
import { toMetres, toView } from '../view-transform.js';
import type { ViewState, Viewport } from '../view-transform.js';
import type { F6StateProps } from '../../components/ui/states.js';

/**
 * T-0.13, lot 3 — ce que les six composants de la zone de travail partagent.
 *
 * Aucun d'eux ne convertit lui-même entre repère métier et repère de vue
 * (F15, E3.1) : tout passe par `toView` et `toMetres`, ici comme ailleurs.
 */

/** Ce qu'un composant de la zone reçoit pour se placer : la vue et sa fenêtre. */
export type ViewFrame = {
  readonly view: ViewState;
  readonly viewport: Viewport;
};

/** Une étendue du repère métier, en mètres : le coin bas-gauche et le coin haut-droit. */
export type Bounds = { readonly min: Point; readonly max: Point };

/** Un rectangle du repère de vue, en pixels, origine en haut à gauche. */
export type ViewRect = { readonly x: number; readonly y: number; readonly width: number; readonly height: number };

/** L'étendue métier portée dans la vue. Le nord est en haut : le coin haut-gauche vient de `max.y_m`. */
export function boundsToView(bounds: Bounds, { view, viewport }: ViewFrame): ViewRect {
  const a = toView({ x_m: bounds.min.x_m, y_m: bounds.max.y_m }, view, viewport);
  const b = toView({ x_m: bounds.max.x_m, y_m: bounds.min.y_m }, view, viewport);
  return {
    x: Math.min(a.x_px, b.x_px),
    y: Math.min(a.y_px, b.y_px),
    width: Math.abs(b.x_px - a.x_px),
    height: Math.abs(b.y_px - a.y_px),
  };
}

/** L'étendue métier que la fenêtre montre. */
export function visibleBounds({ view, viewport }: ViewFrame): Bounds {
  const topLeft = toMetres({ x_px: 0, y_px: 0 }, view, viewport);
  const bottomRight = toMetres({ x_px: viewport.width_px, y_px: viewport.height_px }, view, viewport);
  return {
    min: { x_m: Math.min(topLeft.x_m, bottomRight.x_m), y_m: Math.min(topLeft.y_m, bottomRight.y_m) },
    max: { x_m: Math.max(topLeft.x_m, bottomRight.x_m), y_m: Math.max(topLeft.y_m, bottomRight.y_m) },
  };
}

/**
 * Le tracé d'un élément de la zone selon son état (F6.1), en traits plutôt
 * qu'en fonds : l'erreur prend la teinte bloquante, l'inactif s'éteint, le
 * chargement se dit par un trait discontinu, jamais par une teinte.
 */
export function strokeFor(rest: string, state: F6StateProps): string {
  if (state.error !== undefined) return 'var(--state-blocking)';
  if (state.disabled === true) return 'var(--text-muted)';
  return `var(--f6-line, ${rest})`;
}

/** L'inactif s'éteint comme les autres composants de F6 : la même opacité. */
export const DISABLED_OPACITY = 0.55;

/** Le motif discontinu du chargement, en pixels de vue. */
export const LOADING_DASH = '4 3';

/** Les huit poignées de transformation : quatre coins, quatre milieux de côté, nommées par leur orientation. */
export const HANDLE_IDS = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const;
export type HandleId = (typeof HANDLE_IDS)[number];
