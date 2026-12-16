import { type JSX, useId } from 'react';
import { SPACE, TEXT, choiceStyle } from './tokens.js';
import { f6, type F6StateProps } from './states.js';

/**
 * F6, famille « Saisie » — interrupteur.
 *
 * Le libellé dit l'état en toutes lettres, jamais par la seule position du
 * curseur ni par une teinte (M7.7, partie M). Une case à cocher native porte
 * l'état : elle s'annonce correctement aux technologies d'assistance et se
 * manipule à la barre d'espace sans code de notre part.
 */
export type ToggleProps = F6StateProps & {
  readonly label: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly hint?: string | undefined;
};

export function Toggle({
  label, checked, onChange, disabled = false, loading = false, error, hint,
}: ToggleProps): JSX.Element {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint !== undefined ? hintId : null, error !== undefined ? errorId : null]
    .filter(x => x !== null).join(' ') || undefined;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: SPACE.xs }}>
      <label
        htmlFor={id}
        {...f6('switch', loading)}
        aria-disabled={disabled ? true : undefined}
        style={{ ...choiceStyle(error !== undefined, disabled, loading), alignSelf: 'flex-start', gap: SPACE.sm }}
      >
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled || loading}
          aria-invalid={error !== undefined ? true : undefined}
          aria-describedby={describedBy}
          onChange={e => { onChange(e.target.checked); }}
        />
        {label}
      </label>
      {hint !== undefined && (
        <span id={hintId} style={{ fontSize: TEXT.micro, color: 'var(--text-muted)' }}>
          {hint}
        </span>
      )}
      {error !== undefined && (
        <span id={errorId} style={{ fontSize: TEXT.micro, color: 'var(--state-blocking)' }}>{error}</span>
      )}
    </div>
  );
}
