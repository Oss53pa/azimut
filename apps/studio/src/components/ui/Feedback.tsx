import { type JSX, type ReactNode, useId, useState } from 'react';
import { NUMERIC_STYLE, SPACE, TEXT, severityColor, type Severity } from './tokens.js';
import { f6, type F6StateProps } from './states.js';
import { Tag } from './Tag.js';

/**
 * F6, famille « Retour » — ligne d'anomalie, infobulle, indicateur de
 * progression, indicateur de synchronisation.
 */
export type AnomalyRowProps = F6StateProps & {
  readonly severity: Exclude<Severity, 'valid'>;
  /** Le libellé de la gravité, déjà traduit : la pastille le dit en mots (F4.3). */
  readonly severityLabel: string;
  readonly code: string;
  readonly message: string;
  /** L'entité liée, nommée (F8 : « entité liée »). */
  readonly entity: string;
  /** La référence documentaire d'une anomalie normative (F8), absente sinon. */
  readonly reference?: string | undefined;
  /** Aller à l'entité : la ligne s'active comme un bouton. */
  readonly onOpen?: (() => void) | undefined;
};

/**
 * F8 : pastille de gravité, entité liée, message, et la référence documentaire
 * de toute anomalie normative — « une anomalie normative sans référence
 * visible est un défaut ». La ligne mène à l'entité, au pointeur comme au
 * clavier.
 */
export function AnomalyRow({
  severity, severityLabel, code, message, entity, reference, onOpen,
  disabled = false, error, loading = false,
}: AnomalyRowProps): JSX.Element {
  const inert = disabled || loading || onOpen === undefined;
  return (
    <div
      {...f6('anomaly-row', loading)}
      role="button"
      tabIndex={inert ? -1 : 0}
      aria-disabled={inert ? true : undefined}
      aria-invalid={error !== undefined ? true : undefined}
      onClick={inert ? undefined : onOpen}
      onKeyDown={inert ? undefined : e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); }
      }}
      style={{
        display: 'grid', gridTemplateColumns: 'auto 1fr', gap: `${String(SPACE.xs)}px ${String(SPACE.sm)}px`,
        alignItems: 'baseline', padding: '6px 8px', borderRadius: 4,
        border: `1px ${loading ? 'dashed' : 'solid'} ${error !== undefined ? 'var(--state-blocking)' : 'var(--f6-line, transparent)'}`,
        background: 'var(--f6-fill, transparent)',
        opacity: disabled ? 0.55 : 1,
        cursor: inert ? 'default' : 'pointer',
      }}
    >
      <Tag label={severityLabel} severity={severity} />
      <span style={{ fontSize: TEXT.small, color: 'var(--text-primary)', minWidth: 0 }}>
        <span style={{ ...NUMERIC_STYLE, fontSize: TEXT.micro, color: severityColor(severity) }}>{code}</span>
        {' '}
        <span style={{ color: 'var(--text-secondary)' }}>{entity}</span>
      </span>
      <span />
      <span style={{ fontSize: TEXT.small, color: 'var(--text-primary)' }}>{message}</span>
      {reference !== undefined && (
        <>
          <span />
          <span style={{ ...NUMERIC_STYLE, fontSize: TEXT.micro, color: 'var(--text-muted)' }}>{reference}</span>
        </>
      )}
      {error !== undefined && (
        <>
          <span />
          <span style={{ fontSize: TEXT.micro, color: 'var(--state-blocking)' }}>{error}</span>
        </>
      )}
    </div>
  );
}

export type TooltipProps = F6StateProps & {
  readonly text: string;
  /** Le déclencheur, un élément qui reçoit le focus. */
  readonly children: ReactNode;
  /** Ouverte d'office (la galerie) ; sinon au survol et au focus. */
  readonly open?: boolean | undefined;
};

/**
 * L'infobulle : un complément, jamais la seule place d'une information
 * (F14). Elle paraît au survol et au focus du déclencheur, se referme à
 * l'échappement, et porte l'élévation minimale que F4 admet pour un élément
 * flottant. Désactivée, elle ne paraît plus ; en erreur, elle dit l'anomalie.
 */
