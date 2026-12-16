import { type JSX, type KeyboardEvent, useEffect, useId, useRef } from 'react';
import { Icon, type IconName } from '../Icon.js';
import { SPACE, TEXT } from './tokens.js';
import { f6, type F6StateProps } from './states.js';
import type { F6Key } from './f6.js';

/**
 * F6, famille « Action » — bouton d'icône, menu, menu contextuel.
 */
export type IconButtonProps = F6StateProps & {
  /** L'action, en mots (F9.2 : le texte décrit l'action, pas la forme). */
  readonly label: string;
  readonly icon: IconName;
  readonly onClick: () => void;
  readonly pressed?: boolean | undefined;
};

/**
 * Un bouton dont la seule face est une icône : son nom accessible est
 * l'action. Un écran qui veut la montrer aussi au survol l'enveloppe d'une
 * infobulle de la liste.
 */
export function IconButton({
  label, icon, onClick, pressed, disabled = false, error, loading = false,
}: IconButtonProps): JSX.Element {
  const inert = disabled || loading;
  return (
    <button
      {...f6('icon-button', loading)}
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      aria-invalid={error !== undefined ? true : undefined}
      disabled={disabled}
      aria-disabled={loading ? true : undefined}
      onClick={inert ? undefined : onClick}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: SPACE.xl + SPACE.sm, height: SPACE.xl + SPACE.sm, padding: 0, borderRadius: 4,
        border: `1px ${loading ? 'dashed' : 'solid'} ${error !== undefined ? 'var(--state-blocking)' : loading ? 'var(--border-interactive)' : 'var(--f6-line, transparent)'}`,
        background: pressed === true ? 'var(--surface-sunken)' : 'var(--f6-fill, transparent)',
        color: error !== undefined ? 'var(--state-blocking)' : 'var(--text-primary)',
        opacity: disabled ? 0.55 : 1,
        cursor: disabled ? 'default' : loading ? 'progress' : 'pointer',
      }}
    >
      <Icon name={icon} label={label} />
    </button>
  );
}

export type MenuItem = { readonly id: string; readonly label: string; readonly disabled?: boolean | undefined };

type MenuListProps = F6StateProps & {
  readonly f6Key: F6Key;
  readonly label: string;
  readonly items: readonly MenuItem[];
  readonly onSelect: (id: string) => void;
  readonly onClose: () => void;
  readonly takeFocus: boolean;
  readonly id?: string | undefined;
};

/**
 * La liste d'un menu, commune au menu et au menu contextuel : le motif ARIA
 * `menu`, haut et bas d'une entrée à l'autre, Entrée choisit, Échap ferme.
 * Élévation minimale d'un élément flottant (F4).
 */
function MenuList({
  f6Key, label, items, onSelect, onClose, takeFocus, id, disabled = false, error, loading = false,
}: MenuListProps): JSX.Element {
  const list = useRef<HTMLUListElement>(null);
  const inert = disabled || loading;

  useEffect(() => {
    if (takeFocus) list.current?.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')?.focus();
  }, [takeFocus]);

  function onKeyDown(event: KeyboardEvent<HTMLUListElement>): void {
    const entries = [...(list.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const index = entries.indexOf(document.activeElement as HTMLElement);
    if (event.key === 'Escape') { event.preventDefault(); onClose(); return; }
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step === 0 || entries.length === 0) return;
    event.preventDefault();
    entries[(index + step + entries.length) % entries.length]?.focus();
  }

  return (
    <ul
      ref={list}
      id={id}
      role="menu"
      aria-label={label}
      aria-busy={loading ? true : undefined}
      aria-invalid={error !== undefined ? true : undefined}
      onKeyDown={onKeyDown}
      style={{
        listStyle: 'none', margin: 0, padding: SPACE.xs, minWidth: 180, borderRadius: 6,
        border: `1px ${loading ? 'dashed' : 'solid'} ${error !== undefined ? 'var(--state-blocking)' : 'var(--border-strong)'}`,
        background: 'var(--surface-panel)', boxShadow: 'var(--shadow-float)',
        opacity: disabled ? 0.55 : 1,
      }}
    >
      {items.map(item => {
        const off = inert || item.disabled === true;
        return (
          <li
            key={item.id}
            {...f6(f6Key, loading)}
            role="menuitem"
            tabIndex={-1}
            aria-disabled={off ? true : undefined}
            onClick={off ? undefined : () => { onSelect(item.id); }}
            onKeyDown={off ? undefined : e => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(item.id); }
            }}
            style={{
              padding: '4px 8px', borderRadius: 4, fontSize: TEXT.small,
              background: 'var(--f6-fill, transparent)',
              color: off ? 'var(--text-muted)' : 'var(--text-primary)',
              cursor: off ? 'default' : 'pointer',
            }}
          >
            {item.label}
          </li>
        );
      })}
      {error !== undefined && (
        <li role="presentation" style={{ padding: '4px 8px', fontSize: TEXT.micro, color: 'var(--state-blocking)' }}>{error}</li>
      )}
    </ul>
  );
}

