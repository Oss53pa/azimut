import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import postgres from 'postgres';
import { provisionStatements } from '../provision-organization.js';
import { issueFixtureProof } from './proof-fixture.js';

/**
 * AUTH.7 — O3, cycle de vie des comptes (0107, 0108), par connexion directe, dans
 * des transactions annulées.
 *
 * Critères d'O3 : « Un compte désactivé ne peut plus se connecter, et ses
 * approbations passées restent lisibles et attribuées. Le dernier
 * administrateur ne peut pas se destituer. » La connexion elle-même est
 * éprouvée contre le vrai service d'authentification
 * (`o3-connexion-desactivee.db`) ; ici, la décision que la base lui rend.
 */
const URL = process.env['AZIMUT_TEST_DATABASE_URL'];

const ORG_A = 'a7000000-0000-4000-8000-0000000000a1';
const ORG_B = 'a7000000-0000-4000-8000-0000000000b1';
const ADMIN_A = 'a7000000-0000-4000-8000-00000000a001';
const DESIGNER_A = 'a7000000-0000-4000-8000-00000000a002';
const OWNER_REP_A = 'a7000000-0000-4000-8000-00000000a003';
const ADMIN_B = 'a7000000-0000-4000-8000-00000000b001';
const NEWCOMER = 'a7000000-0000-4000-8000-00000000c001';
const ABSENT = 'a7000000-0000-4000-8000-0000000000f9';
const SITE_A = 'a7000000-0000-4000-8000-0000000001a1';
const BUILDING_A = 'a7000000-0000-4000-8000-0000000002a1';
const LEVEL_A = 'a7000000-0000-4000-8000-0000000003a1';
const NODE_A = 'a7000000-0000-4000-8000-0000000004a1';
const SUPPORT_A = 'a7000000-0000-4000-8000-0000000005a1';
const PROOF_A = 'a7000000-0000-4000-8000-0000000007a1';
const VERSION_A = 'a7000000-0000-4000-8000-0000000008a1';
const NEWCOMER_EMAIL = 'nouvelle.recrue@exemple.test';

let sql: postgres.Sql;

beforeAll(() => {
  if (URL === undefined || URL === '') {
    throw new Error('AZIMUT_TEST_DATABASE_URL absente. Voir packages/db/migrations/ORDRE.md.');
  }
  sql = postgres(URL, { onnotice: () => undefined });
});

afterAll(async () => { await sql.end(); });

type Tx = postgres.TransactionSql;

/** Une identité de serveur, sans jeton : session forte (0080). */
async function as(tx: Tx, userId: string): Promise<void> {
  await tx`select set_config('request.jwt.claims', '', true)`;
  await tx`select set_config('azimut.current_user_id', ${userId}, true)`;
}

/** Une identité portée par un jeton, comme PostgREST la pose. */
async function withToken(tx: Tx, userId: string, email: string): Promise<void> {
  await tx`select set_config('azimut.current_user_id', '', true)`;
  await tx`select set_config('request.jwt.claims',
    ${JSON.stringify({ sub: userId, email, aal: 'aal1', role: 'authenticated' })}, true)`;
}

async function outcome(tx: Tx, attempt: () => Promise<unknown>): Promise<string> {
  try {
    await tx.savepoint(async () => { await attempt(); });
    return 'accepté';
  } catch (e: unknown) {
    return (e as { message?: string }).message ?? 'inconnu';
  }
}

async function invite(tx: Tx, org: string, email: string, role: string): Promise<string> {
  const [row] = await tx<{ token: string }[]>`select azimut.create_invitation(${org}, ${email}, ${role}) as token`;
  if (row === undefined) throw new Error('aucun jeton rendu');
  return row.token;
}

async function orgsOf(tx: Tx, userId: string): Promise<string[]> {
  await as(tx, userId);
  const rows = await tx<{ id: string }[]>`select id from azimut.organization order by id`;
  return rows.map(r => r.id);
}

/** Le journal tel que l'admin de A le lit. */
async function journal(tx: Tx, action: string): Promise<{ actor_id: string | null; after: unknown }[]> {
  await as(tx, ADMIN_A);
  const rows = await tx<{ actor_id: string | null; after: unknown }[]>`
    select actor_id, after from azimut.audit_log where action = ${action} and org_id in (${ORG_A}, ${ORG_B})
    order by occurred_at`;
  return rows;
}

