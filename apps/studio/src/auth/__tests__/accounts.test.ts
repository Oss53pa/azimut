import { describe, it, expect, vi, afterEach } from 'vitest';
import { forgetFragment, invitationLink, publicEntryOf } from '../public-entry.js';
import { inviteEmailInput, newPasswordInput, MAX_NEW_PASSWORD_BYTES } from '../account-input.js';
import { accountsConfigFrom } from '../accounts-config.js';
import {
  acceptWithNewAccount, createInvitation, deactivateMember, invitationsFrom, membersFrom,
  previewFrom, previewInvitation, resetMember,
} from '../accounts-api.js';
import { acceptFailureKey, recoveryFailureKey } from '../account-messages.js';

/** Valeurs d'essai, jamais des clés ni des jetons réels. */
const KEY = ['valeur', 'essai'].join('-');
const TOKEN = 'ab'.repeat(32);
const ORG = '11111111-1111-4111-8111-111111111111';
const USER = '22222222-2222-4222-8222-222222222222';
const JWT = 'aaa.bbb.ccc';
const REST = { url: 'https://api.example.test/rest/v1', apiKey: KEY, schema: 'azimut' };
const FUNCTIONS = { url: 'https://api.example.test/functions/v1/comptes', apiKey: KEY };

afterEach(() => { vi.unstubAllGlobals(); });

function reply(status: number, body: unknown): Response {
  return new Response(body === undefined ? '' : JSON.stringify(body), { status });
}

function stubFetch(response: Response): ReturnType<typeof vi.fn> {
  const fn = vi.fn().mockResolvedValue(response);
  vi.stubGlobal('fetch', fn);
  return fn;
}

describe('AUTH.7 — les entrées publiques', () => {
  it('lit le jeton d’invitation dans le fragment, et lui seul', () => {
    expect(publicEntryOf('/invitation', `#${TOKEN}`)).toEqual({ kind: 'invitation', token: TOKEN });
    expect(publicEntryOf('/invitation/', `#${TOKEN}`)).toEqual({ kind: 'invitation', token: TOKEN });
    // Mal formé : l'écran dit le lien sans valeur, la base n'est pas interrogée.
    for (const hash of ['', '#court', `#${TOKEN.toUpperCase()}`, `#${TOKEN}&x=1`]) {
      expect(publicEntryOf('/invitation', hash), hash).toEqual({ kind: 'invitation', token: '' });
    }
  });

  it('lit la session de récupération que le service renvoie', () => {
    const fragment = (params: Record<string, string>): string => `#${new URLSearchParams(params).toString()}`;
    const hash = fragment({ access_token: JWT, expires_in: '3600', refresh_token: 'r3fr-esh', token_type: 'bearer', type: 'recovery' });
    expect(publicEntryOf('/', hash)).toEqual({ kind: 'recovery', accessToken: JWT, refreshToken: 'r3fr-esh' });
    expect(publicEntryOf('/', fragment({ access_token: 'pas-un-jeton', refresh_token: 'r', type: 'recovery' })))
      .toEqual({ kind: 'recovery-invalid' });
    expect(publicEntryOf('/', '#error=access_denied&error_code=otp_expired'))
      .toEqual({ kind: 'recovery-invalid' });
  });

  it('laisse passer toute autre adresse vers l’application', () => {
    expect(publicEntryOf('/', '')).toBeNull();
    expect(publicEntryOf('/sites', '#ancre')).toBeNull();
    expect(publicEntryOf('/organisation/membres', '')).toBeNull();
  });

  it('forme le lien d’invitation avec le jeton en fragment', () => {
    expect(invitationLink('https://studio.example.test', TOKEN))
      .toBe(`https://studio.example.test/invitation#${TOKEN}`);
  });

  it('efface le fragment sans recharger', () => {
    const replaceState = vi.fn();
    vi.stubGlobal('location', { hash: `#${TOKEN}`, pathname: '/invitation', search: '?lang=en' });
    vi.stubGlobal('history', { replaceState });
    forgetFragment();
    expect(replaceState).toHaveBeenCalledWith(null, '', '/invitation?lang=en');
  });
});

describe('AUTH.7 — la saisie', () => {
  it('met l’adresse invitée sous la forme que la base exige', () => {
    expect(inviteEmailInput('  Nouvelle.Recrue@Exemple.TEST ')).toEqual({ ok: true, value: 'nouvelle.recrue@exemple.test' });
    expect(inviteEmailInput('')).toEqual({ ok: false, refusal: 'email_required' });
    for (const bad of ['sans-arobase', 'a@b', 'a b@c.d', `${'a'.repeat(250)}@b.cd`]) {
      expect(inviteEmailInput(bad), bad).toEqual({ ok: false, refusal: 'email_invalid' });
    }
  });

  it('refuse une phrase de passe vide, deux saisies qui diffèrent, ou plus que bcrypt ne garde', () => {
    expect(newPasswordInput('', '')).toEqual({ ok: false, refusal: 'required' });
    expect(newPasswordInput('une phrase', 'une autre')).toEqual({ ok: false, refusal: 'mismatch' });
    const long = 'é'.repeat(MAX_NEW_PASSWORD_BYTES / 2 + 1);
    expect(newPasswordInput(long, long)).toEqual({ ok: false, refusal: 'too_long' });
    const fits = 'a'.repeat(MAX_NEW_PASSWORD_BYTES);
    expect(newPasswordInput(fits, fits)).toEqual({ ok: true, value: fits });
  });
});

