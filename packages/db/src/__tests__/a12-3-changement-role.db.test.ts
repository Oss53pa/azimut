import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import postgres from 'postgres';
import { enrolFixtureMembers } from '../fixture-membership.js';
import { inFixtureRole } from '../fixture-role.js';

/**
 * A12.3 et T-0.5, migration 0096 — « changement de rôle d'un membre »
 * journalisé en base.
 *
 * Ce qui s'éprouve : un changement effectif du rôle écrit une entrée, au nom
 * de l'utilisateur courant s'il y en a un, avec l'ancien et le nouveau rôle
 * et aucune autre donnée du membre ; un rôle réécrit à l'identique, ou une
 * autre colonne modifiée, n'écrit rien ; l'entrée reste en insertion seule.
 *
 * Tout se fait dans une transaction annulée : rien ne reste en base.
 */
const URL = process.env['AZIMUT_TEST_DATABASE_URL'];
const ORG = 'a1230000-0000-4000-8000-0000000000a1';
const ADMIN = 'a1230000-0000-4000-8000-0000000000d1';
const MEMBER = 'a1230000-0000-4000-8000-0000000000d2';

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
  readonly before: unknown;
  readonly after: unknown;
};

async function inRolledBack(check: (tx: postgres.TransactionSql) => Promise<void>): Promise<void> {
  const done = new Error('annulation voulue');
  await sql.begin(async tx => {
    await tx`select set_config('azimut.current_user_id', ${ADMIN}, true)`;
    await tx`insert into azimut.organization(id,name,slug) values (${ORG},'A12.3','a12-3-role')`;
    await enrolFixtureMembers(text => tx.unsafe(text), [
      { orgId: ORG, userId: ADMIN, role: 'admin' },
      { orgId: ORG, userId: MEMBER, role: 'designer' },
    ]);
    await check(tx);
    throw done;
  }).catch((e: unknown) => { if (e !== done) throw e; });
}

async function entries(tx: postgres.TransactionSql): Promise<readonly Entry[]> {
  return inFixtureRole(tx, () => tx<Entry[]>`
    select actor_id, action, entity, entity_id, before, after
    from azimut.audit_log where org_id = ${ORG} order by occurred_at, id`);
}

async function setRole(tx: postgres.TransactionSql, role: string): Promise<void> {
  await inFixtureRole(tx, () => tx`update azimut.membership set role = ${role} where user_id = ${MEMBER}`);
}

describe('A12.3 — changement de rôle journalisé (0096)', () => {
  it('un changement de rôle écrit une entrée, au nom de l’utilisateur courant', async () => {
    await inRolledBack(async tx => {
      await setRole(tx, 'owner_rep');
      const [membership] = await inFixtureRole(tx, () =>
        tx<{ id: string }[]>`select id from azimut.membership where user_id = ${MEMBER}`);
      expect(await entries(tx)).toEqual([{
        actor_id: ADMIN,
        action: 'membership.role_changed',
        entity: 'membership',
        entity_id: membership?.id,
        before: { user_id: MEMBER, role: 'designer' },
        after: { user_id: MEMBER, role: 'owner_rep' },
      }]);
    });
  });

  it('sans utilisateur courant, l’entrée n’est prêtée à personne', async () => {
    await inRolledBack(async tx => {
      await tx`select set_config('azimut.current_user_id', '', true)`;
      await setRole(tx, 'vendor');
      const out = await entries(tx);
      expect(out.map(e => [e.actor_id, e.action])).toEqual([[null, 'membership.role_changed']]);
    });
  });

  it('un rôle réécrit à l’identique, ou une autre colonne, n’écrit rien', async () => {
    await inRolledBack(async tx => {
      await setRole(tx, 'designer');
      await inFixtureRole(tx, () =>
        tx`update azimut.membership set display_name = 'Camille' where user_id = ${MEMBER}`);
      expect(await entries(tx)).toEqual([]);
    });
  });

  it('chaque changement a son entrée', async () => {
    await inRolledBack(async tx => {
      await setRole(tx, 'auditor');
      await setRole(tx, 'designer');
      const out = await entries(tx);
      // Deux entrées d'une même transaction ont la même heure : leur ordre
      // ne se lit pas dans le journal, seul leur contenu s'éprouve.
      const pairs = out.map(e => `${(e.before as { role: string }).role}>${(e.after as { role: string }).role}`);
      expect([...pairs].sort()).toEqual(['auditor>designer', 'designer>auditor']);
    });
  });

  it('l’entrée écrite reste en insertion seule', async () => {
    await inRolledBack(async tx => {
      await setRole(tx, 'operator');
      await expect(inFixtureRole(tx, () =>
        tx`update azimut.audit_log set action = 'effacé' where org_id = ${ORG}`)).rejects.toThrow(/insert-only|permission denied/);
    });
  });
});
