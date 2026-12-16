import { type JSX, type KeyboardEvent, type PointerEvent } from 'react';
import { f6, type F6StateProps } from '../../components/ui/states.js';
import { SPACE, TEXT } from '../../components/ui/tokens.js';
import { boundsToView, strokeFor, HANDLE_IDS, DISABLED_OPACITY, LOADING_DASH, type Bounds, type HandleId, type ViewFrame } from './geometry.js';

export type TransformHandlesProps = F6StateProps & ViewFrame & {
  readonly bounds: Bounds;
  /** Le nom de chaque poignée, lu par le lecteur d'écran. */
  readonly labels: Readonly<Record<HandleId, string>>;
  /** Le nom du groupe. */
  readonly label: string;
  /** L'appui sur une poignée : le geste lui-même appartient à l'outil (E3.4). */
  readonly onGrab?: ((handle: HandleId, event: PointerEvent<SVGRectElement>) => void) | undefined;
  /** Un déplacement au clavier, en pixels de vue (E6.2) : l'outil le convertit par `toMetres`. */
  readonly onNudge?: ((handle: HandleId, dx_px: number, dy_px: number) => void) | undefined;
};

/** La poignée mesure un pas de l'échelle d'espacement. */
const HANDLE_PX = SPACE.sm;
/** Un déplacement au clavier : une poignée, et dix avec la majuscule. */
const NUDGE_PX = HANDLE_PX / 2;

const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

function position(id: HandleId, x: number, y: number, w: number, h: number): readonly [number, number] {
  const cx = id.includes('w') ? x : id.includes('e') ? x + w : x + w / 2;
  const cy = id.includes('n') ? y : id.includes('s') ? y + h : y + h / 2;
  return [cx, cy];
}

/**
 * F6, zone de travail — les poignées de transformation, autour du cadre de
 * sélection. Chacune se prend à la souris et au clavier (une flèche la
 * déplace) ; leur focus est le contour de F6.1, que la teinte de sélection ne
 * remplace pas.
 */
export function TransformHandles({
  bounds, view, viewport, labels, label, onGrab, onNudge, disabled = false, error, loading = false,
}: TransformHandlesProps): JSX.Element {
  const rect = boundsToView(bounds, { view, viewport });
  const inert = disabled || loading;
  const onKeyDown = (id: HandleId) => (event: KeyboardEvent<SVGRectElement>): void => {
    const arrow = ARROWS[event.key];
    if (inert || arrow === undefined || onNudge === undefined) return;
    event.preventDefault();
    const step = event.shiftKey ? NUDGE_PX * 10 : NUDGE_PX;
    onNudge(id, arrow[0] * step, arrow[1] * step);
  };
  return (
    <g role="group" aria-label={label} opacity={disabled ? DISABLED_OPACITY : 1}>
      {HANDLE_IDS.map(id => {
        const [cx, cy] = position(id, rect.x, rect.y, rect.width, rect.height);
        return (
          <rect
            key={id}
            {...f6('transform-handles', loading)}
            role="button"
            aria-label={labels[id]}
            aria-disabled={inert ? true : undefined}
            aria-invalid={error !== undefined ? true : undefined}
            tabIndex={inert ? -1 : 0}
            x={cx - HANDLE_PX / 2}
            y={cy - HANDLE_PX / 2}
            width={HANDLE_PX}
            height={HANDLE_PX}
            fill={disabled ? 'var(--surface-sunken)' : 'var(--f6-fill, var(--surface-panel))'}
            stroke={strokeFor('var(--az-selection-handle)', { disabled, error })}
            strokeWidth={1}
            strokeDasharray={loading ? LOADING_DASH : undefined}
            style={{ cursor: inert ? 'default' : 'pointer' }}
            onPointerDown={inert || onGrab === undefined ? undefined : event => onGrab(id, event)}
            onKeyDown={onKeyDown(id)}
          />
        );
      })}
      {error !== undefined && (
        <text x={rect.x} y={rect.y + rect.height + SPACE.lg} fontSize={TEXT.micro} fill="var(--state-blocking)">
          {error}
        </text>
      )}
    </g>
  );
}
