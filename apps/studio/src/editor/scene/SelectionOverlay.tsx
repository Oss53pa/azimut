/**
 * T-0.13 — ce que la zone de travail de l'éditeur dessine par-dessus la
 * scène : le cadre de sélection, ses poignées quand la sélection se
 * redimensionne, et les guides d'alignement du geste en cours. Les trois
 * composants viennent de `viewport/workspace` ; aucun ne convertit lui-même
 * entre les repères (E3.1).
 */
import { type JSX, type PointerEvent } from 'react';
import type { ViewState, Viewport } from '../../viewport/view-transform.js';
import { Guides, SelectionFrame, TransformHandles } from '../../viewport/workspace/index.js';
import type { Guide, HandleId } from '../../viewport/workspace/index.js';
import { useI18n } from '../../i18n/useI18n.js';
import type { Bounds } from '../shape-geometry.js';

export type SelectionOverlayProps = {
  readonly view: ViewState;
  readonly viewport: Viewport;
  /** Le rectangle de la sélection ; `null` sans sélection. */
  readonly bounds: Bounds | null;
  /** Les poignées n'apparaissent que si la sélection se redimensionne. */
  readonly resizable: boolean;
  readonly guides: readonly Guide[];
  readonly onGrab: (handle: HandleId, event: PointerEvent<SVGRectElement>) => void;
  readonly onNudge: (handle: HandleId, dx: -1 | 0 | 1, dy: -1 | 0 | 1, large: boolean) => void;
};

function frameOf(b: Bounds): { readonly min: { x_m: number; y_m: number }; readonly max: { x_m: number; y_m: number } } {
  return { min: { x_m: b.minX_m, y_m: b.minY_m }, max: { x_m: b.maxX_m, y_m: b.maxY_m } };
}

export function SelectionOverlay({
  view, viewport, bounds, resizable, guides, onGrab, onNudge,
}: SelectionOverlayProps): JSX.Element {
  const { t } = useI18n();
  const labels: Readonly<Record<HandleId, string>> = {
    nw: t('conception.editor.handle.nw'),
    n: t('conception.editor.handle.n'),
    ne: t('conception.editor.handle.ne'),
    e: t('conception.editor.handle.e'),
    se: t('conception.editor.handle.se'),
    s: t('conception.editor.handle.s'),
    sw: t('conception.editor.handle.sw'),
    w: t('conception.editor.handle.w'),
  };
  return (
    <g data-testid="editor-selection-overlay">
      {guides.length > 0 && <Guides view={view} viewport={viewport} guides={guides} />}
      {bounds !== null && (
        <SelectionFrame view={view} viewport={viewport} bounds={frameOf(bounds)} />
      )}
      {bounds !== null && resizable && (
        <TransformHandles
          view={view}
          viewport={viewport}
          bounds={frameOf(bounds)}
          label={t('conception.editor.handles')}
          labels={labels}
          onGrab={onGrab}
          onNudge={onNudge}
        />
      )}
    </g>
  );
}
