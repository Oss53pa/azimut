/**
 * AUTH.7 — la fonction serveur des actes de compte qui exigent la clé de
 * service (O3, décision QA3 d'Oss53pa) : accepter une invitation en créant le
 * compte, et réinitialiser le mot de passe ou le second facteur d'un membre.
 *
 * Tout ce qui décide d'un droit est en base : l'invitation est vérifiée par
 * `invitation_preview` et consommée par `accept_invitation`, sous l'identité
 * du compte ; la réinitialisation n'a lieu qu'après `record_account_reset`,
 * appelée avec le jeton de l'appelant, qui refuse tout autre qu'un `admin`
 * de l'organisation, en second facteur, pour un membre actif. La fonction ne
 * fait que ce que la base a permis.
 *
 * La clé de service ne quitte pas ce fichier : aucune réponse ni aucun
 * journal ne la porte, ni une adresse, ni un jeton. Les erreurs rendues au
 * client sont des codes génériques.
 *
 * Sans API propre à Deno : ce module se lit sous Deno comme sous Node.
 */

export type Config = {
  readonly authUrl: string;
  readonly restUrl: string;
  readonly anonKey: string;
  readonly serviceKey: string;
  readonly allowedOrigin: string;
  readonly ratePerMinute: number;
};

export type Deps = {
  readonly fetch: (input: string, init?: RequestInit) => Promise<Response>;
  readonly now: () => number;
};

type Env = (name: string) => string | undefined;

/** La configuration, entière, ou rien : un réglage manquant refuse tout. */
export function readConfig(env: Env): Config | null {
  const base = env('SUPABASE_URL') ?? '';
  const authUrl = env('AZIMUT_AUTH_URL') ?? (base === '' ? '' : `${base}/auth/v1`);
  const restUrl = env('AZIMUT_REST_URL') ?? (base === '' ? '' : `${base}/rest/v1`);
  const anonKey = env('SUPABASE_ANON_KEY') ?? '';
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const allowedOrigin = env('AZIMUT_ALLOWED_ORIGIN') ?? '';
  const ratePerMinute = Number(env('AZIMUT_ACCOUNTS_RATE_PER_MINUTE') ?? '');
  if ([authUrl, restUrl, anonKey, serviceKey, allowedOrigin].some(v => v === '')) return null;
  if (!Number.isInteger(ratePerMinute) || ratePerMinute <= 0) return null;
  return { authUrl, restUrl, anonKey, serviceKey, allowedOrigin, ratePerMinute };
}

// ── Limitation de débit ──────────────────────────────────────────────────

export type Limiter = { readonly allow: (key: string, now: number) => boolean };

/** Une fenêtre fixe d'une minute par clé, en mémoire de l'instance. */
export function createLimiter(perMinute: number): Limiter {
  const windows = new Map<string, { start: number; hits: number }>();
  return {
    allow(key, now) {
      const start = Math.floor(now / 60_000) * 60_000;
      const current = windows.get(key);
      if (current === undefined || current.start !== start) {
        if (windows.size > 10_000) windows.clear();
        windows.set(key, { start, hits: 1 });
        return true;
      }
      current.hits += 1;
      return current.hits <= perMinute;
    },
  };
}

// ── Validation des entrées ───────────────────────────────────────────────
//
// Constantes de forme, sans origine normative : un jeton de 64 caractères
// hexadécimaux (0108), un mot de passe de 128 caractères au plus, un corps de
// 4 096 octets au plus. La longueur minimale du mot de passe est celle du
// service d'authentification, qui la tient en configuration.

const MAX_BODY_BYTES = 4096;
const MAX_PASSWORD = 128;
const TOKEN = /^[0-9a-f]{64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export type Accept = { readonly action: 'accepter'; readonly token: string; readonly password: string };
export type Reset = {
  readonly action: 'reinitialiser';
  readonly org_id: string;
  readonly user_id: string;
  readonly kind: 'password' | 'mfa';
};

function exactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const own = Object.keys(value);
  return own.length === keys.length && own.every(k => keys.includes(k));
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

/** Le corps, s'il est exactement l'une des deux formes ; sinon `null`. */
export function parseBody(raw: unknown): Accept | Reset | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const body = raw as Record<string, unknown>;
  if (body['action'] === 'accepter') {
    const { token, password } = body;
    if (!exactKeys(body, ['action', 'token', 'password'])) return null;
    if (!isString(token) || !TOKEN.test(token)) return null;
    if (!isString(password) || password.length === 0 || password.length > MAX_PASSWORD) return null;
    return { action: 'accepter', token, password };
  }
  if (body['action'] === 'reinitialiser') {
    const { org_id: org, user_id: user, kind } = body;
    if (!exactKeys(body, ['action', 'org_id', 'user_id', 'kind'])) return null;
    if (!isString(org) || !UUID.test(org) || !isString(user) || !UUID.test(user)) return null;
    if (kind !== 'password' && kind !== 'mfa') return null;
    return { action: 'reinitialiser', org_id: org, user_id: user, kind };
  }
  return null;
}

// ── Réponses ─────────────────────────────────────────────────────────────

type ErrorCode = 'invalid' | 'refused' | 'account_exists' | 'weak_password' | 'rate_limited' | 'unavailable';