export function Tooltip({
  text, children, open, disabled = false, error, loading = false,
}: TooltipProps): JSX.Element {
  const id = useId();
  const [shown, setShown] = useState(false);
  const visible = !disabled && (open ?? shown);
  return (
    <span
      style={{ position: 'relative', display: 'inline-flex' }}
      onMouseEnter={() => { setShown(true); }}
      onMouseLeave={() => { setShown(false); }}
      onFocus={() => { setShown(true); }}
      onBlur={() => { setShown(false); }}
      onKeyDown={e => { if (e.key === 'Escape') setShown(false); }}
      aria-describedby={visible ? id : undefined}
    >
      {children}
      <span
        {...f6('tooltip', loading)}
        id={id}
        role="tooltip"
        hidden={!visible}
        style={{
          position: 'absolute', top: '100%', left: 0, marginTop: SPACE.xs, zIndex: 5,
          padding: '4px 8px', borderRadius: 4, whiteSpace: 'nowrap', fontSize: TEXT.micro,
          border: `1px ${loading ? 'dashed' : 'solid'} ${error !== undefined ? 'var(--state-blocking)' : 'var(--border-strong)'}`,
          background: 'var(--surface-panel)', color: 'var(--text-primary)',
          boxShadow: 'var(--shadow-float)',
        }}
      >
        {text}
        {error !== undefined && <span style={{ color: 'var(--state-blocking)' }}> · {error}</span>}
      </span>
    </span>
  );
}

export type ProgressProps = F6StateProps & {
  readonly label: string;
  /** Avancement entre 0 et 1 ; `null` quand il n'est pas mesurable. */
  readonly value: number | null;
  /** L'avancement dit en mots, déjà formaté (« 42 % », « 3 faces sur 7 »). */
  readonly valueText: string;
};

/**
 * F7 : « Jamais un tourniquet. » L'indicateur est une barre, et son texte dit
 * l'avancement ; un avancement non mesurable se dit en mots, sans animation
 * (F11 : aucune animation qui ne réponde à un geste).
 */
export function Progress({
  label, value, valueText, disabled = false, error, loading = false,
}: ProgressProps): JSX.Element {
  const ratio = value === null ? 0 : Math.min(1, Math.max(0, value));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: SPACE.xs, minWidth: 0, opacity: disabled ? 0.55 : 1 }}>
      <span style={{ display: 'flex', justifyContent: 'space-between', gap: SPACE.sm, fontSize: TEXT.micro }}>
        <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
        <span style={{ ...NUMERIC_STYLE, color: 'var(--text-primary)' }}>{valueText}</span>
      </span>
      <div
        {...f6('progress', loading)}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value === null ? undefined : Math.round(ratio * 100)}
        aria-valuetext={valueText}
        aria-invalid={error !== undefined ? true : undefined}
        aria-disabled={disabled ? true : undefined}
        style={{
          height: SPACE.sm, borderRadius: 0, overflow: 'hidden',
          border: `1px ${loading || value === null ? 'dashed' : 'solid'} ${
            error !== undefined ? 'var(--state-blocking)' : disabled ? 'var(--text-muted)' : 'var(--border-interactive)'
          }`,
          background: 'var(--surface-sunken)',
        }}
      >
        <div style={{ width: `${String(ratio * 100)}%`, height: '100%', background: error !== undefined ? 'var(--state-blocking)' : 'var(--text-secondary)' }} />
      </div>
      {error !== undefined && <span style={{ fontSize: TEXT.micro, color: 'var(--state-blocking)' }}>{error}</span>}
    </div>
  );
}

export type SyncIndicatorProps = F6StateProps & {
  readonly label: string;
  readonly value: string;
  readonly severity: Severity;
};

/**
 * F5.2 — l'état de synchronisation. Le texte porte le sens ; la couleur
 * d'état le double sans le remplacer (F4.3). Annoncé poliment aux lecteurs
 * d'écran à chaque changement.
 */
export function SyncIndicator({
  label, value, severity, disabled = false, error, loading = false,
}: SyncIndicatorProps): JSX.Element {
  return (
    <span
      {...f6('sync-indicator', loading)}
      role="status"
      aria-live="polite"
      aria-disabled={disabled ? true : undefined}
      style={{
        display: 'inline-flex', gap: SPACE.xs, fontSize: TEXT.micro,
        borderBottom: `1px ${loading ? 'dashed' : 'solid'} transparent`,
        borderBottomColor: loading ? 'var(--border-interactive)' : 'transparent',
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <span style={{ color: 'var(--text-muted)' }}>{label}</span>
      <span style={{ color: severityColor(error !== undefined ? 'blocking' : severity) }}>{error ?? value}</span>
    </span>
  );
}
