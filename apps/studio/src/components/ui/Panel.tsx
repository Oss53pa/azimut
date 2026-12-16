import { type JSX, type ReactNode } from 'react';
import { PANEL_STYLE, PANEL_HEADER_STYLE, LABEL_STYLE, SPACE, TEXT } from './tokens.js';
import { controlBorder, f6, type F6StateProps } from './states.js';

type PanelProps = F6StateProps & {
  readonly title: string;
  /** Right-hand note: a count, a version, a state. Already translated. */
  readonly note?: string | undefined;
  readonly padded?: boolean | undefined;
  readonly children: ReactNode;
};

/**
 * F1.3 — flat panel: a hairline border, no shadow, no hover elevation.
 * Border and fill say "separate object" and are spent once, here.
 */
export function Panel({
  title, note, padded = true, disabled = false, error, loading = false, children,
}: PanelProps): JSX.Element {
  const invalid = error !== undefined;
  return (
    <section
      {...f6('panel', loading)}
      aria-disabled={disabled ? true : undefined}
      style={{
        ...PANEL_STYLE,
        ...(invalid || loading ? { border: controlBorder(invalid, loading) } : {}),
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <header style={PANEL_HEADER_STYLE}>
        <h2 style={{ ...LABEL_STYLE, margin: 0 }}>{title}</h2>
        {note !== undefined && (
          <span style={{ fontSize: TEXT.micro, color: 'var(--text-muted)' }}>{note}</span>
        )}
      </header>
      {invalid && (
        <p role="alert" style={{ margin: 0, padding: `${String(SPACE.sm)}px ${String(SPACE.md)}px 0`, fontSize: TEXT.micro, color: 'var(--state-blocking)' }}>
          {error}
        </p>
      )}
      <div style={{ padding: padded ? SPACE.md : 0, minWidth: 0 }}>
        {children}
      </div>
    </section>
  );
}
