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
import { sessionFromSite } from '../session-from-site.js';
import { divideFootprint, fuseFootprints, partitionFromAxis } from '../cell-operations.js';

/**
 * T-1.2c — division et fusion, sur base réelle, par le chemin de l'atelier :
 * PostgREST et le journal (0078). La division écrit la géométrie, la pièce
 * nouvelle et la copie du volume ; la fusion retire le volume puis l'empreinte
 * absorbée, dans cet ordre, sans que la base refuse. Le site relu le montre.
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

const ORG = '71200000-0000-4000-8000-0000000000a1';
const DESIGNER = '71200000-0000-4000-8000-0000000000d1';
const SITE = randomUUID();
const BUILDING = randomUUID();
const [RDC, R1] = [randomUUID(), randomUUID()];
const FOOTPRINT = randomUUID();
const T = '2026-11-28T10:00:00.000Z';
const API_KEY = 'cle-publiable-du-banc';
const RECT = '{"vertices":[{"x_m":0,"y_m":0},{"x_m":10,"y_m":0},{"x_m":10,"y_m":4},{"x_m":0,"y_m":4}]}';
const VOLUME = randomUUID();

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
  createJournaledSink(config, { siteId: SITE, levelId: RDC })(commands);

describe.runIf(runnable)('T-1.2c — division et fusion écrites et relues par le journal', () => {
  beforeAll(async () => {
    client = createConnection(dsn);
    db = createDb(dsn);
    await withFixtureRole(client, tx => tx`insert into azimut.organization(id,name,slug) values (${ORG},'T-1.2c','t-1-2c-cellules')
                 on conflict (id) do nothing`);
    await enrolFixtureMembers(text => client.unsafe(text), [{ orgId: ORG, userId: DESIGNER, role: 'designer' }]);
    const decor = [
      { table: 'site', id: SITE, after: { id: SITE, org_id: ORG, name: 'Site des cellules', country_code: 'FR', timezone: 'Europe/Paris' } },
      { table: 'building', id: BUILDING, after: { id: BUILDING, org_id: ORG, site_id: SITE, name: 'Galerie' } },
      { table: 'level', id: RDC, after: { id: RDC, org_id: ORG, building_id: BUILDING, name: 'RDC', ordinal: 0, elevation_m: 0 } },
      { table: 'level', id: R1, after: { id: R1, org_id: ORG, building_id: BUILDING, name: 'R+1', ordinal: 1, elevation_m: 4 } },
      { table: 'footprint', id: FOOTPRINT, after: { id: FOOTPRINT, org_id: ORG, level_id: RDC, kind: 'cell', unit_code: 'B01', geometry: RECT } },
      { table: 'volume', id: VOLUME, after: { id: VOLUME, org_id: ORG, footprint_id: FOOTPRINT, base_elevation_m: 0, height_m: 4, material_key: 'glass' } },
    ].map(d => ({ operation: 'create', module: '01-socle', org_id: ORG, timestamp: T, groupKey: null, before: null, ...d }) as EntityCommand);
    const written = await applyCommands(db, { userId: DESIGNER }, decor);
    if (!written.ok) throw new Error(written.findings.map(f => f.code).join(', '));
    await installPlatformStubs(client);
    rest = await startPostgrest({ binary: postgrestBinary, dbUri: postgrestDbUri, port: 3991 });
    config = { url: rest.url, apiKey: API_KEY, schema: 'azimut', accessToken: signToken(DESIGNER) };
  }, 60_000);

  afterAll(async () => {
    await rest.stop();
    await client.end();
    await db.$client.end();
  });

  const write = () => ({ orgId: ORG, levelId: RDC, timestamp: T, newId: () => randomUUID() });

  it('la division écrit la pièce nouvelle et la copie du volume ; la fusion les retire', async () => {
    const divided = divideFootprint(sessionFromSite(await siteOf()),
      { footprintId: FOOTPRINT, cutA: { x_m: 6, y_m: -1 }, cutB: { x_m: 6, y_m: 9 }, newCode: 'B02' }, write());
    if (!divided.ok) throw new Error(JSON.stringify(divided));
    const first = await send(divided.value);
    if (!first.ok) throw new Error(first.findings.map(f => `${f.code}:${String(f.params['cause'])}`).join(','));

    const after = await siteOf();
    const codes = after.footprints.map(f => f.unit_code).sort();
    expect(codes).toEqual(['B01', 'B02']);
    const added = after.footprints.find(f => f.unit_code === 'B02');
    expect(after.volumes.map(v => [v.footprint_id === FOOTPRINT ? 'B01' : 'B02', v.height_m, v.material_key]).sort())
      .toEqual([['B01', 4, 'glass'], ['B02', 4, 'glass']]);

    const fused = fuseFootprints(sessionFromSite(after), { keepId: FOOTPRINT, absorbId: added?.id ?? '' }, write());
    if (!fused.ok) throw new Error(JSON.stringify(fused));
    const second = await send(fused.value);
    if (!second.ok) throw new Error(second.findings.map(f => `${f.code}:${String(f.params['cause'])}`).join(','));

    const back = await siteOf();
    expect(back.footprints.map(f => f.id)).toEqual([FOOTPRINT]);
    expect(back.volumes.map(v => v.id)).toEqual([VOLUME]);
    const xs = (back.footprints[0]?.geometry.vertices ?? []).map(v => v.x_m);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([0, 10]);
  });

  it('deux cloisons s’écrivent sur un même niveau, nature partition, sans code (0090)', async () => {
    for (const x of [2, 8]) {
      const out = partitionFromAxis(sessionFromSite(await siteOf()),
        { start: { x_m: x, y_m: 0 }, end: { x_m: x, y_m: 4 }, thickness_m: 0.1 }, write());
      if (!out.ok) throw new Error(JSON.stringify(out));
      const sent = await send(out.value);
      if (!sent.ok) throw new Error(sent.findings.map(f => `${f.code}:${String(f.params['cause'])}`).join(','));
    }
    const partitions = (await siteOf()).footprints.filter(f => f.kind === 'partition');
    expect(partitions.map(f => f.unit_code ?? null)).toEqual([null, null]);
  });
});

