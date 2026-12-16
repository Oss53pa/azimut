/**
 * T-0.13 — le geste d'une poignée de transformation, au pointeur.
 *
 * Pendant le geste, seul le cadre suit le pointeur : l'opération n'est
 * validée qu'au relâchement, en une seule commande (E5.2), et quantifiée à
 * ce moment-là (E4.2). Le déplacement se lit par la transformation unique
 * (E3.1), jamais par l'échelle de la vue.
 */
import { useCallback, useRef, useState, type PointerEvent, type RefObject } from 'react';
import type { Point } from '@azimut/core-model';
import { toMetres, type ViewState, type Viewport } from '../viewport/view-transform.js';
import type { HandleId } from '../viewport/workspace/index.js';
import type { Bounds } from './shape-geometry.js';
import { resizeBounds } from './resize.js';

type Grip = { readonly handle: HandleId; readonly from: Bounds; readonly start: Point; readonly pointerId: number };

export type HandleDrag = {
  /** Le cadre pendant le geste ; `null` hors geste. */
  readonly preview: Bounds | null;
  readonly grab: (handle: HandleId, event: PointerEvent<SVGRectElement>) => void;
  /** Rend `true` si l'événement appartenait au geste d'une poignée. */
  readonly move: (event: PointerEvent<SVGSVGElement>) => boolean;
  readonly up: (event: PointerEvent<SVGSVGElement>) => boolean;
};

export function useHandleDrag(options: {
  readonly svgRef: RefObject<SVGSVGElement | null>;
  readonly view: ViewState;
  readonly viewport: Viewport;
  readonly bounds: Bounds | null;
  readonly onResize: (handle: HandleId, dx_m: number, dy_m: number) => void;
}): HandleDrag {
  const { svgRef, view, viewport, bounds, onResize } = options;
  const grip = useRef<Grip | null>(null);
  const [preview, setPreview] = useState<Bounds | null>(null);

  const at = useCallback((event: { clientX: number; clientY: number }): Point | null => {
    const box = svgRef.current?.getBoundingClientRect();
    if (box === undefined) return null;
    return toMetres({ x_px: event.clientX - box.left, y_px: event.clientY - box.top }, view, viewport);
  }, [svgRef, view, viewport]);

  const grab = useCallback((handle: HandleId, event: PointerEvent<SVGRectElement>) => {
    if (bounds === null || event.button !== 0) return;
    const start = at(event);
    if (start === null) return;
    // L'appui ne doit pas démarrer aussi le geste de l'outil sous la poignée.
    event.stopPropagation();
    event.preventDefault();
    svgRef.current?.setPointerCapture?.(event.pointerId);
    grip.current = { handle, from: bounds, start, pointerId: event.pointerId };
    setPreview(bounds);
  }, [bounds, at, svgRef]);

  const delta = useCallback((event: PointerEvent<SVGSVGElement>): readonly [number, number] | null => {
    const g = grip.current;
    const now = at(event);
    if (g === null || now === null) return null;
    return [now.x_m - g.start.x_m, now.y_m - g.start.y_m];
  }, [at]);

  const move = useCallback((event: PointerEvent<SVGSVGElement>): boolean => {
    const g = grip.current;
    if (g === null || g.pointerId !== event.pointerId) return false;
    const d = delta(event);
    if (d !== null) setPreview(resizeBounds(g.from, g.handle, d[0], d[1]) ?? g.from);
    return true;
  }, [delta]);

  const up = useCallback((event: PointerEvent<SVGSVGElement>): boolean => {
    const g = grip.current;
    if (g === null || g.pointerId !== event.pointerId) return false;
    const d = delta(event);
    grip.current = null;
    setPreview(null);
    svgRef.current?.releasePointerCapture?.(event.pointerId);
    if (d !== null && (d[0] !== 0 || d[1] !== 0)) onResize(g.handle, d[0], d[1]);
    return true;
  }, [delta, onResize, svgRef]);

  return { preview, grab, move, up };
}