async function inRolledBack(check: (tx: Tx) => Promise<void>): Promise<void> {
  const done = new Error('annulation voulue');
  await sql.begin(async tx => {
    for (const p of [
      { id: ORG_A, name: 'Organisation A7', slug: 'a7-a', adminId: ADMIN_A },
      { id: ORG_B, name: 'Organisation B7', slug: 'a7-b', adminId: ADMIN_B },
    ]) {
      for (const text of provisionStatements(p)) await tx.unsafe(text);
    }
    await tx`set local role authenticated`;
    await as(tx, ADMIN_A);
    await tx`select azimut.set_member(${ORG_A}, ${DESIGNER_A}, 'designer')`;
    await tx`select azimut.set_member(${ORG_A}, ${OWNER_REP_A}, 'owner_rep')`;
    await tx`insert into azimut.site(id,org_id,name,country_code,timezone)
             values (${SITE_A},${ORG_A},'Site A','FR','Europe/Paris')`;
    await tx`insert into azimut.building(id,org_id,site_id,name) values (${BUILDING_A},${ORG_A},${SITE_A},'Bâtiment')`;
    await tx`insert into azimut.level(id,org_id,building_id,name,ordinal,elevation_m)
             values (${LEVEL_A},${ORG_A},${BUILDING_A},'Niveau 0',0,0)`;
    await tx`insert into azimut.node(id,org_id,level_id,kind,position)
             values (${NODE_A},${ORG_A},${LEVEL_A},'junction',${tx.json({ x_m: 1, y_m: 1 })})`;
    await tx`insert into azimut.support(id,org_id,site_id,node_id,kind)
             values (${SUPPORT_A},${ORG_A},${SITE_A},${NODE_A},'totem')`;
    await issueFixtureProof(tx, { orgId: ORG_A, supportId: SUPPORT_A, versionId: VERSION_A, proofId: PROOF_A });
    await check(tx);
    throw done;
  }).catch((e: unknown) => { if (e !== done) throw e; });
}

describe('O3 : l’invitation', () => {
  it('l’admin obtient un jeton unique ; la base n’en garde que l’empreinte, valable 72 heures', async () => {
    await inRolledBack(async tx => {
      const token = await invite(tx, ORG_A, '  Nouvelle.Recrue@Exemple.test ', 'designer');
      expect(token).toMatch(/^[0-9a-f]{64}$/);
      await tx`reset role`;
      const [row] = await tx<{ email: string; token_hash: string; hours: number }[]>`
        select email, token_hash, round(extract(epoch from expires_at - now()) / 3600)::int as hours
        from azimut.user_invitation where org_id = ${ORG_A}`;
      expect(row?.email).toBe(NEWCOMER_EMAIL);
      expect(row?.token_hash).not.toContain(token);
      expect(row?.hours).toBe(72);
    });
  });

  it('seul l’admin invite, et un refus d’autorité vaut une organisation absente', async () => {
    await inRolledBack(async tx => {
      await as(tx, DESIGNER_A);
      const designer = await outcome(tx, () => invite(tx, ORG_A, NEWCOMER_EMAIL, 'designer'));
      await as(tx, ADMIN_B);
      const other = await outcome(tx, () => invite(tx, ORG_A, NEWCOMER_EMAIL, 'admin'));
      const absent = await outcome(tx, () => invite(tx, ABSENT, NEWCOMER_EMAIL, 'admin'));
      expect(designer).toBe('EDIT.WRITE_REFUSED');
      expect(other).toBe(absent);
    });
  });

  it('une adresse ou un rôle hors forme est refusé par la base', async () => {
    await inRolledBack(async tx => {
      expect(await outcome(tx, () => invite(tx, ORG_A, 'pas-une-adresse', 'designer'))).not.toBe('accepté');
      expect(await outcome(tx, () => invite(tx, ORG_A, NEWCOMER_EMAIL, 'superuser'))).not.toBe('accepté');
    });
  });

  it('l’aperçu d’un lien valide nomme l’organisation ; un lien faux ne rend rien', async () => {
    await inRolledBack(async tx => {
      const token = await invite(tx, ORG_A, NEWCOMER_EMAIL, 'designer');
      const [grant] = await tx<{ anon: boolean }[]>`
        select has_function_privilege('anon', 'azimut.invitation_preview(text)', 'execute') as anon`;
      expect(grant).toEqual({ anon: true });
      await as(tx, NEWCOMER);
      const valid = await tx`select organization_name, role, email from azimut.invitation_preview(${token})`;
      const forged = await tx`select * from azimut.invitation_preview(${'0'.repeat(64)})`;
      expect(valid).toEqual([{ organization_name: 'Organisation A7', role: 'designer', email: NEWCOMER_EMAIL }]);
      expect(forged).toEqual([]);
    });
  });
});

