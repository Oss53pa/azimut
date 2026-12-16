/**
 * AUTH.7 — le cadre des pages qui précèdent toute session : connexion,
 * invitation, nouvelle phrase de passe. La marque comme dans l'en-tête de
 * l'application, puis une carte au gabarit de la boîte de dialogue : titre,
 * texte d'introduction, contenu, action principale.
 */
import { type JSX, type ReactNode } from 'react';
import { Button, TextField, PANEL_STYLE, SPACE, TEXT, LABEL_STYLE } from '../components/ui/index.js';
import { useI18n } from '../i18n/useI18n.js';
import type { UiMessageKey } from '../i18n/messages.js';
import { MAX_NEW_PASSWORD_BYTES } from './account-input.js';

export function PublicPage({ title, intro, children }: {
  readonly title: string;
  readonly intro?: string | undefined;
  readonly children: ReactNode;
}): JSX.Element {
  const { t } = useI18n();
  return (
    <main style={{
      display: 'grid', placeItems: 'center', minHeight: '100vh', boxSizing: 'border-box',
      padding: `${String(SPACE.xl)}px ${String(SPACE.lg)}px`, background: 'var(--surface-page)',
    }}>
      <div style={{ display: 'grid', gap: SPACE.lg, width: 'min(440px, 100%)' }}>
        <div style={{ fontFamily: 'var(--font-brand)', fontSize: TEXT.title, lineHeight: 1, color: 'var(--text-primary)' }}>
          {t('shell.header.product')}
        </div>
        <section aria-label={title} style={{ ...PANEL_STYLE, display: 'grid', gap: SPACE.lg, padding: SPACE.xl }}>
          <div style={{ display: 'grid', gap: SPACE.xs }}>
            <h1 style={{ margin: 0, fontSize: TEXT.section, fontWeight: 500, color: 'var(--text-primary)' }}>{title}</h1>
            {intro !== undefined && (
              <p style={{ margin: 0, fontSize: TEXT.body, lineHeight: 1.5, color: 'var(--text-secondary)' }}>{intro}</p>
            )}
          </div>
          {children}
        </section>
      </div>
    </main>
  );
}

/** Des lignes libellé et valeur, comme l'inspecteur des registres. */
export function SummaryRows({ rows }: {
  readonly rows: readonly { readonly id: string; readonly label: string; readonly value: string }[];
}): JSX.Element {
  return (
    <dl style={{
      margin: 0, display: 'grid', gap: SPACE.sm, padding: `${String(SPACE.md)}px ${String(SPACE.lg)}px`,
      border: '1px solid var(--border-hairline)', borderRadius: 4, background: 'var(--surface-sunken)',
    }}>
      {rows.map(row => (
        <div key={row.id} style={{ display: 'flex', alignItems: 'baseline', gap: SPACE.md }}>
          <dt style={{ ...LABEL_STYLE, flex: '0 0 auto', minWidth: 120 }}>{row.label}</dt>
          <dd style={{ margin: 0, fontSize: TEXT.body, color: 'var(--text-primary)', overflowWrap: 'anywhere' }}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PasswordPair({ labels, password, confirmation, onPassword, onConfirmation, busy }: {
  readonly labels: { readonly password: UiMessageKey; readonly confirmation: UiMessageKey };
  readonly password: string;
  readonly confirmation: string;
  readonly onPassword: (value: string) => void;
  readonly onConfirmation: (value: string) => void;
  readonly busy: boolean;
}): JSX.Element {
  const { t } = useI18n();
  return (
    <>
      <TextField
        label={t(labels.password)} value={password} onChange={onPassword}
        inputType="password" autoComplete="new-password" maxLength={MAX_NEW_PASSWORD_BYTES} disabled={busy} autoFocus
      />
      <TextField
        label={t(labels.confirmation)} value={confirmation} onChange={onConfirmation}
        inputType="password" autoComplete="new-password" maxLength={MAX_NEW_PASSWORD_BYTES} disabled={busy}
      />
    </>
  );
}

/** Le bouton qui quitte la page publique : un chargement entier, qui repart de l'application ordinaire. */
export function OpenAppButton({ label }: { readonly label: string }): JSX.Element {
  return <Button rank="primary" onClick={() => { location.assign('/'); }}>{label}</Button>;
}
