import { type JSX, type KeyboardEvent, type ReactNode, useId, useRef } from 'react';
import { Icon } from '../Icon.js';
import { LABEL_STYLE, SPACE, TEXT } from './tokens.js';
import { controlBorder, f6, type F6StateProps } from './states.js';

/**
 * F6, famille « Structure » — section repliable, onglets, séparateur.
 */
export type CollapsibleSectionProps = F6StateProps & {
  readonly title: string;
  readonly open: boolean;
  readonly onToggle: (open: boolean) => void;
  readonly children: ReactNode;
};

/**
 * Le titre est un bouton qui dit son état (`aria-expanded`) ; le chevron le
 * répète par sa forme, jamais par une teinte seule.
 */
export function CollapsibleSection({
  title, open, onToggle, children, disabled = false, error, loading = false,
}: CollapsibleSectionProps): JSX.Element {
  const bodyId = useId();
  const inert = disabled || loading;
  return (
    <section style={{ minWidth: 0, opacity: disabled ? 0.55 : 1 }}>
      <button
        {...f6('collapsible-section', loading)}
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        disabled={disabled}
        aria-disabled={loading ? true : undefined}
        aria-invalid={error !== undefined ? true : undefined}
        onClick={inert ? undefined : () => { onToggle(!open); }}
        style={{
          ...LABEL_STYLE,
          display: 'flex', alignItems: 'center', gap: SPACE.xs, width: '100%',
          padding: '4px 8px', borderRadius: 4, font: 'inherit', fontSize: TEXT.micro,
          textTransform: 'uppercase', textAlign: 'left',
          cursor: disabled ? 'default' : loading ? 'progress' : 'pointer',
          border: error !== undefined || loading ? controlBorder(error !== undefined, loading) : '1px solid var(--f6-line, transparent)',
          background: 'var(--f6-fill, transparent)',
        }}
      >
        <Icon name={open ? 'chevD' : 'chev'} label={title} />
        <span>{title}</span>
      </button>
      {error !== undefined && (
        <p role="alert" style={{ margin: `${String(SPACE.xs)}px ${String(SPACE.sm)}px 0`, fontSize: TEXT.micro, color: 'var(--state-blocking)' }}>
          {error}
        </p>
      )}
      <div id={bodyId} hidden={!open} style={{ padding: `${String(SPACE.sm)}px ${String(SPACE.md)}px`, fontSize: TEXT.small }}>
        {children}
      </div>
    </section>
  );
}

export type TabItem = { readonly id: string; readonly label: string };

export type TabsProps = F6StateProps & {
  readonly label: string;
  readonly tabs: readonly TabItem[];
  readonly active: string;
  readonly onSelect: (id: string) => void;
};

/**
 * Les onglets du motif ARIA : un seul arrêt de tabulation, l'onglet actif ;
 * les flèches passent d'un onglet à l'autre. L'onglet actif se distingue par
 * un trait sous le libellé, qui survit au rendu en niveaux de gris.
 */
export function Tabs({
  label, tabs, active, onSelect, disabled = false, error, loading = false,
}: TabsProps): JSX.Element {
  const list = useRef<HTMLDivElement>(null);
  const inert = disabled || loading;

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (inert) return;
    const index = tabs.findIndex(tab => tab.id === active);
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0 || index < 0) return;
    event.preventDefault();
    const next = tabs[(index + step + tabs.length) % tabs.length];
    if (next === undefined) return;
    onSelect(next.id);
    list.current?.querySelector<HTMLElement>(`[data-tab="${next.id}"]`)?.focus();
  }

  return (
    <div style={{ minWidth: 0 }}>
      <div
        ref={list}
        role="tablist"
        aria-label={label}
        aria-busy={loading ? true : undefined}
        onKeyDown={onKeyDown}
        style={{
          display: 'flex', gap: SPACE.xs,
          borderBottom: `1px ${loading ? 'dashed' : 'solid'} ${error !== undefined ? 'var(--state-blocking)' : 'var(--border-hairline)'}`,
          opacity: disabled ? 0.55 : 1,
        }}
      >
        {tabs.map(tab => {
          const selected = tab.id === active;
          return (
            <button
              key={tab.id}
              {...f6('tabs', loading)}
              data-tab={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              disabled={disabled}
              aria-disabled={loading ? true : undefined}
              onClick={inert ? undefined : () => { onSelect(tab.id); }}
              style={{
                font: 'inherit', fontSize: TEXT.small, padding: '6px 12px', marginBottom: -1,
                border: 'none', borderRadius: '4px 4px 0 0',
                borderBottom: `2px solid ${selected ? 'var(--text-primary)' : 'transparent'}`,
                // Le fond d'un onglet ne dit pas la sélection : c'est le trait.
                background: 'var(--f6-fill, transparent)',
                color: selected ? 'var(--text-primary)' : 'var(--text-secondary)',
                fontWeight: selected ? 500 : 400,
                cursor: disabled ? 'default' : loading ? 'progress' : 'pointer',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {error !== undefined && (
        <p role="alert" style={{ margin: `${String(SPACE.xs)}px 0 0`, fontSize: TEXT.micro, color: 'var(--state-blocking)' }}>{error}</p>
      )}
    </div>
  );
}

export type SeparatorProps = F6StateProps & {
  readonly orientation?: 'horizontal' | 'vertical' | undefined;
};

/**
 * Un filet de structure, `border-hairline` (F2.4). Il ne se manipule pas :
 * désactivé, il s'estompe ; en chargement, il se tire en pointillé ; en
 * erreur, il prend la teinte bloquante et dit l'anomalie à côté de lui.
 */
export function Separator({
  orientation = 'horizontal', disabled = false, error, loading = false,
}: SeparatorProps): JSX.Element {
  const vertical = orientation === 'vertical';
  const line = `1px ${loading ? 'dashed' : 'solid'} ${error !== undefined ? 'var(--state-blocking)' : 'var(--border-hairline)'}`;
  return (
    <div style={{ display: 'flex', flexDirection: vertical ? 'row' : 'column', gap: SPACE.xs, minHeight: vertical ? SPACE.xl : undefined }}>
      <div
        {...f6('separator', loading)}
        role="separator"
        aria-orientation={orientation}
        aria-disabled={disabled ? true : undefined}
        style={{
          ...(vertical ? { borderLeft: line, alignSelf: 'stretch' } : { borderTop: line, width: '100%' }),
          opacity: disabled ? 0.55 : 1,
        }}
      />
      {error !== undefined && <span style={{ fontSize: TEXT.micro, color: 'var(--state-blocking)' }}>{error}</span>}
    </div>
  );
}
