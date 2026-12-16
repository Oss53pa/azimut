/**
 * AUTH.7 — la nouvelle phrase de passe, après un lien de réinitialisation.
 *
 * Le lien revient du service d'authentification avec une session de
 * récupération dans le fragment. Elle est confiée au client, qui la garde
 * pour l'onglet comme toute session (`auth-config.ts`), puis la phrase de
 * passe est changée sous cette identité. La robustesse exigée est celle du
 * service, en configuration.
 */
import { type FormEvent, type JSX, useEffect, useState } from 'react';
import type { GoTrueClient } from '@supabase/auth-js';
import { Button, StateBanner, SPACE, TEXT } from '../components/ui/index.js';
import { useI18n } from '../i18n/useI18n.js';
import type { UiMessageKey } from '../i18n/messages.js';
import { newPasswordInput } from './account-input.js';
import { OpenAppButton, PasswordPair, PublicPage } from './PublicPage.js';
import { recoveryFailureKey } from './account-messages.js';

type Step = 'loading' | 'invalid' | 'form' | 'done';

export function RecoveryScreen({ client, session }: {
  readonly client: GoTrueClient | null;
  readonly session: { readonly accessToken: string; readonly refreshToken: string } | null;
}): JSX.Element {
  const { t } = useI18n();
  const [step, setStep] = useState<Step>(client === null || session === null ? 'invalid' : 'loading');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<UiMessageKey | null>(null);

  useEffect(() => {
    if (client === null || session === null) return undefined;
    let live = true;
    void client.setSession({ access_token: session.accessToken, refresh_token: session.refreshToken })
      .then(({ error }) => { if (live) setStep(error === null ? 'form' : 'invalid'); },
        () => { if (live) setStep('invalid'); });
    return () => { live = false; };
  }, [client, session]);

  async function submit(event?: FormEvent): Promise<void> {
    event?.preventDefault();
    if (client === null) return;
    const input = newPasswordInput(password, confirmation);
    if (!input.ok) { setMessage(`shell.password.refusal.${input.refusal}`); return; }
    setBusy(true);
    setMessage(null);
    try {
      const { error } = await client.updateUser({ password: input.value });
      if (error === null) { setStep('done'); return; }
      setMessage(recoveryFailureKey(error.code));
    } catch {
      setMessage('shell.recovery.failed');
    } finally {
      setBusy(false);
      setPassword('');
      setConfirmation('');
    }
  }

  return (
    <PublicPage title={t('shell.recovery.title')} intro={step === 'form' ? t('shell.recovery.intro') : undefined}>
      {step === 'loading' && <p role="status" style={{ margin: 0, fontSize: TEXT.small }}>{t('shell.recovery.loading')}</p>}
      {step === 'invalid' && <StateBanner severity="blocking" message={t('shell.recovery.invalid')} />}
      {step === 'done' && (
        <>
          <StateBanner severity="valid" message={t('shell.recovery.done')} />
          <OpenAppButton label={t('shell.recovery.continue')} />
        </>
      )}
      {step === 'form' && (
        <form onSubmit={e => { void submit(e); }} style={{ display: 'grid', gap: SPACE.lg }}>
          {message !== null && <StateBanner severity="blocking" message={t(message)} />}
          <PasswordPair
            labels={{ password: 'shell.recovery.password', confirmation: 'shell.recovery.confirm' }}
            password={password} confirmation={confirmation}
            onPassword={setPassword} onConfirmation={setConfirmation} busy={busy}
          />
          <Button rank="primary" type="submit" onClick={() => undefined} disabled={busy}>
            {busy ? t('shell.recovery.submitting') : t('shell.recovery.submit')}
          </Button>
        </form>
      )}
    </PublicPage>
  );
}
