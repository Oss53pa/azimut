/**
 * H2.5 — Génération du tableau des messages.
 *
 * Parcourt les supports posés, résout chaque face par
 * `resolveFaceContent`, et aplatit le résultat en lignes de message.
 *
 * La résolution n'est pas réécrite ici : le tableau et la composition
 * dérivent du même calcul, donc ne peuvent pas diverger (invariant 1).
 */

import type {
  ContentBlockInstance,
  Finding,
  Outcome,
  SupportType,
} from '@azimut/core-model';
import { instanceBlocksOf, typologyFaceTemplate, faceTemplateOverride, codePointCompare } from '@azimut/core-model';
import { deriveDecisionPoints } from './decision-points.js';
import { resolveFaceContent } from './resolve-face.js';
import type { ResolvedBlock } from './resolve-face.js';
import type {
  InformationLevel,
  MessageEntry,
  MessageLine,
  MessageSchedule,
  ScheduleInputs,
} from './message-schedule.js';
import {
  computeScheduleInputsHash,
  messageLineId,
  reduceInformationLevel,
} from './message-schedule.js';

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export type GenerateScheduleOptions = ScheduleInputs & {
  readonly version: number;
  /** ISO-8601 fourni par l'appelant (E5.1, jamais lu dans un moteur). */
  readonly generated_at: string;
  /**
   * A5.6 — les blocs saisis sur la face d'un support. Par défaut, ceux du site
   * à cet indice de face ; `composeFace` le fournit quand il génère sur une
   * typologie synthétique dont les indices ne sont pas ceux de la face réelle.
   */
  readonly instanceBlocks?: ((supportId: string, faceIndex: number) => readonly ContentBlockInstance[]) | undefined;
};

// ---------------------------------------------------------------------------
// Aplatissement d'un bloc résolu en ligne
// ---------------------------------------------------------------------------

function entriesOfBlock(block: ResolvedBlock): readonly MessageEntry[] {
  const content = block.content;

  switch (content.type) {
    case 'header':
      return [{
        destination_id: null,
        text: { fr: content.site_name, en: content.site_name },
        direction: null,
        distance_m: null,
      }];
    case 'destination_list':
      return content.entries.map((e): MessageEntry => ({
        destination_id: e.destination_id,
        text: e.names,
        direction: e.direction,
        distance_m: e.distance_m,
      }));
    case 'arrow':
      return [{
        destination_id: null,
        text: {},
        direction: content.direction,
        distance_m: null,
      }];
    case 'free_text':
      return [{
        destination_id: null,
        // D8.3 — les variantes saisies sur la face, sinon le texte du gabarit.
        text: content.texts ?? { fr: content.text, en: content.text },
        direction: null,
        distance_m: null,
      }];
    case 'pictogram':
    case 'map':
    case 'legend':
    case 'logo':
    case 'emergency_info':
      // Blocs sans texte : la ligne existe pour être revue et validée,
      // son contenu tient dans le pictogramme ou dans le type de bloc.
      return [];
  }
}

function pictogramOfBlock(block: ResolvedBlock): string | null {
  return block.content.type === 'pictogram' ? block.content.pictogram_id : null;
}

function directionOfBlock(block: ResolvedBlock): string | null {
  if (block.content.type === 'arrow') return block.content.direction;
  return null;
}

// ---------------------------------------------------------------------------
// Génération
// ---------------------------------------------------------------------------

/**
 * Génère le tableau des messages.
 *
 * Un support sans typologie connue, ou une face sans gabarit, produit
 * une anomalie et aucune ligne : mieux vaut une ligne manquante et
 * signalée qu'une ligne inventée.
 */
