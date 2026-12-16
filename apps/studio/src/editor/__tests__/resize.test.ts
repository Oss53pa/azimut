import { describe, it, expect } from 'vitest';
import type { DecorationGeometry, DecorationShape } from '../scene-objects.js';
import { DEFAULT_DECORATION_STYLE } from '../scene-objects.js';
import type { EditorDocument } from '../editor-document.js';
import { applyPatch, findShape } from '../editor-document.js';
import { CMD_SHAPE_MOVE, defaultLayer } from '../document-commands.js';
import {
  CMD_SHAPE_RESIZE, NUDGE_STEP_M, habillageBounds, nudgeStep, resizeBounds,
  resizeGeometry, resizeShapesCommand, unionBounds, nudgeGeometry, nudgeShapesCommand,
} from '../resize.js';

const TS = '2026-01-01T00:00:00Z';
const LAYER = defaultLayer('org-1', 'site-1', 'level-0');
const BOX = { minX_m: 0, minY_m: 0, maxX_m: 4, maxY_m: 2 };

function shape(id: string, geometry: DecorationGeometry, rotation_deg = 0): DecorationShape {
  return {
    id, orgId: 'org-1', layerId: LAYER.id, kind: 'area', geometry,
    styleRole: null, style: DEFAULT_DECORATION_STYLE, label: '', rotation_deg,
  };
}

function docWith(shapes: readonly DecorationShape[]): EditorDocument {
  return { siteId: 'site-1', layers: [LAYER], shapes };
}

