/**
 * T-2.2 — les gabarits de face d'un site, lus par l'API REST (table
 * `face_template`, 0093) et dérivés par face de typologie.
 *
 * La base n'admet qu'une définition conforme à D8.2 ; la lecture la repasse
 * au schéma, comme toute ligne relue. Un gabarit qui ne se relit pas, ou que
 * le compilateur de gabarit refuse, rend le site illisible plutôt que de
 * laisser des faces sans mise en page à l'insu de l'écran.
 */
import { templateSchema, type SiteData, type Template } from '@azimut/core-model';
import { deriveFaceTemplates, faceTemplateOverrides } from '@azimut/engine-graph';
import { query, type PostgrestConfig } from './postgrest-http.js';
import { RepositoryError } from './site-repository.js';

type FaceTemplateRow = { readonly id: string; readonly key: string; readonly definition: unknown };

/** Relit les lignes ; la première qui ne satisfait pas D8.2 lève. */
export function readFaceTemplates(rows: readonly FaceTemplateRow[]): readonly Template[] {
  return rows.map((row) => {
    const parsed = templateSchema.safeParse(row.definition);
    if (!parsed.success || parsed.data.key !== row.key) {
      throw new RepositoryError('unreadable', `face_template · ${row.id}`);
    }
    return parsed.data;
  });
}

/** Le site, ses gabarits de face dérivés des gabarits stockés. */
export function withFaceTemplates(site: SiteData, templates: readonly Template[]): SiteData {
  const derived = deriveFaceTemplates(templates, site.support_types, faceTemplateOverrides(site));
  if (!derived.ok) {
    const keys = derived.findings.map(f => String(f.params['template_key'] ?? '')).join(', ');
    throw new RepositoryError('unreadable', `face_template · ${keys}`);
  }
  return { ...site, face_templates: derived.value };
}

export async function loadFaceTemplates(
  config: PostgrestConfig, orgId: string,
): Promise<readonly Template[]> {
  const rows = await query<FaceTemplateRow>(
    config, 'face_template', `select=id,key,definition&org_id=eq.${orgId}&order=key.asc`,
  );
  return readFaceTemplates(rows);
}
