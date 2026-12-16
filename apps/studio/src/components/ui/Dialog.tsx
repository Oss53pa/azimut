import { type JSX, type ReactNode, useEffect, useRef } from 'react';
import { SPACE, TEXT } from './tokens.js';
import { f6, type F6StateProps } from './states.js';

/**
 * F6, famille « Superposition » — boîte de dialogue.
 *
 * E6.2 et M7.2 (partie M) veulent que tout soit atteignable au clavier. Une
 * boîte de dialogue qui laisse le focus derrière elle, ou qui ne se ferme pas
 * à l'échappement, rend l'écran inutilisable au clavier seul — et M8 critère 2
 * exige que le parcours entier s'y fasse.
 *
 * Trois obligations, donc : le focus entre à l'ouverture, il ne sort pas tant
 * que la boîte est là, et il revient d'où il venait à la fermeture.
 */
export type DialogProps = F6StateProps & {
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
  /** Les actions, rendues en pied. */
  readonly actions: ReactNode;
  /**
   * Prendre le focus à l'ouverture et le rendre à la fermeture. Vrai pour
   * toute boîte ouverte par un geste ; la galerie de F6, qui en pose sept
   * côte à côte sans geste, le refuse.
   */
  readonly takeFocus?: boolean | undefined;
};

export function Dialog({
  title, onClose, children, actions, disabled = false, error, loading = false, takeFocus = true,
}: DialogProps): JSX.Element {
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    if (!takeFocus) return undefined;
    opener.current = document.activeElement;
    const first = panel.current?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    return () => {
      // Le focus revient d'où il venait : sans cela, il retombe sur le corps
      // du document et la navigation au clavier repart de zéro.
      if (opener.current instanceof HTMLElement) opener.current.focus();
    };
  }, [takeFocus]);

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== 'Tab') return;

    const focusable = [...(panel.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (first === undefined || last === undefined) return;

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        // Le voile `--overlay-scrim`, comme la palette de commandes et l'aide
        // des raccourcis, par décision d'Oss53pa du 16 décembre 2026 ; le
        // panneau garde en plus l'élévation minimale de F4.2. La galerie de
        // F6, qui pose ses boîtes côte à côte sans geste (`takeFocus` faux),
        // n'en reçoit pas : le voile couvrirait ses voisines. Le conteneur
        // intercepte les clics ; `aria-modal` fait le reste pour les
        // technologies d'assistance.
        background: takeFocus ? 'var(--overlay-scrim)' : undefined,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: SPACE.xl,
        zIndex: 10,
      }}
    >
      <div
        ref={panel}
        {...f6('dialog', loading)}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={onKeyDown}
        style={{
          width: 'min(520px, 100%)',
          maxHeight: '100%',
          overflowY: 'auto',
          border: `1px ${loading ? 'dashed' : 'solid'} ${error !== undefined ? 'var(--state-blocking)' : 'var(--border-strong)'}`,
          borderRadius: 6,
          background: 'var(--surface-panel)',
          // F4.2 — l'élévation minimale d'un élément flottant.
          boxShadow: 'var(--shadow-dialog)',
          display: 'flex',
          flexDirection: 'column',
          gap: SPACE.lg,
          padding: SPACE.lg,
          opacity: disabled ? 0.55 : 1,
        }}
      >
        <h2 style={{ margin: 0, fontSize: TEXT.section, fontWeight: 500 }}>{title}</h2>
        {error !== undefined && (
          <p role="alert" style={{ margin: 0, fontSize: TEXT.small, color: 'var(--state-blocking)' }}>{error}</p>
        )}
        {/* Désactivée ou en chargement, la boîte se lit et ses contrôles ne répondent pas. */}
        <fieldset
          disabled={disabled || loading}
          style={{
            border: 0, padding: 0, margin: 0, minWidth: 0, display: 'flex', flexDirection: 'column', gap: SPACE.lg,
            opacity: loading ? 0.55 : 1,
          }}
        >
          {children}
          <div style={{ display: 'flex', gap: SPACE.sm, justifyContent: 'flex-end' }}>
            {actions}
          </div>
        </fieldset>
      </div>
    </div>
  );
}

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]';
