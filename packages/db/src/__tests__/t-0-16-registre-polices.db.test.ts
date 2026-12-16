import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import postgres from 'postgres';
import type { Sql } from 'postgres';
import { randomUUID } from 'node:crypto';
import { deleteOrgFixture } from '../fixture-cleanup.js';
import { provisionStatements } from '../provision-organization.js';

/**
 * 0103 — le registre des polices (T-0.16, G5.2).
 *
 * Ce qui s'éprouve : une déclaration s'écrit, son auteur et sa date sont posés
 * par la base depuis la session et ne se réécrivent pas ; les bornes et la
 * paire table-empreinte sont tenues ; fichier, métriques et couverture ne
 * s'écrivent que de la session du service — éprouvé depuis la connexion de
 * l'API, comme 0085, puisque c'est le rôle de connexion que la garde regarde ;
 * un auditeur n'écrit pas, une autre organisation ne voit rien.
 *
 * Le décor est provisionné, jamais posé en levant le cloisonnement, et toutes
 * les écritures sont annulées.
 */
const dsn = process.env['AZIMUT_TEST_DATABASE_URL'] ?? '';
const apiDsn = process.env['AZIMUT_TEST_POSTGREST_DB_URI'] ?? '';
const required = (process.env['AZIMUT_REQUIRE_POSTGREST'] ?? '') !== '';

const ORG = randomUUID();
const OTHER_ORG = randomUUID();
const ADMIN = randomUUID();
const DESIGNER = randomUUID();
const AUDITOR = randomUUID();
const OUTSIDER = randomUUID();
const HASH = `sha256:${'b'.repeat(64)}`;

let owner: Sql;
let api: Sql | null = null;

type Tx = postgres.TransactionSql;

async function outcome(tx: Tx, attempt: () => Promise<unknown>): Promise<string> {
  try {
    await tx.savepoint(async () => { await attempt(); });
    return 'accepté';
  } catch (e: unknown) {
    const code = (e as { code?: unknown }).code;
    return typeof code === 'string' ? code : e instanceof Error ? e.message : String(e);
  }
}

