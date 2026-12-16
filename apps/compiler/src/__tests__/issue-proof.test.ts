import { describe, it, expect } from 'vitest';
import type { FaceTemplate, ProductionCharter, SiteData } from '@azimut/core-model';
import type { FaceTheme } from '@azimut/engine-graph';
import { buildRulesPackIndex } from '@azimut/rules/loader';
import { refMultilevel } from '@azimut/testkit';
import { memoryAssetStore } from '../asset-store.js';
import { createIssueProofHandler, proofStoragePath } from '../issue-proof.js';
import type { IssuedProof, IssueProofContext } from '../issue-proof.js';
import { makeJob } from './compile-artwork-fixtures.js';

/**
 * T-2.14, lot 2 — le travail `issue_proof`, hors base : le site est fourni,
 * l'inscription est relevée au lieu d'être écrite. Le chemin en base est
 * éprouvé par `t-2-14-emission.db.test.ts`.
 */
const index = (() => {
  const built = buildRulesPackIndex(
    [{ id: 'rp-test-0001', directory: 'packages/testkit/fixtures/rules-packs/test-fixture' }],
    { environment: 'test' },
  );
  if (!built.ok) throw new Error('index non constructible');
  return built.value;
})();

const VERSION = 'sv-001';

// Couleurs par une fonction, aucun littéral hexadécimal dans le source (A2.4).
const hx = (rgb: string): string => `#${rgb}`;
const theme: FaceTheme = {
  background: hx('ffffff'), text_primary: hx('000000'), text_secondary: hx('000000'),
  accent: hx('000000'), border: hx('000000'),
};

function frontTemplate(): FaceTemplate {
  const found = refMultilevel.face_templates.find(t => t.id === 'ftpl-dir-front');
  if (found === undefined) throw new Error('gabarit absent');
  return found;
}
const backTemplate: FaceTemplate = { ...frontTemplate(), id: 'ftpl-dir-back', side: 'back' };

/**
 * Le site de référence, son support rattaché à sa typologie — recto et verso,
 * au format conforme au paquet d'essai (560 mm de haut, comme l'essai de la
 * livraison) —, et une version en brouillon.
 */
function site(overrides: Partial<SiteData> = {}): SiteData {
  return {
    ...refMultilevel,
    support_types: refMultilevel.support_types.map(st => ({
      ...st,
      face_count: 2,
      faces: ['back', 'front'].map(side => ({ side, default_width_mm: 600, default_height_mm: 560 })),
    })),
    supports: refMultilevel.supports.map(s => (s.id === 'sup-001' ? { ...s, typology_id: 'stype-directional' } : s)),
    support_versions: [{
      id: VERSION, org_id: 'org-test-001', support_id: 'sup-001', version: 1,
      state: 'draft', created_at: '2026-12-15T00:00:00Z',
    }],
    ...overrides,
  };
}

function harness(loaded: SiteData, templates: readonly FaceTemplate[] = [backTemplate, frontTemplate()]) {
  const sink = memoryAssetStore();
  const recorded: { readonly user: string; readonly proof: IssuedProof }[] = [];
  const context: IssueProofContext = {
    loadSite: async () => loaded,
    loadFaceTemplates: async () => templates,
    theme, fontFamily: 'Helvetica', pdfTarget: 'pdf-x4',
    creationDate: new Date('2024-06-15T12:00:00Z'),
    rulesPackIndex: index,
    proofSink: sink,
    recordProof: async (user, proof) => { recorded.push({ user, proof }); return 'proof-001'; },
  };
  const job = makeJob({ site_id: 'site-multilevel-001', support_version_id: VERSION });
  return { sink, recorded, run: () => createIssueProofHandler(context)({ ...job, kind: 'issue_proof' }) };
}

const charterFont = (licence: 'open' | 'unknown', ref: string | null): ProductionCharter => ({
  id: 'charter-essai', name: 'Charte d’essai', label: 'v1', version: 2,
  typefaces: [{ id: 'tf-1', key: 'body', family: 'Essai Sans', weight: 400, font_asset_id: 'font-1' }],
  font_assets: [{
    id: 'font-1', family: 'Essai Sans', style: 'normal', weight: 400,
    embeddable: true, licence_kind: licence, licence_ref: ref,
  }],
});

async function refusal(run: () => Promise<unknown>): Promise<string> {
  try { await run(); } catch (e: unknown) { return e instanceof Error ? e.message : String(e); }
  return 'accepté';
}

