import { describe, it, expect } from 'vitest';
import type { Point } from '@azimut/core-model';
import { signedArea } from '@azimut/core-model';
import { mergePolygons, splitPolygon } from '../cell-split-merge.js';

/**
 * E7.2 et T-1.2c — division et fusion sur des polygones quelconques. E7.4 :
 * un résultat invalide annule l'opération, il ne produit pas une géométrie
 * dégénérée.
 */
const pt = (x_m: number, y_m: number): Point => ({ x_m, y_m });
const rect = (x: number, y: number, w: number, h: number): Point[] =>
  [pt(x, y), pt(x + w, y), pt(x + w, y + h), pt(x, y + h)];
const area = (p: readonly Point[]): number => Math.abs(signedArea(p));
const asSet = (p: readonly Point[]): string[] => p.map(v => `${String(v.x_m)},${String(v.y_m)}`).sort();

describe('E7.2 — division d’une cellule', () => {
  it('un rectangle coupé en deux garde sa surface', () => {
    const pieces = splitPolygon(rect(0, 0, 10, 4), pt(6, -1), pt(6, 9));
    expect(pieces).not.toBeNull();
    if (pieces === null) return;
    expect(pieces.map(area).sort((a, b) => a - b)).toEqual([16, 24]);
    expect(asSet(pieces[0]).length + asSet(pieces[1]).length).toBe(8);
  });

  it('une forme concave coupée une seule fois rend deux pièces', () => {
    const ell = [pt(0, 0), pt(6, 0), pt(6, 2), pt(2, 2), pt(2, 6), pt(0, 6)];
    const pieces = splitPolygon(ell, pt(0, 1), pt(10, 1));
    expect(pieces).not.toBeNull();
    if (pieces === null) return;
    expect(pieces.map(area).reduce((a, b) => a + b)).toBeCloseTo(area(ell), 9);
  });

  it('une coupe par un sommet rend deux triangles', () => {
    const pieces = splitPolygon(rect(0, 0, 4, 4), pt(0, 0), pt(4, 4));
    expect(pieces?.map(p => p.length)).toEqual([3, 3]);
  });

  it('une droite qui traverse quatre fois une forme en U est refusée', () => {
    const u = [pt(0, 0), pt(6, 0), pt(6, 6), pt(4, 6), pt(4, 2), pt(2, 2), pt(2, 6), pt(0, 6)];
    expect(splitPolygon(u, pt(-1, 4), pt(7, 4))).toBeNull();
  });

  it('une droite qui manque le contour, ou le frôle, est refusée', () => {
    expect(splitPolygon(rect(0, 0, 4, 4), pt(10, 0), pt(10, 5))).toBeNull();
    expect(splitPolygon(rect(0, 0, 4, 4), pt(4, -1), pt(4, 9))).toBeNull();
  });

  it('une coupe sans longueur est refusée', () => {
    expect(splitPolygon(rect(0, 0, 4, 4), pt(2, 2), pt(2, 2))).toBeNull();
  });
});

describe('E7.2 — fusion de cellules', () => {
  it('deux cellules accolées sur tout un côté donnent un rectangle à quatre sommets', () => {
    const merged = mergePolygons(rect(0, 0, 4, 3), rect(4, 0, 6, 3));
    expect(merged === null ? null : asSet(merged)).toEqual(asSet(rect(0, 0, 10, 3)));
  });

  it('deux cellules accolées sur une partie de côté donnent un contour unique', () => {
    const merged = mergePolygons(rect(0, 0, 4, 4), rect(4, 1, 3, 2));
    expect(merged).not.toBeNull();
    if (merged === null) return;
    expect(area(merged)).toBeCloseTo(22, 9);
    expect(merged).toHaveLength(8);
  });

  it('le sens de parcours de l’une ou l’autre ne change rien', () => {
    const a = mergePolygons(rect(0, 0, 4, 3), [...rect(4, 0, 6, 3)].reverse());
    expect(a === null ? null : asSet(a)).toEqual(asSet(rect(0, 0, 10, 3)));
  });

  it('deux cellules disjointes ne se fusionnent pas', () => {
    expect(mergePolygons(rect(0, 0, 4, 3), rect(5, 0, 4, 3))).toBeNull();
  });

  it('deux cellules qui se recouvrent ne se fusionnent pas', () => {
    expect(mergePolygons(rect(0, 0, 4, 3), rect(3, 0, 4, 3))).toBeNull();
  });

  it('deux formes dont l’union laisserait un trou ne se fusionnent pas', () => {
    const lower = [pt(0, 0), pt(6, 0), pt(6, 2), pt(2, 2), pt(2, 4), pt(0, 4)];
    const upper = [pt(6, 2), pt(6, 6), pt(0, 6), pt(0, 4), pt(4, 4), pt(4, 2)];
    expect(mergePolygons(lower, upper)).toBeNull();
  });

  it('diviser puis fusionner rend le contour de départ', () => {
    const start = rect(0, 0, 10, 4);
    const pieces = splitPolygon(start, pt(6, -1), pt(6, 9));
    if (pieces === null) throw new Error('division refusée');
    const merged = mergePolygons(pieces[0], pieces[1]);
    expect(merged === null ? null : asSet(merged)).toEqual(asSet(start));
  });
});
