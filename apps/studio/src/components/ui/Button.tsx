import { type JSX, type ReactNode, useId } from 'react';
import { SPACE, TEXT } from './tokens.js';
import { f6, type F6StateProps } from './states.js';

/**
 * F6, famille « Action » — bouton principal, secondaire, discret.
 *
 * Trois rangs et pas davantage. Un écran qui semble en demander un quatrième
 * demande en réalité qu'on revoie sa hiérarchie d'actions.
 *
 * F6.1 : chaque composant expose ses sept états. Désactivé, erreur et
 * chargement sont des propriétés ; survol, actif et focus tiennent aux
 * pseudo-classes, que `states.css` traduit en variables d'état.
 */
export type ButtonRank = 'primary' | 'secondary' | 'quiet';

export type ButtonProps = F6StateProps & {
  readonly rank?: ButtonRank | undefined;
  readonly onClick: () => void;
  readonly type?: 'button' | 'submit' | undefined;
  readonly children: ReactNode;
};

/**
 * Les trois rangs, et aucun n'emploie l'accent.
 *
 * M7.10 (partie M) : « L'accent ne signale que ce que le logiciel a calculé. »
 * La partie F le dit deux fois : « accent réservé aux valeurs produites par un
 * moteur », et « ce que l'utilisateur a saisi reste neutre. Le concepteur
 * distingue ainsi d'un coup d'œil ce qu'il a décidé de ce qui lui est
 * proposé. »
 *
 * Un bouton est une action, jamais une valeur calculée. Le bouton principal
 * tirait sa teinte de l'accent : il la prend désormais d'un neutre inversé,
 * qui le détache autant sans mentir sur la nature de ce qu'il porte.
 *
 * Les teintes de survol et d'appui viennent des variables d'état (states.ts).
 */
const RANK_STYLE: Readonly<Record<ButtonRank, { background: string; color: string; borderColor: string }>> = {
  primary: {
    background: 'var(--f6-strong, var(--text-primary))',
    color: 'var(--surface-panel)',
    borderColor: 'var(--f6-strong, var(--text-primary))',
  },
  secondary: {
    background: 'var(--f6-fill, var(--surface-panel))',
    color: 'var(--text-primary)',
    borderColor: 'var(--f6-line, var(--border-interactive))',
  },
  quiet: {
    background: 'var(--f6-fill, transparent)',
    color: 'var(--text-secondary)',
    borderColor: 'transparent',
  },
};

const RANK_KEY: Readonly<Record<ButtonRank, 'button-primary' | 'button-secondary' | 'button-quiet'>> = {
  primary: 'button-primary',
  secondary: 'button-secondary',
  quiet: 'button-quiet',
};

export function Button({
  rank = 'secondary', onClick, disabled = false, loading = false, error, type = 'button', children,
}: ButtonProps): JSX.Element {
  const errorId = useId();
  const rankStyle = RANK_STYLE[rank];
  const inert = disabled || loading;
  const button = (
    <button
      {...f6(RANK_KEY[rank], loading)}
      type={type}
      onClick={inert ? undefined : onClick}
      disabled={disabled}
      aria-disabled={loading ? true : undefined}
      aria-invalid={error !== undefined ? true : undefined}
      aria-describedby={error !== undefined ? errorId : undefined}
      style={{
        font: 'inherit',
        fontSize: TEXT.body,
        padding: '6px 12px',
        borderRadius: 4,
        cursor: disabled ? 'default' : loading ? 'progress' : 'pointer',
        opacity: disabled ? 0.55 : 1,
        background: rankStyle.background,
        color: rankStyle.color,
        borderWidth: 1,
        borderStyle: loading ? 'dashed' : 'solid',
        // En chargement, le tracé pointillé se voit sur tous les rangs : sa
        // teinte est celle des contrôles, non celle du fond du bouton.
        borderColor: error !== undefined
          ? 'var(--state-blocking)'
          : loading ? 'var(--border-interactive)' : rankStyle.borderColor,
      }}
    >
      {children}
    </button>
  );
  if (error === undefined) return button;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: SPACE.sm }}>
      {button}
      {/* F8 : l'anomalie se lit, la couleur ne fait que la répéter. */}
      <span id={errorId} style={{ fontSize: TEXT.micro, color: 'var(--state-blocking)' }}>{error}</span>
    </span>
  );
}