const STATUS: Readonly<Record<ErrorCode, number>> = {
  invalid: 400, refused: 403, account_exists: 409, weak_password: 422, rate_limited: 429, unavailable: 503,
};

function cors(config: Config): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': config.allowedOrigin,
    'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

function json(config: Config, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(config), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function fail(config: Config, code: ErrorCode): Response {
  return json(config, STATUS[code], { error: code });
}

// ── Appels au service d'authentification et à PostgREST ──────────────────

function rpc(config: Config, deps: Deps, name: string, bearer: string, args: unknown): Promise<Response> {
  return deps.fetch(`${config.restUrl}/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: config.anonKey,
      Authorization: `Bearer ${bearer}`,
      'Content-Type': 'application/json',
      'Content-Profile': 'azimut',
      'Accept-Profile': 'azimut',
    },
    body: JSON.stringify(args),
  });
}

function admin(config: Config, deps: Deps, path: string, init: RequestInit = {}): Promise<Response> {
  return deps.fetch(`${config.authUrl}/admin/${path}`, {
    ...init,
    headers: {
      apikey: config.serviceKey,
      Authorization: `Bearer ${config.serviceKey}`,
      'Content-Type': 'application/json',
    },
  });
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function field(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[key] : undefined;
}

// ── Les deux actes ───────────────────────────────────────────────────────

async function accept(config: Config, deps: Deps, input: Accept): Promise<Response> {
  const preview = await rpc(config, deps, 'invitation_preview', config.anonKey, { p_token: input.token });
  if (!preview.ok) return fail(config, 'unavailable');
  const rows = await readJson(preview);
  const email = Array.isArray(rows) ? field(rows[0], 'email') : undefined;
  if (!isString(email)) return fail(config, 'invalid');

  const created = await admin(config, deps, 'users', {
    method: 'POST',
    body: JSON.stringify({ email, password: input.password, email_confirm: true }),
  });
  if (!created.ok) {
    const code = field(await readJson(created), 'error_code');
    if (code === 'email_exists') return fail(config, 'account_exists');
    if (code === 'weak_password') return fail(config, 'weak_password');
    return fail(config, 'unavailable');
  }

  const session = await deps.fetch(`${config.authUrl}/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: config.anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: input.password }),
  });
  const accessToken = field(await readJson(session), 'access_token');
  if (!session.ok || !isString(accessToken)) return fail(config, 'unavailable');

  const accepted = await rpc(config, deps, 'accept_invitation', accessToken, { p_token: input.token });
  if (!accepted.ok) return fail(config, 'invalid');
  return json(config, 200, { status: 'accepted' });
}

async function reset(config: Config, deps: Deps, input: Reset, caller: string): Promise<Response> {
  const recorded = await rpc(config, deps, 'record_account_reset', caller, {
    p_org: input.org_id, p_user: input.user_id, p_kind: input.kind,
  });
  if (!recorded.ok) return fail(config, recorded.status >= 500 ? 'unavailable' : 'refused');

  if (input.kind === 'password') {
    const user = await admin(config, deps, `users/${input.user_id}`, { method: 'GET' });
    const email = field(await readJson(user), 'email');
    if (!user.ok || !isString(email)) return fail(config, 'unavailable');
    const link = await admin(config, deps, 'generate_link', {
      method: 'POST',
      body: JSON.stringify({ type: 'recovery', email }),
    });
    const actionLink = field(await readJson(link), 'action_link');
    if (!link.ok || !isString(actionLink)) return fail(config, 'unavailable');
    return json(config, 200, { status: 'reset', link: actionLink });
  }

  const listed = await admin(config, deps, `users/${input.user_id}/factors`, { method: 'GET' });
  const factors = await readJson(listed);
  if (!listed.ok || !Array.isArray(factors)) return fail(config, 'unavailable');
  for (const factor of factors) {
    const id = field(factor, 'id');
    if (!isString(id) || !UUID.test(id)) return fail(config, 'unavailable');
    const removed = await admin(config, deps, `users/${input.user_id}/factors/${id}`, { method: 'DELETE' });
    if (!removed.ok) return fail(config, 'unavailable');
  }
  return json(config, 200, { status: 'reset' });
}

function bearer(request: Request): string | null {
  const header = request.headers.get('Authorization') ?? '';
  const match = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(header);
  return match?.[1] ?? null;
}

function clientKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for') ?? '';
  return forwarded.split(',')[0]?.trim() || 'inconnu';
}

/** Le point d'entrée : une requête, une réponse, jamais d'exception. */
export async function handle(
  request: Request, config: Config | null, deps: Deps, limiter: Limiter,
): Promise<Response> {
  if (config === null) {
    return new Response(JSON.stringify({ error: 'unavailable' }), { status: 503 });
  }
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(config) });
  if (request.method !== 'POST') return fail(config, 'invalid');
  if (!limiter.allow(clientKey(request), deps.now())) return fail(config, 'rate_limited');

  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return fail(config, 'invalid');
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return fail(config, 'invalid');
    }
    const input = parseBody(raw);
    if (input === null) return fail(config, 'invalid');
    if (input.action === 'accepter') return await accept(config, deps, input);
    const caller = bearer(request);
    if (caller === null) return fail(config, 'refused');
    return await reset(config, deps, input, caller);
  } catch {
    return fail(config, 'unavailable');
  }
}
