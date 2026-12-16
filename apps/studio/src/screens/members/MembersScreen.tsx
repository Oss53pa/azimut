/**
 * AUTH.7 (O3) — `/organisation/membres` : les membres de l'organisation
 * courante et ses invitations en attente, pour son administrateur.
 *
 * Le gabarit des écrans de module : en-tête et actions, rangée
 * d'indicateurs, registre avec inspecteur, puis le panneau des invitations.
 * Inviter, révoquer, désactiver, réinitialiser ; aucun compte n'est supprimé
 * (M00.PL4). L'écran ne s'ouvre qu'à l'`admin`, par commodité : chaque
 * lecture passe par la politique de ligne et chaque acte par une fonction qui
 * refuse d'elle-même tout autre appelant (0107, 0108).
 */
import { type JSX, useCallback, useMemo, useState } from 'react';
import { Button, Dialog, StateBanner, SPACE, TEXT } from '../../components/ui/index.js';
import { MetricRow, Note, ScreenHeader } from '../../app/templates/index.js';
import type { Metric, ScreenAction } from '../../app/templates/index.js';
import { useI18n } from '../../i18n/useI18n.js';
import type { Translate } from '../../i18n/i18n-context.js';
import type { UiMessageKey } from '../../i18n/messages.js';
import { useSessionIdentity } from '../../auth/identity.js';
import type { MembershipRole } from '../../auth/identity.js';
import { appPostgrestConfig } from '../../data/config.js';
import { appAccountsConfig } from '../../auth/accounts-config.js';
import { createInvitation, deactivateMember, resetMember, revokeInvitation } from '../../auth/accounts-api.js';
import type { AccountFailure, Member, PendingInvitation } from '../../auth/accounts-api.js';
import { invitationLink } from '../../auth/public-entry.js';
import { navigateTo } from '../../app/useCurrentRoute.js';
import { useMembers } from './use-members.js';
import type { MembersLoad, Notice, NoticeAct } from './use-members.js';
import { MembersRegister } from './MembersRegister.js';
import type { MemberAct } from './MembersRegister.js';
import { InvitationsPanel } from './InvitationsPanel.js';
import { InviteDialog } from './InviteDialog.js';
import { LinkDialog } from './LinkDialog.js';
import { memberName } from './member-name.js';

type OneTimeLink = { readonly title: string; readonly body: string; readonly link: string };
type Pending = { readonly act: MemberAct; readonly member: Member };

const failureKey = (failure: AccountFailure): UiMessageKey => `shell.members.failure.${failure}`;
const PAGE = { padding: '24px 32px', maxWidth: 1280, width: '100%', boxSizing: 'border-box' } as const;

export function MembersScreen(): JSX.Element {
  const { t } = useI18n();
  const identity = useSessionIdentity();
  if (identity.userId === null || identity.actor !== 'admin') {
    return (
      <main style={PAGE}>
        <ScreenHeader
          eyebrow={t('shell.members.eyebrow')} title={t('shell.members.nav')} subtitle={t('shell.members.subtitle')}
          actions={[{ id: 'back', label: t('shell.members.back'), onSelect: () => { navigateTo('/'); } }]}
        />
        <StateBanner severity="warning" message={t('shell.members.not_admin')} />
      </main>
    );
  }
  return <MembersAdmin orgId={identity.orgId} selfId={identity.userId} />;
}

function metricsOf(load: MembersLoad, now: number, t: Translate): readonly Metric[] {
  if (load.status !== 'ready') return [];
  const active = load.members.filter(m => m.deactivatedAt === null).length;
  const expired = load.invitations.filter(i => Date.parse(i.expiresAt) <= now).length;
  return [
    { id: 'active', label: t('shell.members.metric.active'), value: String(active) },
    { id: 'deactivated', label: t('shell.members.metric.deactivated'), value: String(load.members.length - active) },
    { id: 'pending', label: t('shell.members.metric.pending'), value: String(load.invitations.length - expired) },
    {
      id: 'expired', label: t('shell.members.metric.expired'), value: String(expired),
      ...(expired > 0 ? { severity: 'warning' as const } : {}),
    },
  ];
}