describe('O3 : l’activation', () => {
  it('le compte invité entre sous son identité, une seule fois, et c’est journalisé', async () => {
    await inRolledBack(async tx => {
      const token = await invite(tx, ORG_A, NEWCOMER_EMAIL, 'designer');
      await withToken(tx, NEWCOMER, NEWCOMER_EMAIL);
      await tx`select azimut.accept_invitation(${token})`;
      expect(await outcome(tx, () => tx`select azimut.accept_invitation(${token})`))
        .toBe('ACCOUNT.INVITATION_INVALID');
      expect(await orgsOf(tx, NEWCOMER)).toEqual([ORG_A]);
      expect(await journal(tx, 'invitation.accepted'))
        .toEqual([{ actor_id: NEWCOMER, after: { role: 'designer', user_id: NEWCOMER } }]);
    });
  });

  it('un autre compte, un lien remplacé, retiré ou expiré n’entre pas', async () => {
    await inRolledBack(async tx => {
      const first = await invite(tx, ORG_A, NEWCOMER_EMAIL, 'designer');
      const second = await invite(tx, ORG_A, NEWCOMER_EMAIL, 'operator');
      await withToken(tx, ADMIN_B, 'autre@exemple.test');
      expect(await outcome(tx, () => tx`select azimut.accept_invitation(${second})`))
        .toBe('ACCOUNT.INVITATION_INVALID');
      await withToken(tx, NEWCOMER, NEWCOMER_EMAIL);
      expect(await outcome(tx, () => tx`select azimut.accept_invitation(${first})`))
        .toBe('ACCOUNT.INVITATION_INVALID');

      await as(tx, ADMIN_A);
      const [pending] = await tx<{ id: string }[]>`select id from azimut.user_invitation where accepted_at is null`;
      await tx`select azimut.revoke_invitation(${pending?.id ?? ABSENT})`;
      await withToken(tx, NEWCOMER, NEWCOMER_EMAIL);
      expect(await outcome(tx, () => tx`select azimut.accept_invitation(${second})`))
        .toBe('ACCOUNT.INVITATION_INVALID');

      await as(tx, ADMIN_A);
      const third = await invite(tx, ORG_A, NEWCOMER_EMAIL, 'designer');
      await tx`reset role`;
      await tx`update azimut.user_invitation set expires_at = now() - interval '1 second'
               where accepted_at is null and org_id = ${ORG_A}`;
      await tx`set local role authenticated`;
      await withToken(tx, NEWCOMER, NEWCOMER_EMAIL);
      expect(await outcome(tx, () => tx`select azimut.accept_invitation(${third})`))
        .toBe('ACCOUNT.INVITATION_INVALID');
      expect(await orgsOf(tx, NEWCOMER)).toEqual([]);
      expect((await journal(tx, 'invitation.revoked')).length).toBe(2);
    });
  });
});

