/** AUTH.7 — les invitations en attente, révocables ; une invitation échue le dit. */
import { type JSX } from 'react';
import { DataTable, Panel, Tag, SPACE, TEXT } from '../../components/ui/index.js';
import type { Column } from '../../components/ui/index.js';
import { useI18n } from '../../i18n/useI18n.js';
import type { PendingInvitation } from '../../auth/accounts-api.js';

/** Le petit bouton de ligne des registres (« Ouvrir » de la liste des sites). */
const ROW_BUTTON = {
  border: '1px solid var(--border-interactive)', background: 'var(--surface-panel)',
  color: 'var(--text-primary)', borderRadius: 4, padding: '2px 8px',
  fontSize: TEXT.micro, fontFamily: 'inherit', cursor: 'pointer',
} as const;

export function InvitationsPanel({ invitations, now, busy, onRevoke }: {
  readonly invitations: readonly PendingInvitation[];
  readonly now: number;
  readonly busy: boolean;
  readonly onRevoke: (invitation: PendingInvitation) => void;
}): JSX.Element {
  const { t, lang } = useI18n();
  const format = new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' });
  const columns: readonly Column<PendingInvitation>[] = [
    { id: 'email', header: t('shell.members.invitations.col.email'), cell: i => i.email },
    { id: 'role', header: t('shell.members.col.role'), cell: i => t(`shell.auth.role.${i.role}`) },
    {
      id: 'expires', header: t('shell.members.invitations.col.expires'),
      cell: i => (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: SPACE.sm }}>
          {format.format(new Date(i.expiresAt))}
          {Date.parse(i.expiresAt) <= now && <Tag label={t('shell.members.invitations.expired_tag')} severity="warning" />}
        </span>
      ),
    },
    {
      id: 'actions', header: t('shell.members.col.actions'),
      cell: i => (
        <button type="button" disabled={busy} onClick={() => { onRevoke(i); }} style={{ ...ROW_BUTTON, opacity: busy ? 0.45 : 1 }}>
          {t('shell.members.invitations.revoke')}
        </button>
      ),
    },
  ];
  return (
    <Panel title={t('shell.members.invitations.heading')} note={String(invitations.length)} padded={false}>
      <DataTable columns={columns} rows={invitations} rowKey={i => i.id} empty={t('shell.members.invitations.empty')} />
    </Panel>
  );
}
