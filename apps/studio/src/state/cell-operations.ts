/**
 * E7.2 et T-1.2c — division et fusion de cellules dans l'atelier, avec leurs
 * attributs.
 *
 * « La division et la fusion conservent ou arbitrent explicitement les
 * attributs. Chaque outil produit une géométrie qui passe les contrôles de
 * saisie. »
 *
 *  · Division : la plus grande pièce garde l'empreinte d'origine — son
 *    identifiant, son code, sa nature, et donc ce qui la cite (destination,
 *    volume). L'autre pièce reçoit la même nature, un code nouveau, et une copie
 *    du volume : la hauteur et la matière d'un local ne changent pas parce
 *    qu'on le coupe. Une destination ne se copie pas : elle nomme un occupant.
 *  · Fusion : l'opérateur choisit l'empreinte dont les attributs restent. Le
 *    volume de l'autre est retiré dans le même geste ; tout autre élément qui
 *    la cite (une destination) refuse la fusion, au lieu d'être emporté.
 *
 * Chaque pièce passe `acceptFootprint`, et l'opération entière est un geste :
 * un groupe de commandes, une annulation.
 */
import type { ColumnValue, EntityCommand, Finding, FormNotice, FormOutcome, Footprint, Point } from '@azimut/core-model';
import { buildCommand, notice, signedArea } from '@azimut/core-model';
import { mergePolygons, splitPolygon } from '../editor/cell-split-merge.js';
import { parallelOffset } from '../editor/domain-tools.js';
import { acceptFootprint } from './footprint-input.js';
import type { AcceptedFootprint } from './footprint-input.js';
import { footprintsOfLevel } from './session-scope.js';
import { rowsOf } from './session-store.js';
import type { SessionState, StoredRow } from './session-store.js';

export type CellWrite = {
  readonly orgId: string;
  readonly levelId: string;
  /** ISO-8601, fourni par l'appelant (E5.1). */
  readonly timestamp: string;
  /** Tire un identifiant nouveau. */
  readonly newId: () => string;
};

const VOLUME_COLUMNS = ['id', 'org_id', 'footprint_id', 'base_elevation_m', 'height_m', 'material_key', 'render_order'] as const;
const FOOTPRINT_COLUMNS = ['id', 'org_id', 'level_id', 'geometry', 'kind', 'unit_code'] as const;

function column(value: unknown): ColumnValue {
  if (value === undefined || value === null) return null;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value;
  return JSON.stringify(value);
}

function invalid(operation: 'division' | 'fusion'): Finding {
  return { code: 'EDIT.BOOLEAN_RESULT_INVALID', severity: 'blocking', entity: null, params: { operation }, ruleRef: null };
}

const refused = (findings: readonly Finding[], notices: readonly FormNotice[] = []): FormOutcome<never> =>
  ({ ok: false, findings, notices });

function rowOf(state: SessionState, table: string, id: string): StoredRow | undefined {
  return state.rows.find(r => r.table === table && r.id === id);
}

function volumesOf(state: SessionState, footprintId: string): readonly StoredRow[] {
  return rowsOf(state, 'volume').filter(r => r.values['footprint_id'] === footprintId);
}

function geometryUpdate(state: SessionState, footprint: Footprint, vertices: readonly Point[], write: CellWrite, group: string): EntityCommand | Finding[] {
  const row = rowOf(state, 'footprint', footprint.id);
  const built = buildCommand({
    operation: 'update', module: '01-socle', table: 'footprint', id: footprint.id, org_id: write.orgId,
    before: { geometry: column(row?.values['geometry']) },
    after: { geometry: JSON.stringify({ vertices }) },
    timestamp: write.timestamp, groupKey: group,
  });
  return built.ok ? built.value : [...built.findings];
}

function deleteRow(row: StoredRow, columns: readonly string[], table: 'footprint' | 'volume', write: CellWrite, group: string): EntityCommand | Finding[] {
  const before: Record<string, ColumnValue> = {};
  for (const name of columns) before[name] = column(name === 'id' ? row.id : row.values[name]);
  const built = buildCommand({
    operation: 'delete', module: '01-socle', table, id: row.id, org_id: write.orgId,
    before, timestamp: write.timestamp, groupKey: group,
  });
  return built.ok ? built.value : [...built.findings];
}

