import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createConnection, createDb, applyCommands, enrolFixtureMembers, withFixtureRole } from '@azimut/db';
import { startPostgrest, signToken, installPlatformStubs } from '@azimut/db/harness';
import type { Harness } from '@azimut/db/harness';
import type { EntityCommand, SiteData } from '@azimut/core-model';
import { createPostgrestRepository } from '../../data/postgrest-repository.js';
import { setAccessTokenSource } from '../../auth/access-token.js';
import { createJournaledSink } from '../journaled-sink.js';
import type { SinkConfig } from '../postgrest-sink.js';
import { dimensionsCommand } from '../dimensions-override.js';

/**
 * T-2.4 — la dérogation de format, sur base réelle, par le chemin de
 * l'atelier : PostgREST et le journal (0086). Le module 04 écrit les cotes et
 * `dimensions_source` (L0) ; le support relu les porte ; revenir au calcul les
 * efface ; une commande forgée sans cote est refusée par la base (0097).
 *
 * **Décor qui ne se retire pas** (journal en insertion seule) : un site neuf
 * par exécution, dans une organisation d'essai que `db:reset` seul retire.
 */
const dsn = process.env['AZIMUT_TEST_DATABASE_URL'] ?? '';
const postgrestBinary = process.env['AZIMUT_TEST_POSTGREST'] ?? '';
const postgrestDbUri = process.env['AZIMUT_TEST_POSTGREST_DB_URI'] ?? '';
const jwtSecret = process.env['AZIMUT_TEST_JWT_SECRET'] ?? '';
const runnable = dsn !== '' && postgrestBinary !== '' && existsSync(postgrestBinary)
  && postgrestDbUri !== '' && jwtSecret !== '';

const ORG = '72040000-0000-4000-8000-0000000000a1';
const DESIGNER = '72040000-0000-4000-8000-0000000000d1';
const SITE = randomUUID();
const BUILDING = randomUUID();
const LEVEL = randomUUID();
const NODE = randomUUID();
const SUPPORT = randomUUID();
const T = '2026-11-28T10:00:00.000Z';
const API_KEY = 'cle-publiable-du-banc';

let client: ReturnType<typeof createConnection>;
let db: ReturnType<typeof createDb>;
let rest: Harness;
let config: SinkConfig;

async function siteOf(): Promise<SiteData> {
  const release = setAccessTokenSource(() => signToken(DESIGNER));
  try {
    return await createPostgrestRepository({ url: rest.url, apiKey: API_KEY, schema: 'azimut' }).loadSite(SITE);
  } finally {
    release();
  }
}

const send = (commands: readonly EntityCommand[]) =>
  createJournaledSink(config, { siteId: SITE, levelId: null })(commands);

describe.runIf(runnable)('T-2.4 — la dérogation de format écrite et relue par le journal', () => {
  beforeAll(async () => {
    client = createConnection(dsn);
    db = createDb(dsn);
    await withFixtureRole(client, tx => tx`insert into azimut.organization(id,name,slug) values (${ORG},'T-2.4','t-2-4-format')
                 on conflict (id) do nothing`);
    await enrolFixtureMembers(text => client.unsafe(text), [{ orgId: ORG, userId: DESIGNER, role: 'designer' }]);
    const at = (module: EntityCommand['module'], table: string, id: string, after: Record<string, string | number>) =>
      ({ operation: 'create', module, table, id, org_id: ORG, timestamp: T, groupKey: null, before: null, after: { id, org_id: ORG, ...after } }) as EntityCommand;
    const written = await applyCommands(db, { userId: DESIGNER }, [
      at('01-socle', 'site', SITE, { name: 'Site du format', country_code: 'FR', timezone: 'Europe/Paris' }),
      at('01-socle', 'building', BUILDING, { site_id: SITE, name: 'Galerie' }),
      at('01-socle', 'level', LEVEL, { building_id: BUILDING, name: 'RDC', ordinal: 0, elevation_m: 0 }),
      at('01-socle', 'node', NODE, { level_id: LEVEL, kind: 'junction', label: 'Hall', position: '{"x_m":0,"y_m":0}' }),
      at('02-wayfinding', 'support', SUPPORT, { site_id: SITE, node_id: NODE, code: 'D-1', azimuth_deg: 0 }),
    ]);
    if (!written.ok) throw new Error(written.findings.map(f => f.code).join(', '));
    await installPlatformStubs(client);
    rest = await startPostgrest({ binary: postgrestBinary, dbUri: postgrestDbUri, port: 3990 });
    config = { url: rest.url, apiKey: API_KEY, schema: 'azimut', accessToken: signToken(DESIGNER) };
  }, 60_000);

  afterAll(async () => {
    await rest.stop();
    await client.end();
    await db.$client.end();
  });

  const supportOf = async () => {
    const found = (await siteOf()).supports.find(s => s.id === SUPPORT);
    if (found === undefined) throw new Error('support absent');
    return found;
  };

  it('la dérogation s’écrit, se relit, puis revient au calcul', async () => {
    const overridden = dimensionsCommand(await supportOf(), { mode: 'overridden', width_mm: 600, height_mm: 900 }, { timestamp: T });
    if (!overridden.ok) throw new Error(JSON.stringify(overridden));
    const first = await send(overridden.value);
    if (!first.ok) throw new Error(first.findings.map(f => `${f.code}:${String(f.params['cause'])}`).join(','));
    expect(await supportOf()).toMatchObject({ width_mm: 600, height_mm: 900, dimensions_source: 'overridden' });

    const computed = dimensionsCommand(await supportOf(), { mode: 'computed', width_mm: 600, height_mm: 900 }, { timestamp: T });
    if (!computed.ok) throw new Error(JSON.stringify(computed));
    const second = await send(computed.value);
    if (!second.ok) throw new Error(second.findings.map(f => `${f.code}:${String(f.params['cause'])}`).join(','));
    const back = await supportOf();
    expect([back.width_mm, back.height_mm, back.dimensions_source]).toEqual([undefined, undefined, 'computed']);
  });

  it('une commande forgée, dérogation sans cote, est refusée par la base (0097)', async () => {
    const support = await supportOf();
    const forged: EntityCommand = {
      operation: 'update', module: '04-signaletique', table: 'support', id: SUPPORT, org_id: ORG, timestamp: T, groupKey: null,
      before: { width_mm: support.width_mm ?? null, height_mm: support.height_mm ?? null, dimensions_source: support.dimensions_source ?? null },
      after: { width_mm: null, height_mm: null, dimensions_source: 'overridden' },
    };
    const sent = await send([forged]);
    expect(sent.ok).toBe(false);
    expect((await supportOf()).dimensions_source).toBe('computed');
  });
});
