import { type JSX, type KeyboardEvent, type ReactNode } from 'react';
import { f6, controlBorder, type F6StateProps } from '../../components/ui/states.js';
import { SPACE, TEXT } from '../../components/ui/tokens.js';
import type { ViewFrame } from './geometry.js';

export type WorkViewProps = F6StateProps & ViewFrame & {
  /** Ce que la vue montre, dit en mots : la vue est une image pour qui ne la voit pas. */
  readonly label: string;
  /** Les couches de la vue, déjà portées dans le repère de vue par `toView`. */
  readonly children?: ReactNode;
  /** Un déplacement au clavier, en pixels de vue (E6.2) ; sans lui, les flèches ne font rien. */
  readonly onPan?: ((dx_px: number, dy_px: number) => void) | undefined;
  /** Un cran de zoom au clavier, positif vers l'avant (E6.2). */
  readonly onZoom?: ((steps: number) => void) | undefined;
};

/** Le pas d'un déplacement au clavier : deux fois la plus grande marge de l'échelle. */
const KEY_PAN_PX = SPACE.xl * 2;

const PAN_KEYS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [KEY_PAN_PX, 0],
  ArrowRight: [-KEY_PAN_PX, 0],
  ArrowUp: [0, KEY_PAN_PX],
  ArrowDown: [0, -KEY_PAN_PX],
};

/**
 * F6, zone de travail — la vue : la surface où le site se dessine.
 *
 * Elle ne calcule rien de géométrique : ses couches arrivent déjà portées par
 * la transformation unique (E3.1, F15). Elle se prend au clavier, se déplace
 * aux flèches et se zoome à « + » et « − » (E6.2) ; son focus est le contour de
 * F6.1, jamais la teinte de la sélection.
 */
export function WorkView({
  label, viewport, children, onPan, onZoom, disabled = false, error, loading = false,
}: WorkViewProps): JSX.Element {
  const inert = disabled || loading;
  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>): void => {
    if (inert) return;
    const pan = PAN_KEYS[event.key];
    if (pan !== undefined && onPan !== undefined) {
      event.preventDefault();
      onPan(pan[0], pan[1]);
    } else if ((event.key === '+' || event.key === '=') && onZoom !== undefined) {
      event.preventDefault();
      onZoom(1);
    } else if ((event.key === '-' || event.key === '−') && onZoom !== undefined) {
      event.preventDefault();
      onZoom(-1);
    }
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: SPACE.xs, minWidth: 0 }}>
      <svg
        {...f6('view', loading)}
        role="img"
        aria-label={label}
        aria-disabled={disabled ? true : undefined}
        aria-invalid={error !== undefined ? true : undefined}
        tabIndex={disabled ? -1 : 0}
        width={viewport.width_px}
        height={viewport.height_px}
        onKeyDown={onKeyDown}
        style={{
          display: 'block',
          boxSizing: 'border-box',
          border: controlBorder(error !== undefined, loading),
          background: disabled ? 'var(--surface-sunken)' : 'var(--f6-fill, var(--surface-canvas))',
          opacity: disabled ? 0.55 : 1,
          cursor: inert ? 'default' : 'crosshair',
        }}
      >
        {children}
      </svg>
      {error !== undefined && <span style={{ fontSize: TEXT.micro, color: 'var(--state-blocking)' }}>{error}</span>}
    </div>
  );
}