describe('O3 : le départ', () => {
  it('désactivé, il ne voit plus rien ; ses approbations restent lisibles et attribuées', async () => {
    await inRolledBack(async tx => {
      await as(tx, OWNER_REP_A);
      await tx`insert into azimut.approval(org_id,proof_id,decision,user_id)
               values (${ORG_A},${PROOF_A},'approved',${OWNER_REP_A})`;
      await as(tx, DESIGNER_A);
      await tx`insert into azimut.object_lock(org_id,target_table,target_id,expires_at)
               values (${ORG_A},'support',${SUPPORT_A},now() + interval '5 minutes')`;
      await as(tx, ADMIN_A);
      await tx`select azimut.deactivate_member(${ORG_A}, ${OWNER_REP_A})`;
      await tx`select azimut.deactivate_member(${ORG_A}, ${DESIGNER_A})`;

      expect(await orgsOf(tx, OWNER_REP_A)).toEqual([]);
      expect(await orgsOf(tx, DESIGNER_A)).toEqual([]);
      await as(tx, ADMIN_A);
      const approvals = await tx`select user_id, decision from azimut.approval where proof_id = ${PROOF_A}`;
      const label = await tx`select role from azimut.member_label(${ORG_A}, ${OWNER_REP_A})`;
      const locks = await tx`select 1 from azimut.object_lock where holder_id = ${DESIGNER_A}`;
      expect(approvals).toEqual([{ user_id: OWNER_REP_A, decision: 'approved' }]);
      expect(label).toEqual([{ role: 'owner_rep' }]);
      expect(locks).toEqual([]);
      expect(await journal(tx, 'membership.deactivated')).toHaveLength(2);
    });
  });

  it('le dernier administrateur ne se désactive pas ; un autre admin d’une autre organisation non plus', async () => {
    await inRolledBack(async tx => {
      expect(await outcome(tx, () => tx`select azimut.deactivate_member(${ORG_A}, ${ADMIN_A})`))
        .toBe('ACCOUNT.LAST_ADMIN');
      await as(tx, ADMIN_B);
      const foreign = await outcome(tx, () => tx`select azimut.deactivate_member(${ORG_A}, ${DESIGNER_A})`);
      const absent = await outcome(tx, () => tx`select azimut.deactivate_member(${ORG_A}, ${ABSENT})`);
      expect(foreign).toBe('EDIT.WRITE_REFUSED');
      expect(foreign).toBe(absent);
    });
  });

  it('une nouvelle invitation réactive le rattachement', async () => {
    await inRolledBack(async tx => {
      await tx`select azimut.deactivate_member(${ORG_A}, ${DESIGNER_A})`;
      const token = await invite(tx, ORG_A, 'designer.a@exemple.test', 'operator');
      await withToken(tx, DESIGNER_A, 'designer.a@exemple.test');
      await tx`select azimut.accept_invitation(${token})`;
      expect(await orgsOf(tx, DESIGNER_A)).toEqual([ORG_A]);
      expect(await journal(tx, 'membership.reactivated')).toHaveLength(1);
    });
  });
});

describe('O3 : la décision rendue au service d’authentification', () => {
  async function hook(tx: Tx, userId: string): Promise<unknown> {
    await tx`reset role`;
    const [row] = await tx<{ r: unknown }[]>`
      select azimut.access_token_hook(${tx.json({ user_id: userId, claims: { sub: userId } })}) as r`;
    await tx`set local role authenticated`;
    return row?.r;
  }

  it('refuse le compte dont tous les rattachements sont désactivés, et lui seul', async () => {
    await inRolledBack(async tx => {
      await tx`select azimut.deactivate_member(${ORG_A}, ${DESIGNER_A})`;
      expect(await hook(tx, DESIGNER_A))
        .toEqual({ error: { http_code: 403, message: 'ACCOUNT.DEACTIVATED' } });
      expect(await hook(tx, ADMIN_A)).toEqual({ claims: { sub: ADMIN_A } });
      expect(await hook(tx, NEWCOMER)).toEqual({ claims: { sub: NEWCOMER } });
    });
  });

  it('aucun poste ne l’exécute', async () => {
    await inRolledBack(async tx => {
      expect(await outcome(tx, () => tx`select azimut.access_token_hook('{}'::jsonb)`))
        .toMatch(/permission denied/);
    });
  });
});

describe('O3 : la réinitialisation est journalisée', () => {
  it('par l’admin, pour un membre actif de son organisation seulement', async () => {
    await inRolledBack(async tx => {
      await tx`select azimut.record_account_reset(${ORG_A}, ${DESIGNER_A}, 'password')`;
      await tx`select azimut.record_account_reset(${ORG_A}, ${DESIGNER_A}, 'mfa')`;
      await as(tx, ADMIN_B);
      const foreign = await outcome(tx, () => tx`select azimut.record_account_reset(${ORG_A}, ${DESIGNER_A}, 'mfa')`);
      const absent = await outcome(tx, () => tx`select azimut.record_account_reset(${ORG_B}, ${DESIGNER_A}, 'mfa')`);
      expect(foreign).toBe('EDIT.WRITE_REFUSED');
      expect(absent).toBe(foreign);
      expect(await journal(tx, 'account.password_reset'))
        .toEqual([{ actor_id: ADMIN_A, after: { user_id: DESIGNER_A } }]);
      expect(await journal(tx, 'account.mfa_reset')).toHaveLength(1);
    });
  });
});
