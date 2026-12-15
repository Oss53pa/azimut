import { describe, it, expect } from 'vitest';
import { computeSupportContentHash, faceTemplateVersion } from '../support-content-hash.js';
import type { FaceTemplate } from '../site-signage.js';

/**
 * T-2.14 — la version d'un gabarit et l'empreinte d'un support, décisions
 * d'Oss53pa du 15 décembre 2026.
 */
const template: FaceTemplate = {
  id: 'ftpl-dir-front', org_id: 'org-a', support_type_key: 'directional', side: 'front', name: 'Directionnel',
  blocks: [{ kind: 'header', ordinal: 0, region: { x_pct: 0, y_pct: 0, w_pct: 100, h_pct: 20 }, config: {} }],
};

const H1 = `sha256:${'1'.repeat(64)}`;
const H2 = `sha256:${'2'.repeat(64)}`;

function value(outcome: ReturnType<typeof faceTemplateVersion>): string {
  if (!outcome.ok) throw new Error(outcome.findings.map(f => f.code).join(','));
  return outcome.value;
}

describe('T-2.14 — version d’un gabarit', () => {
  it('est une empreinte, stable d’un appel à l’autre', () => {
    const version = value(faceTemplateVersion(template));
    expect(version).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(value(faceTemplateVersion({ ...template }))).toBe(version);
  });

  it('change dès que le gabarit change', () => {
    const before = value(faceTemplateVersion(template));
    expect(value(faceTemplateVersion({ ...template, name: 'Directionnel v2' }))).not.toBe(before);
    expect(value(faceTemplateVersion({ ...template, blocks: [] }))).not.toBe(before);
  });

  it('ne dépend pas de l’organisation qui le porte', () => {
    expect(value(faceTemplateVersion({ ...template, org_id: 'org-b' })))
      .toBe(value(faceTemplateVersion(template)));
  });
});

describe('T-2.14 — empreinte d’un support', () => {
  it('compose les faces triées par côté : l’ordre d’entrée est sans effet', () => {
    const a = computeSupportContentHash([{ side: 'front', content_hash: H1 }, { side: 'back', content_hash: H2 }]);
    const b = computeSupportContentHash([{ side: 'back', content_hash: H2 }, { side: 'front', content_hash: H1 }]);
    expect(a).toStrictEqual(b);
    expect(a.ok && a.value).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  it('change quand une seule face change', () => {
    const a = computeSupportContentHash([{ side: 'front', content_hash: H1 }, { side: 'back', content_hash: H2 }]);
    const b = computeSupportContentHash([{ side: 'front', content_hash: H1 }, { side: 'back', content_hash: H1 }]);
    expect(a.ok && b.ok && a.value !== b.value).toBe(true);
  });

  it('distingue deux faces échangées', () => {
    const a = computeSupportContentHash([{ side: 'front', content_hash: H1 }, { side: 'back', content_hash: H2 }]);
    const b = computeSupportContentHash([{ side: 'front', content_hash: H2 }, { side: 'back', content_hash: H1 }]);
    expect(a.ok && b.ok && a.value !== b.value).toBe(true);
  });

  it('diffère de l’empreinte de sa face unique', () => {
    const a = computeSupportContentHash([{ side: 'front', content_hash: H1 }]);
    expect(a.ok && a.value).not.toBe(H1);
  });

  it.each([
    ['sans face', []],
    ['un côté en double', [{ side: 'front', content_hash: H1 }, { side: 'front', content_hash: H2 }]],
    ['un côté vide', [{ side: '', content_hash: H1 }]],
    ['une empreinte qui n’en est pas une', [{ side: 'front', content_hash: 'abc' }]],
  ])('refuse %s', (_label, faces) => {
    const out = computeSupportContentHash(faces);
    expect(out.ok).toBe(false);
    if (out.ok) return;
    expect(out.findings[0]?.code).toBe('DATA.HASH_INPUT_INVALID');
  });
});