/** Les commandes d'un geste, ou les refus de la première qui échoue. */
function collect(parts: readonly (EntityCommand | Finding[])[]): FormOutcome<readonly EntityCommand[]> {
  const commands: EntityCommand[] = [];
  for (const part of parts) {
    if (Array.isArray(part)) return refused(part);
    commands.push(part);
  }
  return { ok: true, value: commands, warnings: [], notices: [] };
}

function others(footprints: readonly Footprint[], exclude: readonly string[]) {
  const rest = footprints.filter(f => !exclude.includes(f.id));
  return { codes: rest.map(f => f.unit_code ?? ''), outlines: rest.map(f => f.geometry.vertices) };
}

export type DivisionInput = {
  readonly footprintId: string;
  readonly cutA: Point;
  readonly cutB: Point;
  /** Le code de la pièce nouvelle. */
  readonly newCode: string;
};

export function divideFootprint(state: SessionState, input: DivisionInput, write: CellWrite): FormOutcome<readonly EntityCommand[]> {
  const footprints = footprintsOfLevel(state, write.levelId);
  const footprint = footprints.find(f => f.id === input.footprintId);
  if (footprint === undefined) return refused([], [notice('shell.form.cell.unknown')]);
  const pieces = splitPolygon(footprint.geometry.vertices, input.cutA, input.cutB);
  if (pieces === null) return refused([invalid('division')]);
  const [larger, smaller] = Math.abs(signedArea(pieces[0])) >= Math.abs(signedArea(pieces[1]))
    ? [pieces[0], pieces[1]] : [pieces[1], pieces[0]];

  const context = others(footprints, [footprint.id]);
  const kind = footprint.kind;
  const kept = acceptFootprint(
    { vertices: larger, unitCode: footprint.unit_code ?? '', kind, categoryId: null },
    { codesOnLevel: context.codes, existing: context.outlines },
  );
  const added = acceptFootprint(
    { vertices: smaller, unitCode: input.newCode, kind, categoryId: null },
    { codesOnLevel: [...context.codes, footprint.unit_code ?? ''], existing: context.outlines },
  );
  const findings = [...(kept.ok ? [] : kept.findings), ...(added.ok ? [] : added.findings)];
  if (!kept.ok || !added.ok) return refused(findings);

  const group = `divide:${footprint.id}`;
  const newId = write.newId();
  const parts: (EntityCommand | Finding[])[] = [
    geometryUpdate(state, footprint, kept.value.vertices, write, group),
    createFootprint(newId, added.value, write, group),
    ...volumesOf(state, footprint.id).map(volume => copyVolume(volume, newId, write, group)),
  ];
  const out = collect(parts);
  return out.ok ? { ...out, warnings: [...kept.warnings, ...added.warnings] } : out;
}

function createFootprint(id: string, footprint: AcceptedFootprint, write: CellWrite, group: string): EntityCommand | Finding[] {
  const built = buildCommand({
    operation: 'create', module: '01-socle', table: 'footprint', id, org_id: write.orgId,
    after: {
      id, org_id: write.orgId, level_id: write.levelId, kind: footprint.kind,
      unit_code: footprint.unitCode, geometry: JSON.stringify({ vertices: footprint.vertices }),
    },
    timestamp: write.timestamp, groupKey: group,
  });
  return built.ok ? built.value : [...built.findings];
}

function copyVolume(volume: StoredRow, footprintId: string, write: CellWrite, group: string): EntityCommand | Finding[] {
  const id = write.newId();
  const built = buildCommand({
    operation: 'create', module: '01-socle', table: 'volume', id, org_id: write.orgId,
    after: {
      id, org_id: write.orgId, footprint_id: footprintId,
      base_elevation_m: column(volume.values['base_elevation_m']),
      height_m: column(volume.values['height_m']),
      material_key: column(volume.values['material_key']),
    },
    timestamp: write.timestamp, groupKey: group,
  });
  return built.ok ? built.value : [...built.findings];
}

