/**
 * AUTH.7 — les actes de compte, tels que l'interface les appelle.
 *
 * Rien ici ne décide d'un droit : chaque lecture passe par la politique de
 * ligne, chaque acte par une fonction de 0108 ou par la fonction serveur
 * `comptes`, qui refusent d'elles-mêmes. L'écran ne fait que proposer ce que
 * la base tranchera. Chaque réponse est vérifiée avant d'être lue ; une
 * forme inattendue vaut un échec, jamais une valeur devinée.
 */
import { idEq, query, rpc, RpcRefusal } from '../data/postgrest-http.js';
import type { PostgrestConfig } from '../data/postgrest-http.js';
import { bearerToken } from './access-token.js';
import type { AccountsConfig } from './accounts-config.js';
import type { MembershipRole } from './identity.js';

/** Les sept rôles d'un rattachement (A5.1), dans l'ordre où l'écran les propose. */
export const MEMBERSHIP_ROLES: readonly MembershipRole[] = [
  'designer', 'owner_rep', 'vendor', 'operator', 'auditor', 'marketing', 'admin',
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const INVITATION_TOKEN = /^[0-9a-f]{64}$/;

export type Member = {
  readonly userId: string;
  readonly role: MembershipRole;
  readonly displayName: string | null;
  readonly deactivatedAt: string | null;
};

export type PendingInvitation = {
  readonly id: string;
  readonly email: string;
  readonly role: MembershipRole;
  readonly expiresAt: string;
};

export type InvitationPreview = {
  readonly organizationName: string;
  readonly role: MembershipRole;
  readonly email: string;
  readonly expiresAt: string;
};

/**
 * Ce qu'un acte peut rendre à l'écran. `last_admin` est le seul refus que la
 * base motive (0075) ; tout autre refus se dit d'un mot.
 */
export type AccountFailure =
  | 'refused' | 'last_admin' | 'invalid' | 'account_exists' | 'weak_password'
  | 'rate_limited' | 'unavailable';

export type Outcome<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly failure: AccountFailure };

