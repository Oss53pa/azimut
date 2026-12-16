/**
 * AUTH.3 — l'écran de connexion.
 *
 * La saisie est bornée avant l'envoi (`sign-in-input.ts`) ; le refus du
 * service se dit d'un seul message, et la saisie reste en place pour être
 * corrigée.
 */
import { type FormEvent, type JSX, useState } from 'react';
import { Button, StateBanner, TextField, SPACE } from '../components/ui/index.js';
import { PublicPage } from './PublicPage.js';
import { useI18n } from '../i18n/useI18n.js';
import type { UiMessageKey } from '../i18n/messages.js';
import { MAX_EMAIL_LENGTH, MAX_PASSWORD_LENGTH, signInInput } from './sign-in-input.js';
import type { AuthSession } from './use-auth-session.js';

export function LoginScreen({ onSignIn }: {
  readonly onSignIn: AuthSession['signIn'];
}): JSX.Element {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<UiMessageKey | null>(null);

  async function submit(event?: FormEvent): Promise<void> {
    event?.preventDefault();
    const input = signInInput(email, password);
    if (!input.ok) { setMessage(`shell.auth.refusal.${input.refusal}`); return; }
    setBusy(true);
    setMessage(null);
    const failure = await onSignIn(input.value);
    setBusy(false);
    if (failure !== null) {
      setPassword('');
      setMessage(failure === 'failed' ? 'shell.auth.failed' : 'shell.auth.unavailable');
    }
  }

  return (
    <PublicPage title={t('shell.auth.title')} intro={t('shell.auth.intro')}>
      <form
        aria-label={t('shell.auth.title')}
        onSubmit={e => { void submit(e); }}
        style={{ display: 'grid', gap: SPACE.lg }}
      >
        {message !== null && <StateBanner severity="blocking" message={t(message)} />}
        <TextField
          label={t('shell.auth.email')} value={email} onChange={setEmail}
          inputType="email" autoComplete="username" maxLength={MAX_EMAIL_LENGTH}
          disabled={busy} autoFocus
        />
        <TextField
          label={t('shell.auth.password')} value={password} onChange={setPassword}
          inputType="password" autoComplete="current-password" maxLength={MAX_PASSWORD_LENGTH}
          disabled={busy}
        />
        <Button rank="primary" type="submit" onClick={() => undefined} disabled={busy}>
          {busy ? t('shell.auth.submitting') : t('shell.auth.submit')}
        </Button>
      </form>
    </PublicPage>
  );
}
