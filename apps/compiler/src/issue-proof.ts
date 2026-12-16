import type { FaceTemplate, Finding, SiteData, SupportVersion } from '@azimut/core-model';
import { computeSupportContentHash, guardCharterFonts, sortedSides, typologyFaceTemplate } from '@azimut/core-model';
import { boundRulesPackIdentities, resolvedFaceHash } from '@azimut/engine-graph';
import type { FaceTheme, RulesPackIndex, TextMeasure } from '@azimut/engine-graph';
import type { PdfTarget } from '@azimut/engine-artwork';
import { renderArtwork } from './artwork.js';
import type { ArtworkRender } from './artwork.js';
import { resolveEffectivePack, supportRenderParams } from './rules-binding.js';
import type { AssetWriter } from './asset-store.js';
import type { Job } from './job.js';

/**
 * T-2.14 — le travail `issue_proof` : l'émission d'une épreuve (D9.1,
 * `draft` → `in_review`). Décisions d'Oss53pa du 15 décembre 2026.
 *
 * Payload : `site_id`, `support_version_id`, et `profile_key` (défaut
 * `standard`). L'organisation et le demandeur sont ceux du travail ; le site
 * est lu sous l'identité du demandeur (A6.1).
 *
 *   1. Toutes les faces du support sont composées, une par gabarit de sa
 *      typologie, et contrôlées contre le paquet rattaché au site.
 *   2. M04.G8 : un contrôle bloquant sur une seule face refuse l'émission.
 *      Rien n'est écrit ; le refus nomme chaque face et chaque anomalie.
 *      Un site sans paquet rattaché n'a pas d'empreinte (annexe T, §8) :
 *      l'émission est refusée de même.
 *   3. Un PDF par face, rangés dans un même dossier, que `proof.storage_path`
 *      désigne.
 *   4. L'empreinte du support compose celles de ses faces ; l'épreuve est
 *      inscrite et la version passe en revue, empreinte figée, d'un seul
 *      tenant (`recordProof`). La base refuse tout autre chemin (0098).
 */
export type IssuedProof = {
  readonly org_id: string;
  readonly support_version_id: string;
  readonly storage_path: string;
  readonly content_hash: string;
};

/** Inscrit l'épreuve et passe la version en revue, sous l'identité du demandeur. Rend l'identifiant de l'épreuve. */
export type ProofRecorder = (requestedBy: string, proof: IssuedProof) => Promise<string>;

export type IssueProofContext = {
  readonly loadSite: (orgId: string, siteId: string, requestedBy: string) => Promise<SiteData>;
  /**
   * Les gabarits de face du site, sous l'identité du demandeur : lus dans
   * `face_template` et dérivés par face de typologie ({@link dbFaceTemplates}
   * en service). `assembleSiteData` les laisse vides.
   */
  readonly loadFaceTemplates: (orgId: string, requestedBy: string, site: SiteData) => Promise<readonly FaceTemplate[]>;
  readonly theme: FaceTheme;
  readonly fontFamily: string;
  readonly pdfTarget: PdfTarget;
  readonly creationDate: Date;
  readonly rulesPackIndex: RulesPackIndex;
  readonly measureText?: TextMeasure;
  readonly proofSink: AssetWriter;
  readonly recordProof: ProofRecorder;
};

/**
 * Identifiants et côtés entrent dans un chemin de stockage : rien d'autre que
 * ceci n'y passe, ni séparateur ni remontée.
 */
const PATH_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;

function requireId(payload: Record<string, unknown>, key: string): string {
  const value = payload[key];
  if (typeof value !== 'string' || !PATH_SEGMENT.test(value)) {
    throw new Error(`issue_proof payload missing identifier "${key}"`);
  }
  return value;
}

/** Le dossier d'une émission : un par travail, une réémission après rejet n'écrase rien. */
export function proofStoragePath(siteId: string, supportId: string, version: number, jobId: string): string {
  for (const segment of [siteId, supportId, jobId]) {
    if (!PATH_SEGMENT.test(segment)) throw new Error(`issue_proof: identifier not usable in a path (${segment})`);
  }
  if (!Number.isInteger(version) || version < 1) throw new Error(`issue_proof: invalid version number (${version})`);
  return `proofs/${siteId}/${supportId}/v${version}/${jobId}`;
}

function draftVersion(site: SiteData, versionId: string): SupportVersion {
  const version = site.support_versions.find(v => v.id === versionId);
  if (version === undefined) throw new Error(`issue_proof: support version not found (${versionId})`);
  if (version.state !== 'draft') {
    throw new Error(`issue_proof: version ${versionId} is ${version.state}, only a draft is issued (D9.1)`);
  }
  return version;
}

function findingList(findings: readonly Finding[]): string {
  return findings.map(f => `${f.code}:${f.entity?.kind ?? ''}:${f.entity?.id ?? ''}`).join(', ');
}

