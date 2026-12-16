import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import postgres from 'postgres';
import { layoutElementsProblem } from '@azimut/core-model';
import { enrolFixtureMembers } from '../fixture-membership.js';

/**
 * Migration 0102 — la composition de page (T-2.19, E9.3, E9.4).
 *
 * Ce qui s'éprouve : une composition bien formée s'écrit ; un champ inconnu,
 * une coordonnée hors bornes, un ancrage hors liste, une marge absente sont
 * refusés ; le format suit la cible ; une composition ne se rattache pas au
 * niveau d'un autre site ; une seule par niveau et par cible ; une autre
 * organisation ne la voit pas et un auditeur ne l'écrit pas. Le miroir de
 * core-model rend le même verdict que la base sur chaque cas.
 *
 * Tout se fait dans des transactions annulées.
 */
const URL = process.env['AZIMUT_TEST_DATABASE_URL'];
const ORG = 'e2190000-0000-4000-8000-0000000000a1';
const OTHER_ORG = 'e2190000-0000-4000-8000-0000000000a2';
const SITE = 'e2190000-0000-4000-8000-0000000000b1';
const OTHER_SITE = 'e2190000-0000-4000-8000-0000000000b4';
const BUILDING = 'e2190000-0000-4000-8000-0000000000b2';
const LEVEL = 'e2190000-0000-4000-8000-0000000000b3';
const DESIGNER = 'e2190000-0000-4000-8000-0000000000d1';
const AUDITOR = 'e2190000-0000-4000-8000-0000000000d2';
const OUTSIDER = 'e2190000-0000-4000-8000-0000000000d3';

const VALID = {
  title_block: { x_mm: 10, y_mm: 10, anchor: 'top_left' },
  legend: { x_mm: 400, y_mm: 287, anchor: 'bottom_right' },
  compass: { x_mm: 400, y_mm: 10, anchor: 'top_right' },
  margins_mm: { top: 10, right: 10, bottom: 10, left: 10 },
};

let sql: postgres.Sql;

beforeAll(() => {
  if (URL === undefined || URL === '') {
    throw new Error('AZIMUT_TEST_DATABASE_URL absente. Voir packages/db/migrations/ORDRE.md.');
  }
  sql = postgres(URL, { onnotice: () => undefined });
});

afterAll(async () => { await sql.end(); });

type Tx = postgres.TransactionSql;

async function inRolledBack(check: (tx: Tx) => Promise<void>): Promise<void> {
  const done = new Error('annulation voulue');
  await sql.begin(async tx => {
    await tx`select set_config('azimut.current_user_id', ${DESIGNER}, true)`;
    await tx`insert into azimut.organization(id,name,slug) values (${ORG},'0102','composition-0102'), (${OTHER_ORG},'0102 bis','composition-0102-bis')`;
    await enrolFixtureMembers(text => tx.unsafe(text), [
      { orgId: ORG, userId: DESIGNER, role: 'designer' },
      { orgId: ORG, userId: AUDITOR, role: 'auditor' },
      { orgId: OTHER_ORG, userId: OUTSIDER, role: 'designer' },
    ]);
    await tx`insert into azimut.site(id,org_id,name,country_code,timezone) values
             (${SITE},${ORG},'Site','FR','Europe/Paris'), (${OTHER_SITE},${ORG},'Autre site','FR','Europe/Paris')`;
    await tx`insert into azimut.building(id,org_id,site_id,name) values (${BUILDING},${ORG},${SITE},'B')`;
    await tx`insert into azimut.level(id,org_id,building_id,name,ordinal,elevation_m) values (${LEVEL},${ORG},${BUILDING},'RDC',0,0)`;
    await check(tx);
    throw done;
  }).catch((e: unknown) => { if (e !== done) throw e; });
}

async function codeOf(tx: Tx, run: (sp: Tx) => Promise<unknown>): Promise<string> {
  try {
    await tx.savepoint(async sp => { await run(sp); });
  } catch (e: unknown) {
    const code = (e as { code?: unknown }).code;
    return typeof code === 'string' ? code : '?';
  }
  return 'accepté';
}

const compose = (tx: Tx, elements: unknown, target = 'print', format = 'A3_landscape', site = SITE, org = ORG) =>
  tx`insert into azimut.layout_composition(org_id, site_id, level_id, target, page_format, elements)
     values (${org}, ${site}, ${LEVEL}, ${target}, ${format}, ${JSON.stringify(elements)}::text::jsonb)`;

