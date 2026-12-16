/**
 * AUTH.7 (O3) — `/invitation#<jeton>` : accepter une invitation.
 *
 * Le lien montre d'abord ce qu'il vaut (`invitation_preview`) : un lien
 * inconnu, expiré, employé ou révoqué se dit d'un seul message. L'invité
 * choisit alors sa phrase de passe, et la fonction serveur crée le compte et
 * accepte en un acte. Si un compte existe déjà pour l'adresse, il se connecte
 * et accepte sous sa propre identité ; la base vérifie que l'adresse de la
 * session est celle de l'invitation.
 */
import { type FormEvent, type JSX, useEffect, useMemo, useState } from 'react';
import type { GoTrueClient } from '@supabase/auth-js';
import { Button, StateBanner, TextField, SPACE, TEXT } from '../components/ui/index.js';
import { useI18n } from '../i18n/useI18n.js';
import type { UiMessageKey } from '../i18n/messages.js';
import { appPostgrestConfig } from '../data/config.js';
import type { PostgrestConfig } from '../data/postgrest-http.js';
import { appAccountsConfig } from './accounts-config.js';
import type { AccountsConfig } from './accounts-config.js';
import { acceptInvitation, acceptWithNewAccount, previewInvitation } from './accounts-api.js';
import type { InvitationPreview } from './accounts-api.js';
import { acceptFailureKey } from './account-messages.js';
import { newPasswordInput } from './account-input.js';
import { MAX_PASSWORD_LENGTH } from './sign-in-input.js';
import { OpenAppButton, PasswordPair, PublicPage, SummaryRows } from './PublicPage.js';

type Load =
  | { readonly status: 'loading' }
  | { readonly status: 'invalid' }
  | { readonly status: 'unavailable' }
  | { readonly status: 'ready'; readonly preview: InvitationPreview };

export function InvitationScreen({ client, token }: {
  readonly client: GoTrueClient | null;
  readonly token: string;
}): JSX.Element {
  const { t } = useI18n();
  const config = useMemo(() => appPostgrestConfig(), []);
  const accounts = useMemo(() => appAccountsConfig(), []);
  const [load, setLoad] = useState<Load>({ status: 'loading' });

  useEffect(() => {
    if (config === null) return undefined;
    let live = true;
    void previewInvitation(config, token).then((out) => {
      if (!live) return;
      if (!out.ok) setLoad({ status: 'unavailable' });
      else setLoad(out.value === null ? { status: 'invalid' } : { status: 'ready', preview: out.value });
    });
    return () => { live = false; };
  }, [config, token]);

  if (config === null || accounts === null || client === null) {
    return <PublicPage title={t('shell.invitation.title')}><StateBanner severity="blocking" message={t('shell.invitation.no_service')} /></PublicPage>;
  }
  return (
    <PublicPage title={t('shell.invitation.title')}>
      {load.status === 'loading' && <p role="status" style={{ margin: 0, fontSize: TEXT.small }}>{t('shell.invitation.loading')}</p>}
      {load.status === 'invalid' && <StateBanner severity="blocking" message={t('shell.invitation.invalid')} />}
      {load.status === 'unavailable' && <StateBanner severity="blocking" message={t('shell.invitation.unavailable')} />}
      {load.status === 'ready' && (
        <Acceptance client={client} config={config} accounts={accounts} token={token} preview={load.preview} />
      )}
    </PublicPage>
  );
}

function Acceptance({ client, config, accounts, token, preview }: {
  readonly client: GoTrueClient;
  readonly config: PostgrestConfig;
  readonly accounts: AccountsConfig;
  readonly token: string;
  readonly preview: InvitationPreview;
}): JSX.Element {
  const { t, lang } = useI18n();
  const [step, setStep] = useState<'new' | 'existing' | 'accepted'>('new');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<UiMessageKey | null>(null);
  const expires = new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeStyle: 'short' }).format(new Date(preview.expiresAt));

  async function createAccount(): Promise<void> {
    const input = newPasswordInput(password, confirmation);
    if (!input.ok) { setMessage(`shell.password.refusal.${input.refusal}`); return; }
    const out = await acceptWithNewAccount(accounts, token, input.value);
    if (out.ok) { setStep('accepted'); return; }
    if (out.failure === 'account_exists') { setStep('existing'); setMessage('shell.invitation.exists'); return; }
    setMessage(acceptFailureKey(out.failure));
  }

  async function signInAndAccept(): Promise<void> {
    if (password === '') { setMessage('shell.password.refusal.required'); return; }
    try {
      const { data, error } = await client.signInWithPassword({ email: preview.email, password });
      if (error !== null) { setMessage('shell.invitation.login.failed'); return; }
      const out = await acceptInvitation(config, token, data.session.access_token);
      if (out.ok) setStep('accepted');
      else setMessage(acceptFailureKey(out.failure));
    } catch {
      setMessage('shell.invitation.unavailable');
    }
  }

  async function submit(event?: FormEvent): Promise<void> {
    event?.preventDefault();
    setBusy(true);
    setMessage(null);
    await (step === 'new' ? createAccount() : signInAndAccept());
    setBusy(false);
    setPassword('');
    setConfirmation('');
  }

  if (step === 'accepted') {
    return (
      <>
        <StateBanner severity="valid" message={t('shell.invitation.accepted')} />
        <OpenAppButton label={t('shell.invitation.continue')} />
      </>
    );
  }

  return (
    <form onSubmit={e => { void submit(e); }} style={{ display: 'grid', gap: SPACE.lg }}>
      <SummaryRows rows={[
        { id: 'org', label: t('shell.invitation.row.org'), value: preview.organizationName },
        { id: 'role', label: t('shell.invitation.row.role'), value: t(`shell.auth.role.${preview.role}`) },
        { id: 'email', label: t('shell.invitation.row.email'), value: preview.email },
        { id: 'expires', label: t('shell.invitation.row.expires'), value: expires },
      ]} />
      {message !== null && (
        <StateBanner severity={message === 'shell.invitation.exists' ? 'info' : 'blocking'} message={t(message)} />
      )}
      {step === 'new' ? (
        <>
          <p style={{ margin: 0, fontSize: TEXT.body, color: 'var(--text-secondary)' }}>{t('shell.invitation.intro_new')}</p>
          <PasswordPair
            labels={{ password: 'shell.invitation.password', confirmation: 'shell.invitation.confirm' }}
            password={password} confirmation={confirmation}
            onPassword={setPassword} onConfirmation={setConfirmation} busy={busy}
          />
        </>
      ) : (
        <TextField
          label={t('shell.invitation.password')} value={password} onChange={setPassword}
          inputType="password" autoComplete="current-password" maxLength={MAX_PASSWORD_LENGTH} disabled={busy} autoFocus
        />
      )}
      <Button rank="primary" type="submit" onClick={() => undefined} disabled={busy}>
        {busy ? t('shell.invitation.submitting')
          : t(step === 'new' ? 'shell.invitation.submit' : 'shell.invitation.login.submit')}
      </Button>
    </form>
  );
}
