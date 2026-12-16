/**
 * AUTH.7 — un lien à usage unique, montré une fois : celui d'une invitation
 * ou d'une réinitialisation. Il n'est gardé nulle part ; fermer la boîte
 * l'oublie.
 */
import { type JSX, useState } from 'react';
import { Button, Dialog, StateBanner, SPACE, TEXT, LABEL_STYLE } from '../../components/ui/index.js';
import { useI18n } from '../../i18n/useI18n.js';

export function LinkDialog({ title, body, link, onClose }: {
  readonly title: string;
  readonly body: string;
  readonly link: string;
  readonly onClose: () => void;
}): JSX.Element {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  function copy(): void {
    if (typeof navigator === 'undefined' || navigator.clipboard === undefined) return;
    void navigator.clipboard.writeText(link).then(() => { setCopied(true); }, () => { setCopied(false); });
  }

  return (
    <Dialog
      title={title}
      onClose={onClose}
      actions={(
        <>
          <Button rank="secondary" onClick={onClose}>{t('shell.members.link.close')}</Button>
          <Button rank="primary" onClick={copy}>{t('shell.members.link.copy')}</Button>
        </>
      )}
    >
      <p style={{ margin: 0, fontSize: TEXT.small }}>{body}</p>
      <div style={{ display: 'grid', gap: SPACE.xs }}>
        <span style={LABEL_STYLE}>{t('shell.members.link.label')}</span>
        <code
          data-testid="one-time-link"
          style={{
            fontFamily: 'var(--font-mono)', fontSize: TEXT.small, lineHeight: 1.5, wordBreak: 'break-all',
            userSelect: 'all', padding: `${String(SPACE.sm)}px ${String(SPACE.md)}px`,
            border: '1px solid var(--border-hairline)', borderRadius: 4, background: 'var(--surface-sunken)',
          }}
        >
          {link}
        </code>
      </div>
      {copied && <StateBanner severity="valid" message={t('shell.members.link.copied')} />}
    </Dialog>
  );
}