const REFUSED: readonly unknown[] = [
  { ...VALID, legend_entries: [] },
  { ...VALID, compass: { ...VALID.compass, angle_deg: 0 } },
  { ...VALID, title_block: { ...VALID.title_block, x_mm: -1 } },
  { ...VALID, title_block: { ...VALID.title_block, y_mm: 2001 } },
  { ...VALID, title_block: { ...VALID.title_block, x_mm: '10' } },
  { ...VALID, legend: { ...VALID.legend, anchor: 'middle' } },
  { ...VALID, margins_mm: { top: 10, right: 10, bottom: 10 } },
  { ...VALID, margins_mm: { ...VALID.margins_mm, left: 501 } },
  { title_block: VALID.title_block, compass: VALID.compass, margins_mm: VALID.margins_mm },
  [],
];

describe('0102 — la forme de elements', () => {
  it('une composition bien formée s’écrit', async () => {
    await inRolledBack(async tx => {
      expect(await codeOf(tx, sp => compose(sp, VALID))).toBe('accepté');
    });
  });

  it('refuse toute forme hors de la forme fermée, comme le miroir de core-model', async () => {
    await inRolledBack(async tx => {
      for (const elements of REFUSED) {
        expect(layoutElementsProblem(elements)).not.toBeNull();
        expect(await codeOf(tx, sp => compose(sp, elements))).toBe('23514');
      }
    });
  });
});

describe('0102 — le format suit la cible', () => {
  it('l’impression refuse l’écran de borne, la borne n’accepte que lui, le web prend l’un ou l’autre', async () => {
    await inRolledBack(async tx => {
      expect(await codeOf(tx, sp => compose(sp, VALID, 'print', 'kiosk_screen'))).toBe('23514');
      expect(await codeOf(tx, sp => compose(sp, VALID, 'kiosk', 'A1_portrait'))).toBe('23514');
      expect(await codeOf(tx, sp => compose(sp, VALID, 'print', 'A5_portrait'))).toBe('23514');
      expect(await codeOf(tx, sp => compose(sp, VALID, 'kiosk', 'kiosk_screen'))).toBe('accepté');
      expect(await codeOf(tx, sp => compose(sp, VALID, 'web', 'kiosk_screen'))).toBe('accepté');
    });
  });

  it('une seule composition par niveau et par cible', async () => {
    await inRolledBack(async tx => {
      expect(await codeOf(tx, sp => compose(sp, VALID))).toBe('accepté');
      expect(await codeOf(tx, sp => compose(sp, VALID, 'print', 'A0_portrait'))).toBe('23505');
    });
  });
});

describe('0102 — les rattachements et le cloisonnement', () => {
  it('une composition ne se rattache pas au niveau d’un autre site', async () => {
    await inRolledBack(async tx => {
      expect(await codeOf(tx, sp => compose(sp, VALID, 'print', 'A3_landscape', OTHER_SITE))).toBe('23514');
    });
  });

  it('sous le rôle des postes : une autre organisation ne voit ni n’écrit, un auditeur lit sans écrire', async () => {
    await inRolledBack(async tx => {
      await compose(tx, VALID);
      await tx`set local role authenticated`;
      await tx`select set_config('azimut.current_user_id', ${OUTSIDER}, true)`;
      const unseen = await tx<{ n: number }[]>`select count(*)::int as n from azimut.layout_composition`;
      const outsider = await codeOf(tx, sp => compose(sp, VALID, 'web', 'A2_portrait', SITE, OTHER_ORG));
      await tx`select set_config('azimut.current_user_id', ${AUDITOR}, true)`;
      const seen = await tx<{ n: number }[]>`select count(*)::int as n from azimut.layout_composition`;
      const auditor = await codeOf(tx, sp => compose(sp, VALID, 'web', 'A2_portrait'));
      await tx`select set_config('azimut.current_user_id', ${DESIGNER}, true)`;
      const designer = await codeOf(tx, sp => compose(sp, VALID, 'web', 'A2_portrait'));
      expect([unseen[0]?.n, outsider, seen[0]?.n, auditor, designer])
        .toEqual([0, '23514', 1, '42501', 'accepté']);
    });
  });
});
