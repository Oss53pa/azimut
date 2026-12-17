import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { enrolFixtureMembers } from '../fixture-membership.js';

/**
 * Migration 0110, T-1.9 — le code d'un profil ne change pas, et un profil qui
 * porte un jalonnement ne se retire pas. Ses caches, eux, partent avec lui.
 * Tout se passe dans une transaction annulée : la base d'essai n'en garde rien.
 */
const URL = process.env['AZIMUT_TEST_DATABASE_URL'];

let sql: postgres.Sql;

beforeAll(() => {
  if (URL === undefined || URL === '') {
    throw new Error('AZIMUT_TEST_DATABASE_URL absente. Voir packages/db/migrations/ORDRE.md.');
  }
  sql = postgres(URL, { onnotice: () => undefined });
});

afterAll(async () => { await sql.end(); });

class Rollback extends Error {}

type Ids = { readonly org: string; readonly site: string; readonly building: string; readonly level: string; readonly node: string; readonly profile: string };

/** Un décor neuf (organisation, site, bâtiment, niveau, nœud, profil), puis `body`, puis l'annulation. */
async function scene(body: (tx: postgres.TransactionSql, ids: Ids) => Promise<void>): Promise<void> {
  const ids: Ids = { org: randomUUID(), site: randomUUID(), building: randomUUID(), level: randomUUID(), node: randomUUID(), profile: randomUUID() };
  const admin = randomUUID();
  await sql.begin(async tx => {
    await tx`select set_config('azimut.current_user_id', ${admin}, true)`;
    await tx`insert into azimut.organization(id,name,slug) values (${ids.org},'T-1.9 retrait',${'t1-9-' + ids.org})`;
    await enrolFixtureMembers(text => tx.unsafe(text), [{ orgId: ids.org, userId: admin, role: 'admin' }]);
    await tx`set local role authenticated`;
    await tx`insert into azimut.site(id,org_id,name,country_code,timezone) values (${ids.site},${ids.org},'Site','FR','Europe/Paris')`;
    await tx`insert into azimut.building(id,org_id,site_id,name) values (${ids.building},${ids.org},${ids.site},'B')`;
    await tx`insert into azimut.level(id,org_id,building_id,name,ordinal,elevation_m) values (${ids.level},${ids.org},${ids.building},'RDC',0,0)`;
    await tx`insert into azimut.node(id,org_id,level_id,kind,position) values (${ids.node},${ids.org},${ids.level},'junction','{"x_m":0,"y_m":0}')`;
    await tx`insert into azimut.travel_profile(id,org_id,site_id,key,name) values (${ids.profile},${ids.org},${ids.site},'standard','Visiteur')`;
    await body(tx, ids);
    throw new Rollback();
  }).catch((e: unknown) => { if (!(e instanceof Rollback)) throw e; });
}

describe('T-1.9 — le code d’un profil est fixe', () => {
  it('refuse de changer le code, laisse changer le reste', async () => {
    await scene(async (tx, ids) => {
      await expect(tx.savepoint(sp => sp`update azimut.travel_profile set key = 'autre' where id = ${ids.profile}`))
        .rejects.toThrow('EDIT.COMMAND_SHAPE_INVALID');
      await tx`update azimut.travel_profile set name = 'Visiteur pressé', require_accessible = true where id = ${ids.profile}`;
      const [row] = await tx<{ key: string; name: string }[]>`select key, name from azimut.travel_profile where id = ${ids.profile}`;
      expect(row).toEqual({ key: 'standard', name: 'Visiteur pressé' });
    });
  });
});

describe('T-1.9 — retirer un profil', () => {
  it('refuse tant qu’un jalonnement le cite', async () => {
    await scene(async (tx, ids) => {
      await tx`insert into azimut.wayfinding_sequence(org_id,site_id,profile_id,ordinal,node_id,expected_level)
               values (${ids.org},${ids.site},${ids.profile},1,${ids.node},2)`;
      await expect(tx.savepoint(sp => sp`delete from azimut.travel_profile where id = ${ids.profile}`))
        .rejects.toThrow(/wayfinding_sequence_profile_id_fkey/);
    });
  });

  it('retire le profil et ses caches quand rien d’autre ne le cite', async () => {
    await scene(async (tx, ids) => {
      await tx`insert into azimut.route_cache(org_id,site_id,profile_id,from_node_id,to_node_id,path,cost,inputs_hash)
               values (${ids.org},${ids.site},${ids.profile},${ids.node},${ids.node},'[]',0,'h')`;
      await tx`delete from azimut.travel_profile where id = ${ids.profile}`;
      const [row] = await tx<{ n: number }[]>`select count(*)::int as n from azimut.route_cache where profile_id = ${ids.profile}`;
      expect(row?.n).toBe(0);
    });
  });
});
