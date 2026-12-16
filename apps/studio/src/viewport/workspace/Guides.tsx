import { type JSX } from 'react';
import { f6, type F6StateProps } from '../../components/ui/states.js';
import { SPACE, TEXT } from '../../components/ui/tokens.js';
import { toView } from '../view-transform.js';
import { strokeFor, DISABLED_OPACITY, LOADING_DASH, type ViewFrame } from './geometry.js';

/** Un guide : une droite du repère métier, verticale (`x`, à abscisse fixe) ou horizontale (`y`). */
export type Guide = { readonly id: string; readonly axis: 'x' | 'y'; readonly at_m: number };

export type GuidesProps = F6StateProps & ViewFrame & {
  readonly guides: readonly Guide[];
};

/**
 * F6, zone de travail — les guides : les droites d'alignement que le logiciel
 * propose pendant un geste. Ils portent la teinte de l'accrochage, réservée à
 * ce que le logiciel a calculé, et traversent toute la fenêtre ; ils ne se
 * manipulent pas.
 */
export function Guides({
  guides, view, viewport, disabled = false, error, loading = false,
}: GuidesProps): JSX.Element {
  const stroke = strokeFor('var(--az-snap-indicator)', { disabled, error });
  return (
    <g
      {...f6('guides', loading)}
      aria-hidden="true"
      opacity={disabled ? DISABLED_OPACITY : 1}
      stroke={stroke}
      strokeWidth={1}
      strokeDasharray={loading ? LOADING_DASH : undefined}
    >
      {guides.map(guide => {
        const at = toView(
          guide.axis === 'x' ? { x_m: guide.at_m, y_m: view.centerY_m } : { x_m: view.centerX_m, y_m: guide.at_m },
          view, viewport,
        );
        return guide.axis === 'x'
          ? <line key={guide.id} x1={at.x_px} x2={at.x_px} y1={0} y2={viewport.height_px}  />
          : <line key={guide.id} x1={0} x2={viewport.width_px} y1={at.y_px} y2={at.y_px}  />;
      })}
      {error !== undefined && (
        <text x={SPACE.sm} y={viewport.height_px - SPACE.sm} fontSize={TEXT.micro} fill="var(--state-blocking)" stroke="none">
          {error}
        </text>
      )}
    </g>
  );
}