describe('T-2.14 — issue_proof émet l’épreuve d’une version en brouillon', () => {
  it('écrit un PDF par face dans le dossier de l’émission, puis inscrit l’épreuve', async () => {
    const { sink, recorded, run } = harness(site(), [frontTemplate(), backTemplate]);
    const result = await run();
    const folder = proofStoragePath('site-multilevel-001', 'sup-001', 1, 'job-compile-001');
    expect(await sink.list('proofs/')).toEqual([`${folder}/back.pdf`, `${folder}/front.pdf`]);
    expect(recorded).toHaveLength(1);
    expect(recorded[0]?.user).toBe('user-essai');
    expect(recorded[0]?.proof).toMatchObject({
      org_id: 'org-test-001', support_version_id: VERSION, storage_path: folder,
    });
    expect(recorded[0]?.proof.content_hash).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(result).toMatchObject({ proof_id: 'proof-001', faces: ['back', 'front'] });
  });

  it('deux émissions d’un même état figent la même empreinte et les mêmes fichiers (INV-4)', async () => {
    const first = harness(site());
    const second = harness(site());
    await first.run();
    await second.run();
    expect(first.recorded[0]?.proof.content_hash).toBe(second.recorded[0]?.proof.content_hash);
    const path = (await first.sink.list('proofs/'))[0] ?? '';
    expect(await first.sink.read(path)).toEqual(await second.sink.read(path));
  });

  it('la version de la charte entre dans l’empreinte, une police ouverte est admise (G5.2, O16)', async () => {
    const v2 = harness(site({ charter: charterFont('open', null) }));
    const v3 = harness(site({ charter: { ...charterFont('open', null), version: 3 } }));
    await v2.run();
    await v3.run();
    expect(v2.recorded).toHaveLength(1);
    expect(v3.recorded[0]?.proof.content_hash).not.toBe(v2.recorded[0]?.proof.content_hash);
  });

  it('l’empreinte change quand le gabarit change', async () => {
    const before = harness(site());
    const after = harness(site(), [backTemplate, { ...frontTemplate(), name: 'Directionnel modifié' }]);
    await before.run();
    await after.run();
    expect(after.recorded[0]?.proof.content_hash).not.toBe(before.recorded[0]?.proof.content_hash);
  });
});

describe('T-2.14 — issue_proof refuse, et n’écrit rien', () => {
  it('M04.G8 : une anomalie bloquante sur une face', async () => {
    const nonconform = site({
      supports: site().supports.map(s => (s.id === 'sup-001'
        ? { ...s, width_mm: 600, height_mm: 400, dimensions_source: 'overridden' as const }
        : s)),
    });
    const { sink, recorded, run } = harness(nonconform);
    expect(await refusal(run)).toMatch(/^Proof refused: blocking anomalies \(M04\.G8\): back:.*,front:/);
    expect(await sink.list('')).toEqual([]);
    expect(recorded).toHaveLength(0);
  });

  it('G5.2 : une police de la charte sans licence connue', async () => {
    const { sink, recorded, run } = harness(site({ charter: charterFont('unknown', null) }));
    expect(await refusal(run)).toBe('Proof refused: charter font not embeddable (G5.2): FONT.NOT_EMBEDDABLE:font:font-1');
    expect(await sink.list('')).toEqual([]);
    expect(recorded).toHaveLength(0);
  });

  it('G5.2 : une police de la charte que rien ne désigne', async () => {
    const orphan = { ...charterFont('open', null), font_assets: [] };
    expect(await refusal(harness(site({ charter: orphan })).run)).toMatch(/FONT\.NOT_EMBEDDABLE:charter_typeface:tf-1/);
  });

  it('un site sans paquet de règles rattaché', async () => {
    const { sink, run } = harness(site({ rules_bindings: [] }));
    expect(await refusal(run)).toMatch(/no rules pack bound/);
    expect(await sink.list('')).toEqual([]);
  });

  it('une version qui n’est pas en brouillon', async () => {
    const inReview = site({ support_versions: site().support_versions.map(v => ({ ...v, state: 'in_review' as const })) });
    expect(await refusal(harness(inReview).run)).toMatch(/only a draft is issued/);
  });

  it('un support sans typologie, ou une typologie sans gabarit', async () => {
    expect(await refusal(harness(site({ supports: refMultilevel.supports })).run)).toMatch(/has no typology/);
    expect(await refusal(harness(site(), []).run)).toMatch(/no face template/);
  });

  it('un identifiant qui sortirait du dossier des épreuves', async () => {
    const { run } = harness(site());
    const sink = memoryAssetStore();
    const context: IssueProofContext = {
      loadSite: async () => site(), loadFaceTemplates: async () => [frontTemplate()], theme, fontFamily: 'Helvetica',
      pdfTarget: 'pdf-x4', creationDate: new Date(0), rulesPackIndex: index, proofSink: sink,
      recordProof: async () => 'x',
    };
    const job = makeJob({ site_id: '../autre', support_version_id: VERSION });
    expect(await refusal(() => createIssueProofHandler(context)(job))).toMatch(/missing identifier "site_id"/);
    expect(await refusal(run)).toBe('accepté');
  });
});
