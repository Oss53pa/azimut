import { describe, it, expect } from 'vitest';
import { rulerStep, rulerTicks } from '../ruler-ticks.js';

describe('T-0.13 — les graduations des règles', () => {
  it('choisit le plus petit pas rond qui couvre l’écart demandé', () => {
    expect(rulerStep(0.64)).toEqual({ value_m: 1, decimals: 0 });
    expect(rulerStep(1.2)).toEqual({ value_m: 2, decimals: 0 });
    expect(rulerStep(3)).toEqual({ value_m: 5, decimals: 0 });
    expect(rulerStep(6.4)).toEqual({ value_m: 10, decimals: 0 });
    expect(rulerStep(0.15)).toEqual({ value_m: 0.2, decimals: 1 });
    expect(rulerStep(0.032)).toEqual({ value_m: 0.05, decimals: 2 });
    expect(rulerStep(1)).toEqual({ value_m: 1, decimals: 0 });
  });

  it('retombe sur un mètre pour un écart nul, négatif ou non fini', () => {
    for (const bad of [0, -2, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(rulerStep(bad)).toEqual({ value_m: 1, decimals: 0 });
    }
  });

  it('pose les multiples du pas compris dans l’étendue, sans bruit de virgule flottante', () => {
    expect(rulerTicks(-1.5, 3.2, 1)).toEqual([-1, 0, 1, 2, 3]);
    expect(rulerTicks(0.05, 0.75, 0.2)).toEqual([0.2, 0.4, 0.6]);
    expect(rulerTicks(0.1, 0.35, 0.1)).toEqual([0.1, 0.2, 0.3]);
    expect(Object.is(rulerTicks(-0.5, 0.5, 1)[0], 0)).toBe(true);
  });

  it('ne trace rien pour une étendue vide, inversée ou trop dense', () => {
    expect(rulerTicks(2, 1, 1)).toEqual([]);
    expect(rulerTicks(0, 1, 0)).toEqual([]);
    expect(rulerTicks(0, 10_000, 1)).toEqual([]);
  });
});
