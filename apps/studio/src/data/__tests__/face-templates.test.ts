import { describe, it, expect } from 'vitest';
import { refMultilevel } from '@azimut/testkit';
import type { SiteData, SupportType } from '@azimut/core-model';
import { readFaceTemplates, withFaceTemplates } from '../postgrest-face-templates.js';
import { RepositoryError } from '../site-repository.js';

const definition = (key: string, source = 'route') => ({
  key,
  faceCount: 1,
  grid: { columns: 1, margin_mm: 0, gutter_mm: 0 },
  blocks: [{ index: 0, kind: 'resolved', binding: { source, field: 'nextDestinations' }, area: { col: 1, colSpan: 1, row: 1 } }],
});

const totem: SupportType = {
  id: 'typ-1', org_id: 'org-1', key: 'totem', name: 'Totem', face_count: 1, template_key: 'panneau',
  faces: [{ side: 'front', default_width_mm: 600, default_height_mm: 560 }],
};

const site: SiteData = { ...refMultilevel, support_types: [totem], face_templates: [] };

describe('T-2.2 — le studio relit et dérive les gabarits de face', () => {
  it('une ligne conforme donne un gabarit par face de typologie', () => {
    const templates = readFaceTemplates([{ id: 'r1', key: 'panneau', definition: definition('panneau') }]);
    const out = withFaceTemplates(site, templates);
    expect(out.face_templates.map(t => [t.id, t.support_type_key, t.side])).toEqual([['panneau/totem/front', 'totem', 'front']]);
  });

  it('une définition qui ne se relit pas, ou de clé discordante, rend le site illisible', () => {
    for (const row of [
      { id: 'r1', key: 'panneau', definition: { key: 'panneau' } },
      { id: 'r2', key: 'panneau', definition: definition('autre') },
    ]) {
      expect(() => readFaceTemplates([row])).toThrow(RepositoryError);
    }
  });

  it('un gabarit que le compilateur refuse rend le site illisible', () => {
    const templates = readFaceTemplates([{ id: 'r1', key: 'panneau', definition: definition('panneau', 'meteo') }]);
    expect(() => withFaceTemplates(site, templates)).toThrow(/face_template · panneau/);
  });
});
