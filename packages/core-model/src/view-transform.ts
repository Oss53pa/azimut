/**
 * E3.1 — Two coordinate systems, one transformation.
 *
 * Business coordinate system (meter-space):
 *   origin: arbitrary, X east, Y north (D1.1).
 *
 * View coordinate system (pixel-space):
 *   origin: top-left of viewport, X right, Y down.
 *
 * A single module exports the conversion in both directions.
 * **No UI component computes its own conversion.**
 */

import type { Point } from './geometry.js';
import { normalizeAzimuth } from './angle.js';
import { roundSvg, roundHalfAwayFromZero } from './round.js';

// ---------------------------------------------------------------------------
// E3.2 — View state
// ---------------------------------------------------------------------------

/** Immutable view state. Never stored in business data. */
export type ViewState = {
  /** Center of the viewport in meters. */
  readonly centerX_m: number;
  readonly centerY_m: number;
  /** Zoom level: how many pixels represent one meter. */
  readonly scale_px_per_m: number;
  /** Rotation for oriented-plan preview only. Compass convention (D1.3). */
  readonly rotationDeg: number;
};

// ---------------------------------------------------------------------------
// E3.3 — Scale bounds
// ---------------------------------------------------------------------------

/** Minimum scale (fully zoomed out). */
export const MIN_SCALE_PX_PER_M = 0.05;
/** Maximum scale (fully zoomed in). */
export const MAX_SCALE_PX_PER_M = 500;
/** Zoom factor per discrete step (wheel tick, shortcut press). */
export const ZOOM_STEP_FACTOR = 1.15;

// ---------------------------------------------------------------------------
// E4.2 — Quantization step for editing operations
// ---------------------------------------------------------------------------

/**
 * Position quantization step: 1 mm.
 * Applied at operation validation, never during a gesture, never at render.
 */
export const POSITION_STEP_M = 0.001;

/**
 * Angle quantization step: 0.01 degree.
 * Applied at operation validation with normalizeAzimuth.
 */
export const ANGLE_STEP_DEG = 0.01;

// ---------------------------------------------------------------------------
// Viewport dimensions (provided by the hosting component)
// ---------------------------------------------------------------------------

export type ViewportSize = {
  readonly width_px: number;
  readonly height_px: number;
};

// ---------------------------------------------------------------------------
// Core transformation functions
// ---------------------------------------------------------------------------

/**
 * D6.2 — la rotation d'affichage est positive dans le sens horaire de
 * l'écran. Le repère métier ayant son axe vertical vers le haut, un sens
 * horaire à l'écran est un angle mathématique négatif : c'est la conversion
 * locale que D1.3 demande, faite ici et nulle part ailleurs.
 */
function screenRotation(rotationDeg: number): { readonly cos: number; readonly sin: number } {
  if (rotationDeg === 0) return { cos: 1, sin: 0 };
  const rad = (-rotationDeg * Math.PI) / 180;
  return { cos: Math.cos(rad), sin: Math.sin(rad) };
}

/**
 * La conversion du repère métier vers le repère de vue, sans arrondi (D1.4 :
 * aucun calcul intermédiaire n'est arrondi).
 *
 *   px_x = R(p − centre).x × échelle + largeur / 2
 *   px_y = −R(p − centre).y × échelle + hauteur / 2
 *
 * L'axe vertical s'inverse ici. La rotation, quand elle existe (aperçu d'un
 * plan orienté, E3.2), se fait autour du centre de la vue : le point
 * `centerX_m, centerY_m` reste au milieu de la fenêtre quel que soit l'angle.
 */
export function projectToView(
  point: Point,
  view: ViewState,
  viewport: ViewportSize,
): { readonly x: number; readonly y: number } {
  const dx = point.x_m - view.centerX_m;
  const dy = point.y_m - view.centerY_m;
  const { cos, sin } = screenRotation(view.rotationDeg);
  const rx = dx * cos - dy * sin;
  const ry = dx * sin + dy * cos;
  return {
    x: rx * view.scale_px_per_m + viewport.width_px / 2,
    y: -ry * view.scale_px_per_m + viewport.height_px / 2,
  };
}

/**
 * La même conversion, arrondie pour l'écriture dans un SVG (D1.4).
 */
export function meterToPixel(
  point: Point,
  view: ViewState,
  viewport: ViewportSize,
): { readonly x: number; readonly y: number } {
  const p = projectToView(point, view, viewport);
  return { x: roundSvg(p.x), y: roundSvg(p.y) };
}

/**
 * Du repère de vue vers le repère métier. Inverse exacte de `projectToView`.
 */
