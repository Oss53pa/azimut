/**
 * E7.2 et T-1.2c — report de niveau : « copier les circulations et les noyaux
 * verticaux d'un niveau à l'autre, ce qui est le geste le plus fréquent sur un
 * bâtiment à plusieurs étages ».
 *
 * Les circulations et les noyaux verticaux sont les deux natures d'empreinte
 * de ce nom (A5.2). Chacune est recopiée sur le niveau d'arrivée, à la même
 * position, avec son code et son volume :
 *  · le code ne change pas, l'unicité est par niveau. La copie passe les
 *    contrôles de saisie du niveau d'arrivée : un code déjà pris y est refusé,
 *    si bien qu'un second report du même niveau refuse au lieu de doubler ;
 *  · le volume garde sa hauteur, et sa base suit l'écart d'altitude entre les
 *    deux niveaux, tiré des niveaux eux-mêmes.
 * Le graphe n'est pas recopié : il a son propre outil, le tracé d'axe.
 *
 * Un report est un geste : un groupe de commandes, une annulation.
 */
import type { EntityCommand, Finding, FormOutcome, Point } from '@azimut/core-model';
import { buildCommand, notice, quantizePosition } from '@azimut/core-model';
import { acceptFootprint } from './footprint-input.js';
import { footprintsOfLevel, levelsOfSession } from './session-scope.js';
import { rowsOf } from './session-store.js';
import type { SessionState } from './session-store.js';
import { numeric, text } from './row-values.js';

export const REPORTED_KINDS = ['circulation', 'vertical_core'] as const;

export type ReportWrite = {
  readonly orgId: string;
  /** ISO-8601, fourni par l'appelant (E5.1). */
  readonly timestamp: string;
  readonly newId: () => string;
};

export function reportLevel(
  state: SessionState,
  input: { readonly sourceLevelId: string; readonly targetLevelId: string },
  write: ReportWrite,
): FormOutcome<readonly EntityCommand[]> {
  if (input.sourceLevelId === input.targetLevelId) return { ok: false, findings: [], notices: [notice('shell.form.report.same_level')] };
  const levels = levelsOfSession(state).levels;
  const source = levels.find(l => l.id === input.sourceLevelId);
  const target = levels.find(l => l.id === input.targetLevelId);
  if (source === undefined || target === undefined) {
    return { ok: false, findings: [], notices: [notice('shell.form.report.target_unknown')] };
  }
  const copied = footprintsOfLevel(state, source.id)
    .filter(f => (REPORTED_KINDS as readonly string[]).includes(f.kind));
  if (copied.length === 0) return { ok: false, findings: [], notices: [notice('shell.form.report.nothing')] };

  const onTarget = footprintsOfLevel(state, target.id);
  const codes = onTarget.map(f => f.unit_code ?? '');
  const outlines: (readonly Point[])[] = onTarget.map(f => f.geometry.vertices);
  const group = `report:${source.id}>${target.id}`;
  const commands: EntityCommand[] = [];
  const findings: Finding[] = [];
  const warnings: Finding[] = [];
  const volumes = rowsOf(state, 'volume');

  for (const footprint of copied) {
    const accepted = acceptFootprint(
      { vertices: footprint.geometry.vertices, unitCode: footprint.unit_code ?? '', kind: footprint.kind, categoryId: null },
      { codesOnLevel: codes, existing: outlines },
    );
    if (!accepted.ok) { findings.push(...accepted.findings); continue; }
    warnings.push(...accepted.warnings);
    codes.push(accepted.value.unitCode);
    outlines.push(accepted.value.vertices);

    const id = write.newId();
    const created = buildCommand({
      operation: 'create', module: '01-socle', table: 'footprint', id, org_id: write.orgId,
      after: {
        id, org_id: write.orgId, level_id: target.id, kind: accepted.value.kind,
        unit_code: accepted.value.unitCode === '' ? null : accepted.value.unitCode,
        geometry: JSON.stringify({ vertices: accepted.value.vertices }),
      },
      timestamp: write.timestamp, groupKey: group,
    });
    if (!created.ok) return { ok: false, findings: created.findings, notices: [] };
    commands.push(created.value);

    for (const volume of volumes.filter(v => text(v.values, 'footprint_id') === footprint.id)) {
      const base = numeric(volume.values, 'base_elevation_m');
      const height = numeric(volume.values, 'height_m');
      if (base === null || height === null) continue;
      const volumeId = write.newId();
      const copy = buildCommand({
        operation: 'create', module: '01-socle', table: 'volume', id: volumeId, org_id: write.orgId,
        after: {
          id: volumeId, org_id: write.orgId, footprint_id: id,
          base_elevation_m: quantizePosition(base + target.elevation_m - source.elevation_m),
          height_m: height, material_key: text(volume.values, 'material_key'),
        },
        timestamp: write.timestamp, groupKey: group,
      });
      if (!copy.ok) return { ok: false, findings: copy.findings, notices: [] };
      commands.push(copy.value);
    }
  }
  if (findings.length > 0) return { ok: false, findings, notices: [] };
  return { ok: true, value: commands, warnings, notices: [] };
}
