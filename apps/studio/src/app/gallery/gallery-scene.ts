import type { Point } from '@azimut/core-model';
import { fitToContent } from '../../viewport/view-transform.js';
import type { ViewState, Viewport } from '../../viewport/view-transform.js';
import type { Bounds } from '../../viewport/workspace/index.js';

/**
 * T-0.13, lot 3 — le niveau fictif de la galerie : deux cellules, en mètres.
 * Aucune donnée réelle ; la vue est celle de la transformation unique.
 */
/** La fenêtre d'une cellule de la galerie : sa largeur utile, et une hauteur de plan. */
export const VIEWPORT: Viewport = { width_px: 264, height_px: 150 };
export const MINIMAP: Viewport = { width_px: 132, height_px: 84 };

export const UNIT_A: readonly Point[] = [{ x_m: 0, y_m: 0 }, { x_m: 12, y_m: 0 }, { x_m: 12, y_m: 8 }, { x_m: 0, y_m: 8 }];
export const UNIT_B: readonly Point[] = [{ x_m: 15, y_m: 2 }, { x_m: 22, y_m: 2 }, { x_m: 22, y_m: 10 }, { x_m: 15, y_m: 10 }];
export const OUTLINES = [UNIT_A, UNIT_B] as const;
export const SELECTED: Bounds = { min: { x_m: 0, y_m: 0 }, max: { x_m: 12, y_m: 8 } };

export const VIEW: ViewState = fitToContent(OUTLINES.flat(), VIEWPORT);
/** La vue principale que la minicarte résume : zoomée sur la première cellule. */
export const ZOOMED: ViewState = fitToContent(UNIT_A, VIEWPORT);