export function generateMessageSchedule(
  options: GenerateScheduleOptions,
): Outcome<MessageSchedule> {
  const { site, supports, profile, informationLevels, rules, version, generated_at } = options;

  const warnings: Finding[] = [];
  const blocksFor = options.instanceBlocks ?? ((supportId: string, faceIndex: number) => instanceBlocksOf(site, supportId, faceIndex));

  const typeByKey = new Map<string, SupportType>(
    site.support_types.map(t => [t.key, t]),
  );

  const levelsByKey = new Map<string, readonly InformationLevel[]>(
    informationLevels.map(l => [l.support_type_key, l.levels]),
  );

  const nodeIds = new Set(site.graph.nodes.map(n => n.id));

  const decisionPoints = deriveDecisionPoints(site, profile, site.destinations);
  const decisionNodeIds = new Set(
    decisionPoints.ok ? decisionPoints.value.map(p => p.node_id) : [],
  );
  if (!decisionPoints.ok) {
    warnings.push(...decisionPoints.findings);
  }

  const lines: MessageLine[] = [];
  const ordered = [...supports].sort((a, b) => codePointCompare(a.id, b.id));

  for (const support of ordered) {
    const supportType = typeByKey.get(support.support_type_key);
    if (supportType === undefined) {
      warnings.push({
        code: 'WAYFIND.SUPPORT_TYPE_UNKNOWN',
        severity: 'blocking',
        entity: { kind: 'support', id: support.id },
        params: { support_type_key: support.support_type_key },
        ruleRef: 'H2.5',
      });
      continue;
    }

    const level = reduceInformationLevel(
      levelsByKey.get(support.support_type_key) ?? [],
    );

    // M02.W4 / N2.7-4 — une ligne sans point de décision ne peut pas être créée.
    // Un support posé ailleurs qu'à un point de décision ne produit donc
    // aucune ligne : il est signalé, comme l'est une typologie inconnue ou
    // une face sans gabarit. Mieux vaut une ligne manquante et nommée qu'une
    // ligne que rien ne motive.
    //
    // Le refus ne vaut que pour un nœud qui existe. Un support posé sur un
    // nœud absent du graphe relève d'une faute plus profonde, que la
    // résolution de contenu nomme elle-même ; la masquer derrière « ligne
    // non justifiée » ferait chercher au mauvais endroit.
    const nodeExists = nodeIds.has(support.node_id);
    if (nodeExists && !decisionNodeIds.has(support.node_id)) {
      warnings.push({
        code: 'WAYFIND.LINE_UNJUSTIFIED',
        severity: 'blocking',
        entity: { kind: 'support', id: support.id },
        params: { node_id: support.node_id },
        ruleRef: 'N2.4',
      });
      continue;
    }
    const decisionPointId = support.node_id;

    const faces = [...supportType.faces].sort((a, b) => codePointCompare(a.side, b.side));

    faces.forEach((face, faceIndex) => {
      // A5.6 — la face peut nommer son propre gabarit (support_face.template_key).
      const template = typologyFaceTemplate(site, supportType, support.id, faceIndex);
      if (template === null) {
        const override = faceTemplateOverride(site, support.id, faceIndex);
        warnings.push({
          code: 'WAYFIND.FACE_TEMPLATE_MISSING',
          severity: 'blocking',
          entity: { kind: 'support', id: support.id },
          params: {
            support_type_key: supportType.key, side: face.side,
            ...(override !== null ? { template_key: override } : {}),
          },
          ruleRef: 'H2.5',
        });
        return;
      }

      const resolved = resolveFaceContent(site, template, support.node_id, profile, blocksFor(support.id, faceIndex));
      if (!resolved.ok) {
        warnings.push(...resolved.findings);
        return;
      }
      warnings.push(...resolved.warnings);

      resolved.value.blocks.forEach((block, blockIndex) => {
        lines.push({
          id: messageLineId(support.id, faceIndex, blockIndex),
          support_id: support.id,
          face_index: faceIndex,
          block_index: blockIndex,
          block_kind: block.kind,
          entries: entriesOfBlock(block),
          pictogram_id: pictogramOfBlock(block),
          direction: directionOfBlock(block),
          information_level: level,
          decision_point_id: decisionPointId,
          stale: false,
        });
      });
    });
  }

  // D7.2 et D2.2 — un tableau sans empreinte d'entrées ne se versionne pas :
  // sa péremption ne pourrait jamais se juger.
  const inputsHash = computeScheduleInputsHash({
    site, supports, profile, informationLevels, rules,
  });
  if (!inputsHash.ok) return inputsHash;

  return {
    ok: true,
    value: {
      site_id: site.site.id,
      version,
      // R12 (partie R), première ligne de la table : une génération produit un
      // brouillon. L'émission pour revue est une transition séparée, et elle
      // exige M02.W11.
      state: 'draft',
      generated_at,
      inputs_hash: inputsHash.value,
      lines,
    },
    warnings,
  };
}