describe('AUTH.7 — la configuration des fonctions serveur', () => {
  it('rend null sans adresse ou sans clé, et nomme la fonction', () => {
    expect(accountsConfigFrom({})).toBeNull();
    expect(accountsConfigFrom({ VITE_AZIMUT_FUNCTIONS_URL: 'https://f.example.test/functions/v1' })).toBeNull();
    expect(accountsConfigFrom({ VITE_AZIMUT_FUNCTIONS_URL: 'https://f.example.test/functions/v1/', VITE_AZIMUT_API_KEY: KEY }))
      .toEqual({ url: 'https://f.example.test/functions/v1/comptes', apiKey: KEY });
  });
});

describe('AUTH.7 — les réponses relues', () => {
  it('rejette en bloc une ligne de forme inattendue', () => {
    const member = { user_id: USER, role: 'designer', display_name: null, deactivated_at: null };
    expect(membersFrom([member])).toEqual([{ userId: USER, role: 'designer', displayName: null, deactivatedAt: null }]);
    expect(membersFrom([{ ...member, role: 'external_reviewer' }])).toBeNull();
    expect(membersFrom([{ ...member, user_id: 'x' }])).toBeNull();
    const invitation = { id: ORG, email: 'a@b.cd', role: 'admin', expires_at: '2026-12-19T10:00:00Z' };
    expect(invitationsFrom([invitation])).toHaveLength(1);
    expect(invitationsFrom([{ ...invitation, expires_at: null }])).toBeNull();
    expect(previewFrom([{ organization_name: 'O', role: 'vendor', email: 'a@b.cd', expires_at: 'x' }])).not.toBeNull();
    expect(previewFrom([])).toBeNull();
    expect(previewFrom({})).toBeNull();
  });
});

describe('AUTH.7 — les actes', () => {
  it('l’aperçu d’un lien vide ou inconnu ne dit rien de plus que « sans valeur »', async () => {
    const fetchFn = stubFetch(reply(200, []));
    expect(await previewInvitation(REST, '')).toEqual({ ok: true, value: null });
    expect(fetchFn).not.toHaveBeenCalled();
    expect(await previewInvitation(REST, TOKEN)).toEqual({ ok: true, value: null });
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.example.test/rest/v1/rpc/invitation_preview');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({ p_token: TOKEN });
  });

  it('crée une invitation et ne retient qu’un jeton bien formé', async () => {
    stubFetch(reply(200, TOKEN));
    expect(await createInvitation(REST, ORG, 'a@b.cd', 'designer')).toEqual({ ok: true, value: TOKEN });
    stubFetch(reply(200, 'autre-chose'));
    expect(await createInvitation(REST, ORG, 'a@b.cd', 'designer')).toEqual({ ok: false, failure: 'unavailable' });
  });

  it('ne dit que le refus que la base motive', async () => {
    stubFetch(reply(403, { code: '42501', message: 'ACCOUNT.LAST_ADMIN' }));
    expect(await deactivateMember(REST, ORG, USER)).toEqual({ ok: false, failure: 'last_admin' });
    stubFetch(reply(403, { code: '42501', message: 'EDIT.WRITE_REFUSED' }));
    expect(await deactivateMember(REST, ORG, USER)).toEqual({ ok: false, failure: 'refused' });
    stubFetch(reply(403, { message: 'détail interne de la base' }));
    expect(await deactivateMember(REST, ORG, USER)).toEqual({ ok: false, failure: 'refused' });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('réseau')));
    expect(await deactivateMember(REST, ORG, USER)).toEqual({ ok: false, failure: 'unavailable' });
  });

  it('traduit les codes de la fonction serveur, et rien d’autre', async () => {
    stubFetch(reply(409, { error: 'account_exists' }));
    expect(await acceptWithNewAccount(FUNCTIONS, TOKEN, 'p')).toEqual({ ok: false, failure: 'account_exists' });
    stubFetch(reply(500, { error: 'code inconnu' }));
    expect(await acceptWithNewAccount(FUNCTIONS, TOKEN, 'p')).toEqual({ ok: false, failure: 'unavailable' });
    const fetchFn = stubFetch(reply(200, { status: 'accepted' }));
    expect(await acceptWithNewAccount(FUNCTIONS, TOKEN, 'p')).toEqual({ ok: true, value: true });
    const [, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({ action: 'accepter', token: TOKEN, password: 'p' });
  });

  it('rend le lien de réinitialisation, et rien pour le second facteur', async () => {
    stubFetch(reply(200, { status: 'reset', link: 'https://auth.example.test/verify?token=t&type=recovery' }));
    expect(await resetMember(FUNCTIONS, ORG, USER, 'password'))
      .toEqual({ ok: true, value: 'https://auth.example.test/verify?token=t&type=recovery' });
    stubFetch(reply(200, { status: 'reset', link: 'javascript:alert(1)' }));
    expect(await resetMember(FUNCTIONS, ORG, USER, 'password')).toEqual({ ok: false, failure: 'unavailable' });
    stubFetch(reply(200, { status: 'reset' }));
    expect(await resetMember(FUNCTIONS, ORG, USER, 'mfa')).toEqual({ ok: true, value: null });
  });

  it('dit la robustesse insuffisante, et tait les autres motifs', () => {
    expect(acceptFailureKey('weak_password')).toBe('shell.password.weak');
    expect(acceptFailureKey('invalid')).toBe('shell.invitation.failed');
    expect(acceptFailureKey('unavailable')).toBe('shell.invitation.unavailable');
    expect(recoveryFailureKey('weak_password')).toBe('shell.password.weak');
    expect(recoveryFailureKey('same_password')).toBe('shell.recovery.failed');
    expect(recoveryFailureKey(undefined)).toBe('shell.recovery.failed');
  });
});
