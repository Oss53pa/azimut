import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import postgres from 'postgres';
import { enrolFixtureMembers } from '../fixture-membership.js';

/**
 * T-0.5 — « Acceptation : un utilisateur sans organisation ne voit rien. »
 *
 * Un utilisateur authentifié, que la base identifie, mais qui n'est rattaché
 * à aucune organisation : il ne lit aucune ligne d'aucune table qui porte
 * `org_id`, ni l'organisation elle-même, et n'écrit rien. La liste des tables
 * se lit au catalogue, pour qu'une table ajoutée plus tard soit éprouvée sans
 * qu'on y pense. Le membre, lui, voit ce qu'il a écrit : la sonde n'est pas
 * vide par construction.
 *
 * Tout se fait dans une transaction annulée : rien ne reste en base.
 */
const URL = process.env['AZIMUT_TEST_DATABASE_URL'];
const ORG = 'a0050000-0000-4000-8000-0000000000a1';
const SITE = 'a0050000-0000-4000-8000-0000000000b1';
const BUILDING = 'a0050000-0000-4000-8000-0000000000b2';
const LEVEL = 'a0050000-0000-4000-8000-0000000000b3';
const MEMBER = 'a0050000-0000-4000-8000-0000000000d1';
const LONER = 'a0050000-0000-4000-8000-0000000000d2';

let sql: postgres.Sql;

beforeAll(() => {
  if (URL === undefined || URL === '') {
    throw new Error('AZIMUT_TEST_DATABASE_URL absente. Voir packages/db/migrations/ORDRE.md.');
  }
  sql = postgres(URL, { onnotice: () => undefined });
});

afterAll(async () => { await sql.end(); });

const IDENTIFIER = /^[a-z_][a-z0-9_]*$/;

async function inRolledBack(check: (tx: postgres.TransactionSql) => Promise<void>): Promise<void> {
  const done = new Error('annulation voulue');
  await sql.begin(async tx => {
    await tx`select set_config('azimut.current_user_id', ${MEMBER}, true)`;
    await tx`insert into azimut.organization(id,name,slug) values (${ORG},'T-0.5','t-0-5-sans-rattachement')`;
    await enrolFixtureMembers(text => tx.unsafe(text), [{ orgId: ORG, userId: MEMBER, role: 'admin' }]);
    await tx`set local role authenticated`;
    await tx`insert into azimut.site(id,org_id,name,country_code,timezone) values (${SITE},${ORG},'Site','FR','Europe/Paris')`;
    await tx`insert into azimut.building(id,org_id,site_id,name) values (${BUILDING},${ORG},${SITE},'Bâtiment')`;
    await tx`insert into azimut.level(id,org_id,building_id,name,ordinal,elevation_m) values (${LEVEL},${ORG},${BUILDING},'RDC',0,0)`;
    await check(tx);
    throw done;
  }).catch((e: unknown) => { if (e !== done) throw e; });
}

/** Les tables du schéma qui portent `org_id`, lues au catalogue. */
async function orgTables(tx: postgres.TransactionSql): Promise<readonly string[]> {
  const rows = await tx<{ relname: string }[]>`
    select c.relname from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attname = 'org_id' and not a.attisdropped
    where n.nspname = 'azimut' and c.relkind in ('r','p') and c.relname <> '_migrations'
    order by c.relname`;
  return rows.map(r => r.relname);
}

/** Le nombre de lignes de l'organisation que l'utilisateur courant lit, table par table. */
async function visible(tx: postgres.TransactionSql, tables: readonly string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const table of tables) {
    if (!IDENTIFIER.test(table)) throw new Error(`nom de table inattendu : ${table}`);
    const [row] = await tx.unsafe<{ n: number }[]>(
      `select count(*)::int as n from azimut.${table} where org_id = $1`, [ORG]);
    out[table] = row?.n ?? -1;
  }
  return out;
}

describe('T-0.5 — un utilisateur sans organisation ne voit rien', () => {
  it('il ne lit aucune ligne d’aucune table de l’organisation, ni l’organisation', async () => {
    await inRolledBack(async tx => {
      const tables = await orgTables(tx);
      expect(tables.length).toBeGreaterThan(50);
      const seenByMember = await visible(tx, ['site', 'building', 'level']);
      expect(seenByMember).toEqual({ site: 1, building: 1, level: 1 });

      await tx`select set_config('azimut.current_user_id', ${LONER}, true)`;
      const seen = await visible(tx, tables);
      expect(Object.entries(seen).filter(([, n]) => n !== 0)).toEqual([]);
      const orgs = await tx`select id from azimut.organization where id = ${ORG}`;
      expect(orgs).toHaveLength(0);
    });
  });

  it('il n’écrit rien dans l’organisation', async () => {
    await inRolledBack(async tx => {
      await tx`select set_config('azimut.current_user_id', ${LONER}, true)`;
      await expect(tx`insert into azimut.site(org_id,name,country_code,timezone)
        values (${ORG},'Intrus','FR','Europe/Paris')`).rejects.toThrow(/row-level security/);
    });
  });

  it('il ne modifie ni ne supprime ce qu’il ne voit pas', async () => {
    await inRolledBack(async tx => {
      await tx`select set_config('azimut.current_user_id', ${LONER}, true)`;
      const renamed = await tx`update azimut.site set name = 'Volé' where id = ${SITE}`;
      const removed = await tx`delete from azimut.level where id = ${LEVEL}`;
      expect([renamed.count, removed.count]).toEqual([0, 0]);
      await tx`select set_config('azimut.current_user_id', ${MEMBER}, true)`;
      const [site] = await tx<{ name: string }[]>`select name from azimut.site where id = ${SITE}`;
      expect(site?.name).toBe('Site');
    });
  });
});
