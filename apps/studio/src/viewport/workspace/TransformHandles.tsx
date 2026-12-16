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
  /**
   * Un déplacement au clavier (E6.2) : une direction dans le repère métier
   * (`dy` positif vers le nord) et le grand pas, touche de modification
   * enfoncée. Le pas lui-même — 0,01 m, ou plus — appartient à l'outil, pas à
   * l'échelle de la vue.
   */
  readonly onNudge?: ((handle: HandleId, dx: -1 | 0 | 1, dy: -1 | 0 | 1, large: boolean) => void) | undefined;
};

/** La poignée mesure un pas de l'échelle d'espacement. */
const HANDLE_PX = SPACE.sm;
/** Les flèches, en directions du repère métier : le haut de l'écran est le nord. */
const ARROWS: Readonly<Record<string, readonly [-1 | 0 | 1, -1 | 0 | 1]>> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1],
};

function position(id: HandleId, x: number, y: number, w: number, h: number): readonly [number, number] {
  const cx = id.includes('w') ? x : id.includes('e') ? x + w : x + w / 2;
  const cy = id.includes('n') ? y : id.includes('s') ? y + h : y + h / 2;
  return [cx, cy];
}

/**
 * F6, zone de travail — les poignées de transformation, autour du cadre de
 * sélection. Chacune se prend à la souris et au clavier (une flèche la
 * déplace, du pas de E6.2 que fixe l'outil) ; leur focus est le contour de F6.1, que la teinte de sélection ne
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
    onNudge(id, arrow[0], arrow[1], event.shiftKey);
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
