import { type JSX } from 'react';
import { f6, type F6StateProps } from '../../components/ui/states.js';
import { SPACE, TEXT } from '../../components/ui/tokens.js';
import { toMetres, toView } from '../view-transform.js';
import { strokeFor, visibleBounds, DISABLED_OPACITY, LOADING_DASH, type ViewFrame } from './geometry.js';
import { MIN_TICK_PX, rulerStep, rulerTicks } from './ruler-ticks.js';

export type RulersProps = F6StateProps & ViewFrame & {
  /** L'unité, affichée dans l'angle des deux règles : une cote sans unité est refusée (F6.1). */
  readonly unit: string;
  /** Une graduation mise en mots, à la convention de la langue active. */
  readonly format: (value_m: number, decimals: number) => string;
};

/** L'épaisseur d'une règle : la plus grande marge de l'échelle d'espacement. */
const RULER_PX = SPACE.xl;

/**
 * F6, zone de travail — les règles, le long des bords haut et gauche de la
 * vue, graduées en mètres du repère métier. Chaque graduation est portée par
 * `toView` (E3.1) ; le pas suit l'échelle de la vue pour que deux libellés ne
 * se chevauchent jamais. Elles ne se manipulent pas.
 */
export function Rulers({
  view, viewport, unit, format, disabled = false, error, loading = false,
}: RulersProps): JSX.Element {
  // Ce que couvrent MIN_TICK_PX à l'écran, mesuré par la transformation unique.
  const origin = toMetres({ x_px: 0, y_px: 0 }, view, viewport);
  const reach = toMetres({ x_px: MIN_TICK_PX, y_px: 0 }, view, viewport);
  const step = rulerStep(Math.abs(reach.x_m - origin.x_m));
  const shown = visibleBounds({ view, viewport });
  // Inactive, la règle prend le trait le plus fin de l'échelle : le gris éteint est plus foncé que son trait de repos.
  const tone = disabled ? 'var(--border-hairline)' : strokeFor('var(--border-strong)', { disabled, error });
  const ink = disabled ? 'var(--text-muted)' : 'var(--text-secondary)';
  const band = { fill: 'var(--surface-panel)' };
  const label = { fontSize: TEXT.micro, fill: ink, fontFamily: 'var(--font-mono)', stroke: 'none' };
  return (
    <g
      {...f6('rulers', loading)}
      aria-hidden="true"
      opacity={disabled ? DISABLED_OPACITY : 1}
      stroke={tone}
      strokeWidth={1}
      strokeDasharray={loading ? LOADING_DASH : undefined}
    >
      <rect x={0} y={0} width={viewport.width_px} height={RULER_PX} {...band} />
      <rect x={0} y={0} width={RULER_PX} height={viewport.height_px} {...band} />
      {rulerTicks(shown.min.x_m, shown.max.x_m, step.value_m).map(x_m => {
        const at = toView({ x_m, y_m: view.centerY_m }, view, viewport).x_px;
        if (at < RULER_PX) return null;
        return (
          <g key={`x${String(x_m)}`}>
            <line x1={at} x2={at} y1={RULER_PX / 2} y2={RULER_PX} />
            <text x={at + SPACE.xs / 2} y={RULER_PX / 2} {...label}>{format(x_m, step.decimals)}</text>
          </g>
        );
      })}
      {rulerTicks(shown.min.y_m, shown.max.y_m, step.value_m).map(y_m => {
        const at = toView({ x_m: view.centerX_m, y_m }, view, viewport).y_px;
        if (at < RULER_PX) return null;
        return (
          <g key={`y${String(y_m)}`}>
            <line x1={RULER_PX / 2} x2={RULER_PX} y1={at} y2={at} />
            <text x={RULER_PX / 2} y={at - SPACE.xs / 2} {...label}
              transform={`rotate(-90 ${String(RULER_PX / 2)} ${String(at - SPACE.xs / 2)})`}>
              {format(y_m, step.decimals)}
            </text>
          </g>
        );
      })}
      <rect x={0} y={0} width={RULER_PX} height={RULER_PX} {...band} />
      <text x={SPACE.xs} y={RULER_PX - SPACE.xs} {...label}>{unit}</text>
      {error !== undefined && (
        <text x={RULER_PX + SPACE.sm} y={viewport.height_px - SPACE.sm} fontSize={TEXT.micro} fill="var(--state-blocking)" stroke="none">
          {error}
        </text>
      )}
    </g>
  );
}
