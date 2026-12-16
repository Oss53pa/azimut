import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import postgres from 'postgres';
import type { Sql } from 'postgres';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { startPostgrest, signToken } from '../postgrest-harness.js';
import type { Harness } from '../postgrest-harness.js';
import { startAuthService } from '../auth-harness.js';
import type { AuthService } from '../auth-harness.js';
import { deleteOrgFixture } from '../fixture-cleanup.js';
import { asFixture } from '../fixture-role.js';
import { enrolFixtureMembers } from '../fixture-membership.js';

/**
 * AUTH.7 — la fonction serveur `comptes` (QA3), exécutée par Deno, contre le
 * vrai service d'authentification et le vrai PostgREST (décision d'Oss53pa du
 * 16 décembre 2026 : l'environnement d'exécution entre en CI).
 */
const dsn = process.env['AZIMUT_TEST_AUTH_DATABASE_URL'] ?? '';
const authDbUri = process.env['AZIMUT_TEST_AUTH_DB_URI'] ?? '';
const authBinary = process.env['AZIMUT_TEST_AUTH_BINARY'] ?? '';
const postgrestBinary = process.env['AZIMUT_TEST_POSTGREST'] ?? '';
const postgrestDbUri = process.env['AZIMUT_TEST_AUTH_POSTGREST_DB_URI'] ?? '';
const deno = process.env['AZIMUT_TEST_DENO'] ?? '';
const jwtSecret = process.env['AZIMUT_TEST_JWT_SECRET'] ?? '';

const runnable = [dsn, authDbUri, jwtSecret].every(v => v !== '')
  && [authBinary, postgrestBinary, deno].every(b => b !== '' && existsSync(b)) && postgrestDbUri !== '';
const required = (process.env['AZIMUT_REQUIRE_DENO'] ?? '') !== '';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENTRY = resolve(HERE, '..', '..', '..', '..', 'supabase', 'functions', 'comptes', 'index.ts');
const ORIGIN = 'http://atelier.example.invalid';
const PORT = 9994;
const RATE = 20;
const ORG = randomUUID();
const ADMIN = randomUUID();
const PASSWORD = 'phrase-de-passe-du-banc-o3f';

let client: Sql;
let auth: AuthService;
let rest: Harness;
let fn: ChildProcess;
const fnUrl = `http://127.0.0.1:${String(PORT)}`;
let clientIp = 0;

async function call(body: unknown, token?: string, ip?: string): Promise<{ status: number; body: Record<string, unknown> }> {
  clientIp += 1;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-forwarded-for': ip ?? `10.0.0.${String(clientIp)}`,
  };
  if (token !== undefined) headers['Authorization'] = `Bearer ${token}`;
  const response = await fetch(fnUrl, { method: 'POST', headers, body: JSON.stringify(body) });
  return { status: response.status, body: await response.json() as Record<string, unknown> };
}

async function invite(email: string, role: string): Promise<string> {
  return client.begin(async tx => {
    await tx`set local role authenticated`;
    await tx`select set_config('azimut.current_user_id', ${ADMIN}, true)`;
    const [row] = await tx<{ token: string }[]>`select azimut.create_invitation(${ORG}, ${email}, ${role}) as token`;
    return row?.token ?? '';
  });
}

