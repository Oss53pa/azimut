import type { PostgresJsDatabase } from '@azimut/db';
import type { FaceTemplate, SiteData } from '@azimut/core-model';
import { loadFaceTemplatesAs } from '@azimut/db';
import { deriveFaceTemplates, faceTemplateOverrides } from '@azimut/engine-graph';

/**
 * T-2.2 — les gabarits de face d'un site pour le service : ceux de
 * l'organisation (`face_template`, 0099), lus sous l'identité du demandeur
 * (A6.1), puis compilés par face de typologie.
 *
 * Un gabarit que le compilateur de gabarit refuse fait échouer le travail,
 * avec les codes : aucune face n'est rendue sans sa mise en page.
 */
export function dbFaceTemplates(
  db: PostgresJsDatabase,
): (orgId: string, requestedBy: string, site: SiteData) => Promise<readonly FaceTemplate[]> {
  return async (orgId, requestedBy, site) => {
    const templates = await loadFaceTemplatesAs(db, requestedBy, orgId);
    const derived = deriveFaceTemplates(templates, site.support_types, faceTemplateOverrides(site));
    if (!derived.ok) {
      const codes = derived.findings.map(f => `${String(f.params['template_key'] ?? '')}:${f.code}`);
      throw new Error(`Face templates refused: ${codes.join(',')}`);
    }
    return derived.value;
  };
}
