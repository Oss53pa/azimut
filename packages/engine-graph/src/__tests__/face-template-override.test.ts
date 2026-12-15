/**
 * A5.6 / N4.2 — `support_face.template_key` surcharge le gabarit de la
 * typologie : la dérivation compile le gabarit nommé pour la typologie de la
 * face, et la résolution d'une face le préfère à celui de la typologie, sans
 * jamais y retomber quand la clé nommée n'est pas connue.
 */
import { describe, it, expect } from 'vitest';
import {
  faceTemplate, templateSchema, typologyFaceTemplate,
  type SiteData, type Support, type SupportFace, type SupportType,
} from '@azimut/core-model';
import { refMinimal } from '@azimut/testkit';
import { deriveFaceTemplates, faceTemplateOverrides } from '../derive-face-templates.js';

function template(key: string) {
  return templateSchema.parse({
    key,
    faceCount: 2,
    grid: { columns: 2, margin_mm: 0, gutter_mm: 0 },
    blocks: [
      { index: 0, kind: 'resolved', binding: { source: 'route', field: 'nextDestinations' }, area: { col: 1, colSpan: 2, row: 1 } },
    ],
  });
}

const TOTEM: SupportType = {
  id: 'typ-totem', org_id: 'org-1', key: 'totem', name: 'Totem', face_count: 2, template_key: 'panel',
  faces: [
    { side: 'front', default_width_mm: 600, default_height_mm: 560 },
    { side: 'back', default_width_mm: 600, default_height_mm: 560 },
  ],
};

const SUPPORT = { id: 'sup-o', typology_id: TOTEM.id } as const;

function face(over: Partial<SupportFace> = {}): SupportFace {
  return { id: 'sf-o', org_id: 'org-1', support_id: SUPPORT.id, face_index: 0, ...over };
}

function site(faces: readonly SupportFace[]): SiteData {
  const support = { ...(refMinimal.supports[0] as Support), ...SUPPORT };
  const base: SiteData = { ...refMinimal, support_types: [TOTEM], supports: [support], support_faces: faces };
  const derived = deriveFaceTemplates([template('panel'), template('wide')], [TOTEM], faceTemplateOverrides(base));
  if (!derived.ok) throw new Error('dérivation refusée');
  return { ...base, face_templates: derived.value };
}

describe('A5.6 — surcharge du gabarit par face', () => {
  it('sans surcharge, seule la typologie est dérivée', () => {
    expect(site([]).face_templates.map(t => t.id)).toEqual(['panel/totem/back', 'panel/totem/front']);
  });

  it('une face qui nomme un gabarit le fait dériver pour sa typologie', () => {
    const ids = site([face({ template_key: 'wide' })]).face_templates.map(t => t.id);
    expect(ids).toEqual(['panel/totem/back', 'panel/totem/front', 'wide/totem/back', 'wide/totem/front']);
  });

  it('la face surchargée reçoit son gabarit, les autres celui de la typologie', () => {
    const s = site([face({ template_key: 'wide' })]);
    const support = s.supports[0] as Support;
    // Indice 0 : le côté « back », premier dans l'ordre des côtés.
    expect(faceTemplate(s, support, 0)?.id).toBe('wide/totem/back');
    expect(faceTemplate(s, support, 1)?.id).toBe('panel/totem/front');
  });

  it('une clé inconnue laisse la face sans gabarit, sans retomber sur la typologie', () => {
    const s = site([face({ template_key: 'absent' })]);
    expect(s.face_templates.map(t => t.name)).not.toContain('absent');
    expect(typologyFaceTemplate(s, TOTEM, SUPPORT.id, 0)).toBeNull();
    expect(typologyFaceTemplate(s, TOTEM, SUPPORT.id, 1)?.id).toBe('panel/totem/front');
  });

  it('une surcharge égale au gabarit de la typologie ne dérive rien de plus', () => {
    expect(site([face({ template_key: 'panel' })]).face_templates).toHaveLength(2);
  });

  it('la dérivation ne dépend pas de l’ordre des faces déclarées', () => {
    const a = site([face({ template_key: 'wide' }), face({ id: 'sf-2', face_index: 1, template_key: 'panel' })]);
    const b = site([face({ id: 'sf-2', face_index: 1, template_key: 'panel' }), face({ template_key: 'wide' })]);
    expect(a.face_templates).toEqual(b.face_templates);
  });
});
