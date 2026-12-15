import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import postgres from 'postgres';
import { enrolFixtureMembers } from '../fixture-membership.js';
import { deleteOrgFixture } from '../fixture-cleanup.js';

/**
 * A12.3 — le retrait d'un décor dont les gestes sont journalisés (0096, 0097).
 *
 * Le journal est en insertion seule : aucun retrait n'y touche. Par défaut, un
 * décor qui y a laissé des entrées refuse de se retirer et le dit. Avec
 * `keepAuditLog`, tout le reste se retire ; les entrées restent, et
 * l'organisation qu'elles référencent avec elles. Un second retrait ne
 * change rien et ne lève rien, pour qu'une suite se rejoue.
 *
 * Ce décor s'écrit pour de bon : il laisse en base une organisation vide et
 * ses entrées de journal, sous un identifiant qui n'est qu'à lui.
 */
const URL = process.env['AZIMUT_TEST_DATABASE_URL'];
const ORG = 'a1250000-0000-4000-8000-0000000000a1';
const SITE = 'a1250000-0000-4000-8000-0000000000b1';
const ADMIN = 'a1250000-0000-4000-8000-0000000000d1';

let sql: postgres.Sql;
const retire = (keepAuditLog: boolean): Promise<readonly string[]> =>
  deleteOrgFixture(text => sql.unsafe(text), text => sql.unsafe(text), [ORG], { keepAuditLog });

beforeAll(async () => {
  if (URL === undefined || URL === '') {
    throw new Error('AZIMUT_TEST_DATABASE_URL absente. Voir packages/db/migrations/ORDRE.md.');
  }
  sql = postgres(URL, { onnotice: () => undefined });
  await retire(true);
  await sql.begin(async tx => {
    await tx`select set_config('azimut.current_user_id', ${ADMIN}, true)`;
    await tx`insert into azimut.organization(id,name,slug) values (${ORG},'A12.3 retrait','a12-3-retrait')
             on conflict do nothing`;
    await enrolFixtureMembers(text => tx.unsafe(text), [{ orgId: ORG, userId: ADMIN, role: 'admin' }]);
    await tx`set local role authenticated`;
    await tx`insert into azimut.site(id,org_id,name,country_code,timezone) values (${SITE},${ORG},'Site','FR','Europe/Paris')`;
    await tx`update azimut.site set deleted_at = now() where id = ${SITE}`;
  });
});

afterAll(async () => {
  await retire(true);
  await sql.end();
});

async function count(table: 'site' | 'organization' | 'audit_log'): Promise<number> {
  const column = table === 'organization' ? 'id' : 'org_id';
  const rows = await sql.unsafe(`set role azimut_fixture; select count(*)::int as n from azimut.${table}
    where ${column} = '${ORG}'; reset role`);
  const result = (rows as unknown as readonly (readonly { n: number }[])[])[1];
  return result?.[0]?.n ?? -1;
}

describe('A12.3 — retrait d’un décor journalisé', () => {
  it('par défaut, le retrait refuse et nomme le journal', async () => {
    await expect(retire(false)).rejects.toThrow(/audit_log porte \d+ ligne/);
    expect(await count('site')).toBe(1);
  });

  it('keepAuditLog retire le décor, garde le journal et son organisation, et se rejoue', async () => {
    const before = await count('audit_log');
    expect(before).toBeGreaterThan(0);
    await retire(true);
    expect([await count('site'), await count('organization'), await count('audit_log')]).toEqual([0, 1, before]);
    await retire(true);
    expect(await count('audit_log')).toBe(before);
  });
});