export type MenuProps = F6StateProps & {
  /** Le libellé du bouton qui ouvre le menu. */
  readonly label: string;
  readonly items: readonly MenuItem[];
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onSelect: (id: string) => void;
  /** Prendre le focus à l'ouverture ; la galerie, qui l'ouvre sans geste, le refuse. */
  readonly takeFocus?: boolean | undefined;
};

/** Un bouton qui ouvre une liste d'actions sous lui. */
export function Menu({
  label, items, open, onOpenChange, onSelect, takeFocus = true, disabled = false, error, loading = false,
}: MenuProps): JSX.Element {
  const listId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const close = (): void => { onOpenChange(false); trigger.current?.focus(); };
  return (
    <span style={{ position: 'relative', display: 'inline-flex', flexDirection: 'column', gap: SPACE.xs }}>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        disabled={disabled}
        aria-disabled={loading ? true : undefined}
        aria-invalid={error !== undefined ? true : undefined}
        onClick={disabled || loading ? undefined : () => { onOpenChange(!open); }}
        {...f6('menu', loading)}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: SPACE.xs,
          font: 'inherit', fontSize: TEXT.body, padding: '6px 8px 6px 12px', borderRadius: 4,
          border: `1px ${loading ? 'dashed' : 'solid'} ${error !== undefined ? 'var(--state-blocking)' : 'var(--f6-line, var(--border-interactive))'}`,
          background: 'var(--f6-fill, var(--surface-panel))', color: 'var(--text-primary)',
          opacity: disabled ? 0.55 : 1,
          cursor: disabled ? 'default' : loading ? 'progress' : 'pointer',
        }}
      >
        {label}
        <Icon name="chevD" label={label} />
      </button>
      {open && !disabled && (
        <MenuList
          id={listId} f6Key="menu" label={label} items={items} takeFocus={takeFocus}
          onSelect={id => { onSelect(id); close(); }} onClose={close}
          error={error} loading={loading}
        />
      )}
    </span>
  );
}

export type ContextMenuProps = F6StateProps & {
  readonly label: string;
  readonly items: readonly MenuItem[];
  /** Le point d'ouverture, en pixels de la page : là où le geste a eu lieu. */
  readonly at: { readonly x: number; readonly y: number };
  readonly onSelect: (id: string) => void;
  readonly onClose: () => void;
  readonly takeFocus?: boolean | undefined;
};

/**
 * Le menu ouvert au point d'un geste (clic secondaire, touche Menu). Il se
 * place au point donné, dans le repère de son conteneur positionné.
 */
export function ContextMenu({
  label, items, at, onSelect, onClose, takeFocus = true, disabled = false, error, loading = false,
}: ContextMenuProps): JSX.Element {
  return (
    <div style={{ position: 'absolute', left: at.x, top: at.y, zIndex: 20 }}>
      <MenuList
        f6Key="context-menu" label={label} items={items} takeFocus={takeFocus}
        onSelect={id => { onSelect(id); onClose(); }} onClose={onClose}
        disabled={disabled} error={error} loading={loading}
      />
    </div>
  );
}
