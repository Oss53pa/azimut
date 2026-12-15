import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { SiteData } from '@azimut/core-model';
import {
  createDb, inRolledBackFixture, loadSiteDataAs, recordProofIssue, referenceUuid, writeReferenceSite,
} from '@azimut/db';
import type { FaceTheme } from '@azimut/engine-graph';
import { buildRulesPackIndex } from '@azimut/rules/loader';
import { refMultilevel } from '@azimut/testkit';
import { memoryAssetStore } from '../asset-store.js';
import { createIssueProofHandler, proofStoragePath } from '../issue-proof.js';
import { dbFaceTemplates } from '../db-face-templates.js';
import { makeJob } from './compile-artwork-fixtures.js';

/**
 * T-2.14, lot 2 — l'émission d'une épreuve, de la base à la base.
 *
 * Le site est écrit, relu sous l'identité du demandeur, ses faces composées
 * et contrôlées ; l'épreuve est inscrite et la version passe en revue, son
 * empreinte figée, par le chemin que 0092 réserve au service. Tout se joue
 * dans une transaction annulée : la connexion du banc est celle du service.
 */
const URL = process.env['AZIMUT_TEST_DATABASE_URL'];
const KEY = 't-2-14-emission';
const PACK = 'rp-test-0001';
const uuid = (id: string): string => referenceUuid(KEY, id);
const ORG = uuid(refMultilevel.organization.id);
const SITE = uuid(refMultilevel.site.id);
const SUPPORT = uuid('sup-001');
const VERSION = uuid('sv-001');
const DESIGNER = 'a2140000-0000-0000-0000-0000000000f1';
const JOB = 'a2140000-0000-0000-0000-00000000a0b1';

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

const hx = (rgb: string): string => `#${rgb}`;
const theme: FaceTheme = {
  background: hx('ffffff'), text_primary: hx('000000'), text_secondary: hx('000000'),
  accent: hx('000000'), border: hx('000000'),
};

/** Le gabarit D8.2 rangé en base (0093), que le travail lit et compile. */
const DEFINITION = JSON.stringify({
  key: 'directionnel',
  faceCount: 2,
  grid: { columns: 1, margin_mm: 20, gutter_mm: 0 },
  blocks: [{ index: 0, kind: 'resolved', binding: { source: 'route', field: 'nextDestinations' }, area: { col: 1, colSpan: 1, row: 1 } }],
});

/** Le site écrit : recto-verso au format conforme, support rattaché à sa typologie. */
const written: SiteData = {
  ...refMultilevel,
  organization: { ...refMultilevel.organization, slug: KEY },
  support_types: refMultilevel.support_types.map(st => ({
    ...st, face_count: 2, template_key: 'directionnel',
    faces: ['back', 'front'].map(side => ({ side, default_width_mm: 600, default_height_mm: 560 })),
  })),
  supports: refMultilevel.supports.map(s => (s.id === 'sup-001' ? { ...s, typology_id: 'stype-directional' } : s)),
};

type Row = Readonly<Record<string, unknown>>;

describe('T-2.14 — issue_proof, de la base à la base', () => {
  it('inscrit l’épreuve et passe la version en revue, empreinte figée', async () => {
    const sink = memoryAssetStore();
    const seen = await inRolledBackFixture(db, async tx => {
      await writeReferenceSite(tx, KEY, written);
      // Identifiants dérivés et constants : aucune valeur saisie n'entre ici.
      await tx.execute(`insert into azimut.membership(org_id, user_id, role) values ('${ORG}', '${DESIGNER}', 'designer')`);
      await tx.execute(`insert into azimut.support_version(id, org_id, support_id, version, state)
        values ('${VERSION}', '${ORG}', '${SUPPORT}', 1, 'draft')`);
      await tx.execute(`insert into azimut.face_template(org_id, key, definition)
        values ('${ORG}', 'directionnel', '${DEFINITION}'::jsonb)`);

      const handler = createIssueProofHandler({
        loadSite: (orgId, siteId, user) => loadSiteDataAs(tx, user, orgId, siteId),
        loadFaceTemplates: dbFaceTemplates(tx), theme, fontFamily: 'Helvetica', pdfTarget: 'pdf-x4',
        creationDate: new Date('2024-06-15T12:00:00Z'), rulesPackIndex: index, proofSink: sink,
        recordProof: (user, proof) => recordProofIssue(tx, user, proof),
      });
      const result = await handler({
        ...makeJob({ site_id: SITE, support_version_id: VERSION }),
        id: JOB, org_id: ORG, kind: 'issue_proof', requested_by: DESIGNER,
      });
      const version = await tx.execute(`select state, content_hash from azimut.support_version where id = '${VERSION}'`);
      const proofs = await tx.execute(`select id, storage_path from azimut.proof where support_version_id = '${VERSION}'`);
      return {
        result,
        version: (version as unknown as readonly Row[])[0],
        proofs: proofs as unknown as readonly Row[],
      };
    });

    const folder = proofStoragePath(SITE, SUPPORT, 1, JOB);
    expect(seen.version).toEqual({ state: 'in_review', content_hash: seen.result['content_hash'] });
    expect(seen.result['content_hash']).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(seen.proofs).toHaveLength(1);
    expect(seen.proofs[0]).toMatchObject({ id: seen.result['proof_id'], storage_path: folder });
    expect(await sink.list('proofs/')).toEqual([`${folder}/back.pdf`, `${folder}/front.pdf`]);
  });
});
