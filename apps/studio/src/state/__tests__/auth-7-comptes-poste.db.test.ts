import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { createConnection, deleteOrgFixture, enrolFixtureMembers, asFixture } from '@azimut/db';
import { startAuthService, startPostgrest, signToken, totpNow } from '@azimut/db/harness';
import type { AuthService, Harness } from '@azimut/db/harness';
import { createAuthClient } from '../../auth/auth-config.js';
import { setAccessTokenSource } from '../../auth/access-token.js';
import { loadMemberships } from '../../auth/load-memberships.js';
import {
  acceptInvitation, acceptWithNewAccount, createInvitation, deactivateMember, loadInvitations,
  loadMembers, previewInvitation, resetMember,
} from '../../auth/accounts-api.js';
import { publicEntryOf } from '../../auth/public-entry.js';
import { MAX_NEW_PASSWORD_BYTES, newPasswordInput } from '../../auth/account-input.js';
import { recoveryFailureKey } from '../../auth/account-messages.js';

/**
 * AUTH.7 — le code des écrans de comptes du studio, contre le vrai service
 * d'authentification, le vrai PostgREST et la fonction `comptes` exécutée par
 * Deno : inviter, voir le lien, créer le compte et accepter, accepter sous un
 * compte existant, réinitialiser la phrase de passe jusqu'au bout du lien,
 * désactiver. Ce que la page ferait, sans la page.
 */
const dsn = process.env['AZIMUT_TEST_AUTH_DATABASE_URL'] ?? '';
const authDbUri = process.env['AZIMUT_TEST_AUTH_DB_URI'] ?? '';
const authBinary = process.env['AZIMUT_TEST_AUTH_BINARY'] ?? '';
const postgrestBinary = process.env['AZIMUT_TEST_POSTGREST'] ?? '';
const postgrestDbUri = process.env['AZIMUT_TEST_AUTH_POSTGREST_DB_URI'] ?? '';
const deno = process.env['AZIMUT_TEST_DENO'] ?? '';
const jwtSecret = process.env['AZIMUT_TEST_JWT_SECRET'] ?? '';

const runnable = [dsn, authDbUri, jwtSecret, postgrestDbUri].every(v => v !== '')
  && [authBinary, postgrestBinary, deno].every(b => b !== '' && existsSync(b));

const HERE = dirname(fileURLToPath(import.meta.url));
const ENTRY = resolve(HERE, '..', '..', '..', '..', '..', 'supabase', 'functions', 'comptes', 'index.ts');
const FN_PORT = 9992;
const ORG = randomUUID();
const PASSWORD = 'phrase-de-passe-du-poste-o3';
const NEW_PASSWORD = 'nouvelle-phrase-du-poste-o3';

let db: ReturnType<typeof createConnection>;
let auth: AuthService;
let rest: Harness;
let fn: ChildProcess;
let adminId = '';
let adminToken: string | null = null;
let releaseAdmin: () => void = () => undefined;

const anonKey = (): string => signToken('', 'anon');
const restConfig = () => ({ url: rest.url, apiKey: anonKey(), schema: 'azimut' });
const fnConfig = () => ({ url: `http://127.0.0.1:${String(FN_PORT)}`, apiKey: anonKey() });
const gotrue = () => createAuthClient({ url: auth.url, apiKey: anonKey() }, null);
const uniqueEmail = (label: string): string => `auth7-${label}-${Date.now().toString(36)}@example.invalid`;

async function startFunction(): Promise<void> {
  fn = spawn(deno, ['run', '--allow-net', '--allow-env', ENTRY], {
    env: {
      DENO_NO_UPDATE_CHECK: '1',
      PORT: String(FN_PORT),
      HOSTNAME: '127.0.0.1',
      AZIMUT_AUTH_URL: auth.url,
      AZIMUT_REST_URL: rest.url,
      SUPABASE_ANON_KEY: anonKey(),
      SUPABASE_SERVICE_ROLE_KEY: signToken('', 'service_role'),
      AZIMUT_ALLOWED_ORIGIN: 'http://atelier.example.invalid',
      AZIMUT_ACCOUNTS_RATE_PER_MINUTE: '100',
    },
    stdio: 'ignore',
  });
  const deadline = Date.now() + 30_000;
  for (;;) {
    if (Date.now() > deadline) throw new Error('la fonction n’a pas répondu dans le délai imparti');
    try {
      if ((await fetch(fnConfig().url, { method: 'OPTIONS' })).status === 204) return;
    } catch {
      // Pas encore en écoute.
    }
    await new Promise(r => setTimeout(r, 200));
  }
}

