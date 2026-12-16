import { type JSX, type ReactNode, useEffect, useId, useRef } from 'react';
import { Icon } from '../Icon.js';
import { SPACE, TEXT } from './tokens.js';
import { controlBorder, f6, type F6StateProps } from './states.js';
import { Button } from './Button.js';

/**
 * F6, famille « Superposition » — panneau latéral temporaire, sélecteur de
 * fichier.
 */
export type SideSheetProps = F6StateProps & {
  readonly title: string;
  /** Le libellé du bouton de fermeture, déjà traduit. */
  readonly closeLabel: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
  /** Prendre le focus à l'ouverture et le rendre à la fermeture ; la galerie le refuse. */
  readonly takeFocus?: boolean | undefined;
};

/**
 * Un panneau qui glisse du bord droit le temps d'une tâche, sans masquer la
 * zone de travail : il n'est pas modal. Échap le ferme. F4 réserve
 * l'élévation au menu contextuel, à l'infobulle et à la boîte de dialogue :
 * le panneau se détache par son filet, sans ombre. F11 : 240 ms à
 * l'ouverture, l'animation des panneaux de theme.css.
 */
export function SideSheet({
  title, closeLabel, onClose, children, takeFocus = true, disabled = false, error, loading = false,
}: SideSheetProps): JSX.Element {
  const panel = useRef<HTMLElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!takeFocus) return undefined;
    const opener = document.activeElement;
    panel.current?.focus();
    return () => { if (opener instanceof HTMLElement) opener.focus(); };
  }, [takeFocus]);

  return (
    <aside
      ref={panel}
      {...f6('side-sheet', loading)}
      role="complementary"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}
      style={{
        position: 'fixed', top: 0, right: 0, bottom: 0, width: 'min(360px, 100%)', zIndex: 9,
        display: 'flex', flexDirection: 'column', gap: SPACE.md, padding: SPACE.lg,
        background: 'var(--surface-panel)',
        borderLeft: error !== undefined || loading ? controlBorder(error !== undefined, loading) : '1px solid var(--border-strong)',
        animation: 'az-panel var(--duration-panel) ease-out',
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: SPACE.sm }}>
        <h2 id={titleId} style={{ margin: 0, fontSize: TEXT.section, fontWeight: 500 }}>{title}</h2>
        <Button rank="quiet" onClick={onClose}>{closeLabel}</Button>
      </header>
      {error !== undefined && (
        <p role="alert" style={{ margin: 0, fontSize: TEXT.small, color: 'var(--state-blocking)' }}>{error}</p>
      )}
      <fieldset
        disabled={disabled || loading}
        aria-busy={loading ? true : undefined}
        style={{ border: 0, padding: 0, margin: 0, minWidth: 0, fontSize: TEXT.small, opacity: loading ? 0.55 : 1 }}
      >
        {children}
      </fieldset>
    </aside>
  );
}

export type FilePickerProps = F6StateProps & {
  readonly label: string;
  /** Le libellé de l'action, déjà traduit (« Choisir un fichier »). */
  readonly actionLabel: string;
  /** Ce qui est choisi, ou ce qu'il faut choisir, déjà traduit. */
  readonly status: string;
  /** Les types admis, au format de l'attribut `accept`. */
  readonly accept: string;
  readonly onFiles: (files: readonly File[]) => void;
  readonly multiple?: boolean | undefined;
  readonly hint?: string | undefined;
};

/**
 * Le sélecteur de fichier : le champ natif, masqué et retiré de la
 * tabulation, et un bouton qui l'ouvre, au pointeur comme au clavier ; le
 * focus se voit donc sur ce qu'on manipule. `accept` n'est qu'une commodité : le
 * type se vérifie sur les octets, côté serveur, et le nom est régénéré (règles
 * de sécurité du projet). Le composant ne lit pas le fichier.
 */
export function FilePicker({
  label, actionLabel, status, accept, onFiles, multiple = false, hint,
  disabled = false, error, loading = false,
}: FilePickerProps): JSX.Element {
  const input = useRef<HTMLInputElement>(null);
  const statusId = useId();
  const inert = disabled || loading;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: SPACE.xs, minWidth: 0, opacity: disabled ? 0.55 : 1 }}>
      <span style={{ fontSize: TEXT.micro, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-secondary)' }}>
        {label}
      </span>
      <span style={{ display: 'flex', alignItems: 'center', gap: SPACE.sm, flexWrap: 'wrap' }}>
        <input
          ref={input}
          type="file"
          tabIndex={-1}
          aria-hidden="true"
          className="az-visually-hidden"
          accept={accept}
          multiple={multiple}
          disabled={inert}
          onChange={e => { onFiles([...(e.target.files ?? [])]); }}
        />
        <button
          type="button"
          {...f6('file-picker', loading)}
          disabled={disabled}
          aria-disabled={loading ? true : undefined}
          aria-describedby={statusId}
          aria-invalid={error !== undefined ? true : undefined}
          onClick={inert ? undefined : () => { input.current?.click(); }}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: SPACE.xs,
            font: 'inherit', fontSize: TEXT.body, padding: '6px 12px', borderRadius: 4,
            border: controlBorder(error !== undefined, loading),
            background: 'var(--f6-fill, var(--surface-panel))', color: 'var(--text-primary)',
            cursor: disabled ? 'default' : loading ? 'progress' : 'pointer',
          }}
        >
          <Icon name="file" label={actionLabel} />
          {actionLabel}
        </button>
        <span id={statusId} style={{ fontSize: TEXT.small, color: 'var(--text-secondary)' }}>{status}</span>
      </span>
      {hint !== undefined && <span style={{ fontSize: TEXT.micro, color: 'var(--text-muted)' }}>{hint}</span>}
      {error !== undefined && <span style={{ fontSize: TEXT.micro, color: 'var(--state-blocking)' }}>{error}</span>}
    </div>
  );
}
