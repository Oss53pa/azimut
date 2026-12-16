import { type JSX } from 'react';
import { f6, type F6StateProps } from '../../components/ui/states.js';
import { TEXT, SPACE } from '../../components/ui/tokens.js';
import { boundsToView, strokeFor, DISABLED_OPACITY, LOADING_DASH, type Bounds, type ViewFrame } from './geometry.js';

export type SelectionFrameProps = F6StateProps & ViewFrame & {
  /** L'étendue de ce qui est sélectionné, en mètres. */
  readonly bounds: Bounds;
};

/**
 * F6, zone de travail — le cadre de sélection : le rectangle qui enclôt ce qui
 * est choisi. Il ne se manipule pas (ses poignées sont une entrée à part) et
 * reste distinct du focus de F6.1 : un trait fin à la teinte de la poignée,
 * sans contour décalé.
 */
export function SelectionFrame({
  bounds, view, viewport, disabled = false, error, loading = false,
}: SelectionFrameProps): JSX.Element {
  const rect = boundsToView(bounds, { view, viewport });
  return (
    <g
      {...f6('selection-frame', loading)}
      aria-hidden="true"
      opacity={disabled ? DISABLED_OPACITY : 1}
      fill="none"
      stroke={strokeFor('var(--az-selection-handle)', { disabled, error })}
      strokeWidth={1}
      strokeDasharray={loading ? LOADING_DASH : undefined}
    >
      <rect x={rect.x} y={rect.y} width={rect.width} height={rect.height} />
      {error !== undefined && (
        <text x={rect.x} y={rect.y + rect.height + SPACE.md} fontSize={TEXT.micro} fill="var(--state-blocking)" stroke="none">
          {error}
        </text>
      )}
    </g>
  );
}
