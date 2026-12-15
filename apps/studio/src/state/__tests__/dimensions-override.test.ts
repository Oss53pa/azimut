import { describe, it, expect } from 'vitest';
import type { Support } from '@azimut/core-model';
import { currentDimensions, dimensionsCommand } from '../dimensions-override.js';

/**
 * T-2.4 — « le passage en mode saisi manuel bascule dimensions_source ». La
 * bascule et sa validation ; le contrôle de conformité est celui du
 * compilateur, éprouvé par `t-2-4-derogation.db.test.ts`.
 */
const SUPPORT: Support = {
  id: 'sup-1', org_id: 'org', site_id: 'site', node_id: 'n', registry: 'wayfinding',
  context: 'interior', reading_distance_m: 5, azimuth_deg: 0,
};
const T = { timestamp: '2026-12-15T10:00:00.000Z' };

describe('T-2.4 — la dérogation de format', () => {
  it('passer en mode saisi écrit les cotes et bascule dimensions_source', () => {
    const out = dimensionsCommand(SUPPORT, { mode: 'overridden', width_mm: 600, height_mm: 400 }, T);
    if (!out.ok) throw new Error(JSON.stringify(out));
    expect(out.value[0]).toMatchObject({
      operation: 'update', module: '04-signaletique', table: 'support', id: 'sup-1',
      before: { width_mm: null, height_mm: null, dimensions_source: null },
      after: { width_mm: 600, height_mm: 400, dimensions_source: 'overridden' },
    });
  });

  it('revenir au calcul efface les cotes et remet computed', () => {
    const overridden: Support = { ...SUPPORT, width_mm: 600, height_mm: 400, dimensions_source: 'overridden' };
    expect(currentDimensions(overridden)).toEqual({ mode: 'overridden', width_mm: 600, height_mm: 400 });
    const out = dimensionsCommand(overridden, { mode: 'computed', width_mm: 600, height_mm: 400 }, T);
    if (!out.ok) throw new Error(JSON.stringify(out));
    expect(out.value[0]?.after).toEqual({ width_mm: null, height_mm: null, dimensions_source: 'computed' });
  });

  it('une dérogation sans cote, à zéro, négative ou fractionnaire, est refusée', () => {
    for (const [w, h] of [[null, 400], [600, null], [0, 400], [600, -1], [600.5, 400]] as const) {
      const out = dimensionsCommand(SUPPORT, { mode: 'overridden', width_mm: w, height_mm: h }, T);
      expect(!out.ok && out.notices.map(n => n.key)).toEqual(['shell.form.dimensions.required']);
    }
  });

  it('rien ne s’écrit quand rien ne change', () => {
    const out = dimensionsCommand(SUPPORT, { mode: 'computed', width_mm: null, height_mm: null }, T);
    expect(!out.ok && out.notices.map(n => n.key)).toEqual(['shell.form.dimensions.unchanged']);
  });
});
