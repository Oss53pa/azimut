import { describe, it, expect } from 'vitest';
import { signedArea } from '@azimut/core-model';
import type { Point } from '@azimut/core-model';
import { divideFootprint, fuseFootprints, partitionFromAxis } from '../cell-operations.js';
import { applyToSession, EMPTY_SESSION } from '../session-store.js';
import type { SessionState, StoredRow } from '../session-store.js';
import { footprintsOfLevel } from '../session-scope.js';

/**
 * T-1.2c — « La division et la fusion conservent ou arbitrent explicitement les
 * attributs. Chaque outil produit une géométrie qui passe les contrôles de
 * saisie. »
 */
const LEVEL = 'niveau';
const pt = (x_m: number, y_m: number): Point => ({ x_m, y_m });
const rect = (x: number, y: number, w: number, h: number): Point[] =>
  [pt(x, y), pt(x + w, y), pt(x + w, y + h), pt(x, y + h)];
const footprint = (id: string, code: string, vertices: Point[], kind = 'cell'): StoredRow =>
  ({ table: 'footprint', id, values: { org_id: 'org', level_id: LEVEL, kind, unit_code: code, geometry: { vertices } } });
const volume = (id: string, footprintId: string): StoredRow =>
  ({ table: 'volume', id, values: { org_id: 'org', footprint_id: footprintId, base_elevation_m: 0, height_m: 3.5, material_key: 'glass' } });

let counter = 0;
const write = () => ({ orgId: 'org', levelId: LEVEL, timestamp: '2026-12-15T10:00:00.000Z', newId: () => `nouveau-${String(++counter)}` });
const session = (rows: readonly StoredRow[]): SessionState => ({ ...EMPTY_SESSION, rows });

describe('T-1.2c — division d’une cellule', () => {
  const start = session([footprint('a', 'B01', rect(0, 0, 10, 4)), volume('v-a', 'a'), footprint('c', 'B03', rect(20, 0, 4, 4))]);

  it('la plus grande pièce garde l’empreinte, l’autre reçoit le code nouveau, la nature et une copie du volume', () => {
    const out = divideFootprint(start, { footprintId: 'a', cutA: pt(6, -1), cutB: pt(6, 9), newCode: 'B02' }, write());
    if (!out.ok) throw new Error(JSON.stringify(out));
    const after = out.value.reduce(applyToSession, start);
    const byCode = new Map(footprintsOfLevel(after, LEVEL).map(f => [f.unit_code, f]));
    expect(byCode.get('B01')?.id).toBe('a');
    expect(Math.abs(signedArea(byCode.get('B01')?.geometry.vertices ?? []))).toBe(24);
    expect(byCode.get('B02')?.kind).toBe('cell');
    expect(Math.abs(signedArea(byCode.get('B02')?.geometry.vertices ?? []))).toBe(16);
    const volumes = after.rows.filter(r => r.table === 'volume');
    expect(volumes.map(v => [v.values['footprint_id'], v.values['height_m'], v.values['material_key']]))
      .toEqual([['a', 3.5, 'glass'], [byCode.get('B02')?.id, 3.5, 'glass']]);
  });

  it('un seul geste : toutes les commandes portent la même clé de groupe', () => {
    const out = divideFootprint(start, { footprintId: 'a', cutA: pt(6, -1), cutB: pt(6, 9), newCode: 'B02' }, write());
    expect(out.ok && new Set(out.value.map(c => c.groupKey)).size).toBe(1);
  });

  it('le code nouveau passe les contrôles de saisie : vide ou déjà pris, refusé', () => {
    for (const code of ['', 'B03', 'b01']) {
      const out = divideFootprint(start, { footprintId: 'a', cutA: pt(6, -1), cutB: pt(6, 9), newCode: code }, write());
      expect(out.ok).toBe(false);
    }
  });

  it('une pièce sous la surface minimale est refusée par le contrôle de saisie', () => {
    const out = divideFootprint(start, { footprintId: 'a', cutA: pt(0.000001, -1), cutB: pt(0.000001, 9), newCode: 'B02' }, write());
    expect(out.ok).toBe(false);
  });

  it('une coupe qui ne coupe pas en deux est refusée par EDIT.BOOLEAN_RESULT_INVALID', () => {
    const out = divideFootprint(start, { footprintId: 'a', cutA: pt(30, -1), cutB: pt(30, 9), newCode: 'B02' }, write());
    expect(!out.ok && out.findings.map(f => f.code)).toEqual(['EDIT.BOOLEAN_RESULT_INVALID']);
  });
});

