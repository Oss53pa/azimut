import { type JSX, type ReactNode } from 'react';
import { SPACE, TEXT, NUMERIC_STYLE, severityColor, type Severity } from './tokens.js';
import { f6, type F6StateProps } from './states.js';

type StateBannerProps = F6StateProps & {
  readonly severity: Severity;
  /** Anomaly code (D2). Shown verbatim: it is data, not a label. */
  readonly code?: string | undefined;
  readonly message: string;
  /** What the operator can do about it, already translated. */
  readonly hint?: string | undefined;
  readonly children?: ReactNode | undefined;
};

/**
 * D2 / F4.3 — a refusal or a warning, stated with its code.
 *
 * Severity is carried by a left rule and by the code itself, never by
 * colour alone: the banner still reads in greyscale.
 */
export function StateBanner(
  { severity, code, message, hint, disabled = false, error, loading = false, children }: StateBannerProps,
): JSX.Element {
  return (
    <div
      {...f6('banner', loading)}
      role={severity === 'blocking' || error !== undefined ? 'alert' : 'status'}
      aria-disabled={disabled ? true : undefined}
      style={{
        display: 'flex',
        gap: SPACE.md,
        padding: '8px 12px',
        borderRadius: 4,
        border: `1px ${loading ? 'dashed' : 'solid'} var(--border-hairline)`,
        borderLeft: `3px ${loading ? 'dashed' : 'solid'} ${severityColor(error !== undefined ? 'blocking' : severity)}`,
        opacity: disabled ? 0.55 : 1,
        background: 'var(--surface-sunken)',
        minWidth: 0,
      }}
    >
      <div style={{ minWidth: 0, flex: 1 }}>
        {code !== undefined && (
          <div style={{
            ...NUMERIC_STYLE,
            fontSize: TEXT.micro,
            color: severityColor(severity),
            marginBottom: 2,
          }}>
            {code}
          </div>
        )}
        <div style={{ fontSize: TEXT.small, color: 'var(--text-primary)' }}>{message}</div>
        {hint !== undefined && (
          <div style={{ fontSize: TEXT.micro, color: 'var(--text-secondary)', marginTop: SPACE.xs }}>
            {hint}
          </div>
        )}
        {error !== undefined && (
          <div style={{ fontSize: TEXT.micro, color: 'var(--state-blocking)', marginTop: SPACE.xs }}>{error}</div>
        )}
        {children}
      </div>
    </div>
  );
}