async function signIn(email: string): Promise<{ status: number; token: string; userId: string }> {
  const response = await fetch(`${auth.url}/token?grant_type=password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  const body = await response.json() as { access_token?: string; user?: { id?: string } };
  return { status: response.status, token: body.access_token ?? '', userId: body.user?.id ?? '' };
}

function uniqueEmail(label: string): string {
  return `o3f-${label}-${Date.now().toString(36)}-${String(clientIp)}@example.invalid`;
}

describe.runIf(runnable)('AUTH.7 — la fonction serveur des comptes', () => {
  beforeAll(async () => {
    client = postgres(dsn, { onnotice: () => undefined });
    auth = await startAuthService({ binary: authBinary, dbUri: authDbUri, port: 9995 });
    rest = await startPostgrest({ binary: postgrestBinary, dbUri: postgrestDbUri, port: 3995 });
    fn = spawn(deno, ['run', '--allow-net', '--allow-env', ENTRY], {
      env: {
        DENO_NO_UPDATE_CHECK: '1',
        PORT: String(PORT),
        HOSTNAME: '127.0.0.1',
        AZIMUT_AUTH_URL: auth.url,
        AZIMUT_REST_URL: rest.url,
        SUPABASE_ANON_KEY: signToken('', 'anon'),
        SUPABASE_SERVICE_ROLE_KEY: signToken('', 'service_role'),
        AZIMUT_ALLOWED_ORIGIN: ORIGIN,
        AZIMUT_ACCOUNTS_RATE_PER_MINUTE: String(RATE),
      },
      stdio: 'ignore',
    });
    const deadline = Date.now() + 30_000;
    for (;;) {
      if (Date.now() > deadline) throw new Error('la fonction n’a pas répondu dans le délai imparti');
      try {
        const probe = await fetch(fnUrl, { method: 'OPTIONS' });
        if (probe.status === 204) break;
      } catch {
        // Pas encore en écoute.
      }
      await new Promise(r => setTimeout(r, 200));
    }
    await client.unsafe(asFixture(`insert into azimut.organization(id,name,slug)
      values ('${ORG}','O3 fonction','o3f-${Date.now().toString(36)}')`));
    await enrolFixtureMembers(text => client.unsafe(text), [{ orgId: ORG, userId: ADMIN, role: 'admin' }]);
  }, 90_000);

  afterAll(async () => {
    fn.kill('SIGTERM');
    await rest.stop();
    await auth.stop();
    await deleteOrgFixture(text => client.unsafe(text), text => client.unsafe(text), [ORG], { keepAuditLog: true });
    await client.end();
  });

  it('accepte une invitation : le compte est créé, rattaché, et le lien ne sert plus', async () => {
    const email = uniqueEmail('accepte');
    const token = await invite(email, 'designer');
    const accepted = await call({ action: 'accepter', token, password: PASSWORD });
    expect(accepted).toEqual({ status: 200, body: { status: 'accepted' } });

    const session = await signIn(email);
    expect(session.status).toBe(200);
    const orgs = await fetch(`${rest.url}/organization?select=id`, {
      headers: { Authorization: `Bearer ${session.token}`, 'Accept-Profile': 'azimut' },
    });
    expect(await orgs.json()).toEqual([{ id: ORG }]);

    expect(await call({ action: 'accepter', token, password: PASSWORD }))
      .toEqual({ status: 400, body: { error: 'invalid' } });
  });

  it('un compte existant ne se recrée pas : il se connecte et accepte lui-même', async () => {
    const email = uniqueEmail('existant');
    await invite(email, 'designer').then(token => call({ action: 'accepter', token, password: PASSWORD }));
    const again = await invite(email, 'operator');
    expect(await call({ action: 'accepter', token: again, password: PASSWORD }))
      .toEqual({ status: 409, body: { error: 'account_exists' } });
  });

  it('refuse un corps hors schéma, sans rien créer', async () => {
    const token = await invite(uniqueEmail('schema'), 'designer');
    for (const body of [
      { action: 'accepter', token, password: PASSWORD, role: 'admin' },
      { action: 'accepter', token: 'court', password: PASSWORD },
      { action: 'accepter', token, password: 'x'.repeat(129) },
      { action: 'supprimer', token },
      [token],
    ]) {
      expect(await call(body)).toEqual({ status: 400, body: { error: 'invalid' } });
    }
  });

  it('réinitialise le second facteur d’un membre, pour l’admin en second facteur seulement', async () => {
    const email = uniqueEmail('facteur');
    await invite(email, 'designer').then(token => call({ action: 'accepter', token, password: PASSWORD }));
    const member = await signIn(email);
    const enrol = await fetch(`${auth.url}/factors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${member.token}` },
      body: JSON.stringify({ factor_type: 'totp', friendly_name: 'banc' }),
    });
    expect(enrol.status).toBe(200);

    const request = { action: 'reinitialiser', org_id: ORG, user_id: member.userId, kind: 'mfa' };
    expect(await call(request, signToken(ADMIN, 'authenticated', 'aal1')))
      .toEqual({ status: 403, body: { error: 'refused' } });
    expect(await call(request, signToken(member.userId, 'authenticated', 'aal2')))
      .toEqual({ status: 403, body: { error: 'refused' } });
    expect(await call(request)).toEqual({ status: 403, body: { error: 'refused' } });
    expect(await call(request, signToken(ADMIN, 'authenticated', 'aal2')))
      .toEqual({ status: 200, body: { status: 'reset' } });

    const user = await fetch(`${auth.url}/user`, { headers: { Authorization: `Bearer ${member.token}` } });
    const factors = (await user.json() as { factors?: unknown[] }).factors ?? [];
    expect(factors).toEqual([]);
  });

  it('rend à l’admin un lien de réinitialisation du mot de passe', async () => {
    const email = uniqueEmail('mdp');
    await invite(email, 'designer').then(token => call({ action: 'accepter', token, password: PASSWORD }));
    const member = await signIn(email);
    const result = await call(
      { action: 'reinitialiser', org_id: ORG, user_id: member.userId, kind: 'password' },
      signToken(ADMIN, 'authenticated', 'aal2'));
    expect(result.status).toBe(200);
    expect(String(result.body['link'])).toMatch(/\/verify\?token=[^&]+&type=recovery/);
    expect(JSON.stringify(result.body)).not.toContain(email);
  });

  it('limite le débit par adresse', async () => {
    const statuses: number[] = [];
    for (let i = 0; i <= RATE; i += 1) {
      statuses.push((await call({ action: 'inconnue' }, undefined, '10.9.9.9')).status);
    }
    expect(statuses.slice(0, RATE).every(s => s === 400)).toBe(true);
    expect(statuses[RATE]).toBe(429);
  });
});

describe.runIf(required)('AUTH.7 — la chaîne exécute bien la fonction serveur', () => {
  it('Deno et le service d’authentification sont disponibles là où la chaîne les déclare requis', () => {
    expect(runnable).toBe(true);
  });
});