export function pixelToMeter(
  px: { readonly x: number; readonly y: number },
  view: ViewState,
  viewport: ViewportSize,
): Point {
  const rx = (px.x - viewport.width_px / 2) / view.scale_px_per_m;
  const ry = -(px.y - viewport.height_px / 2) / view.scale_px_per_m;
  const { cos, sin } = screenRotation(view.rotationDeg);
  // L'inverse d'une rotation est sa transposée.
  return {
    x_m: rx * cos + ry * sin + view.centerX_m,
    y_m: -rx * sin + ry * cos + view.centerY_m,
  };
}

/** Une longueur du repère métier, exprimée en pixels de vue. */
export function lengthToView(length_m: number, view: Pick<ViewState, 'scale_px_per_m'>): number {
  return length_m * view.scale_px_per_m;
}

/** Une longueur de vue, exprimée en mètres. */
export function lengthToMetres(length_px: number, view: Pick<ViewState, 'scale_px_per_m'>): number {
  return length_px / view.scale_px_per_m;
}

// ---------------------------------------------------------------------------
// Scale helpers
// ---------------------------------------------------------------------------

/**
 * Clamp a scale value to the allowed range (E3.3).
 * Returns the clamped value — never throws.
 */
export function clampScale(scale: number): number {
  // Une échelle non finie ou nulle n'a pas de sens : elle retombe sur la
  // borne basse au lieu de propager NaN dans toute la vue.
  if (!Number.isFinite(scale) || scale <= 0) return MIN_SCALE_PX_PER_M;
  if (scale < MIN_SCALE_PX_PER_M) return MIN_SCALE_PX_PER_M;
  if (scale > MAX_SCALE_PX_PER_M) return MAX_SCALE_PX_PER_M;
  return scale;
}

/**
 * Apply a discrete zoom step (positive = zoom in, negative = zoom out).
 * The result is clamped to [MIN_SCALE, MAX_SCALE].
 */
export function applyZoomStep(
  currentScale: number,
  steps: number,
): number {
  return clampScale(currentScale * ZOOM_STEP_FACTOR ** steps);
}

// ---------------------------------------------------------------------------
// Quantization helpers (E4)
// ---------------------------------------------------------------------------

/**
 * Quantifie une valeur en mètres au millimètre (E4.2).
 * Appelée à la validation d'une opération, jamais pendant un geste.
 *
 * L'arrondi passe par la primitive unique de D1.4, et non par `Math.round`,
 * pour deux raisons qui se sont vues à l'essai. `Math.round` arrondit au
 * supérieur, donc `-0.5` vers `-0` là où « au plus loin de zéro » donne `-1` :
 * deux règles d'arrondi dans le même produit, ce que D1.4 interdit
 * nommément. Et il rend `-0` pour toute valeur négative proche de zéro, que
 * D1.4 interdit en sortie — un sommet posé au pointeur à un micron sous
 * l'origine et le même saisi au clavier donnaient alors deux valeurs
 * différentes, contre le critère 3 de M3 (partie M).
 */
export function quantizePosition(value_m: number): number {
  const steps = roundHalfAwayFromZero(value_m / POSITION_STEP_M);
  const quantized = steps * POSITION_STEP_M;
  return quantized === 0 ? 0 : quantized;
}

/**
 * Quantize a point to millimeter precision.
 */
export function quantizePoint(p: Point): Point {
  return {
    x_m: quantizePosition(p.x_m),
    y_m: quantizePosition(p.y_m),
  };
}

/**
 * Quantize and normalize an angle to 0.01° precision in [0, 360) (E4.3).
 */
export function quantizeAngle(deg: number): number {
  const rounded = Math.round(deg / ANGLE_STEP_DEG) * ANGLE_STEP_DEG;
  return normalizeAzimuth(rounded);
}

// ---------------------------------------------------------------------------
// SVG transform string
// ---------------------------------------------------------------------------

/**
 * Produce the SVG `transform` attribute for the view layer.
 * Applied to a single `<g>` that wraps all scene content.
 */
export function viewTransformSvg(
  view: ViewState,
  viewport: ViewportSize,
): string {
  const tx = roundSvg(viewport.width_px / 2 - view.centerX_m * view.scale_px_per_m);
  const ty = roundSvg(viewport.height_px / 2 + view.centerY_m * view.scale_px_per_m);
  const s = roundSvg(view.scale_px_per_m);
  const parts: string[] = [
    `translate(${tx},${ty})`,
    `scale(${s},${-s})`,
  ];
  if (view.rotationDeg !== 0) {
    // Autour du centre de vue, comme `projectToView` : l'angle SVG est
    // horaire à l'écran mais s'applique ici avant le retournement vertical,
    // d'où le signe opposé à celui de D6.2.
    const cx = roundSvg(view.centerX_m);
    const cy = roundSvg(view.centerY_m);
    parts.push(`rotate(${roundSvg(-view.rotationDeg)},${cx},${cy})`);
  }
  return parts.join(' ');
}