function isRole(value: unknown): value is MembershipRole {
  return typeof value === 'string' && (MEMBERSHIP_ROLES as readonly string[]).includes(value);
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function nullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function failureOf(error: unknown): AccountFailure {
  if (error instanceof RpcRefusal) {
    if (error.code === 'ACCOUNT.LAST_ADMIN') return 'last_admin';
    if (error.status === 400) return 'invalid';
    if (error.status === 401 || error.status === 403) return 'refused';
    return 'unavailable';
  }
  return 'unavailable';
}

async function attempt<T>(act: () => Promise<T | null>): Promise<Outcome<T>> {
  try {
    const value = await act();
    return value === null ? { ok: false, failure: 'unavailable' } : { ok: true, value };
  } catch (error) {
    return { ok: false, failure: failureOf(error) };
  }
}

export function membersFrom(rows: readonly unknown[]): readonly Member[] | null {
  const out: Member[] = [];
  for (const raw of rows) {
    const row = record(raw);
    if (row === null) return null;
    const { user_id: userId, role, display_name: name, deactivated_at: at } = row;
    if (typeof userId !== 'string' || !UUID.test(userId) || !isRole(role)) return null;
    if (!nullableString(name) || !nullableString(at)) return null;
    out.push({ userId, role, displayName: name, deactivatedAt: at });
  }
  return out;
}

export function invitationsFrom(rows: readonly unknown[]): readonly PendingInvitation[] | null {
  const out: PendingInvitation[] = [];
  for (const raw of rows) {
    const row = record(raw);
    if (row === null) return null;
    const { id, email, role, expires_at: expiresAt } = row;
    if (typeof id !== 'string' || !UUID.test(id) || typeof email !== 'string' || !isRole(role)) return null;
    if (typeof expiresAt !== 'string') return null;
    out.push({ id, email, role, expiresAt });
  }
  return out;
}

export function previewFrom(body: unknown): InvitationPreview | null {
  if (!Array.isArray(body) || body.length !== 1) return null;
  const row = record(body[0]);
  if (row === null) return null;
  const { organization_name: org, role, email, expires_at: expiresAt } = row;
  if (typeof org !== 'string' || !isRole(role) || typeof email !== 'string' || typeof expiresAt !== 'string') return null;
  return { organizationName: org, role, email, expiresAt };
}

// ── Lectures ─────────────────────────────────────────────────────────────

export function loadMembers(config: PostgrestConfig, orgId: string): Promise<Outcome<readonly Member[]>> {
  return attempt(async () => membersFrom(await query<unknown>(config, 'membership',
    `select=user_id,role,display_name,deactivated_at&${idEq('org_id', orgId)}`)));
}

export function loadInvitations(config: PostgrestConfig, orgId: string): Promise<Outcome<readonly PendingInvitation[]>> {
  return attempt(async () => invitationsFrom(await query<unknown>(config, 'user_invitation',
    `select=id,email,role,expires_at&${idEq('org_id', orgId)}&accepted_at=is.null&order=expires_at.asc`)));
}

/** Ce que montre un lien d'invitation ; `null` pour un lien qui ne vaut rien, sans distinction. */
export async function previewInvitation(
  config: PostgrestConfig, token: string,
): Promise<Outcome<InvitationPreview | null>> {
  if (!INVITATION_TOKEN.test(token)) return { ok: true, value: null };
  try {
    const body = await rpc(config, 'invitation_preview', { p_token: token }, config.apiKey);
    if (Array.isArray(body) && body.length === 0) return { ok: true, value: null };
    const preview = previewFrom(body);
    return preview === null ? { ok: false, failure: 'unavailable' } : { ok: true, value: preview };
  } catch (error) {
    return { ok: false, failure: failureOf(error) };
  }
}

// ── Actes en base ────────────────────────────────────────────────────────

/** Le jeton de l'invitation, rendu une seule fois : seule son empreinte est gardée. */
export function createInvitation(
  config: PostgrestConfig, orgId: string, email: string, role: MembershipRole,
): Promise<Outcome<string>> {
  return attempt(async () => {
    const token = await rpc(config, 'create_invitation', { p_org: orgId, p_email: email, p_role: role });
    return typeof token === 'string' && INVITATION_TOKEN.test(token) ? token : null;
  });
}

export function revokeInvitation(config: PostgrestConfig, invitationId: string): Promise<Outcome<true>> {
  return attempt(async (): Promise<true> => { await rpc(config, 'revoke_invitation', { p_invitation: invitationId }); return true; });
}

export function deactivateMember(config: PostgrestConfig, orgId: string, userId: string): Promise<Outcome<true>> {
  return attempt(async (): Promise<true> => { await rpc(config, 'deactivate_member', { p_org: orgId, p_user: userId }); return true; });
}

/** Accepter sous l'identité d'un compte qui existe déjà, avec le jeton de sa connexion. */
export function acceptInvitation(config: PostgrestConfig, token: string, accessToken: string): Promise<Outcome<true>> {
  return attempt(async (): Promise<true> => { await rpc(config, 'accept_invitation', { p_token: token }, accessToken); return true; });
}

// ── Actes de la fonction serveur ─────────────────────────────────────────

const FUNCTION_FAILURES: Readonly<Record<string, AccountFailure>> = {
  invalid: 'invalid', refused: 'refused', account_exists: 'account_exists',
  weak_password: 'weak_password', rate_limited: 'rate_limited', unavailable: 'unavailable',
};

async function callAccounts(
  config: AccountsConfig, body: Readonly<Record<string, string>>, bearer: string,
): Promise<Outcome<Record<string, unknown>>> {
  let response: Response;
  try {
    response = await fetch(config.url, {
      method: 'POST',
      headers: { apikey: config.apiKey, Authorization: `Bearer ${bearer}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, failure: 'unavailable' };
  }
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = record(await response.json() as unknown);
  } catch {
    parsed = null;
  }
  if (response.ok && parsed !== null) return { ok: true, value: parsed };
  const code = parsed?.['error'];
  return { ok: false, failure: typeof code === 'string' ? FUNCTION_FAILURES[code] ?? 'unavailable' : 'unavailable' };
}

/** Créer le compte de l'invité et accepter, en un acte de la fonction serveur. */
export async function acceptWithNewAccount(
  config: AccountsConfig, token: string, password: string,
): Promise<Outcome<true>> {
  const out = await callAccounts(config, { action: 'accepter', token, password }, config.apiKey);
  return out.ok ? { ok: true, value: true } : out;
}

export type ResetKind = 'password' | 'mfa';

/**
 * Réinitialiser un membre. Pour le mot de passe, la fonction rend le lien à
 * transmettre ; pour le second facteur, rien : le membre en enregistrera un
 * neuf à sa prochaine connexion.
 */
export async function resetMember(
  config: AccountsConfig, orgId: string, userId: string, kind: ResetKind,
): Promise<Outcome<string | null>> {
  const out = await callAccounts(config,
    { action: 'reinitialiser', org_id: orgId, user_id: userId, kind }, bearerToken(config.apiKey));
  if (!out.ok) return out;
  if (kind === 'mfa') return { ok: true, value: null };
  const link = out.value['link'];
  return typeof link === 'string' && /^https?:\/\//.test(link) ? { ok: true, value: link } : { ok: false, failure: 'unavailable' };
}
