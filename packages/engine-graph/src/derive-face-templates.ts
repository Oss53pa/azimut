import type { FaceTemplate, Finding, Outcome, SiteData, SupportType, Template } from '@azimut/core-model';
import { codePointCompare, supportTypologyOf } from '@azimut/core-model';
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
 * A5.6 — une face de support peut nommer un autre gabarit que celui de sa
 * typologie (`support_face.template_key`). Ce gabarit est dérivé à son tour
 * pour les faces de cette typologie ; une clé qui ne désigne aucun gabarit
 * stocké n'est pas dérivée, et la face reste sans gabarit, ce que la
 * génération du tableau des messages signale (`WAYFIND.FACE_TEMPLATE_MISSING`).
 *
 * Un gabarit qui ne compile pas fait échouer l'ensemble : on ne livre pas un
 * site dont une partie des faces aurait silencieusement perdu sa mise en page.
 */
export function deriveFaceTemplates(
  templates: readonly Template[],
  types: readonly SupportType[],
  overrides: readonly FaceTemplateOverride[] = [],
): Outcome<readonly FaceTemplate[]> {
  const byKey = new Map(templates.map((t) => [t.key, t] as const));
  const out: FaceTemplate[] = [];
  const findings: Finding[] = [];
  const pairs = new Map<string, { readonly type: SupportType; readonly key: string }>();
  for (const type of types) {
    if (type.template_key !== undefined) pairs.set(pairId(type.key, type.template_key), { type, key: type.template_key });
  }
  for (const o of overrides) {
    const type = types.find(t => t.key === o.support_type_key);
    if (type !== undefined) pairs.set(pairId(type.key, o.template_key), { type, key: o.template_key });
  }
  const sortedPairs = [...pairs.entries()].sort(([a], [b]) => codePointCompare(a, b)).map(([, p]) => p);

  for (const { type, key } of sortedPairs) {
    const template = byKey.get(key);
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

/** Une face de support qui nomme son gabarit, rapportée à sa typologie. */
export type FaceTemplateOverride = {
  readonly support_type_key: string;
  readonly template_key: string;
};

function pairId(typeKey: string, templateKey: string): string {
  return `${typeKey}\u0000${templateKey}`;
}

/** Les surcharges de gabarit que portent les faces déclarées du site. */
export function faceTemplateOverrides(
  site: Pick<SiteData, 'supports' | 'support_types' | 'support_faces'>,
): readonly FaceTemplateOverride[] {
  const out: FaceTemplateOverride[] = [];
  for (const face of site.support_faces) {
    if (face.template_key === undefined) continue;
    const support = site.supports.find(s => s.id === face.support_id);
    if (support === undefined) continue;
    const type = supportTypologyOf(site.support_types, support);
    if (type === null) continue;
    out.push({ support_type_key: type.key, template_key: face.template_key });
  }
  return out;
}
