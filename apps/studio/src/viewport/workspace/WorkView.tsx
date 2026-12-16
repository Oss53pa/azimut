import { type JSX, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref } from 'react';
import { f6, type F6StateProps } from '../../components/ui/states.js';
import { SPACE, TEXT } from '../../components/ui/tokens.js';
import { DISABLED_OPACITY, LOADING_DASH, strokeFor, type ViewFrame } from './geometry.js';

/** Les gestes de la zone, reçus par la surface elle-même : l'outil les interprète (E3.4). */
export type WorkViewPointer = {
  readonly onPointerDown: (event: PointerEvent<SVGSVGElement>) => void;
  readonly onPointerMove: (event: PointerEvent<SVGSVGElement>) => void;
  readonly onPointerUp: (event: PointerEvent<SVGSVGElement>) => void;
  readonly onPointerCancel: (event: PointerEvent<SVGSVGElement>) => void;
};

export type WorkViewProps = F6StateProps & ViewFrame & {
  /** Ce que la vue montre, dit en mots : la vue est une image pour qui ne la voit pas. */
  readonly label: string;
  /** Les couches de la vue, déjà portées dans le repère de vue par `toView`. */
  readonly children?: ReactNode;
  /** Un déplacement au clavier, en pixels de vue (E6.2) ; sans lui, les flèches ne font rien. */
  readonly onPan?: ((dx_px: number, dy_px: number) => void) | undefined;
  /** Un cran de zoom au clavier, positif vers l'avant (E6.2). */
  readonly onZoom?: ((steps: number) => void) | undefined;
  /** La surface, pour qui doit l'écouter (la molette, par exemple). */
  readonly surfaceRef?: Ref<SVGSVGElement> | undefined;
  readonly pointer?: WorkViewPointer | undefined;
  /**
   * Ce que la vue porte : une image (`image`), ou des objets qu'on atteint à
   * la tabulation (`objects`). Dans le second cas la vue est un groupe : un
   * rôle d'image rendrait ses objets muets pour le lecteur d'écran (E6.3).
   */
  readonly contains?: 'image' | 'objects' | undefined;
  /**
   * La vue s'étire à la largeur disponible, au moins à cette hauteur ; son
   * repère reste celui de `viewport`, porté par `viewBox`.
   */
  readonly fluidMinHeight_px?: number | undefined;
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
 *
 * Son cadre est un trait SVG posé par-dessus les couches, et non une bordure :
 * une bordure décalerait d'un pixel le repère de la vue par rapport à la boîte
 * que lisent les gestes. Le trait du cadre est celui de la surface, que les
 * couches n'héritent pas.
 */
export function WorkView({
  label, viewport, children, onPan, onZoom, surfaceRef, pointer, contains = 'image', fluidMinHeight_px,
  disabled = false, error, loading = false,
}: WorkViewProps): JSX.Element {
  const inert = disabled || loading;
  const fluid = fluidMinHeight_px !== undefined;
  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>): void => {
    // Seule la vue elle-même se déplace au clavier : une flèche frappée sur un
    // objet appartient à l'objet (E6.2), pas à la vue qui le porte.
    if (inert || event.target !== event.currentTarget) return;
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: SPACE.xs, minWidth: 0, ...(fluid ? { flex: '1 1 0px' } : {}) }}>
      <svg
        {...f6('view', loading)}
        ref={surfaceRef}
        role={contains === 'objects' ? 'group' : 'img'}
        aria-label={label}
        aria-disabled={disabled ? true : undefined}
        aria-invalid={error !== undefined ? true : undefined}
        tabIndex={disabled ? -1 : 0}
        {...(fluid
          ? { viewBox: `0 0 ${String(viewport.width_px)} ${String(viewport.height_px)}` }
          : { width: viewport.width_px, height: viewport.height_px })}
        onKeyDown={onKeyDown}
        {...(inert ? {} : pointer)}
        stroke={strokeFor('var(--border-interactive)', { disabled, error })}
        strokeDasharray={loading ? LOADING_DASH : undefined}
        style={{
          display: 'block',
          background: disabled ? 'var(--surface-sunken)' : 'var(--f6-fill, var(--surface-canvas))',
          opacity: disabled ? DISABLED_OPACITY : 1,
          // Sans geste à recevoir, la vue laisse le toucher faire défiler la page.
          cursor: inert || pointer === undefined ? 'default' : 'crosshair',
          ...(pointer === undefined ? {} : { touchAction: 'none' }),
          ...(fluid ? { width: '100%', flex: '1 1 0px', minHeight: fluidMinHeight_px } : {}),
        }}
      >
        <g stroke="none" strokeDasharray="none">{children}</g>
        <rect x={0.5} y={0.5} width={Math.max(0, viewport.width_px - 1)} height={Math.max(0, viewport.height_px - 1)}
          fill="none" strokeWidth={1} vectorEffect="non-scaling-stroke" pointerEvents="none" />
      </svg>
      {error !== undefined && <span style={{ fontSize: TEXT.micro, color: 'var(--state-blocking)' }}>{error}</span>}
    </div>
  );
}
