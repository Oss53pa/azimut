import { type JSX, type KeyboardEvent, type PointerEvent } from 'react';
import type { Point } from '@azimut/core-model';
import { f6, controlBorder, type F6StateProps } from '../../components/ui/states.js';
import { SPACE, TEXT } from '../../components/ui/tokens.js';
import { fitToContent, toMetres, toView } from '../view-transform.js';
import type { Viewport } from '../view-transform.js';
import { boundsToView, visibleBounds, type ViewFrame } from './geometry.js';

export type MinimapProps = F6StateProps & ViewFrame & {
  readonly label: string;
  /** Les contours du site, en mètres : ce que la minicarte résume. */
  readonly outlines: readonly (readonly Point[])[];
  /** La taille de la minicarte elle-même, en pixels. */
  readonly size: Viewport;
  /** Le point du site à mettre au centre de la vue principale. */
  readonly onRecenter?: ((center: Point) => void) | undefined;
};

/** Une flèche déplace la vue d'un quart de ce qu'elle montre. */
const KEY_FRACTION = 0.25;

/**
 * F6, zone de travail — la minicarte : tout le site en petit, et le cadre de
 * ce que la vue principale en montre. Un appui y recentre la vue ; au
 * clavier, les flèches la déplacent d'un quart de fenêtre (E6.2).
 *
 * Elle a sa propre vue, ajustée au contenu, mais pas sa propre conversion :
 * `fitToContent`, `toView` et `toMetres` sont ceux de la transformation unique.
 */
export function Minimap({
  label, outlines, size, view, viewport, onRecenter, disabled = false, error, loading = false,
}: MinimapProps): JSX.Element {
  const overview = fitToContent(outlines.flat(), size);
  const shown = visibleBounds({ view, viewport });
  const frame = boundsToView(shown, { view: overview, viewport: size });
  const inert = disabled || loading;
  const path = (points: readonly Point[]): string => points
    .map((p, i) => {
      const at = toView(p, overview, size);
      return `${i === 0 ? 'M' : 'L'}${at.x_px.toFixed(1)} ${at.y_px.toFixed(1)}`;
    })
    .join(' ') + ' Z';

  const onPointerDown = (event: PointerEvent<SVGSVGElement>): void => {
    if (inert || onRecenter === undefined) return;
    const box = event.currentTarget.getBoundingClientRect();
    onRecenter(toMetres({ x_px: event.clientX - box.left, y_px: event.clientY - box.top }, overview, size));
  };
  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>): void => {
    if (inert || onRecenter === undefined) return;
    const dx = (shown.max.x_m - shown.min.x_m) * KEY_FRACTION;
    const dy = (shown.max.y_m - shown.min.y_m) * KEY_FRACTION;
    const move: Readonly<Record<string, readonly [number, number]>> = {
      ArrowLeft: [-dx, 0], ArrowRight: [dx, 0], ArrowUp: [0, dy], ArrowDown: [0, -dy],
    };
    const by = move[event.key];
    if (by === undefined) return;
    event.preventDefault();
    onRecenter({ x_m: view.centerX_m + by[0], y_m: view.centerY_m + by[1] });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: SPACE.xs }}>
      <svg
        {...f6('minimap', loading)}
        role="button"
        aria-label={label}
        aria-disabled={inert ? true : undefined}
        aria-invalid={error !== undefined ? true : undefined}
        tabIndex={inert ? -1 : 0}
        width={size.width_px}
        height={size.height_px}
        onPointerDown={onPointerDown}
        onKeyDown={onKeyDown}
        style={{
          display: 'block',
          boxSizing: 'border-box',
          border: controlBorder(error !== undefined, loading),
          background: disabled ? 'var(--surface-sunken)' : 'var(--f6-fill, var(--surface-panel))',
          opacity: disabled ? 0.55 : 1,
          cursor: inert ? 'default' : 'pointer',
        }}
      >
        {outlines.map((outline, i) => (
          <path key={i} d={path(outline)} fill="var(--surface-sunken)" stroke="var(--border-strong)" strokeWidth={1} />
        ))}
        <rect x={frame.x} y={frame.y} width={frame.width} height={frame.height} fill="none"
          stroke={disabled ? 'var(--text-muted)' : 'var(--text-primary)'} strokeWidth={1} />
      </svg>
      {error !== undefined && <span style={{ fontSize: TEXT.micro, color: 'var(--state-blocking)' }}>{error}</span>}
    </div>
  );
}
