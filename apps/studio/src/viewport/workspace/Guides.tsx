import { type JSX } from 'react';
import { f6, type F6StateProps } from '../../components/ui/states.js';
import { SPACE, TEXT } from '../../components/ui/tokens.js';
import { toView, visibleBounds } from '../view-transform.js';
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
        // La droite traverse toute l'emprise visible ; ses deux bouts passent
        // par la transformation, si bien qu'une vue tournée la tourne aussi.
        const { min, max } = visibleBounds(view, viewport);
        const [a, b] = guide.axis === 'x'
          ? [{ x_m: guide.at_m, y_m: max.y_m }, { x_m: guide.at_m, y_m: min.y_m }]
          : [{ x_m: min.x_m, y_m: guide.at_m }, { x_m: max.x_m, y_m: guide.at_m }];
        const p = toView(a, view, viewport);
        const q = toView(b, view, viewport);
        return <line key={guide.id} x1={p.x_px} y1={p.y_px} x2={q.x_px} y2={q.y_px} />;
      })}
      {error !== undefined && (
        <text x={SPACE.sm} y={viewport.height_px - SPACE.sm} fontSize={TEXT.micro} fill="var(--state-blocking)" stroke="none">
          {error}
        </text>
      )}
    </g>
  );
}
