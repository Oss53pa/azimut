import { type JSX } from 'react';
import { TEXT, severityColor, type Severity } from './tokens.js';
import { f6, type F6StateProps } from './states.js';

type TagProps = F6StateProps & {
  readonly label: string;
  readonly severity?: Severity | undefined;
  /** Neutral tags carry no state and take the muted border. */
  readonly muted?: boolean | undefined;
};

/**
 * F4.3 — a state chip. The label always says the state in words; the
 * colour only repeats it, so the chip survives greyscale.
 */
export function Tag({
  label, severity, muted = false, disabled = false, error, loading = false,
}: TagProps): JSX.Element {
  const tone = error !== undefined
    ? 'var(--state-blocking)'
    : severity === undefined || disabled
      ? (muted || disabled ? 'var(--text-muted)' : 'var(--text-secondary)')
      : severityColor(severity);
  return (
    <span
      {...f6('status-chip', loading)}
      aria-disabled={disabled ? true : undefined}
      style={{
        display: 'inline-block',
        padding: '2px 6px',
        borderRadius: 4,
        border: `1px ${loading ? 'dashed' : 'solid'} ${tone}`,
        color: tone,
        fontSize: TEXT.micro,
        lineHeight: 1.6,
        whiteSpace: 'nowrap',
        opacity: disabled ? 0.55 : 1,
      }}
    >
      {label}
      {/* F8 : l'anomalie se lit dans la pastille, la couleur ne fait que la répéter. */}
      {error !== undefined && <span> · {error}</span>}
    </span>
  );
}
