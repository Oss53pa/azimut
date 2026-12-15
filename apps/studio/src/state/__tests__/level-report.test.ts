import { describe, it, expect } from 'vitest';
import type { Point } from '@azimut/core-model';
import { reportLevel } from '../level-report.js';
import { applyToSession, EMPTY_SESSION } from '../session-store.js';
import type { SessionState, StoredRow } from '../session-store.js';
import { footprintsOfLevel } from '../session-scope.js';

/**
 * T-1.2c — report de niveau : les circulations et les noyaux verticaux d'un
 * niveau, recopiés sur un autre, avec leur code et leur volume.
 */
const pt = (x_m: number, y_m: number): Point => ({ x_m, y_m });
const rect = (x: number, y: number, w: number, h: number): Point[] =>
  [pt(x, y), pt(x + w, y), pt(x + w, y + h), pt(x, y + h)];
const level = (id: string, ordinal: number, elevation: number): StoredRow =>
  ({ table: 'level', id, values: { org_id: 'org', building_id: 'b', name: id, ordinal, elevation_m: elevation } });
const footprint = (id: string, levelId: string, kind: string, code: string, vertices: Point[]): StoredRow =>
  ({ table: 'footprint', id, values: { org_id: 'org', level_id: levelId, kind, unit_code: code, geometry: { vertices } } });

const START: SessionState = {
  ...EMPTY_SESSION,
  rows: [
    level('rdc', 0, 0), level('r1', 1, 4.2), level('r2', 2, 8),
    footprint('couloir', 'rdc', 'circulation', 'CIRC-1', rect(0, 4, 20, 2)),
    footprint('escalier', 'rdc', 'vertical_core', 'ESC-A', rect(20, 0, 3, 6)),
    footprint('boutique', 'rdc', 'cell', 'B01', rect(0, 0, 5, 4)),
    { table: 'volume', id: 'v-esc', values: { org_id: 'org', footprint_id: 'escalier', base_elevation_m: 0.2, height_m: 4, material_key: 'concrete' } },
  ],
};

let n = 0;
const write = () => ({ orgId: 'org', timestamp: '2026-12-15T10:00:00.000Z', newId: () => `copie-${String(++n)}` });

describe('T-1.2c — report de niveau', () => {
  it('recopie les circulations et les noyaux, pas les cellules, au même endroit et avec leur code', () => {
    const out = reportLevel(START, { sourceLevelId: 'rdc', targetLevelId: 'r1' }, write());
    if (!out.ok) throw new Error(JSON.stringify(out));
    const after = out.value.reduce(applyToSession, START);
    const copies = footprintsOfLevel(after, 'r1');
    expect(copies.map(f => [f.kind, f.unit_code]).sort()).toEqual([['circulation', 'CIRC-1'], ['vertical_core', 'ESC-A']]);
    expect(copies.find(f => f.unit_code === 'ESC-A')?.geometry.vertices).toEqual(rect(20, 0, 3, 6));
    expect(new Set(out.value.map(c => c.groupKey)).size).toBe(1);
  });

  it('le volume garde sa hauteur, et sa base suit l’écart d’altitude des niveaux', () => {
    const out = reportLevel(START, { sourceLevelId: 'rdc', targetLevelId: 'r1' }, write());
    if (!out.ok) throw new Error('refusé');
    const volume = out.value.find(c => c.table === 'volume');
    expect(volume?.after).toMatchObject({ base_elevation_m: 4.4, height_m: 4, material_key: 'concrete' });
  });

  it('un second report vers le même niveau est refusé : les codes y sont déjà pris', () => {
    const first = reportLevel(START, { sourceLevelId: 'rdc', targetLevelId: 'r1' }, write());
    if (!first.ok) throw new Error('refusé');
    const again = reportLevel(first.value.reduce(applyToSession, START), { sourceLevelId: 'rdc', targetLevelId: 'r1' }, write());
    expect(!again.ok && [...new Set(again.findings.map(f => f.code))]).toEqual(['DATA.CODE_DUPLICATE']);
  });

  it('le même niveau, un niveau inconnu, ou un niveau sans rien à reporter, sont refusés et dits', () => {
    expect(reportLevel(START, { sourceLevelId: 'rdc', targetLevelId: 'rdc' }, write()))
      .toMatchObject({ ok: false, notices: [{ key: 'shell.form.report.same_level' }] });
    expect(reportLevel(START, { sourceLevelId: 'rdc', targetLevelId: 'ailleurs' }, write()))
      .toMatchObject({ ok: false, notices: [{ key: 'shell.form.report.target_unknown' }] });
    expect(reportLevel(START, { sourceLevelId: 'r2', targetLevelId: 'r1' }, write()))
      .toMatchObject({ ok: false, notices: [{ key: 'shell.form.report.nothing' }] });
  });
});