export function createIssueProofHandler(
  context: IssueProofContext,
): (job: Job) => Promise<Record<string, unknown>> {
  return async (job: Job): Promise<Record<string, unknown>> => {
    const siteId = requireId(job.payload, 'site_id');
    const versionId = requireId(job.payload, 'support_version_id');
    const profileKey = typeof job.payload['profile_key'] === 'string' ? job.payload['profile_key'] : 'standard';
    if (job.requested_by === null || job.requested_by === '') {
      throw new Error('issue_proof job has no requester (requested_by)');
    }
    const loaded = await context.loadSite(job.org_id, siteId, job.requested_by);
    const faceTemplates = await context.loadFaceTemplates(job.org_id, job.requested_by, loaded);
    const site: SiteData = { ...loaded, face_templates: faceTemplates };
    // G5.2 — une police de la charte sans licence d'incorporation refuse
    // l'épreuve entière, avant toute composition : rien n'est écrit.
    const fonts = guardCharterFonts(site.charter, 'distributed');
    if (!fonts.ok) throw new Error(`Proof refused: charter font not embeddable (G5.2): ${findingList(fonts.findings)}`);

    const version = draftVersion(site, versionId);
    const support = site.supports.find(s => s.id === version.support_id);
    if (support === undefined) throw new Error(`issue_proof: support not found (${version.support_id})`);
    const typology = site.support_types.find(t => t.id === support.typology_id);
    if (typology === undefined) throw new Error(`issue_proof: support ${support.id} has no typology`);
    // A5.6 — chaque face prend son gabarit, celui de la typologie ou celui
    // que la face nomme ; une face sans gabarit refuse l'émission entière.
    const sides = sortedSides(typology);
    if (sides.length === 0) throw new Error(`issue_proof: typology ${typology.key} has no face`);
    const templates = sides.map((side, index) => {
      const template = typologyFaceTemplate(site, typology, support.id, index);
      if (template === null) throw new Error(`issue_proof: no face template for ${typology.key} side ${side}`);
      return template;
    });
    for (const template of templates) {
      if (!PATH_SEGMENT.test(template.side)) throw new Error(`issue_proof: face side not usable as a file name (${template.side})`);
    }

    const packs = boundRulesPackIdentities(site.rules_bindings, context.rulesPackIndex);
    const { pack } = resolveEffectivePack(site, undefined, context.rulesPackIndex);
    if (!packs.ok || pack === undefined) {
      throw new Error('Proof refused: no rules pack bound to the site (M04.G8, annexe T §8)');
    }

    const renders: ArtworkRender[] = [];
    for (const template of templates) {
      renders.push(await renderArtwork({
        site, theme: context.theme, fontFamily: context.fontFamily,
        pdfTarget: context.pdfTarget, creationDate: context.creationDate,
        nodeId: support.node_id, supportId: support.id, templateId: template.id, profileKey,
        title: `${support.code ?? support.id} — ${template.side}`,
        rulesPack: pack,
        ...(context.measureText !== undefined ? { measureText: context.measureText } : {}),
        ...supportRenderParams(support),
      }));
    }

    // M04.G8 — ni ignoré, ni accepté, ni reporté.
    const blocking = renders.flatMap(render => [
      ...render.contrastFindings, ...render.legibilityFindings,
      ...render.dimensionsFindings, ...render.contentOverflowFindings,
    ].filter(f => f.severity === 'blocking').map(f => `${render.side}:${f.code}`));
    if (blocking.length > 0) {
      throw new Error(`Proof refused: blocking anomalies (M04.G8): ${blocking.join(',')}`);
    }

    const faceHashes = renders.map((render, i) => {
      const template = templates[i];
      if (template === undefined) throw new Error('issue_proof: render without template');
      const hash = resolvedFaceHash(render.resolved, template, {
        site, supportId: support.id, rules_packs: packs.value,
        width_mm: render.widthMm, height_mm: render.heightMm,
      });
      if (!hash.ok) throw new Error(`Proof refused: ${render.side}:${hash.findings.map(f => f.code).join(',')}`);
      return { side: render.side, content_hash: hash.value };
    });
    const contentHash = computeSupportContentHash(faceHashes);
    if (!contentHash.ok) throw new Error(`Proof refused: ${contentHash.findings.map(f => f.code).join(',')}`);

    const storagePath = proofStoragePath(site.site.id, support.id, version.version, job.id);
    for (const render of renders) {
      await context.proofSink.write(`${storagePath}/${render.side}.pdf`, render.pdf);
    }
    const proofId = await context.recordProof(job.requested_by, {
      org_id: job.org_id, support_version_id: version.id,
      storage_path: storagePath, content_hash: contentHash.value,
    });

    return {
      proof_id: proofId,
      support_version_id: version.id,
      storage_path: storagePath,
      content_hash: contentHash.value,
      faces: renders.map(r => r.side),
    };
  };
}