/** Un compte du banc, inscrit et rendu à son identifiant. */
async function signUp(email: string): Promise<string> {
  const client = gotrue();
  const { data, error } = await client.signUp({ email, password: PASSWORD });
  expect(error).toBeNull();
  await client.signOut();
  return data.user?.id ?? '';
}

describe.runIf(runnable)('AUTH.7 — les écrans de comptes, contre les vrais services', () => {
  beforeAll(async () => {
    db = createConnection(dsn);
    auth = await startAuthService({ binary: authBinary, dbUri: authDbUri, port: 9993 });
    rest = await startPostgrest({ binary: postgrestBinary, dbUri: postgrestDbUri, port: 3993 });
    await startFunction();
    await db.unsafe(asFixture(`insert into azimut.organization(id,name,slug)
      values ('${ORG}','Comptes du poste','auth7-${Date.now().toString(36)}')`));

    // L'administrateur, en second facteur (0080) : sans lui, la base ne lui
    // ouvre rien, et c'est ce qu'il faut pour gérer les membres.
    const adminEmail = uniqueEmail('admin');
    adminId = await signUp(adminEmail);
    await enrolFixtureMembers(text => db.unsafe(text), [{ orgId: ORG, userId: adminId, role: 'admin' }]);
    const client = gotrue();
    expect((await client.signInWithPassword({ email: adminEmail, password: PASSWORD })).error).toBeNull();
    const enrolled = await client.mfa.enroll({ factorType: 'totp' });
    const verified = await client.mfa.challengeAndVerify({
      factorId: enrolled.data?.id ?? '', code: totpNow(enrolled.data?.totp.secret ?? ''),
    });
    expect(verified.error).toBeNull();
    adminToken = (await client.getSession()).data.session?.access_token ?? null;
    releaseAdmin = setAccessTokenSource(() => adminToken);
  }, 120_000);

  afterAll(async () => {
    releaseAdmin();
    fn.kill('SIGTERM');
    await rest.stop();
    await auth.stop();
    await deleteOrgFixture(text => db.unsafe(text), text => db.unsafe(text), [ORG], { keepAuditLog: true });
    await db.end();
  });

  let memberId = '';
  let memberEmail = '';

  it('invite, montre le lien, crée le compte et accepte', async () => {
    memberEmail = uniqueEmail('recrue');
    const created = await createInvitation(restConfig(), ORG, memberEmail, 'designer');
    expect(created.ok).toBe(true);
    const token = created.ok ? created.value : '';
    const pending = await loadInvitations(restConfig(), ORG);
    expect(pending.ok && pending.value.map(i => i.email)).toEqual([memberEmail]);

    // La page d'invitation, sans session : la clé publiable seule.
    const preview = await previewInvitation(restConfig(), token);
    expect(preview).toMatchObject({ ok: true, value: { organizationName: 'Comptes du poste', role: 'designer', email: memberEmail } });

    const input = newPasswordInput(PASSWORD, PASSWORD);
    expect(input.ok).toBe(true);
    expect(await acceptWithNewAccount(fnConfig(), token, PASSWORD)).toEqual({ ok: true, value: true });
    expect(await previewInvitation(restConfig(), token)).toEqual({ ok: true, value: null });

    const session = await gotrue().signInWithPassword({ email: memberEmail, password: PASSWORD });
    expect(session.error).toBeNull();
    memberId = session.data.user?.id ?? '';
    const token2 = session.data.session?.access_token ?? null;
    const release = setAccessTokenSource(() => token2);
    try {
      expect(await loadMemberships(restConfig(), memberId))
        .toEqual([{ orgId: ORG, orgName: 'Comptes du poste', role: 'designer' }]);
      // Un non-administrateur qui tenterait d'inviter : la base refuse.
      expect(await createInvitation(restConfig(), ORG, uniqueEmail('x'), 'designer'))
        .toEqual({ ok: false, failure: 'refused' });
    } finally {
      // Une seule source à la fois : la retirer laisse le poste sans jeton,
      // et celle de l'administrateur est reposée pour la suite.
      release();
      releaseAdmin = setAccessTokenSource(() => adminToken);
    }
  });

  it('accepte sous un compte qui existe déjà, après connexion', async () => {
    const email = uniqueEmail('existant');
    await signUp(email);
    const created = await createInvitation(restConfig(), ORG, email, 'auditor');
    const token = created.ok ? created.value : '';
    expect(await acceptWithNewAccount(fnConfig(), token, PASSWORD)).toEqual({ ok: false, failure: 'account_exists' });

    const client = gotrue();
    const { data, error } = await client.signInWithPassword({ email, password: PASSWORD });
    expect(error).toBeNull();
    expect(await acceptInvitation(restConfig(), token, data.session?.access_token ?? '')).toEqual({ ok: true, value: true });
    const members = await loadMembers(restConfig(), ORG);
    expect(members.ok && members.value.find(m => m.userId === data.user?.id)?.role).toBe('auditor');
  });

  it('réinitialise la phrase de passe jusqu’au bout du lien', async () => {
    const reset = await resetMember(fnConfig(), ORG, memberId, 'password');
    expect(reset.ok).toBe(true);
    const link = reset.ok ? reset.value ?? '' : '';

    // Le lien passe par le service, qui renvoie au site avec la session de
    // récupération dans le fragment : ce que la page lit.
    const verified = await fetch(link, { redirect: 'manual' });
    const location = verified.headers.get('location') ?? '';
    const entry = publicEntryOf('/', new URL(location).hash);
    expect(entry?.kind).toBe('recovery');
    if (entry?.kind !== 'recovery') return;

    const client = gotrue();
    expect((await client.setSession({ access_token: entry.accessToken, refresh_token: entry.refreshToken })).error).toBeNull();
    const weak = await client.updateUser({ password: 'a' });
    expect(recoveryFailureKey(weak.error?.code)).toBe('shell.password.weak');
    // Au-delà de ce que bcrypt garde, le service refuse : la borne de la saisie est la sienne.
    const tooLong = 'a'.repeat(MAX_NEW_PASSWORD_BYTES + 1);
    expect(newPasswordInput(tooLong, tooLong)).toEqual({ ok: false, refusal: 'too_long' });
    expect((await client.updateUser({ password: tooLong })).error).not.toBeNull();
    expect((await client.updateUser({ password: NEW_PASSWORD })).error).toBeNull();

    expect((await gotrue().signInWithPassword({ email: memberEmail, password: PASSWORD })).error).not.toBeNull();
    expect((await gotrue().signInWithPassword({ email: memberEmail, password: NEW_PASSWORD })).error).toBeNull();
    // Le lien ne sert qu'une fois.
    const again = await fetch(link, { redirect: 'manual' });
    expect(publicEntryOf('/', new URL(again.headers.get('location') ?? 'http://x/').hash)?.kind).not.toBe('recovery');
  });

  it('réinitialise le second facteur, sans lien', async () => {
    expect(await resetMember(fnConfig(), ORG, memberId, 'mfa')).toEqual({ ok: true, value: null });
  });

  it('désactive, sans jamais retirer le dernier administrateur', async () => {
    expect(await deactivateMember(restConfig(), ORG, adminId)).toEqual({ ok: false, failure: 'last_admin' });
    expect(await deactivateMember(restConfig(), ORG, memberId)).toEqual({ ok: true, value: true });
    const members = await loadMembers(restConfig(), ORG);
    expect(members.ok && members.value.find(m => m.userId === memberId)?.deactivatedAt).not.toBeNull();
    const refused = await gotrue().signInWithPassword({ email: memberEmail, password: NEW_PASSWORD });
    expect(refused.error?.status).toBe(403);
  });
});
