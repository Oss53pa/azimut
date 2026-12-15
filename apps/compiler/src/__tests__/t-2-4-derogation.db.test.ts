import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { SiteData } from '@azimut/core-model';
import { createDb, inRolledBackFixture, loadSiteData, referenceUuid, writeReferenceSite } from '@azimut/db';
import { buildRulesPackIndex } from '@azimut/rules/loader';
import { refMultilevel } from '@azimut/testkit';
import { createArtworkHandler } from '../compile-artwork.js';
import type { CompileContext } from '../compile-artwork.js';
import { context, makeJob } from './compile-artwork-fixtures.js';

/**
 * T-2.4 — « le passage en mode saisi manuel bascule dimensions_source et
 * déclenche un contrôle bloquant si le format devient non conforme ».
 *
 * La dérogation que l'écran des faces écrit (`dimensions_source`, largeur,
 * hauteur) est posée en base, relue par le chargeur du compilateur, et
 * compilée avec le paquet de règles d'essai. Une dérogation non conforme lève
 * LAYOUT.DIMENSIONS_OVERRIDDEN_NONCONFORM ; le même format calculé ne le lève
 * pas ; une dérogation conforme non plus. Sans la relecture des trois
 * colonnes, la dérogation n'atteindrait jamais le contrôle.
 *
 * Tout se fait dans une transaction annulée, sous le rôle de décor du banc.
 */
const URL = process.env['AZIMUT_TEST_DATABASE_URL'];
const KEY = 'ref-multilevel';
const PACK = 'rp-test-0001';
const uuid = (id: string): string => referenceUuid(KEY, id);

let db: ReturnType<typeof createDb>;

beforeAll(() => {
  if (URL === undefined || URL === '') {
    throw new Error('AZIMUT_TEST_DATABASE_URL absente. Voir packages/db/migrations/ORDRE.md.');
  }
  db = createDb(URL);
});

afterAll(async () => { await db.$client.end(); });

const index = (() => {
  const built = buildRulesPackIndex(
    [{ id: uuid(PACK), directory: 'packages/testkit/fixtures/rules-packs/test-fixture' }],
    { environment: 'test' },
  );
  if (!built.ok) throw new Error('index non constructible');
  return built.value;
})();

/** Le site relu en base, le support portant la dérogation donnée. */
function readBack(source: 'computed' | 'overridden', heightMm: number): Promise<SiteData> {
  const written: SiteData = {
    ...refMultilevel,
    supports: refMultilevel.supports.map(s => (s.id === 'sup-001'
      ? { ...s, width_mm: 600, height_mm: heightMm, dimensions_source: source }
      : s)),
  };
  return inRolledBackFixture(db, async tx => {
    await writeReferenceSite(tx, KEY, written);
    const site = await loadSiteData(tx, uuid(refMultilevel.organization.id), uuid(refMultilevel.site.id));
    return { ...site, face_templates: refMultilevel.face_templates };
  });
}

async function compile(site: SiteData): Promise<Record<string, unknown>> {
  const ctx: CompileContext = { ...context, site, rules_pack_index: index };
  return createArtworkHandler(ctx)(makeJob({
    support_id: uuid('sup-001'), node_id: uuid('n-ml-hall'), template_id: 'ftpl-dir-front', profile_key: 'standard',
  }));
}

describe('T-2.4 — une dérogation relue en base déclenche le contrôle bloquant', () => {
  it('le support relu porte la dérogation telle qu’écrite', async () => {
    const site = await readBack('overridden', 400);
    expect(site.supports.find(s => s.id === uuid('sup-001')))
      .toMatchObject({ width_mm: 600, height_mm: 400, dimensions_source: 'overridden' });
  });

  it('une dérogation non conforme lève LAYOUT.DIMENSIONS_OVERRIDDEN_NONCONFORM', async () => {
    const result = await compile(await readBack('overridden', 400));
    expect(result['legibility_finding_count'] as number).toBeGreaterThan(0);
    expect(result['dimensions_finding_count'] as number).toBeGreaterThan(0);
  });

  it('le même format, calculé, ne relève pas de la dérogation', async () => {
    const result = await compile(await readBack('computed', 400));
    expect(result['dimensions_finding_count']).toBe(0);
  });

  it('une dérogation conforme ne lève rien', async () => {
    const result = await compile(await readBack('overridden', 560));
    expect(result['legibility_finding_count']).toBe(0);
    expect(result['dimensions_finding_count']).toBe(0);
  });

  it('la base refuse une dérogation sans cote, ou une cote nulle (0097)', async () => {
    for (const bad of [{ width_mm: undefined, height_mm: 400 }, { width_mm: 0, height_mm: 400 }]) {
      const written: SiteData = {
        ...refMultilevel,
        supports: refMultilevel.supports.map(s => (s.id === 'sup-001'
          ? { ...s, ...(bad.width_mm === undefined ? {} : { width_mm: bad.width_mm }), height_mm: bad.height_mm, dimensions_source: 'overridden' as const }
          : s)),
      };
      const motif = await inRolledBackFixture(db, tx => writeReferenceSite(tx, KEY, written)).then(
        () => 'accepté',
        (e: unknown) => (e instanceof Error && e.cause instanceof Error ? e.cause.message : String(e)),
      );
      expect(motif).toMatch(/support_overridden_has_dimensions|support_width_mm_positive/);
    }
  });
});
