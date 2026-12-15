import { describe, it, expect } from 'vitest';
import { applyAffine, fitMeasuredCalibration } from '@azimut/core-model';
import { computeCalibration } from '../plan-calibration.js';

/**
 * T-1.1, cas limites « plan sans échelle indiquée » et « plan à échelle non
 * uniforme ». Décision d'Oss53pa : rien de plus que ce qui existe. Ces essais
 * le démontrent, et disent la limite du calage à deux points.
 *
 * Plan d'essai : 20 px par mètre en largeur, 30 px par mètre en hauteur — un
 * plan recomposé, étiré dans un sens.
 */
const PX_PER_M_X = 20;
const PX_PER_M_Y = 30;
const toPlan = (x_m: number, y_m: number) => ({ x_px: x_m * PX_PER_M_X, y_px: y_m * PX_PER_M_Y });
const within1pct = (measured: number, known: number) => Math.abs(measured - known) / known < 0.01;

describe('T-1.1 — plan sans échelle indiquée', () => {
  it('deux points et une distance connue suffisent : l’échelle se déduit, elle n’est jamais lue du fichier', () => {
    const out = computeCalibration({ a: toPlan(0, 0), b: toPlan(40, 0), real_distance_m: 40, north_azimuth_deg: 0 });
    if (!out.ok) throw new Error('calage refusé');
    expect(out.value.resolution_px_per_m).toBeCloseTo(PX_PER_M_X, 9);
  });
});

describe('T-1.1 — plan à échelle non uniforme', () => {
  it('deux points supposent une échelle uniforme : juste dans l’axe calé, fausse dans l’autre', () => {
    const out = computeCalibration({ a: toPlan(0, 0), b: toPlan(40, 0), real_distance_m: 40, north_azimuth_deg: 0 });
    if (!out.ok) throw new Error('calage refusé');
    const verticalKnown = 10;
    const verticalMeasured = (verticalKnown * PX_PER_M_Y) / out.value.resolution_px_per_m;
    expect(within1pct(verticalMeasured, verticalKnown)).toBe(false);
  });

  it('le calage affine, dès trois points, restitue les deux axes à moins de 1 %, et mesure son résidu dès quatre', () => {
    const real = [[0, 0], [40, 0], [40, 25], [0, 25]] as const;
    const fit = fitMeasuredCalibration(real.map(([x, y], i) => ({
      id: `p${String(i)}`, source: toPlan(x, y), target: { x_m: x, y_m: y },
    })));
    if (!fit.ok) throw new Error('ajustement refusé');
    const a = applyAffine(fit.value.transform, toPlan(5, 3));
    const b = applyAffine(fit.value.transform, toPlan(5, 13));
    const c = applyAffine(fit.value.transform, toPlan(30, 3));
    expect(within1pct(Math.hypot(b.x_m - a.x_m, b.y_m - a.y_m), 10)).toBe(true);
    expect(within1pct(Math.hypot(c.x_m - a.x_m, c.y_m - a.y_m), 25)).toBe(true);
    expect(fit.value.calibration_point_count).toBe(4);
    expect(fit.value.max_residual_m).toBeLessThan(1e-9);
  });
});
