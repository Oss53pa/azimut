import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import postgres from 'postgres';
import type { Sql } from 'postgres';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { startAuthService } from '../auth-harness.js';
import type { AuthService } from '../auth-harness.js';
import { deleteOrgFixture } from '../fixture-cleanup.js';
import { asFixture } from '../fixture-role.js';
import { enrolFixtureMembers } from '../fixture-membership.js';

/**
 * AUTH.7 — O3 : « Un compte désactivé ne peut plus se connecter. » Éprouvé
 * contre le vrai service d'authentification, configuré avec le hook de 0108.
 *
 * La désactivation est journalisée (A12.3) : le décor emploie des
 * organisations propres à l'exécution, et leurs entrées de journal restent
 * (`keepAuditLog`).
 */
const dsn = process.env['AZIMUT_TEST_AUTH_DATABASE_URL'] ?? '';
const authDbUri = process.env['AZIMUT_TEST_AUTH_DB_URI'] ?? '';
const authBinary = process.env['AZIMUT_TEST_AUTH_BINARY'] ?? '';
const jwtSecret = process.env['AZIMUT_TEST_JWT_SECRET'] ?? '';

const runnable = dsn !== '' && authDbUri !== '' && jwtSecret !== ''
  && authBinary !== '' && existsSync(authBinary);
const required = (process.env['AZIMUT_REQUIRE_AUTH'] ?? '') !== '';

const PASSWORD = 'phrase-de-passe-du-banc-o3';
const ORG = randomUUID();
const OTHER_ORG = randomUUID();
const ADMIN = randomUUID();

let client: Sql;
let auth: AuthService;

type Grant = { readonly status: number; readonly body: Record<string, unknown> };

async function token(body: Record<string, string>, grant: string): Promise<Grant> {
  const response = await fetch(`${auth.url}/token?grant_type=${grant}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() as Record<string, unknown> };
}

async function signUp(email: string): Promise<string> {
  const response = await fetch(`${auth.url}/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  expect(response.status).toBe(200);
  const session = await token({ email, password: PASSWORD }, 'password');
  return String((session.body['user'] as Record<string, unknown>)['id']);
}

/** L'admin du décor désactive un membre, par la fonction de 0108. */
async function deactivate(org: string, userId: string): Promise<void> {
  await client.begin(async tx => {
    await tx`set local role authenticated`;
    await tx`select set_config('azimut.current_user_id', ${ADMIN}, true)`;
    await tx`select azimut.deactivate_member(${org}, ${userId})`;
  });
}

/** Un acte de l'admin du décor, par une fonction de 0108 ; rend la colonne `t`. */
async function asAdmin(act: (tx: postgres.TransactionSql) => Promise<readonly Record<string, unknown>[]>): Promise<string> {
  return client.begin(async tx => {
    await tx`set local role authenticated`;
    await tx`select set_config('azimut.current_user_id', ${ADMIN}, true)`;
    const [row] = await act(tx);
    return String(row?.['t'] ?? '');
  });
}

describe.runIf(runnable)('AUTH.7 — un compte désactivé ne se connecte plus', () => {
  beforeAll(async () => {
    client = postgres(dsn, { onnotice: () => undefined });
    auth = await startAuthService({ binary: authBinary, dbUri: authDbUri, port: 9996 });
    const suffix = Date.now().toString(36);
    await client.unsafe(asFixture(`
      insert into azimut.organization(id,name,slug)
        values ('${ORG}','O3 départ','o3-${suffix}'), ('${OTHER_ORG}','O3 autre','o3b-${suffix}')
    `));
    await enrolFixtureMembers(text => client.unsafe(text), [
      { orgId: ORG, userId: ADMIN, role: 'admin' },
      { orgId: OTHER_ORG, userId: ADMIN, role: 'admin' },
    ]);
  }, 60_000);

  afterAll(async () => {
    await auth.stop();
    await deleteOrgFixture(text => client.unsafe(text), text => client.unsafe(text), [ORG, OTHER_ORG],
      { keepAuditLog: true });
    await client.end();
  });

  it('refuse la connexion et le rafraîchissement, sans rien dire de plus', async () => {
    const email = `o3-depart-${Date.now().toString(36)}@example.invalid`;
    const userId = await signUp(email);
    await enrolFixtureMembers(text => client.unsafe(text), [{ orgId: ORG, userId, role: 'designer' }]);
    const before = await token({ email, password: PASSWORD }, 'password');
    expect(before.status).toBe(200);

    await deactivate(ORG, userId);

    const login = await token({ email, password: PASSWORD }, 'password');
    const refresh = await token({ refresh_token: String(before.body['refresh_token']) }, 'refresh_token');
    for (const refused of [login, refresh]) {
      expect(refused.status).toBe(403);
      expect(refused.body['access_token']).toBeUndefined();
      expect(JSON.stringify(refused.body)).not.toContain(ORG);
    }
  });

  it('garde la connexion de qui reste actif dans une autre organisation', async () => {
    const email = `o3-reste-${Date.now().toString(36)}@example.invalid`;
    const userId = await signUp(email);
    await enrolFixtureMembers(text => client.unsafe(text), [
      { orgId: ORG, userId, role: 'designer' },
      { orgId: OTHER_ORG, userId, role: 'designer' },
    ]);
    await deactivate(ORG, userId);
    expect((await token({ email, password: PASSWORD }, 'password')).status).toBe(200);
  });
  it('rouvre la connexion de qui est réinvité, le temps que l’invitation vaut', async () => {
    const email = `o3-retour-${Date.now().toString(36)}@example.invalid`;
    const userId = await signUp(email);
    await enrolFixtureMembers(text => client.unsafe(text), [{ orgId: ORG, userId, role: 'designer' }]);
    await deactivate(ORG, userId);
    expect((await token({ email, password: PASSWORD }, 'password')).status).toBe(403);

    const invitationToken = await asAdmin(tx => tx`select azimut.create_invitation(${ORG}, ${email}, 'designer') as t`);
    const back = await token({ email, password: PASSWORD }, 'password');
    expect(back.status).toBe(200);

    // Le jeton ainsi rendu ne lit rien tant que l'invitation n'est pas acceptée.
    const visible = await client.begin(async tx => {
      await tx`set local role authenticated`;
      await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: userId, email, aal: 'aal1', role: 'authenticated' })}, true)`;
      return tx`select id from azimut.organization where id = ${ORG}`;
    });
    expect(visible).toHaveLength(0);

    // Révoquée, l'invitation ne rouvre plus rien.
    await asAdmin(tx => tx`select azimut.revoke_invitation((select id from azimut.user_invitation
      where email = ${email} and accepted_at is null)) as t`);
    expect((await token({ email, password: PASSWORD }, 'password')).status).toBe(403);
    expect(invitationToken).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe.runIf(required)('AUTH.7 — la chaîne exécute bien cette suite', () => {
  it('le service d’authentification est disponible là où la chaîne le déclare requis', () => {
    expect(runnable).toBe(true);
  });
});
