/**
 * AUTH.7 — inviter, dans la boîte de dialogue des créations de l'application
 * (« Nouveau site », « Nouveau client ») : une adresse et un rôle. La base
 * crée l'invitation et rend le jeton une seule fois (0108).
 */
import { type JSX, useState } from 'react';
import { Button, Dialog, SelectField, TextField, SPACE } from '../../components/ui/index.js';
import { useI18n } from '../../i18n/useI18n.js';
import type { UiMessageKey } from '../../i18n/messages.js';
import { MEMBERSHIP_ROLES } from '../../auth/accounts-api.js';
import type { MembershipRole } from '../../auth/identity.js';
import { inviteEmailInput } from '../../auth/account-input.js';
import { MAX_EMAIL_LENGTH } from '../../auth/sign-in-input.js';
import type { InviteAct } from './use-members.js';

function isRole(value: string): value is MembershipRole {
  return (MEMBERSHIP_ROLES as readonly string[]).includes(value);
}

export function InviteDialog({ busy, onInvite, onClose, failure }: {
  readonly busy: boolean;
  /** Le refus de la base, dit dans la boîte. */
  readonly failure?: string | undefined;
  readonly onInvite: InviteAct;
  readonly onClose: () => void;
}): JSX.Element {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<MembershipRole>('designer');
  const [refusal, setRefusal] = useState<UiMessageKey | null>(null);

  function submit(): void {
    const input = inviteEmailInput(email);
    if (!input.ok) { setRefusal(`shell.members.refusal.${input.refusal}`); return; }
    setRefusal(null);
    void onInvite(input.value, role);
  }

  return (
    <Dialog
      title={t('shell.members.invite.open')}
      onClose={onClose}
      error={failure}
      loading={busy}
      actions={(
        <>
          <Button rank="secondary" onClick={onClose}>{t('shell.members.invite.cancel')}</Button>
          <Button rank="primary" onClick={submit} disabled={busy}>
            {busy ? t('shell.members.invite.submitting') : t('shell.members.invite.submit')}
          </Button>
        </>
      )}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: SPACE.lg }}>
        <TextField
          label={t('shell.members.invite.email')} value={email} onChange={setEmail}
          inputType="email" autoComplete="off" maxLength={MAX_EMAIL_LENGTH} disabled={busy} autoFocus
          hint={t('shell.members.invite.hint')}
          error={refusal === null ? undefined : t(refusal)}
          onKey={(key) => { if (key === 'Enter') submit(); }}
        />
        <SelectField
          label={t('shell.members.invite.role')} value={role} disabled={busy}
          options={MEMBERSHIP_ROLES.map(r => ({ value: r, label: t(`shell.auth.role.${r}`) }))}
          onChange={(value) => { if (isRole(value)) setRole(value); }}
        />
      </div>
    </Dialog>
  );
}
