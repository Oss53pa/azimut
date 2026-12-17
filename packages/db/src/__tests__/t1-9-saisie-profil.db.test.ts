import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import postgres from 'postgres';

/**
 * Migration 0109, T-1.9 — la base refuse un profil de parcours mal saisi,
 * quel que soit le chemin d'écriture. La validation du studio ne compte pas
 * comme protection.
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

async function kindsValid(value: unknown): Promise<boolean> {
  const [row] = await sql.unsafe<{ ok: boolean }[]>(
    'select azimut.node_kinds_valid($1::text::jsonb) as ok', [JSON.stringify(value)]);
  return row?.ok ?? false;
}

async function check(constraint: string): Promise<string> {
  const [row] = await sql<{ def: string }[]>`
    select pg_get_constraintdef(c.oid) as def from pg_constraint c
    join pg_class t on t.oid = c.conrelid join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'azimut' and t.relname = 'travel_profile' and c.conname = ${constraint}`;
  return row?.def ?? '';
}

describe('T-1.9 — natures exclues d’un profil', () => {
  it('admet le tableau vide et toute nature de nœud, une fois chacune', async () => {
    expect(await kindsValid([])).toBe(true);
    expect(await kindsValid(['elevator', 'escalator', 'stair'])).toBe(true);
  });

  it('refuse une nature inconnue, un doublon, une valeur qui n’est pas un texte, un objet', async () => {
    for (const bad of [['lift'], ['stair', 'stair'], [1], [null], { elevator: true }, 'elevator']) {
      expect(await kindsValid(bad)).toBe(false);
    }
  });

  it('suit l’énuméré de node.kind, valeur pour valeur', async () => {
    const [row] = await sql<{ def: string }[]>`
      select pg_get_constraintdef(c.oid) as def from pg_constraint c
      join pg_class t on t.oid = c.conrelid join pg_namespace n on n.oid = t.relnamespace
      where n.nspname = 'azimut' and t.relname = 'node' and c.contype = 'c'
        and pg_get_constraintdef(c.oid) like '%kind%'`;
    const kinds = [...(row?.def ?? '').matchAll(/'([a-z_]+)'::text/g)].map(m => m[1]);
    expect(kinds.length).toBeGreaterThan(0);
    for (const kind of kinds) expect(await kindsValid([kind])).toBe(true);
  });
});

describe('T-1.9 — clé et nom d’un profil', () => {
  it('sont des champs d’une ligne, non vides, sans espace de bord', async () => {
    for (const name of ['travel_profile_key_input', 'travel_profile_name_input']) {
      const def = await check(name);
      expect(def).toContain('char_length');
      expect(def).toContain('btrim');
      expect(def).toContain('NOT VALID');
    }
    expect(await check('travel_profile_excluded_edge_kinds_values')).toContain('node_kinds_valid');
  });
});