async function actAs(tx: Tx, user: string): Promise<void> {
  await tx`select set_config('azimut.current_user_id', ${user}, true)`;
  await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: user, role: 'authenticated', aal: 'aal2' })}, true)`;
}

async function rolledBack(client: Sql, user: string | null, check: (tx: Tx) => Promise<void>): Promise<void> {
  const done = new Error('annulation voulue');
  await client.begin(async tx => {
    await tx`set local role authenticated`;
    if (user !== null) await actAs(tx, user);
    await check(tx);
    throw done;
  }).catch((e: unknown) => { if (e !== done) throw e; });
}

const declare = (tx: Tx, family = 'Essai Sans', extra: { weight?: number; licence_kind?: string } = {}) => tx`
  insert into azimut.font_asset(org_id, family, style, weight, embeddable, licence_kind, licence_ref)
  values (${ORG}, ${family}, 'normal', ${extra.weight ?? 400}, true,
          ${extra.licence_kind ?? 'open'}, 'SIL OFL 1.1') returning id, declared_by, declared_at`;

beforeAll(async () => {
  if (dsn === '') throw new Error('AZIMUT_TEST_DATABASE_URL absente. Voir packages/db/migrations/ORDRE.md.');
  owner = postgres(dsn, { onnotice: () => undefined });
  await owner.begin(async tx => {
    for (const [org, admin, slug] of [[ORG, ADMIN, 'polices'], [OTHER_ORG, OUTSIDER, 'polices-bis']] as const) {
      for (const text of provisionStatements({ id: org, name: '0103', slug: `${slug}-${org.slice(0, 8)}`, adminId: admin })) {
        await tx.unsafe(text);
      }
    }
    await tx`set local role authenticated`;
    await tx`select set_config('azimut.current_user_id', ${ADMIN}, true)`;
    await tx`select azimut.set_member(${ORG}, ${DESIGNER}, 'designer')`;
    await tx`select azimut.set_member(${ORG}, ${AUDITOR}, 'auditor')`;
  });
  if (apiDsn !== '') api = postgres(apiDsn, { onnotice: () => undefined });
});

afterAll(async () => {
  await api?.end();
  await deleteOrgFixture(text => owner.unsafe(text), text => owner.unsafe(text), [ORG, OTHER_ORG]);
  await owner.end();
});

describe('0103 — la déclaration et son auteur', () => {
  it('une déclaration s’écrit ; l’auteur et la date viennent de la session', async () => {
    await rolledBack(owner, DESIGNER, async tx => {
      const [row] = await declare(tx);
      expect(row?.declared_by).toBe(DESIGNER);
      expect(row?.declared_at).toBeInstanceOf(Date);
    });
  });

  it('un auteur fourni par le poste est remplacé par celui de la session', async () => {
    await rolledBack(owner, DESIGNER, async tx => {
      const [row] = await tx<{ declared_by: string }[]>`
        insert into azimut.font_asset(org_id, family, style, weight, declared_by)
        values (${ORG}, 'Essai', 'normal', 400, ${AUDITOR}) returning declared_by`;
      expect(row?.declared_by).toBe(DESIGNER);
    });
  });

  it('changer la licence change l’auteur ; réécrire l’auteur seul est refusé', async () => {
    await rolledBack(owner, DESIGNER, async tx => {
      const [row] = await declare(tx);
      await actAs(tx, ADMIN);
      const [after] = await tx<{ declared_by: string }[]>`
        update azimut.font_asset set licence_kind = 'purchased' where id = ${row?.id ?? ''} returning declared_by`;
      expect(after?.declared_by).toBe(ADMIN);
      expect(await outcome(tx, () => tx`
        update azimut.font_asset set declared_by = ${AUDITOR} where id = ${row?.id ?? ''}`)).toBe('42501');
    });
  });

  it('sans utilisateur, une déclaration est refusée', async () => {
    await rolledBack(owner, null, async tx => {
      expect(await outcome(tx, () => declare(tx))).toBe('42501');
    });
  });
});

describe('0103 — les bornes', () => {
  it('refuse graisse, licence, empreinte hors forme, et une table sans son empreinte', async () => {
    await rolledBack(owner, DESIGNER, async tx => {
      expect(await outcome(tx, () => declare(tx, 'A', { weight: 0 }))).toBe('23514');
      expect(await outcome(tx, () => declare(tx, 'B', { licence_kind: 'free' }))).toBe('23514');
      expect(await outcome(tx, () => declare(tx, ' '))).toBe('23514');
      expect(await outcome(tx, () => tx`
        insert into azimut.font_asset(org_id, family, style, weight, metrics_path, metrics_hash)
        values (${ORG}, 'C', 'normal', 400, 'polices/c.json', 'md5:abc')`)).toBe('23514');
      expect(await outcome(tx, () => tx`
        insert into azimut.font_asset(org_id, family, style, weight, metrics_path)
        values (${ORG}, 'D', 'normal', 400, 'polices/d.json')`)).toBe('23514');
    });
  });

  it('une seule ligne par famille, style et graisse', async () => {
    await rolledBack(owner, DESIGNER, async tx => {
      await declare(tx);
      expect(await outcome(tx, () => declare(tx))).toBe('23505');
      expect(await outcome(tx, () => declare(tx, 'Essai Sans', { weight: 700 }))).toBe('accepté');
    });
  });

  it('la session du service pose fichier, métriques et couverture', async () => {
    await rolledBack(owner, DESIGNER, async tx => {
      const [row] = await declare(tx);
      expect(await outcome(tx, () => tx`
        update azimut.font_asset
           set storage_path = 'polices/essai.woff2', metrics_path = 'polices/essai.json',
               metrics_hash = ${HASH}, latin_coverage_ok = true
         where id = ${row?.id ?? ''}`)).toBe('accepté');
    });
  });
});

describe.runIf(apiDsn !== '' || required)('0103 — depuis l’API', () => {
  it('la connexion de l’API est configurée', () => {
    expect(apiDsn).not.toBe('');
  });

  it('un membre déclare, mais ne pose ni fichier, ni métriques, ni couverture', async () => {
    await rolledBack(api ?? owner, DESIGNER, async tx => {
      const [row] = await declare(tx);
      const id = row?.id ?? '';
      expect(await outcome(tx, () => tx`
        insert into azimut.font_asset(org_id, family, style, weight, metrics_path, metrics_hash)
        values (${ORG}, 'Forgée', 'normal', 400, 'polices/f.json', ${HASH})`)).toBe('42501');
      for (const assignment of [
        tx`update azimut.font_asset set latin_coverage_ok = true where id = ${id}`,
        tx`update azimut.font_asset set storage_path = 'polices/x.woff2' where id = ${id}`,
        tx`update azimut.font_asset set metrics_path = 'polices/x.json', metrics_hash = ${HASH} where id = ${id}`,
      ]) {
        expect(await outcome(tx, () => assignment)).toBe('42501');
      }
    });
  });

  it('un auditeur lit sans écrire ; une autre organisation ne voit rien', async () => {
    await rolledBack(api ?? owner, DESIGNER, async tx => {
      await declare(tx);
      await actAs(tx, AUDITOR);
      const seen = await tx<{ n: number }[]>`select count(*)::int as n from azimut.font_asset`;
      const auditor = await outcome(tx, () => declare(tx, 'Autre'));
      await actAs(tx, OUTSIDER);
      const unseen = await tx<{ n: number }[]>`select count(*)::int as n from azimut.font_asset`;
      const outsider = await outcome(tx, () => declare(tx, 'Intruse'));
      expect([seen[0]?.n, auditor, unseen[0]?.n, outsider]).toEqual([1, '42501', 0, '42501']);
    });
  });
});

describe('0104 — la charte désigne le fichier de sa police', () => {
  const SITE = randomUUID();
  const CHARTER = randomUUID();

  async function withCharter(tx: Tx): Promise<void> {
    await tx`insert into azimut.site(id,org_id,name,country_code,timezone)
             values (${SITE},${ORG},'Site 0104','FR','Europe/Paris')`;
    await tx`insert into azimut.charter(id,org_id,site_id,name,version) values (${CHARTER},${ORG},${SITE},'Charte','1')`;
  }

  const typeface = (tx: Tx, fontId: string | null) => tx`
    insert into azimut.charter_typeface(org_id, charter_id, key, family, weight, min_size_mm, font_asset_id)
    values (${ORG}, ${CHARTER}, 'texte', 'Essai Sans', 400, 10, ${fontId})`;

  it('une police de charte pointe vers une police du registre de son organisation, ou vers aucune', async () => {
    await rolledBack(owner, ADMIN, async tx => {
      await withCharter(tx);
      const [font] = await declare(tx);
      expect(await outcome(tx, () => typeface(tx, font?.id ?? ''))).toBe('accepté');
      expect(await outcome(tx, () => typeface(tx, null))).toBe('accepté');
    });
  });

  it('refuse la police d’une autre organisation, et la suppression d’une police référencée', async () => {
    await rolledBack(owner, OUTSIDER, async tx => {
      const [foreign] = await tx<{ id: string }[]>`
        insert into azimut.font_asset(org_id, family, style, weight)
        values (${OTHER_ORG}, 'Étrangère', 'normal', 400) returning id`;
      await actAs(tx, ADMIN);
      await withCharter(tx);
      expect(await outcome(tx, () => typeface(tx, foreign?.id ?? ''))).toBe('23503');
      const [own] = await declare(tx);
      await typeface(tx, own?.id ?? '');
      expect(await outcome(tx, () => tx`delete from azimut.font_asset where id = ${own?.id ?? ''}`)).toBe('23503');
    });
  });
});

describe('0105 — un changement de police invalide par la version de charte', () => {
  const SITE = randomUUID();
  const [A, B, C] = [randomUUID(), randomUUID(), randomUUID()];
  const HASH2 = `sha256:${'c'.repeat(64)}`;

  async function scene(tx: Tx): Promise<string> {
    await tx`insert into azimut.site(id,org_id,name,country_code,timezone)
             values (${SITE},${ORG},'Site 0105','FR','Europe/Paris')`;
    for (const id of [A, B, C]) {
      await tx`insert into azimut.charter(id,org_id,site_id,name,version) values (${id},${ORG},${SITE},'Charte','printemps')`;
    }
    const [font] = await declare(tx);
    const fontId = font?.id ?? '';
    await tx`update azimut.font_asset set metrics_path = 'polices/e.json', metrics_hash = ${HASH} where id = ${fontId}`;
    // Une seule instruction : relier les polices fait passer A et B à la
    // version 2, une fois chacune (0106).
    await tx`insert into azimut.charter_typeface(org_id, charter_id, key, family, weight, min_size_mm, font_asset_id)
             values (${ORG}, ${A}, 'titre', 'Essai Sans', 400, 10, ${fontId}),
                    (${ORG}, ${A}, 'texte', 'Essai Sans', 400, 10, ${fontId}),
                    (${ORG}, ${B}, 'texte', 'Essai Sans', 400, 10, ${fontId})`;
    return fontId;
  }

  const versions = async (tx: Tx): Promise<readonly (number | null)[]> => {
    const rows = await tx<{ v: number | null }[]>`
      select azimut.charter_current_version(id) as v from unnest(${[A, B, C]}::uuid[]) with ordinality as u(id, n) order by n`;
    return rows.map(r => r.v);
  };

  it('une charte naît en version 1 ; relier ses polices la fait passer à la suivante', async () => {
    await rolledBack(owner, ADMIN, async tx => {
      await scene(tx);
      expect(await versions(tx)).toEqual([2, 2, 1]);
    });
  });

  it('des métriques nouvelles font passer chaque charte concernée à la suivante, une seule fois', async () => {
    await rolledBack(owner, ADMIN, async tx => {
      const fontId = await scene(tx);
      await tx`update azimut.font_asset set metrics_hash = ${HASH2} where id = ${fontId}`;
      expect(await versions(tx)).toEqual([3, 3, 1]);
      const labels = await tx<{ version: string }[]>`select version from azimut.charter where id = ${A}`;
      expect(labels[0]?.version).toBe('printemps');
    });
  });

  it('une licence changée, ou la même empreinte réécrite, ne change aucune version', async () => {
    await rolledBack(owner, ADMIN, async tx => {
      const fontId = await scene(tx);
      await tx`update azimut.font_asset set licence_kind = 'purchased' where id = ${fontId}`;
      await tx`update azimut.font_asset set metrics_hash = ${HASH} where id = ${fontId}`;
      expect(await versions(tx)).toEqual([2, 2, 1]);
    });
  });

  it('un poste lit les versions, ne les écrit pas', async () => {
    await rolledBack(owner, ADMIN, async tx => {
      await scene(tx);
      expect(await outcome(tx, () => tx`
        insert into azimut.charter_version(org_id, charter_id, version) values (${ORG}, ${A}, 9)`)).toBe('42501');
      expect(await outcome(tx, () => tx`update azimut.charter_version set version = 9`)).toBe('42501');
      expect(await outcome(tx, () => tx`delete from azimut.charter_version`)).toBe('42501');
      expect(await outcome(tx, () => tx`select azimut.bump_charter_versions(${ORG}::uuid, ${[A]}::uuid[])`)).toBe('42501');
    });
  });
});
