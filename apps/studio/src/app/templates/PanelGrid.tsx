import { type JSX, type ReactNode } from 'react';
import { SPACE } from '../../components/ui/tokens.js';

type PanelGridProps = {
  /** Minimum column width in pixels; columns wrap below it. */
  readonly min?: number | undefined;
  readonly children: ReactNode;
};

/** Panels laid out by the grid, never by per-element margins. */
export function PanelGrid({ min = 320, children }: PanelGridProps): JSX.Element {
  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${String(min)}px), 1fr))`,
      gap: SPACE.lg,
      alignItems: 'start',
    }}>
      {children}
    </div>
  );
}