describe('T-0.13 — redimensionnement par les poignées', () => {
  it('le pas du clavier est celui de E6.2, augmenté avec la touche de modification', () => {
    expect(nudgeStep(false)).toBe(NUDGE_STEP_M);
    expect(NUDGE_STEP_M).toBe(0.01);
    expect(nudgeStep(true)).toBeGreaterThan(NUDGE_STEP_M);
  });

  it('une poignée ne déplace que les côtés qu\'elle porte, l\'opposé reste fixe', () => {
    expect(resizeBounds(BOX, 'e', 1, 5)).toEqual({ ...BOX, maxX_m: 5 });
    expect(resizeBounds(BOX, 'n', 5, 1)).toEqual({ ...BOX, maxY_m: 3 });
    expect(resizeBounds(BOX, 'sw', -1, -1)).toEqual({ minX_m: -1, minY_m: -1, maxX_m: 4, maxY_m: 2 });
  });

  it('refuse un rectangle retourné ou aplati', () => {
    expect(resizeBounds(BOX, 'e', -4, 0)).toBeNull();
    expect(resizeBounds(BOX, 'w', 5, 0)).toBeNull();
    expect(resizeBounds(BOX, 'n', 0, -3)).toBeNull();
  });

  it('étire chaque type de géométrie par la même application', () => {
    const to = { ...BOX, maxX_m: 8 };
    expect(resizeGeometry({ type: 'rectangle', origin: { x_m: 1, y_m: 0 }, width_m: 2, height_m: 1 }, BOX, to))
      .toEqual({ type: 'rectangle', origin: { x_m: 2, y_m: 0 }, width_m: 4, height_m: 1 });
    expect(resizeGeometry({ type: 'ellipse', center: { x_m: 2, y_m: 1 }, rx_m: 2, ry_m: 1 }, BOX, to))
      .toEqual({ type: 'ellipse', center: { x_m: 4, y_m: 1 }, rx_m: 4, ry_m: 1 });
    expect(resizeGeometry({ type: 'polyline', points: [{ x_m: 0, y_m: 0 }, { x_m: 4, y_m: 2 }] }, BOX, to))
      .toEqual({ type: 'polyline', points: [{ x_m: 0, y_m: 0 }, { x_m: 8, y_m: 2 }] });
    expect(resizeGeometry({ type: 'symbol_ref', position: { x_m: 4, y_m: 2 }, symbolId: 's', scale: 1 }, BOX, to))
      .toEqual({ type: 'symbol_ref', position: { x_m: 8, y_m: 2 }, symbolId: 's', scale: 1 });
  });

  it('quantifie le résultat au millimètre (E4.2)', () => {
    const g = resizeGeometry({ type: 'polygon', points: [{ x_m: 1, y_m: 1 }] }, BOX, { ...BOX, maxX_m: 4 + 1 / 3 });
    expect(g).toEqual({ type: 'polygon', points: [{ x_m: 1.083, y_m: 1 }] });
  });

  it('un axe sans étendue ne s\'étire pas : seul l\'autre suit', () => {
    const flat = { minX_m: 0, minY_m: 1, maxX_m: 4, maxY_m: 1 };
    expect(resizeBounds(flat, 'n', 0, 2)).toBeNull();
    expect(resizeBounds(flat, 'e', 2, 0)).toEqual({ ...flat, maxX_m: 6 });
  });

  it('ne prend que l\'habillage non tourné', () => {
    const doc = docWith([
      shape('a', { type: 'rectangle', origin: { x_m: 0, y_m: 0 }, width_m: 1, height_m: 1 }),
      shape('b', { type: 'rectangle', origin: { x_m: 3, y_m: 1 }, width_m: 1, height_m: 1 }),
      shape('r', { type: 'rectangle', origin: { x_m: 0, y_m: 0 }, width_m: 1, height_m: 1 }, 30),
    ]);
    expect(habillageBounds(doc, ['a', 'b'])).toEqual(BOX);
    expect(habillageBounds(doc, ['a', 'r'])).toBeNull();
    expect(habillageBounds(doc, ['a', 'empreinte-métier'])).toBeNull();
    expect(habillageBounds(doc, [])).toBeNull();
    expect(unionBounds([null, null])).toBeNull();
  });

  it('produit une commande réversible (E5.1)', () => {
    const doc = docWith([shape('a', { type: 'rectangle', origin: { x_m: 0, y_m: 0 }, width_m: 4, height_m: 2 })]);
    const cmd = resizeShapesCommand(doc, ['a'], BOX, { ...BOX, maxY_m: 3 }, TS, 'geste-1');
    if (cmd === null) throw new Error('commande attendue');
    expect(cmd.type).toBe(CMD_SHAPE_RESIZE);
    const after = applyPatch(doc, cmd.after);
    expect(findShape(after, 'a')?.geometry).toEqual({
      type: 'rectangle', origin: { x_m: 0, y_m: 0 }, width_m: 4, height_m: 3,
    });
    expect(applyPatch(after, cmd.before)).toEqual(doc);
  });

  describe('E6.2 — déplacement d\'un pas', () => {
    it('dix pas de 0,01 m font exactement 0,1 m', () => {
      let g: DecorationGeometry = { type: 'rectangle', origin: { x_m: 0.3, y_m: 0 }, width_m: 1, height_m: 1 };
      for (let i = 0; i < 10; i++) g = nudgeGeometry(g, NUDGE_STEP_M, 0);
      expect(g).toEqual({ type: 'rectangle', origin: { x_m: 0.4, y_m: 0 }, width_m: 1, height_m: 1 });
    });

    it('déplace aussi une forme tournée, sans la déformer', () => {
      const doc = docWith([shape('r', { type: 'ellipse', center: { x_m: 1, y_m: 1 }, rx_m: 2, ry_m: 1 }, 30)]);
      const cmd = nudgeShapesCommand(doc, ['r', 'empreinte'], 0, -0.1, TS);
      if (cmd === null) throw new Error('commande attendue');
      expect(cmd.type).toBe(CMD_SHAPE_MOVE);
      expect(cmd.after.slots).toHaveLength(1);
      const moved = findShape(applyPatch(doc, cmd.after), 'r');
      expect(moved?.geometry).toEqual({ type: 'ellipse', center: { x_m: 1, y_m: 0.9 }, rx_m: 2, ry_m: 1 });
      expect(moved?.rotation_deg).toBe(30);
      expect(applyPatch(applyPatch(doc, cmd.after), cmd.before)).toEqual(doc);
    });

    it('ne produit rien sans déplacement ni habillage', () => {
      const doc = docWith([shape('a', { type: 'polygon', points: [{ x_m: 0, y_m: 0 }] })]);
      expect(nudgeShapesCommand(doc, ['a'], 0, 0, TS)).toBeNull();
      expect(nudgeShapesCommand(doc, ['empreinte'], 0.01, 0, TS)).toBeNull();
    });
  });
});
