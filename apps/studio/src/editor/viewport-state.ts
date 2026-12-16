/**
 * E3.2 — Viewport state management.
 *
 * View state is UI-only — it never enters the undo stack (E5.2),
 * never persists in the business model, and is memorized per level
 * and per user session.
 */

import type { ViewState, ViewportSize } from '@azimut/core-model';
import { clampScale } from '@azimut/core-model';
import { fitToContent, panBy, zoomAround } from '../viewport/view-transform.js';

// ---------------------------------------------------------------------------
// Actions — all view manipulations expressed as plain data
// ---------------------------------------------------------------------------

export type ViewAction =
  /** Replace the view wholesale, e.g. when framing another level. */
  | { readonly type: 'set'; readonly view: ViewState }
  | { readonly type: 'pan'; readonly dx_px: number; readonly dy_px: number }
  | { readonly type: 'zoom'; readonly steps: number; readonly pivot: { readonly x: number; readonly y: number }; readonly viewport: ViewportSize }
  | { readonly type: 'zoom_to_scale'; readonly scale: number }
  | { readonly type: 'center_on'; readonly x_m: number; readonly y_m: number }
  | { readonly type: 'set_rotation'; readonly deg: number }
  | { readonly type: 'fit'; readonly bounds: { readonly minX: number; readonly minY: number; readonly maxX: number; readonly maxY: number }; readonly viewport: ViewportSize; readonly padding_px: number };

// ---------------------------------------------------------------------------
// Reducer — pure, deterministic, no side effects
// ---------------------------------------------------------------------------

export function viewReducer(state: ViewState, action: ViewAction): ViewState {
  switch (action.type) {
    case 'set': {
      return {
        ...action.view,
        scale_px_per_m: clampScale(action.view.scale_px_per_m),
      };
    }

    case 'pan':
      return panBy(state, action.dx_px, action.dy_px);

    case 'zoom':
      // Le point sous le pointeur reste sous le pointeur (E3.3).
      return zoomAround(
        state, action.viewport, { x_px: action.pivot.x, y_px: action.pivot.y }, action.steps,
      );

    case 'zoom_to_scale': {
      return {
        ...state,
        scale_px_per_m: clampScale(action.scale),
      };
    }

    case 'center_on': {
      return {
        ...state,
        centerX_m: action.x_m,
        centerY_m: action.y_m,
      };
    }

    case 'set_rotation': {
      return {
        ...state,
        rotationDeg: action.deg,
      };
    }

    case 'fit': {
      const { bounds, viewport, padding_px } = action;
      if (bounds.maxX - bounds.minX <= 0 || bounds.maxY - bounds.minY <= 0) return state;
      const fitted = fitToContent(
        [{ x_m: bounds.minX, y_m: bounds.minY }, { x_m: bounds.maxX, y_m: bounds.maxY }],
        viewport,
        padding_px,
      );
      return { ...fitted, rotationDeg: state.rotationDeg };
    }
  }
}

// ---------------------------------------------------------------------------
// Default view — used when no saved view exists for a level
// ---------------------------------------------------------------------------

export const DEFAULT_VIEW: ViewState = {
  centerX_m: 0,
  centerY_m: 0,
  scale_px_per_m: 50,
  rotationDeg: 0,
};