function MembersAdmin({ orgId, selfId }: { readonly orgId: string; readonly selfId: string }): JSX.Element {
  const { t } = useI18n();
  const config = useMemo(() => appPostgrestConfig(), []);
  const accounts = useMemo(() => appAccountsConfig(), []);
  const { load, reload } = useMembers(config, orgId);
  const now = useMemo(() => (load.status === 'ready' ? Date.now() : 0), [load]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [inviting, setInviting] = useState(false);
  const [link, setLink] = useState<OneTimeLink | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);

  const run = useCallback(async (act: NoticeAct): Promise<void> => {
    setBusy(true);
    setNotice(null);
    const next = await act();
    setBusy(false);
    setNotice(next);
    reload();
  }, [reload]);

  const onInvite = useCallback(async (email: string, role: MembershipRole): Promise<boolean> => {
    if (config === null) return false;
    let created = false;
    await run(async () => {
      const out = await createInvitation(config, orgId, email, role);
      if (!out.ok) return { severity: 'blocking', key: failureKey(out.failure) };
      created = true;
      setInviting(false);
      setLink({
        title: t('shell.members.link.invite_title'),
        body: t('shell.members.link.invite_body', { email }),
        link: invitationLink(location.origin, out.value),
      });
      return null;
    });
    return created;
  }, [config, orgId, run, t]);

  const onRevoke = useCallback((invitation: PendingInvitation): void => {
    if (config === null) return;
    void run(async () => {
      const out = await revokeInvitation(config, invitation.id);
      return out.ok ? { severity: 'valid', key: 'shell.members.done.revoked' } : { severity: 'blocking', key: failureKey(out.failure) };
    });
  }, [config, run]);

  const onAct = useCallback((act: MemberAct, member: Member): void => { setPending({ act, member }); }, []);

  function confirm(target: Pending): void {
    setPending(null);
    void run(async (): Promise<Notice | null> => {
      if (target.act === 'deactivate') {
        if (config === null) return { severity: 'blocking', key: 'shell.members.failure.unavailable' };
        const out = await deactivateMember(config, orgId, target.member.userId);
        return out.ok ? { severity: 'valid', key: 'shell.members.done.deactivated' } : { severity: 'blocking', key: failureKey(out.failure) };
      }
      if (accounts === null) return { severity: 'blocking', key: 'shell.members.failure.no_function' };
      const out = await resetMember(accounts, orgId, target.member.userId, target.act === 'reset_password' ? 'password' : 'mfa');
      if (!out.ok) return { severity: 'blocking', key: failureKey(out.failure) };
      if (out.value === null) return { severity: 'valid', key: 'shell.members.done.reset_mfa' };
      setLink({ title: t('shell.members.link.reset_title'), body: t('shell.members.link.reset_body'), link: out.value });
      return null;
    });
  }

  const actions: readonly ScreenAction[] = [
    { id: 'back', label: t('shell.members.back'), onSelect: () => { navigateTo('/'); } },
    { id: 'reload', label: t('shell.members.reload'), onSelect: reload },
    {
      id: 'invite', label: t('shell.members.invite.open'), primary: true,
      disabled: config === null, onSelect: () => { setNotice(null); setInviting(true); },
    },
  ];

  return (
    <main style={PAGE}>
      <ScreenHeader
        eyebrow={t('shell.members.eyebrow')} title={t('shell.members.nav')} subtitle={t('shell.members.subtitle')}
        actions={actions}
      />
      <div style={{ display: 'grid', gap: SPACE.sm, marginBottom: SPACE.md }}>
        {notice !== null && !inviting && <StateBanner severity={notice.severity} message={t(notice.key)} />}
        {load.status === 'loading' && <StateBanner severity="info" message={t('shell.members.loading')} />}
        {load.status === 'failed' && <StateBanner severity="blocking" message={t('shell.members.load_failed')} />}
      </div>
      {load.status === 'ready' && (
        <div style={{ display: 'grid', gap: SPACE.lg }}>
          <MetricRow metrics={metricsOf(load, now, t)} />
          <MembersRegister members={load.members} selfId={selfId} busy={busy} onAct={onAct} />
          <InvitationsPanel invitations={load.invitations} now={now} busy={busy} onRevoke={onRevoke} />
        </div>
      )}
      <Note>{t('shell.members.note')}</Note>
      {inviting && (
        <InviteDialog
          busy={busy} onInvite={onInvite} onClose={() => { setInviting(false); }}
          failure={notice?.severity === 'blocking' ? t(notice.key) : undefined}
        />
      )}
      {pending !== null && (
        <Dialog
          title={t(`shell.members.confirm.${pending.act}.title`)}
          onClose={() => { setPending(null); }}
          actions={(
            <>
              <Button rank="secondary" onClick={() => { setPending(null); }}>{t('shell.members.confirm.cancel')}</Button>
              <Button rank="primary" onClick={() => { confirm(pending); }}>{t('shell.members.confirm.ok')}</Button>
            </>
          )}
        >
          <p style={{ margin: 0, fontSize: TEXT.body, lineHeight: 1.5 }}>
            {t(`shell.members.confirm.${pending.act}.body`, { name: memberName(pending.member, t) })}
          </p>
        </Dialog>
      )}
      {link !== null && <LinkDialog {...link} onClose={() => { setLink(null); }} />}
    </main>
  );
}
