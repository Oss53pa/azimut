/**
 * E3.3 — les commandes de zoom du canevas de l'éditeur : un cran avant ou
 * arrière autour du centre de la fenêtre, et l'ajustement au contenu. Elles
 * n'agissent que sur l'état de vue, jamais sur les données.
 */
import { useCallback, type Dispatch } from 'react';
import type { ViewportSize } from '@azimut/core-model';
import type { ViewAction } from './viewport-state.js';
import type { SceneObject } from './snap-integration.js';

/** La marge laissée autour du contenu par l'ajustement, en pixels. */
const FIT_PADDING_PX = 40;

export function useCanvasZoom(
  getViewport: () => ViewportSize,
  dispatchView: Dispatch<ViewAction>,
  sceneObjectsRef: { readonly current: readonly SceneObject[] },
): { readonly zoomIn: () => void; readonly zoomOut: () => void; readonly zoomFit: () => void } {
  const zoomIn = useCallback(() => {
    const vp = getViewport();
    dispatchView({
      type: 'zoom', steps: 1,
      pivot: { x: vp.width_px / 2, y: vp.height_px / 2 },
      viewport: vp,
    });
  }, [getViewport, dispatchView]);

  const zoomOut = useCallback(() => {
    const vp = getViewport();
    dispatchView({
      type: 'zoom', steps: -1,
      pivot: { x: vp.width_px / 2, y: vp.height_px / 2 },
      viewport: vp,
    });
  }, [getViewport, dispatchView]);

  const zoomFit = useCallback(() => {
    const vp = getViewport();
    const objs = sceneObjectsRef.current;
    if (objs.length === 0) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const obj of objs) {
      for (const v of obj.vertices) {
        if (v.x_m < minX) minX = v.x_m;
        if (v.y_m < minY) minY = v.y_m;
        if (v.x_m > maxX) maxX = v.x_m;
        if (v.y_m > maxY) maxY = v.y_m;
      }
    }
    if (minX === Infinity) return;
    dispatchView({
      type: 'fit',
      bounds: { minX, minY, maxX, maxY },
      viewport: vp,
      padding_px: FIT_PADDING_PX,
    });
  }, [getViewport, dispatchView, sceneObjectsRef]);

  return { zoomIn, zoomOut, zoomFit };
}
