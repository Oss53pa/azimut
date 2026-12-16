import { type JSX, type ReactNode } from 'react';
import { toView } from '../../viewport/view-transform.js';
import { OUTLINES, VIEW, VIEWPORT } from './gallery-scene.js';

/** Les cellules du niveau fictif, portées dans la vue par `toView`. */
export function Scene(): JSX.Element {
  return (
    <>
      {OUTLINES.map((outline, i) => (
        <path
          key={i}
          d={outline.map((p, k) => {
            const at = toView(p, VIEW, VIEWPORT);
            return `${k === 0 ? 'M' : 'L'}${at.x_px.toFixed(1)} ${at.y_px.toFixed(1)}`;
          }).join(' ') + ' Z'}
          fill="var(--surface-panel)"
          stroke="var(--border-strong)"
          strokeWidth={1}
        />
      ))}
    </>
  );
}

/** La surface d'exemple : le fond de la vue, sans rattachement à F6. */
export function Surface({ children }: { readonly children: ReactNode }): JSX.Element {
  return (
    <svg width={VIEWPORT.width_px} height={VIEWPORT.height_px} aria-hidden="true"
      style={{ display: 'block', background: 'var(--surface-canvas)', overflow: 'visible' }}>
      <Scene />
      {children}
    </svg>
  );
}

