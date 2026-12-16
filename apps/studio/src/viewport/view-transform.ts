/**
 * E3.1 — la transformation entre repère métier et repère de vue.
 *
 * « Une transformation unique, exportée par un module dédié, convertit dans
 * les deux sens. Aucun composant d'interface ne calcule sa propre conversion.
 * C'est la règle la plus facile à enfreindre et la plus coûteuse à corriger
 * plus tard. »
 *
 * D1.1 fixe les deux repères : le repère métier est en mètres, X vers l'est et
 * Y vers le nord ; le repère de vue est en pixels, origine en haut à gauche et
 * axe vertical vers le bas. L'inversion de l'axe vertical se fait ici, au
 * dernier moment, et nulle part ailleurs.
 */
import type { Point, ViewState, ViewportSize } from '@azimut/core-model';
import {
  MAX_SCALE_PX_PER_M,
  MIN_SCALE_PX_PER_M,
  applyZoomStep,
  clampScale,
  lengthToMetres,
  lengthToView,
  pixelToMeter,
  projectToView,
} from '@azimut/core-model';

/*
 * Ce module n'a plus de calcul propre : il prête au studio la transformation
 * unique de `core-model` (E3.1), sous les noms du repère de vue (`x_px`,
 * `y_px`), et y ajoute les opérations de navigation, toutes exprimées par
 * cette transformation. Les deux modules qui coexistaient divergeaient sur la
 * rotation, l'arrondi et les échelles non finies ; il n'en reste qu'un.
 */

/** E3.2 — l'état de vue, celui du modèle. */
export type { ViewState };

/** Un point du repère de vue, en pixels. */
export type ViewPoint = { readonly x_px: number; readonly y_px: number };

/** La fenêtre d'affichage, en pixels. */
export type Viewport = ViewportSize;

/** E3.3 — les bornes d'échelle, celles du modèle. */
export const SCALE_MIN_PX_PER_M = MIN_SCALE_PX_PER_M;
export const SCALE_MAX_PX_PER_M = MAX_SCALE_PX_PER_M;

/** La marge laissée autour du contenu quand la vue s'ajuste, en pixels. */
export const FIT_MARGIN_PX = 24;

export { clampScale, lengthToMetres, lengthToView };

/** Du repère métier vers le repère de vue. L'axe vertical s'inverse là-bas. */
export function toView(point: Point, view: ViewState, viewport: Viewport): ViewPoint {
  const p = projectToView(point, view, viewport);
  return { x_px: p.x, y_px: p.y };
}

/** Du repère de vue vers le repère métier. */
export function toMetres(point: ViewPoint, view: ViewState, viewport: Viewport): Point {
  return pixelToMeter({ x: point.x_px, y: point.y_px }, view, viewport);
}

/** L'emprise métier de la fenêtre : la boîte qui contient ses quatre coins. */
export function visibleBounds(
  view: ViewState,
  viewport: Viewport,
): { readonly min: Point; readonly max: Point } {
  const corners = [
    toMetres({ x_px: 0, y_px: 0 }, view, viewport),
    toMetres({ x_px: viewport.width_px, y_px: 0 }, view, viewport),
    toMetres({ x_px: 0, y_px: viewport.height_px }, view, viewport),
    toMetres({ x_px: viewport.width_px, y_px: viewport.height_px }, view, viewport),
  ];
  const xs = corners.map(c => c.x_m);
  const ys = corners.map(c => c.y_m);
  return {
    min: { x_m: Math.min(...xs), y_m: Math.min(...ys) },
    max: { x_m: Math.max(...xs), y_m: Math.max(...ys) },
  };
}

/**
 * La vue qui montre tout le contenu.
 *
 * Un contenu vide ou réduit à un point ne donne aucune étendue : l'échelle
 * retombe alors sur la borne haute plutôt que de diverger, et le centre sur le
 * point lui-même. Diviser par une étendue nulle produirait une vue infinie,
 * c'est-à-dire un écran blanc que rien n'explique.
 */
export function fitToContent(
  points: readonly Point[],
  viewport: Viewport,
  margin_px: number = FIT_MARGIN_PX,
): ViewState {
  if (points.length === 0) {
    return { centerX_m: 0, centerY_m: 0, scale_px_per_m: 1, rotationDeg: 0 };
  }

  const xs = points.map(p => p.x_m);
  const ys = points.map(p => p.y_m);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const width_m = maxX - minX;
  const height_m = maxY - minY;
  const usableWidth = Math.max(1, viewport.width_px - 2 * margin_px);
  const usableHeight = Math.max(1, viewport.height_px - 2 * margin_px);

  const scale = width_m <= 0 && height_m <= 0
    ? SCALE_MAX_PX_PER_M
    : Math.min(
      width_m > 0 ? usableWidth / width_m : SCALE_MAX_PX_PER_M,
      height_m > 0 ? usableHeight / height_m : SCALE_MAX_PX_PER_M,
    );

  return {
    centerX_m: (minX + maxX) / 2,
    centerY_m: (minY + maxY) / 2,
    scale_px_per_m: clampScale(scale),
    rotationDeg: 0,
  };
}

/**
 * E3.3 — un cran de zoom autour d'un point de la vue, qui reste sous le
 * pointeur. Le facteur par cran est la constante nommée du modèle
 * (`ZOOM_STEP_FACTOR`) ; l'échelle reste dans ses bornes, et un zoom qui les
 * dépasserait laisse la vue telle quelle au lieu de la déformer.
 */
export function zoomAround(view: ViewState, viewport: Viewport, pivot: ViewPoint, steps: number): ViewState {
  const scale = applyZoomStep(view.scale_px_per_m, steps);
  if (scale === view.scale_px_per_m) return view;
  const anchored = toMetres(pivot, view, viewport);
  const next = { ...view, scale_px_per_m: scale };
  const drifted = toMetres(pivot, next, viewport);
  return {
    ...next,
    centerX_m: next.centerX_m + (anchored.x_m - drifted.x_m),
    centerY_m: next.centerY_m + (anchored.y_m - drifted.y_m),
  };
}

/**
 * E3.3 — un déplacement de vue, en pixels. Il ne touche aucune donnée. Le
 * contenu suit le geste : le nouveau centre est le point qui se trouvait à
 * l'opposé du déplacement, lu par la transformation, rotation comprise.
 */
export function panBy(view: ViewState, dx_px: number, dy_px: number): ViewState {
  const centre = toMetres(
    { x_px: -dx_px, y_px: -dy_px },
    view,
    { width_px: 0, height_px: 0 },
  );
  return { ...view, centerX_m: centre.x_m, centerY_m: centre.y_m };
}

/**
 * La matrice SVG qui porte un repère local (pixels d'une image, par exemple)
 * jusqu'au repère de vue, à partir de la fonction qui place ce repère dans le
 * repère métier. Elle passe par `toView` : la conversion reste celle de ce
 * module (E3.1), et la matrice n'en est que la forme affine.
 */
export function affineToView(
  local: (p: { readonly x: number; readonly y: number }) => Point,
  view: ViewState,
  viewport: Viewport,
): string {
  const o = toView(local({ x: 0, y: 0 }), view, viewport);
  const ex = toView(local({ x: 1, y: 0 }), view, viewport);
  const ey = toView(local({ x: 0, y: 1 }), view, viewport);
  const terms = [ex.x_px - o.x_px, ex.y_px - o.y_px, ey.x_px - o.x_px, ey.y_px - o.y_px, o.x_px, o.y_px];
  return `matrix(${terms.map(n => Number(n.toFixed(6))).join(',')})`;
}