export type FusionInput = {
  /** L'empreinte dont les attributs restent : identifiant, code, nature, volume, destination. */
  readonly keepId: string;
  /** L'empreinte absorbée, retirée avec son volume. */
  readonly absorbId: string;
};

export function fuseFootprints(state: SessionState, input: FusionInput, write: CellWrite): FormOutcome<readonly EntityCommand[]> {
  if (input.keepId === input.absorbId) return refused([], [notice('shell.form.cell.same')]);
  const footprints = footprintsOfLevel(state, write.levelId);
  const keep = footprints.find(f => f.id === input.keepId);
  const absorb = footprints.find(f => f.id === input.absorbId);
  if (keep === undefined || absorb === undefined) return refused([], [notice('shell.form.cell.unknown')]);

  // Ce qui cite l'empreinte absorbée, hors son volume, refuse la fusion.
  const citing = state.rows.filter(r => r.table !== 'footprint' && r.table !== 'volume'
    && r.values['footprint_id'] === absorb.id);
  if (citing.length > 0) {
    return refused([], [notice('shell.form.cell.absorbed_referenced', 'blocking', { code: absorb.unit_code ?? '—', count: citing.length })]);
  }

  const merged = mergePolygons(keep.geometry.vertices, absorb.geometry.vertices);
  if (merged === null) return refused([invalid('fusion')]);
  const context = others(footprints, [keep.id, absorb.id]);
  const accepted = acceptFootprint(
    { vertices: merged, unitCode: keep.unit_code ?? '', kind: keep.kind, categoryId: null },
    { codesOnLevel: context.codes, existing: context.outlines },
  );
  if (!accepted.ok) return refused(accepted.findings);

  const group = `fuse:${keep.id}:${absorb.id}`;
  const absorbedRow = rowOf(state, 'footprint', absorb.id);
  if (absorbedRow === undefined) return refused([], [notice('shell.form.cell.unknown')]);
  const out = collect([
    geometryUpdate(state, keep, accepted.value.vertices, write, group),
    ...volumesOf(state, absorb.id).map(volume => deleteRow(volume, VOLUME_COLUMNS, 'volume', write, group)),
    deleteRow(absorbedRow, FOOTPRINT_COLUMNS, 'footprint', write, group),
  ]);
  return out.ok ? { ...out, warnings: accepted.warnings } : out;
}

export type PartitionInput = {
  /** L'axe de la cloison, d'un point à l'autre. */
  readonly start: Point;
  readonly end: Point;
  /** Épaisseur totale, en mètres ; aucune valeur n'est supposée. */
  readonly thickness_m: number | null;
};

/**
 * E7.2 — décalage parallèle : une cloison d'épaisseur donnée, de part et
 * d'autre d'un axe droit. Elle est une empreinte de nature `partition` (0096),
 * sans code d'unité (M01.S3), et passe les contrôles de saisie comme toute
 * autre. Le recouvrement des cellules qu'elle sépare est un avertissement,
 * comme pour tout tracé (M3 de la partie M).
 */
export function partitionFromAxis(state: SessionState, input: PartitionInput, write: CellWrite): FormOutcome<readonly EntityCommand[]> {
  if (input.thickness_m === null || !Number.isFinite(input.thickness_m) || input.thickness_m <= 0) {
    return refused([], [notice('shell.form.partition.thickness.required')]);
  }
  const context = others(footprintsOfLevel(state, write.levelId), []);
  const accepted = acceptFootprint(
    { vertices: parallelOffset([input.start, input.end], input.thickness_m), unitCode: '', kind: 'partition', categoryId: null },
    { codesOnLevel: context.codes, existing: context.outlines },
  );
  if (!accepted.ok) return refused(accepted.findings);
  const id = write.newId();
  const built = buildCommand({
    operation: 'create', module: '01-socle', table: 'footprint', id, org_id: write.orgId,
    after: {
      id, org_id: write.orgId, level_id: write.levelId, kind: 'partition', unit_code: null,
      geometry: JSON.stringify({ vertices: accepted.value.vertices }),
    },
    timestamp: write.timestamp, groupKey: `partition:${id}`,
  });
  return built.ok
    ? { ok: true, value: [built.value], warnings: accepted.warnings, notices: [] }
    : refused(built.findings);
}
