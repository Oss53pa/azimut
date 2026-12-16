import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import postgres from 'postgres';
import type { Sql } from 'postgres';
import { randomUUID } from 'node:crypto';
import { deleteOrgFixture } from '../fixture-cleanup.js';
import { provisionStatements } from '../provision-organization.js';

/**
 * 0106 — toute modification du contenu d'une charte la fait passer à la
 * version suivante (O16), pour que l'empreinte d'une face la voie.
 *
 * Ce qui s'éprouve, sous l'identité d'un administrateur : couleurs, polices,
 * règles et lexique, en insertion, modification et suppression ; une seule
 * version par instruction et par charte ; une réécriture à l'identique ne
 * compte pas ; une ligne déplacée fait passer les deux chartes ; une charte
 * supprimée part avec ses versions, sans erreur. Toutes les écritures sont
 * annulées.
 */
const dsn = process.env['AZIMUT_TEST_DATABASE_URL'] ?? '';
const ORG = randomUUID();
const ADMIN = randomUUID();

/** Une valeur de couleur quelconque : seule la modification compte ici. */
const hx = (rgb: string): string => `#${rgb}`;

let owner: Sql;
type Tx = postgres.TransactionSql;

async function rolledBack(check: (tx: Tx) => Promise<void>): Promise<void> {
  const done = new Error('annulation voulue');
  await owner.begin(async tx => {
    await tx`set local role authenticated`;
    await tx`select set_config('azimut.current_user_id', ${ADMIN}, true)`;
    await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: ADMIN, role: 'authenticated', aal: 'aal2' })}, true)`;
    await check(tx);
    throw done;
  }).catch((e: unknown) => { if (e !== done) throw e; });
}

beforeAll(async () => {
  if (dsn === '') throw new Error('AZIMUT_TEST_DATABASE_URL absente. Voir packages/db/migrations/ORDRE.md.');
  owner = postgres(dsn, { onnotice: () => undefined });
  await owner.begin(async tx => {
    for (const text of provisionStatements({ id: ORG, name: '0106', slug: `contenu-${ORG.slice(0, 8)}`, adminId: ADMIN })) {
      await tx.unsafe(text);
    }
  });
});

afterAll(async () => {
  await deleteOrgFixture(text => owner.unsafe(text), text => owner.unsafe(text), [ORG]);
  await owner.end();
});

async function charters(tx: Tx, count: number): Promise<readonly string[]> {
  const site = randomUUID();
  await tx`insert into azimut.site(id,org_id,name,country_code,timezone) values (${site},${ORG},'Site 0106','FR','Europe/Paris')`;
  const ids = Array.from({ length: count }, () => randomUUID());
  for (const id of ids) {
    await tx`insert into azimut.charter(id,org_id,site_id,name,version) values (${id},${ORG},${site},'Charte','printemps')`;
  }
  return ids;
}

async function versions(tx: Tx, ids: readonly string[]): Promise<readonly (number | null)[]> {
  const rows = await tx<{ v: number | null }[]>`
    select azimut.charter_current_version(id) as v from unnest(${ids as string[]}::uuid[]) with ordinality as u(id, n) order by n`;
  return rows.map(r => r.v);
}

describe('0106 — le contenu d’une charte fait sa version', () => {
  it('couleurs : insertion, modification, suppression ; une réécriture à l’identique ne compte pas', async () => {
    await rolledBack(async tx => {
      const [a = ''] = await charters(tx, 1);
      expect(await versions(tx, [a])).toEqual([1]);
      const [color] = await tx<{ id: string }[]>`
        insert into azimut.charter_color(org_id, charter_id, key, hex, usage)
        values (${ORG}, ${a}, 'fond', ${hx('102030')}, 'background') returning id`;
      expect(await versions(tx, [a])).toEqual([2]);
      await tx`update azimut.charter_color set hex = ${hx('102030')} where id = ${color?.id ?? ''}`;
      expect(await versions(tx, [a])).toEqual([2]);
      await tx`update azimut.charter_color set hex = ${hx('203040')} where id = ${color?.id ?? ''}`;
      expect(await versions(tx, [a])).toEqual([3]);
      await tx`delete from azimut.charter_color where id = ${color?.id ?? ''}`;
      expect(await versions(tx, [a])).toEqual([4]);
    });
  });

  it('règles, lexique et polices font de même', async () => {
    await rolledBack(async tx => {
      const [a = ''] = await charters(tx, 1);
      await tx`insert into azimut.charter_rule(org_id, charter_id, kind, params) values (${ORG}, ${a}, 'max_sentence_words', '{"max": 8}')`;
      await tx`insert into azimut.lexicon_term(org_id, charter_id, lang, term, severity) values (${ORG}, ${a}, 'fr', 'sortie', 'discouraged')`;
      await tx`insert into azimut.charter_typeface(org_id, charter_id, key, family, weight, min_size_mm)
               values (${ORG}, ${a}, 'texte', 'Essai Sans', 400, 10)`;
      expect(await versions(tx, [a])).toEqual([4]);
      await tx`update azimut.charter_typeface set weight = 500 where charter_id = ${a}`;
      await tx`delete from azimut.lexicon_term where charter_id = ${a}`;
      expect(await versions(tx, [a])).toEqual([6]);
    });
  });

  it('une instruction sur plusieurs lignes et plusieurs chartes : une version par charte', async () => {
    await rolledBack(async tx => {
      const [a = '', b = '', c = ''] = await charters(tx, 3);
      await tx`insert into azimut.charter_color(org_id, charter_id, key, hex, usage)
               values (${ORG}, ${a}, 'fond', ${hx('102030')}, 'background'),
                      (${ORG}, ${a}, 'texte', ${hx('405060')}, 'text'),
                      (${ORG}, ${b}, 'fond', ${hx('102030')}, 'background')`;
      expect(await versions(tx, [a, b, c])).toEqual([2, 2, 1]);
      await tx`update azimut.charter_color set hex = ${hx('708090')} where charter_id in (${a}, ${b})`;
      expect(await versions(tx, [a, b, c])).toEqual([3, 3, 1]);
    });
  });

  it('une ligne déplacée d’une charte à l’autre fait passer les deux', async () => {
    await rolledBack(async tx => {
      const [a = '', b = ''] = await charters(tx, 2);
      await tx`insert into azimut.lexicon_term(org_id, charter_id, lang, term, severity) values (${ORG}, ${a}, 'fr', 'sortie', 'forbidden')`;
      await tx`update azimut.lexicon_term set charter_id = ${b} where charter_id = ${a}`;
      expect(await versions(tx, [a, b])).toEqual([3, 2]);
    });
  });

  it('une charte supprimée part avec son contenu et ses versions, sans erreur', async () => {
    await rolledBack(async tx => {
      const [a = '', b = ''] = await charters(tx, 2);
      await tx`insert into azimut.charter_color(org_id, charter_id, key, hex, usage)
               values (${ORG}, ${a}, 'fond', ${hx('102030')}, 'background'), (${ORG}, ${b}, 'fond', ${hx('102030')}, 'background')`;
      await tx`delete from azimut.charter where id = ${a}`;
      expect(await versions(tx, [a, b])).toEqual([null, 2]);
      const left = await tx<{ n: number }[]>`select count(*)::int as n from azimut.charter_version where charter_id = ${a}`;
      expect(left[0]?.n).toBe(0);
    });
  });
});
