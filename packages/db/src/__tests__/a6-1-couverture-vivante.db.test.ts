import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import postgres from 'postgres';

/**
 * T-0.6 et A6.1 — « Ajouter une table sans politique fait échouer la CI,
 * démontré par un test qui vérifie l'échec. »
 *
 * `a6-1-org-partitioning` lit le texte des migrations. Celui-ci interroge le
 * catalogue de la base montée, qui fait foi, y compris pour les politiques
 * posées par une boucle sur le catalogue (0076). La même requête sert aux deux
 * cas : sur le schéma réel elle ne trouve rien ; sur une table ajoutée sans
 * politique, dans une transaction annulée, elle la nomme — c'est la preuve que
 * le contrôle échouerait.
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

type Gap = { readonly relname: string; readonly gap: string };

/** Les tables portant `org_id` auxquelles manque une politique, l'activation ou le forçage. */
async function uncovered(q: postgres.Sql | postgres.TransactionSql): Promise<readonly Gap[]> {
  return q<Gap[]>`
    select c.relname, g.gap
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attname = 'org_id' and not a.attisdropped
    cross join lateral (values
      ('politique', exists (select 1 from pg_policy p where p.polrelid = c.oid and p.polpermissive)),
      ('activation', c.relrowsecurity),
      ('forçage', c.relforcerowsecurity)
    ) as g(gap, present)
    where n.nspname = 'azimut' and c.relkind in ('r', 'p') and not g.present
    order by c.relname, g.gap`;
}

describe('A6.1 — couverture du cloisonnement, lue au catalogue', () => {
  it('chaque table portant org_id a une politique permissive, activée et forcée', async () => {
    expect(await uncovered(sql)).toEqual([]);
  });

  it('une table ajoutée sans politique fait échouer le contrôle', async () => {
    const done = new Error('annulation voulue');
    let seen: readonly Gap[] = [];
    await sql.begin(async tx => {
      await tx`create table azimut.zz_sonde_couverture (id uuid primary key, org_id uuid not null)`;
      seen = await uncovered(tx);
      throw done;
    }).catch((e: unknown) => { if (e !== done) throw e; });
    expect(seen).toEqual([
      { relname: 'zz_sonde_couverture', gap: 'activation' },
      { relname: 'zz_sonde_couverture', gap: 'forçage' },
      { relname: 'zz_sonde_couverture', gap: 'politique' },
    ]);
  });

  it('une politique seule, sans activation ni forçage, ne suffit pas', async () => {
    const done = new Error('annulation voulue');
    let seen: readonly Gap[] = [];
    await sql.begin(async tx => {
      await tx`create table azimut.zz_sonde_couverture (id uuid primary key, org_id uuid not null)`;
      await tx`create policy zz_sonde on azimut.zz_sonde_couverture to authenticated
               using (org_id in (select azimut.user_org_ids()))`;
      seen = await uncovered(tx);
      throw done;
    }).catch((e: unknown) => { if (e !== done) throw e; });
    expect(seen.map(g => g.gap)).toEqual(['activation', 'forçage']);
  });
});
