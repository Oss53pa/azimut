import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import type { ProductionCharter } from '@azimut/core-model';
import { deleteOrgFixture } from '../fixture-cleanup.js';
import { provisionStatements } from '../provision-organization.js';
import { loadSiteCharter } from '../load-site-charter.js';
import { setSessionIdentity } from '../write-path.js';

/**
 * T-0.16 — la charte telle que la compilation la lit (0104, 0105).
 *
 * Lue sous l'identité d'un membre : la version courante est celle que la base
 * tient, elle suit un changement de métriques ; les polices viennent avec
 * leur fichier au registre ; un site à deux chartes est refusé.
 */
const dsn = process.env['AZIMUT_TEST_DATABASE_URL'] ?? '';
const ORG = randomUUID();
const ADMIN = randomUUID();
const HASH = (c: string): string => `sha256:${c.repeat(64)}`;

let client: postgres.Sql;
let db: ReturnType<typeof drizzle>;

beforeAll(async () => {
  if (dsn === '') throw new Error('AZIMUT_TEST_DATABASE_URL absente. Voir packages/db/migrations/ORDRE.md.');
  client = postgres(dsn, { onnotice: () => undefined });
  db = drizzle(client);
  await client.begin(async tx => {
    for (const text of provisionStatements({ id: ORG, name: '0105', slug: `charte-${ORG.slice(0, 8)}`, adminId: ADMIN })) {
      await tx.unsafe(text);
    }
  });
});

afterAll(async () => {
  await deleteOrgFixture(text => client.unsafe(text), text => client.unsafe(text), [ORG]);
  await client.end();
});

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function rolledBack(check: (tx: Tx) => Promise<void>): Promise<void> {
  const done = new Error('annulation voulue');
  await db.transaction(async tx => {
    await tx.execute(sql`set local role authenticated`);
    await setSessionIdentity(tx, { userId: ADMIN });
    await check(tx);
    throw done;
  }).catch((e: unknown) => { if (e !== done) throw e; });
}

async function scene(tx: Tx): Promise<{ site: string; font: string }> {
  const site = randomUUID();
  const charter = randomUUID();
  const font = randomUUID();
  await tx.execute(sql`insert into azimut.site(id,org_id,name,country_code,timezone)
                       values (${site},${ORG},'Site charte','FR','Europe/Paris')`);
  await tx.execute(sql`insert into azimut.charter(id,org_id,site_id,name,version)
                       values (${charter},${ORG},${site},'Charte','printemps')`);
  await tx.execute(sql`insert into azimut.font_asset(id,org_id,family,style,weight,embeddable,licence_kind,licence_ref)
                       values (${font},${ORG},'Essai Sans','normal',400,true,'unknown',null)`);
  await tx.execute(sql`insert into azimut.charter_typeface(org_id,charter_id,key,family,weight,min_size_mm,font_asset_id)
                       values (${ORG},${charter},'texte','Essai Sans',400,10,${font}),
                              (${ORG},${charter},'note','Essai Sans',300,8,null)`);
  return { site, font };
}

describe('T-0.16 — la charte lue pour la compilation', () => {
  it('rend la version tenue par la base, ses polices et leurs fichiers', async () => {
    await rolledBack(async tx => {
      const { site, font } = await scene(tx);
      const read: ProductionCharter | null = await loadSiteCharter(tx, site);
      // Version 1 à la création, 2 quand ses polices sont reliées (0106).
      expect(read).toMatchObject({ label: 'printemps', version: 2 });
      expect(read?.typefaces.map(t => [t.key, t.font_asset_id]).sort())
        .toEqual([['note', null], ['texte', font]]);
      expect(read?.font_assets).toEqual([{
        id: font, family: 'Essai Sans', style: 'normal', weight: 400,
        embeddable: true, licence_kind: 'unknown', licence_ref: null,
      }]);
    });
  });

  it('suit un changement de métriques de la police', async () => {
    await rolledBack(async tx => {
      const { site, font } = await scene(tx);
      await tx.execute(sql`reset role`);
      await tx.execute(sql`update azimut.font_asset set metrics_path = 'polices/e.json', metrics_hash = ${HASH('a')} where id = ${font}`);
      await tx.execute(sql`update azimut.font_asset set metrics_hash = ${HASH('b')} where id = ${font}`);
      await tx.execute(sql`set local role authenticated`);
      expect((await loadSiteCharter(tx, site))?.version).toBe(4);
    });
  });

  it('un site sans charte n’en a pas ; un site à deux chartes est refusé', async () => {
    await rolledBack(async tx => {
      const { site } = await scene(tx);
      const bare = randomUUID();
      await tx.execute(sql`insert into azimut.site(id,org_id,name,country_code,timezone)
                           values (${bare},${ORG},'Site nu','FR','Europe/Paris')`);
      expect(await loadSiteCharter(tx, bare)).toBeNull();
      await tx.execute(sql`insert into azimut.charter(org_id,site_id,name,version) values (${ORG},${site},'Seconde','1')`);
      await expect(loadSiteCharter(tx, site)).rejects.toThrow('une seule fait foi');
    });
  });
});
