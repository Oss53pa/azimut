import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import postgres from 'postgres';
import { sql as dsql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import { enrolFixtureMembers } from '../fixture-membership.js';
import { asFixture } from '../fixture-role.js';
import { loadFaceTemplates } from '../load-face-templates.js';
import { setSessionIdentity } from '../write-path.js';

/**
 * T-2.2, migration 0099 — un gabarit de face (D8.2) se range par
 * organisation, et la base refuse toute définition hors du schéma D8.
 *
 * Tout se fait dans une transaction annulée.
 */
const URL = process.env['AZIMUT_TEST_DATABASE_URL'];
const ORG = 'a2200000-0000-4000-8000-0000000000a1';
const OTHER = 'a2200000-0000-4000-8000-0000000000a2';
const DESIGNER = 'a2200000-0000-4000-8000-0000000000d1';
const STRANGER = 'a2200000-0000-4000-8000-0000000000d2';

const valid = {
  key: 'panneau',
  faceCount: 2,
  grid: { columns: 2, margin_mm: 20, gutter_mm: 10 },
  blocks: [
    { index: 0, kind: 'resolved', binding: { source: 'route', field: 'nextDestinations', limit: 6 }, area: { col: 1, colSpan: 2, row: 1 }, style: { role: 'title', align: 'left' } },
    { index: 1, kind: 'free', area: { col: 1, colSpan: 1, row: 2 } },
  ],
  sizing: { mode: 'computed' },
};

let client: postgres.Sql;

beforeAll(() => {
  if (URL === undefined || URL === '') {
    throw new Error('AZIMUT_TEST_DATABASE_URL absente. Voir packages/db/migrations/ORDRE.md.');
  }
  client = postgres(URL, { onnotice: () => undefined });
});

afterAll(async () => { await client.end(); });

async function inRolledBack(check: (tx: postgres.TransactionSql) => Promise<void>): Promise<void> {
  const done = new Error('annulation voulue');
  await client.begin(async tx => {
    await tx`insert into azimut.organization(id,name,slug) values (${ORG},'T22','t-2-2-gabarit'), (${OTHER},'T22b','t-2-2-gabarit-b')`;
    await enrolFixtureMembers(text => tx.unsafe(text), [
      { orgId: ORG, userId: DESIGNER, role: 'designer' },
      { orgId: OTHER, userId: STRANGER, role: 'designer' },
    ]);
    await tx.unsafe(asFixture(`insert into azimut.face_template(org_id, key, definition)
      values ('${OTHER}', 'etranger', '{"key":"etranger","faceCount":1,"grid":{"columns":1,"margin_mm":0,"gutter_mm":0},"blocks":[]}'::jsonb)`));
    await tx`select set_config('azimut.current_user_id', ${DESIGNER}, true)`;
    await tx`set local role authenticated`;
    await check(tx);
    throw done;
  }).catch((e: unknown) => { if (e !== done) throw e; });
}

async function verdict(tx: postgres.TransactionSql, key: string, definition: unknown): Promise<string> {
  try {
    await tx.savepoint(async sp => {
      await sp`insert into azimut.face_template(org_id, key, definition)
               values (${ORG}, ${key}, ${JSON.stringify(definition)}::text::jsonb)`;
    });
  } catch (e: unknown) {
    const code = (e as { code?: unknown }).code;
    return typeof code === 'string' ? code : '?';
  }
  return 'accepté';
}

describe('T-2.2 — la base ne garde qu’un gabarit conforme à D8.2', () => {
  it('un gabarit conforme passe ; une seconde fois la même clé, non', async () => {
    await inRolledBack(async tx => {
      expect(await verdict(tx, 'panneau', valid)).toBe('accepté');
      expect(await verdict(tx, 'panneau', valid)).toBe('23505');
    });
  });

  it('champ inconnu, débordement de grille, couleur en rôle, liaison manquante, clé discordante : refusés', async () => {
    const [b0, b1] = valid.blocks;
    const bads: readonly (readonly [string, unknown])[] = [
      ['panneau', { ...valid, couleur: 'rouge' }],
      ['panneau', { ...valid, blocks: [{ ...b0, area: { col: 2, colSpan: 2, row: 1 } }] }],
      ['panneau', { ...valid, blocks: [{ ...b0, style: { role: '#rouge' } }] }],
      ['panneau', { ...valid, blocks: [{ ...b0, style: { role: 'var(--accent)' } }] }],
      ['panneau', { ...valid, blocks: [{ ...b0, style: { role: 'rgb(0,0,0)' } }] }],
      ['panneau', { ...valid, blocks: [{ index: 0, kind: 'resolved', area: { col: 1, colSpan: 1, row: 1 } }] }],
      ['panneau', { ...valid, blocks: [b0, { ...b1, index: 0 }] }],
      ['autre', valid],
      ['panneau', { ...valid, faceCount: 0 }],
      ['panneau', { ...valid, blocks: [{ ...b0, kind: 'video' }] }],
      ['Panneau', { ...valid, key: 'Panneau' }],
      ['panneau', [valid]],
    ];
    await inRolledBack(async tx => {
      for (const [key, bad] of bads) expect(await verdict(tx, key, bad)).toBe('23514');
    });
  });

  it('un membre ne voit ni n’écrit les gabarits d’une autre organisation', async () => {
    await inRolledBack(async tx => {
      const seen = await tx<{ key: string }[]>`select key from azimut.face_template`;
      expect(seen.map(r => r.key)).toEqual([]);
      let refused = '';
      try {
        await tx.savepoint(async sp => {
          await sp`insert into azimut.face_template(org_id, key, definition)
                   values (${OTHER}, 'intrus', ${JSON.stringify({ ...valid, key: 'intrus' })}::text::jsonb)`;
        });
      } catch (e: unknown) {
        refused = String((e as { code?: unknown }).code);
      }
      expect(refused).toBe('42501');
    });
  });
});

describe('T-2.2 — la lecture des gabarits', () => {
  it('rend les gabarits de l’organisation, triés par clé, au schéma D8', async () => {
    const db = drizzle(client);
    const done = new Error('annulation voulue');
    let read: unknown = null;
    await db.transaction(async tx => {
      await tx.execute(dsql`insert into azimut.organization(id,name,slug) values (${ORG},'T22','t-2-2-gabarit')`);
      await enrolFixtureMembers(text => tx.execute(dsql.raw(text)), [{ orgId: ORG, userId: DESIGNER, role: 'designer' }]);
      await setSessionIdentity(tx, { userId: DESIGNER });
      for (const key of ['zeta', 'alpha']) {
        await tx.execute(dsql`insert into azimut.face_template(org_id, key, definition)
          values (${ORG}, ${key}, ${JSON.stringify({ ...valid, key })}::text::jsonb)`);
      }
      read = await loadFaceTemplates(tx, ORG);
      throw done;
    }).catch((e: unknown) => { if (e !== done) throw e; });
    expect(read).toEqual([
      { ...valid, key: 'alpha' },
      { ...valid, key: 'zeta' },
    ]);
  });
});
