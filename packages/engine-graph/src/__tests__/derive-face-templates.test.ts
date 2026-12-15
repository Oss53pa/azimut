import { describe, it, expect } from 'vitest';
import { templateSchema, type SupportType } from '@azimut/core-model';
import { deriveFaceTemplates } from '../derive-face-templates.js';

const panel = templateSchema.parse({
  key: 'panel',
  faceCount: 2,
  grid: { columns: 2, margin_mm: 0, gutter_mm: 0 },
  blocks: [
    { index: 0, kind: 'resolved', binding: { source: 'route', field: 'nextDestinations' }, area: { col: 1, colSpan: 2, row: 1 } },
    { index: 1, kind: 'free', area: { col: 1, colSpan: 1, row: 2 } },
  ],
});

function typology(over: Partial<SupportType> = {}): SupportType {
  return {
    id: 'typ-1', org_id: 'org-1', key: 'totem', name: 'Totem', face_count: 2,
    template_key: 'panel',
    faces: [
      { side: 'front', default_width_mm: 600, default_height_mm: 560 },
      { side: 'back', default_width_mm: 500, default_height_mm: 400 },
    ],
    ...over,
  };
}

describe('T-2.2 — deriveFaceTemplates', () => {
  it('compiles the named template once per typology face, sorted by side', () => {
    const out = deriveFaceTemplates([panel], [typology()]);
    if (!out.ok) throw new Error('expected ok');
    expect(out.value.map((t) => [t.support_type_key, t.side, t.id, t.name, t.org_id])).toEqual([
      ['totem', 'back', 'panel/totem/back', 'panel', 'org-1'],
      ['totem', 'front', 'panel/totem/front', 'panel', 'org-1'],
    ]);
    expect(out.value[0]?.blocks).toHaveLength(2);
  });

  it('gives nothing to a typology without a template key or with an unknown one', () => {
    const base = typology({ key: 'a' });
    const bare: SupportType = { id: base.id, org_id: base.org_id, key: base.key, name: base.name, face_count: base.face_count, faces: base.faces };
    const out = deriveFaceTemplates([panel], [bare, typology({ key: 'b', template_key: 'absent' })]);
    expect(out.ok && out.value).toEqual([]);
  });

  it('fails as a whole when a template does not compile', () => {
    const broken = templateSchema.parse({
      key: 'broken', faceCount: 1,
      grid: { columns: 1, margin_mm: 0, gutter_mm: 0 },
      blocks: [{ index: 0, kind: 'resolved', binding: { source: 'nowhere', field: 'x' }, area: { col: 1, colSpan: 1, row: 1 } }],
    });
    const out = deriveFaceTemplates([panel, broken], [typology(), typology({ key: 'z', template_key: 'broken' })]);
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.findings[0]?.code).toBe('LAYOUT.TEMPLATE_BINDING_UNSUPPORTED');
  });

  it('is independent of input order', () => {
    const a = deriveFaceTemplates([panel], [typology({ key: 'x' }), typology({ key: 'y' })]);
    const b = deriveFaceTemplates([panel], [typology({ key: 'y' }), typology({ key: 'x' })]);
    expect(a).toEqual(b);
  });
});
