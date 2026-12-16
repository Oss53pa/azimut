import type { BoundRulesPacks, FaceTemplate, Outcome, SiteData } from '@azimut/core-model';
import { charterHashIdentity, faceTemplateVersion } from '@azimut/core-model';
import { resolvedFaceContentHash } from './compute-staleness.js';
import { faceIndexForSide } from './compose-face.js';
import type { ResolvedFace } from './resolve-face.js';

/**
 * T-2.14 — l'empreinte de contenu d'une face composée, telle que l'émission
 * d'une épreuve la fige (D9.1). Rien n'est calculé ici : chaque élément de
 * T-2.14a §3.1 est lu dans les données, puis la seule fonction d'empreinte
 * fait le reste (D7.2).
 *
 *   · la version du gabarit est son empreinte (décision d'Oss53pa) ;
 *   · les langues actives sont celles de la face du support quand elle en
 *     déclare (A5.6 `support_face.langs`), sinon celles du site (N1.2) ;
 *   · les pictogrammes sont ceux que les blocs résolus référencent ;
 *   · la charte du site, quand il en a une, entre avec la version que la base
 *     tient (`charter_version`, O16) : une police dont les métriques changent
 *     fait passer la charte à la suivante, et la face devient périmée (G5.1,
 *     point 4). Sans charte, la fonction d'empreinte omet la paire (§4.3).
 */
export type ResolvedFaceHashSources = {
  readonly site: SiteData;
  readonly supportId: string;
  /** D7.1 — socle et surcouche, chacun avec sa clé et sa version. */
  readonly rules_packs: BoundRulesPacks;
  /** Dimensions calculées de la face, en millimètres. */
  readonly width_mm: number;
  readonly height_mm: number;
};

export function resolvedFaceHash(
  resolved: ResolvedFace,
  template: FaceTemplate,
  sources: ResolvedFaceHashSources,
): Outcome<string> {
  const version = faceTemplateVersion(template);
  if (!version.ok) return version;

  // A5.6 — la face déclarée du support à ce côté, quel que soit le gabarit
  // qu'elle nomme : ses langues valent pour la face, non pour le gabarit.
  const type = sources.site.support_types.find(t => t.key === template.support_type_key);
  const faceIndex = type === undefined ? null : faceIndexForSide(type, template.side);
  const face = faceIndex === null ? undefined : sources.site.support_faces.find(
    f => f.support_id === sources.supportId && f.face_index === faceIndex,
  );
  const langs = face?.langs !== undefined && face.langs.length > 0
    ? face.langs
    : sources.site.site.active_langs;

  const pictograms = new Set<string>();
  for (const block of resolved.blocks) {
    if (block.content.type === 'pictogram' && block.content.pictogram_id !== null) {
      pictograms.add(block.content.pictogram_id);
    }
  }

  const charter = sources.site.charter === null || sources.site.charter === undefined
    ? null : charterHashIdentity(sources.site.charter);
  if (charter !== null && !charter.ok) return charter;
  return resolvedFaceContentHash(resolved, template, {
    template_version: version.value,
    ...(charter === null ? {} : { charter: charter.value }),
    rules_packs: sources.rules_packs,
    active_langs: langs,
    dimensions: { width_mm: sources.width_mm, height_mm: sources.height_mm },
    pictogram_ids: [...pictograms],
  });
}
