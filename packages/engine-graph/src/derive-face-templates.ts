import type { FaceTemplate, Finding, Outcome, SupportType, Template } from '@azimut/core-model';
import { codePointCompare } from '@azimut/core-model';
import { compileTemplate } from './compile-template.js';

/**
 * T-2.2 — les gabarits de face du site, dérivés des gabarits D8.2 stockés
 * (table `face_template`, 0093) et des typologies.
 *
 * Une typologie nomme son gabarit (`support_typology.template_key`) ; chaque
 * face de la typologie reçoit ce gabarit compilé à ses dimensions par
 * défaut, son côté et la clé de la typologie. Une typologie sans gabarit
 * nommé, ou dont le gabarit n'existe pas, n'en reçoit aucun : la validation
 * des supports le signale déjà, rien n'est inventé ici.
 *
 * Chaque face dérivée a son identifiant, `clé/typologie/côté`.
 *
 * Un gabarit qui ne compile pas fait échouer l'ensemble : on ne livre pas un
 * site dont une partie des faces aurait silencieusement perdu sa mise en page.
 */
export function deriveFaceTemplates(
  templates: readonly Template[],
  types: readonly SupportType[],
): Outcome<readonly FaceTemplate[]> {
  const byKey = new Map(templates.map((t) => [t.key, t] as const));
  const out: FaceTemplate[] = [];
  const findings: Finding[] = [];
  const sortedTypes = [...types].sort((a, b) => codePointCompare(a.key, b.key));

  for (const type of sortedTypes) {
    const template = type.template_key === undefined ? undefined : byKey.get(type.template_key);
    if (template === undefined) continue;
    const faces = [...type.faces].sort((a, b) => codePointCompare(a.side, b.side));
    for (const face of faces) {
      const compiled = compileTemplate(template, {
        width_mm: face.default_width_mm,
        height_mm: face.default_height_mm,
      });
      if (!compiled.ok) {
        findings.push(...compiled.findings);
        continue;
      }
      out.push({
        ...compiled.value,
        // Un identifiant par face dérivée : le rendu et les écrans cherchent
        // un gabarit par identifiant, et deux faces d'un même gabarit ne
        // doivent pas se confondre. Le nom garde la clé du gabarit.
        id: `${template.key}/${type.key}/${face.side}`,
        org_id: type.org_id,
        support_type_key: type.key,
        side: face.side,
      });
    }
  }

  if (findings.length > 0) return { ok: false, findings };
  return { ok: true, value: out, warnings: [] };
}
