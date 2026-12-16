import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import postgres from 'postgres';
import { provisionStatements } from '../provision-organization.js';

/**
 * A6.1 : « ni détecter l'existence d'aucune ligne de l'organisation B, y
 * compris […] par différence de temps de réponse sur une clé étrangère ».
 *
 * Un chronomètre ne prouve rien ici : deux mesures de quelques dizaines de
 * microsecondes se distinguent par le bruit de la machine, et un essai qui
 * tolère ce bruit tolère aussi la fuite. L'essai compare donc la cause du
 * temps, pas le temps : le travail que la vérification de clé étrangère fait
 * sur la table visée, lu dans les compteurs de la transaction
 * (`pg_stat_xact_user_tables`).
 *
 * Avant 0076, la clé ne portait que l'identifiant. Viser une ligne de A
 * depuis B la trouvait, la verrouillait en partage, puis la politique
 * refusait plus loin : une ligne lue de plus qu'avec un identifiant absent.
 * Depuis 0076, la clé porte `(org_id, id)` et l'organisation est celle de la
 * ligne écrite. Viser une ligne de A depuis B cherche `(B, id de A)`, qui
 * n'existe pas plus qu'un identifiant absent. Les deux sondes font le même
 * travail, et l'essai l'exige compteur par compteur.
 *
 * Le catalogue (`a6-1-catalogue.db`) exige la même forme de toutes les clés
 * entre tables d'organisation ; cet essai montre ce qu'elle garantit sur une
 * d'entre elles, par le chemin réel de l'écriture.
 */
const URL = process.env['AZIMUT_TEST_DATABASE_URL'];

const ORG_A = 'a6150000-0000-0000-0000-0000000000a1';
const ORG_B = 'a6150000-0000-0000-0000-0000000000b1';
const ADMIN_A = 'a6150000-0000-0000-0000-00000000a001';
const ADMIN_B = 'a6150000-0000-0000-0000-00000000b001';
const SITE_A = 'a6150000-0000-0000-0000-0000000001a1';
const SITE_B = 'a6150000-0000-0000-0000-0000000001b1';
const ABSENT = 'a6150000-0000-0000-0000-0000000000f9';

/** Les compteurs de la transaction en cours qui mesurent le travail de lecture. */
const COUNTERS = ['seq_scan', 'seq_tup_read', 'idx_scan', 'idx_tup_fetch'] as const;
type Counters = Record<(typeof COUNTERS)[number], number>;

let sql: postgres.Sql;

beforeAll(() => {
  if (URL === undefined || URL === '') {
    throw new Error('AZIMUT_TEST_DATABASE_URL absente. Voir packages/db/migrations/ORDRE.md.');
  }
  sql = postgres(URL, { onnotice: () => undefined });
});

afterAll(async () => { await sql.end(); });

type Tx = postgres.TransactionSql;

async function as(tx: Tx, userId: string): Promise<void> {
  await tx`select set_config('azimut.current_user_id', ${userId}, true)`;
}

async function siteCounters(tx: Tx): Promise<Counters> {
  const [row] = await tx<Counters[]>`
    select coalesce(seq_scan, 0)::int as seq_scan,
           coalesce(seq_tup_read, 0)::int as seq_tup_read,
           coalesce(idx_scan, 0)::int as idx_scan,
           coalesce(idx_tup_fetch, 0)::int as idx_tup_fetch
    from pg_stat_xact_user_tables
    where schemaname = 'azimut' and relname = 'site'`;
  if (row === undefined) throw new Error('compteurs de azimut.site introuvables');
  return row;
}

/**
 * Le travail qu'une écriture refusée de B a fait sur `site`, et le code du
 * refus. L'écriture vise `siteId` par la clé `building(org_id, site_id)`.
 */
async function probe(tx: Tx, siteId: string): Promise<{ code: string; work: Counters }> {
  const before = await siteCounters(tx);
  let code = 'accepté';
  try {
    await tx.savepoint(async () => {
      await tx`insert into azimut.building(org_id,site_id,name) values (${ORG_B},${siteId},'Sonde')`;
    });
  } catch (e: unknown) {
    code = (e as { code?: string }).code ?? 'inconnu';
  }
  const after = await siteCounters(tx);
  const work = Object.fromEntries(COUNTERS.map(k => [k, after[k] - before[k]])) as Counters;
  return { code, work };
}

async function inRolledBack(check: (tx: Tx) => Promise<void>): Promise<void> {
  const done = new Error('annulation voulue');
  await sql.begin(async tx => {
    for (const p of [
      { id: ORG_A, name: 'A615', slug: 'a615-a', adminId: ADMIN_A },
      { id: ORG_B, name: 'B615', slug: 'a615-b', adminId: ADMIN_B },
    ]) {
      for (const text of provisionStatements(p)) await tx.unsafe(text);
    }
    await tx`set local role authenticated`;
    await as(tx, ADMIN_A);
    await tx`insert into azimut.site(id,org_id,name,country_code,timezone)
             values (${SITE_A},${ORG_A},'Site A','FR','Europe/Paris')`;
    await as(tx, ADMIN_B);
    await tx`insert into azimut.site(id,org_id,name,country_code,timezone)
             values (${SITE_B},${ORG_B},'Site B','FR','Europe/Paris')`;
    await check(tx);
    throw done;
  }).catch((e: unknown) => { if (e !== done) throw e; });
}

describe('A6.1 : la clé étrangère ne trahit pas une ligne de A par son coût', () => {
  it('viser une ligne de A coûte exactement ce que coûte un identifiant absent', async () => {
    await inRolledBack(async tx => {
      // Première sonde jetée : elle prépare le plan de la vérification.
      await probe(tx, ABSENT);
      const foreign = await probe(tx, SITE_A);
      const absent = await probe(tx, ABSENT);
      const foreignAgain = await probe(tx, SITE_A);

      expect(foreign.code).toBe('23503');
      expect(absent.code).toBe('23503');
      // Contre-épreuve faite à la main sur une clé simple `site_id → site(id)` :
      // l'écriture visant A y est acceptée et ne lit pas les mêmes tuples que
      // la sonde absente ; le code et les deux égalités échouent.
      // La sonde a bien travaillé sur `site` : sans cela, l'égalité serait vide.
      expect(absent.work.seq_scan + absent.work.idx_scan).toBeGreaterThan(0);
      expect(foreign.work).toEqual(absent.work);
      expect(foreignAgain.work).toEqual(absent.work);
    });
  });
});