describe('T-1.2c — fusion de cellules, attributs arbitrés', () => {
  const start = session([
    footprint('a', 'B01', rect(0, 0, 4, 3)), volume('v-a', 'a'),
    footprint('b', 'B02', rect(4, 0, 6, 3)), volume('v-b', 'b'),
    footprint('far', 'B09', rect(20, 0, 4, 3)),
  ]);

  it('l’empreinte choisie garde ses attributs ; l’autre est retirée avec son volume', () => {
    const out = fuseFootprints(start, { keepId: 'b', absorbId: 'a' }, write());
    if (!out.ok) throw new Error(JSON.stringify(out));
    const after = out.value.reduce(applyToSession, start);
    const fps = footprintsOfLevel(after, LEVEL);
    expect(fps.map(f => f.id).sort()).toEqual(['b', 'far']);
    expect(Math.abs(signedArea(fps.find(f => f.id === 'b')?.geometry.vertices ?? []))).toBe(30);
    expect(after.rows.filter(r => r.table === 'volume').map(r => r.id)).toEqual(['v-b']);
    expect(new Set(out.value.map(c => c.groupKey)).size).toBe(1);
  });

  it('le volume part avant l’empreinte qu’il cite, et l’annulation a de quoi tout rétablir', () => {
    const out = fuseFootprints(start, { keepId: 'b', absorbId: 'a' }, write());
    if (!out.ok) throw new Error('refusée');
    expect(out.value.map(c => `${c.operation}:${c.table}`)).toEqual(['update:footprint', 'delete:volume', 'delete:footprint']);
    expect(out.value[2]?.before).toMatchObject({ id: 'a', unit_code: 'B01', kind: 'cell', level_id: LEVEL });
  });

  it('une empreinte absorbée que cite une destination refuse la fusion, et dit pourquoi', () => {
    const cited = session([...start.rows, { table: 'destination', id: 'd', values: { footprint_id: 'a' } }]);
    const out = fuseFootprints(cited, { keepId: 'b', absorbId: 'a' }, write());
    expect(!out.ok && out.notices.map(n => n.key)).toEqual(['shell.form.cell.absorbed_referenced']);
    expect(fuseFootprints(cited, { keepId: 'a', absorbId: 'b' }, write()).ok).toBe(true);
  });

  it('deux empreintes qui ne se touchent pas ne se fusionnent pas', () => {
    const out = fuseFootprints(start, { keepId: 'a', absorbId: 'far' }, write());
    expect(!out.ok && out.findings.map(f => f.code)).toEqual(['EDIT.BOOLEAN_RESULT_INVALID']);
  });

  it('une empreinte avec elle-même, ou absente du niveau, est refusée', () => {
    expect(fuseFootprints(start, { keepId: 'a', absorbId: 'a' }, write()).ok).toBe(false);
    expect(fuseFootprints(start, { keepId: 'a', absorbId: 'ailleurs' }, write()).ok).toBe(false);
  });
});

describe('T-1.2c — décalage parallèle : une cloison d’épaisseur donnée', () => {
  const start = session([footprint('a', 'B01', rect(0, 0, 4, 3)), footprint('b', 'B02', rect(4, 0, 6, 3))]);
  const axis = { start: pt(4, 0), end: pt(4, 3) };

  it('l’axe et l’épaisseur donnent une cloison sans code, à la surface attendue', () => {
    const out = partitionFromAxis(start, { ...axis, thickness_m: 0.2 }, write());
    if (!out.ok) throw new Error(JSON.stringify(out));
    expect(out.value).toHaveLength(1);
    expect(out.value[0]?.after).toMatchObject({ kind: 'partition', unit_code: null, level_id: LEVEL });
    const after = out.value.reduce(applyToSession, start);
    const partition = footprintsOfLevel(after, LEVEL).find(f => f.kind === 'partition');
    expect(Math.abs(signedArea(partition?.geometry.vertices ?? []))).toBeCloseTo(0.6, 9);
  });

  it('la cloison qui chevauche les cellules qu’elle sépare est acceptée avec un avertissement', () => {
    const out = partitionFromAxis(start, { ...axis, thickness_m: 0.2 }, write());
    expect(out.ok && out.warnings.map(w => w.code)).toEqual(['GEOM.FOOTPRINTS_OVERLAP']);
  });

  it('deux cloisons sur un même niveau ne se gênent pas : aucune ne porte de code', () => {
    const first = partitionFromAxis(start, { ...axis, thickness_m: 0.2 }, write());
    if (!first.ok) throw new Error('refusée');
    const after = first.value.reduce(applyToSession, start);
    expect(partitionFromAxis(after, { start: pt(0, 1.5), end: pt(4, 1.5), thickness_m: 0.1 }, write()).ok).toBe(true);
  });

  it('une épaisseur absente, nulle ou négative est demandée, jamais supposée', () => {
    for (const thickness of [null, 0, -0.1]) {
      const out = partitionFromAxis(start, { ...axis, thickness_m: thickness }, write());
      expect(!out.ok && out.notices.map(n => n.key)).toEqual(['shell.form.partition.thickness.required']);
    }
  });

  it('un axe sans longueur ne produit aucune cloison', () => {
    const out = partitionFromAxis(start, { start: pt(1, 1), end: pt(1, 1), thickness_m: 0.2 }, write());
    expect(out.ok).toBe(false);
  });
});
