import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import postgres from 'postgres';
import { enrolFixtureMembers } from '../fixture-membership.js';

/**
 * A12.3, migration 0097 — trois des événements journalisés au minimum :
 * changement de paquet de règles rattaché à un site, publication d'un paquet
 * de borne, suppression logique d'une entité. (Le bon à tirer s'éprouve dans
 * le circuit de T-2.14 ; le changement de rôle dans `a12-3-changement-role`.)
 *
 * Chaque geste est fait par un membre, sous `authenticated` : l'entrée est
 * écrite à son nom par la base, sans rien demander à l'application.
 *
 * Tout se fait dans une transaction annulée : rien ne reste en base.
 */
const URL = process.env['AZIMUT_TEST_DATABASE_URL'];
const ORG = 'a1240000-0000-4000-8000-0000000000a1';
const SITE = 'a1240000-0000-4000-8000-0000000000b1';
const ADMIN = 'a1240000-0000-4000-8000-0000000000d1';
const PACK_A = 'a1240000-0000-4000-8000-0000000000e1';
const PACK_B = 'a1240000-0000-4000-8000-0000000000e2';

let sql: postgres.Sql;

beforeAll(() => {
  if (URL === undefined || URL === '') {
    throw new Error('AZIMUT_TEST_DATABASE_URL absente. Voir packages/db/migrations/ORDRE.md.');
  }
  sql = postgres(URL, { onnotice: () => undefined });
});

afterAll(async () => { await sql.end(); });

type Entry = {
  readonly actor_id: string | null;
  readonly action: string;
  readonly entity: string;
  readonly entity_id: string | null;
  readonly before: Record<string, unknown> | null;
  readonly after: Record<string, unknown> | null;
};

async function inRolledBack(check: (tx: postgres.TransactionSql) => Promise<void>): Promise<void> {
  const done = new Error('annulation voulue');
  await sql.begin(async tx => {
    await tx`select set_config('azimut.current_user_id', ${ADMIN}, true)`;
    await tx`insert into azimut.organization(id,name,slug) values (${ORG},'A12.3 bis','a12-3-evenements')`;
    await enrolFixtureMembers(text => tx.unsafe(text), [{ orgId: ORG, userId: ADMIN, role: 'admin' }]);
    // Le référentiel des paquets est global : il s'amorce hors organisation.
    for (const [id, key] of [[PACK_A, 'essai-a12-a'], [PACK_B, 'essai-a12-b']] as const) {
      await tx`insert into azimut.rules_pack (id, key, version, jurisdiction, effective_from, source_ref, checksum)
               values (${id}, ${key}, '0.0.0', 'XX', '2026-01-01', 'essai', 'essai')`;
    }
    await tx`set local role authenticated`;
    await tx`insert into azimut.site(id,org_id,name,country_code,timezone) values (${SITE},${ORG},'Site','FR','Europe/Paris')`;
    await check(tx);
    throw done;
  }).catch((e: unknown) => { if (e !== done) throw e; });
}

async function entries(tx: postgres.TransactionSql, action: string): Promise<readonly Entry[]> {
  return tx<Entry[]>`select actor_id, action, entity, entity_id, before, after
    from azimut.audit_log where org_id = ${ORG} and action = ${action}`;
}

describe('A12.3 — événements journalisés en base (0097)', () => {
  it('rattacher, remplacer et retirer un paquet de règles écrit trois entrées', async () => {
    await inRolledBack(async tx => {
      const [binding] = await tx<{ id: string }[]>`insert into azimut.site_rules_binding(org_id,site_id,rules_pack_id,role)
        values (${ORG},${SITE},${PACK_A},'base') returning id`;
      await tx`update azimut.site_rules_binding set rules_pack_id = ${PACK_B} where id = ${binding?.id ?? ''}`;
      await tx`delete from azimut.site_rules_binding where id = ${binding?.id ?? ''}`;
      const out = await entries(tx, 'site_rules_binding.changed');
      const shape = (e: Entry): string =>
        `${String(e.before?.['rules_pack_id'] ?? '∅')}>${String(e.after?.['rules_pack_id'] ?? '∅')}`;
      expect(out.map(shape).sort()).toEqual([`${PACK_A}>${PACK_B}`, `${PACK_B}>∅`, `∅>${PACK_A}`].sort());
      expect(new Set(out.map(e => [e.actor_id, e.entity, e.entity_id].join('|'))))
        .toEqual(new Set([[ADMIN, 'site_rules_binding', binding?.id].join('|')]));
    });
  });

  it('réécrire un rattachement à l’identique n’écrit rien', async () => {
    await inRolledBack(async tx => {
      await tx`insert into azimut.site_rules_binding(org_id,site_id,rules_pack_id,role) values (${ORG},${SITE},${PACK_A},'base')`;
      await tx`update azimut.site_rules_binding set rules_pack_id = ${PACK_A} where site_id = ${SITE}`;
      expect(await entries(tx, 'site_rules_binding.changed')).toHaveLength(1);
    });
  });

  it('enregistrer un paquet de borne écrit son entrée de publication', async () => {
    await inRolledBack(async tx => {
      const hash = `sha256:${'7'.repeat(64)}`;
      const [pkg] = await tx<{ id: string }[]>`insert into azimut.kiosk_package(org_id,site_id,version,storage_path,checksum,content_hash)
        values (${ORG},${SITE},1,'kiosk/essai','essai',${hash}) returning id`;
      expect(await entries(tx, 'kiosk_package.published')).toEqual([{
        actor_id: ADMIN, action: 'kiosk_package.published', entity: 'kiosk_package', entity_id: pkg?.id,
        before: null, after: { site_id: SITE, version: 1, content_hash: hash },
      }]);
    });
  });

  it('une suppression logique écrit une entrée, une seule', async () => {
    await inRolledBack(async tx => {
      await tx`update azimut.site set deleted_at = now() where id = ${SITE}`;
      await tx`update azimut.site set deleted_at = now() + interval '1 day' where id = ${SITE}`;
      await tx`update azimut.site set name = 'Renommé' where id = ${SITE}`;
      const out = await entries(tx, 'entity.soft_deleted');
      expect(out.map(e => [e.actor_id, e.entity, e.entity_id])).toEqual([[ADMIN, 'site', SITE]]);
    });
  });

  it('toute table qui porte deleted_at journalise sa suppression logique', async () => {
    const missing = await sql<{ relname: string }[]>`
      select c.relname from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      join pg_attribute a on a.attrelid = c.oid and a.attname = 'deleted_at' and not a.attisdropped
      where n.nspname = 'azimut' and c.relkind in ('r','p')
        and not exists (select 1 from pg_trigger g where g.tgrelid = c.oid and g.tgname = 'audit_soft_delete')
      order by 1`;
    expect(missing.map(r => r.relname)).toEqual([]);
  });
});
