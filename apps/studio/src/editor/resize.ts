/**
 * T-0.13 — le redimensionnement de l'habillage par les poignées de
 * transformation (décision du 16/12/2026 : une poignée étire la sélection en
 * gardant fixe le côté ou le coin opposé).
 *
 * Pur : la sélection est un rectangle du repère métier ; chaque forme subit
 * la même application affine, celle qui porte l'ancien rectangle sur le
 * nouveau. Les coordonnées produites sont quantifiées au millimètre, à la
 * validation de l'opération (E4.2). Les empreintes métier ne passent jamais
 * par ici : seule la couche d'habillage se redimensionne.
 */
import type { Point } from '@azimut/core-model';
import { quantizePosition } from '@azimut/core-model';
import type { HandleId } from '../viewport/workspace/index.js';
import type { Command } from './command.js';
import { createCommand } from './command.js';
import { CMD_SHAPE_MOVE } from './document-commands.js';
import type { DocumentPatch, EditorDocument, ShapeSlot } from './editor-document.js';
import { capturePatch, documentOrder, findShape } from './editor-document.js';
import type { DecorationGeometry } from './scene-objects.js';
import type { Bounds } from './shape-geometry.js';
import { boundsOfPoints, geometryBounds } from './shape-geometry.js';

export const CMD_SHAPE_RESIZE = 'document.shape.resize';

/** E6.2 — le pas d'un déplacement au clavier. */
export const NUDGE_STEP_M = 0.01;
/**
 * E6.2 — le pas augmenté, touche de modification enfoncée. Le cahier n'en
 * donne pas la valeur : dix pas, décision de la tâche.
 */
export const NUDGE_LARGE_STEP_M = 0.1;

/** Le pas d'un appui de flèche, selon la touche de modification. */
export function nudgeStep(large: boolean): number {
  return large ? NUDGE_LARGE_STEP_M : NUDGE_STEP_M;
}

/** Le rectangle qui contient tous les rectangles donnés, ou rien s'il n'y en a aucun. */
export function unionBounds(all: readonly (Bounds | null)[]): Bounds | null {
  let out: Bounds | null = null;
  for (const b of all) {
    if (b === null) continue;
    out = out === null ? b : {
      minX_m: Math.min(out.minX_m, b.minX_m),
      minY_m: Math.min(out.minY_m, b.minY_m),
      maxX_m: Math.max(out.maxX_m, b.maxX_m),
      maxY_m: Math.max(out.maxY_m, b.maxY_m),
    };
  }
  return out;
}

/**
 * Le rectangle après le geste d'une poignée : seuls les côtés qu'elle porte
 * bougent. Un rectangle retourné ou aplati sur un axe qu'il avait n'est pas
 * un redimensionnement : il est refusé (`null`) au lieu d'être produit.
 */
export function resizeBounds(from: Bounds, handle: HandleId, dx_m: number, dy_m: number): Bounds | null {
  const to: Bounds = {
    minX_m: handle.includes('w') ? from.minX_m + dx_m : from.minX_m,
    maxX_m: handle.includes('e') ? from.maxX_m + dx_m : from.maxX_m,
    minY_m: handle.includes('s') ? from.minY_m + dy_m : from.minY_m,
    maxY_m: handle.includes('n') ? from.maxY_m + dy_m : from.maxY_m,
  };
  const keeps = (a0: number, a1: number, b0: number, b1: number): boolean =>
    a1 - a0 > 0 ? b1 - b0 > 0 : b1 - b0 === 0;
  if (!keeps(from.minX_m, from.maxX_m, to.minX_m, to.maxX_m)) return null;
  if (!keeps(from.minY_m, from.maxY_m, to.minY_m, to.maxY_m)) return null;
  return to;
}

type Axis = { readonly from0: number; readonly to0: number; readonly k: number };

function axis(from0: number, from1: number, to0: number, to1: number): Axis {
  const span = from1 - from0;
  return { from0, to0, k: span > 0 ? (to1 - to0) / span : 1 };
}

function mapPoint(p: Point, ax: Axis, ay: Axis): Point {
  return {
    x_m: quantizePosition(ax.to0 + (p.x_m - ax.from0) * ax.k),
    y_m: quantizePosition(ay.to0 + (p.y_m - ay.from0) * ay.k),
  };
}

/**
 * Une géométrie portée de l'ancien rectangle sur le nouveau. Un symbole garde
 * sa taille (son échelle vient de la bibliothèque, E9.5) : seule sa position suit.
 */
export function resizeGeometry(g: DecorationGeometry, from: Bounds, to: Bounds): DecorationGeometry {
  return mapGeometry(
    g,
    axis(from.minX_m, from.maxX_m, to.minX_m, to.maxX_m),
    axis(from.minY_m, from.maxY_m, to.minY_m, to.maxY_m),
  );
}

/**
 * E6.2 — une géométrie déplacée d'un pas, quantifiée au millimètre (E4.2) :
 * dix appuis de 0,01 m font exactement 0,1 m, sans dérive de virgule flottante.
 */
export function nudgeGeometry(g: DecorationGeometry, dx_m: number, dy_m: number): DecorationGeometry {
  return mapGeometry(g, { from0: 0, to0: dx_m, k: 1 }, { from0: 0, to0: dy_m, k: 1 });
}

function mapGeometry(g: DecorationGeometry, ax: Axis, ay: Axis): DecorationGeometry {
  switch (g.type) {
    case 'polygon':
    case 'polyline':
      return { type: g.type, points: g.points.map(p => mapPoint(p, ax, ay)) };
    case 'rectangle': {
      const a = mapPoint(g.origin, ax, ay);
      const b = mapPoint({ x_m: g.origin.x_m + g.width_m, y_m: g.origin.y_m + g.height_m }, ax, ay);
      return {
        type: 'rectangle', origin: a,
        width_m: quantizePosition(b.x_m - a.x_m), height_m: quantizePosition(b.y_m - a.y_m),
      };
    }
    case 'ellipse':
      return {
        type: 'ellipse', center: mapPoint(g.center, ax, ay),
        rx_m: quantizePosition(g.rx_m * ax.k), ry_m: quantizePosition(g.ry_m * ay.k),
      };
    case 'symbol_ref':
      return { ...g, position: mapPoint(g.position, ax, ay) };
  }
}

/**
 * Le rectangle des formes d'habillage désignées ; `null` si une seule n'en
 * est pas une, ou porte une rotation propre : l'étirer selon les axes du
 * site la cisaillerait au lieu de l'agrandir.
 */
export function habillageBounds(doc: EditorDocument, ids: readonly string[]): Bounds | null {
  if (ids.length === 0) return null;
  const all: (Bounds | null)[] = [];
  for (const id of ids) {
    const shape = findShape(doc, id);
    if (shape === null || shape.rotation_deg !== 0) return null;
    all.push(geometryBounds(shape.geometry));
  }
  return unionBounds(all);
}

/** La commande qui porte chaque forme désignée par la même transformation. */
function mapShapesCommand(
  doc: EditorDocument,
  ids: readonly string[],
  type: string,
  map: (g: DecorationGeometry) => DecorationGeometry,
  timestamp: string,
  groupKey?: string,
): Command<DocumentPatch> | null {
  const slots: ShapeSlot[] = [];
  for (const id of ids) {
    const shape = findShape(doc, id);
    if (shape === null) continue;
    slots.push({ id, shape: { ...shape, geometry: map(shape.geometry) } });
  }
  if (slots.length === 0) return null;
  const before = capturePatch(doc, slots.map(s => s.id));
  const after: DocumentPatch = { slots, order: documentOrder(doc), layers: doc.layers };
  return createCommand<DocumentPatch>(type, doc.siteId, before, after, timestamp, groupKey);
}

/**
 * La commande qui redimensionne les formes désignées. Un geste continu
 * partage sa `groupKey` et ne fait qu'une entrée d'annulation (E5.2).
 */
export function resizeShapesCommand(
  doc: EditorDocument,
  ids: readonly string[],
  from: Bounds,
  to: Bounds,
  timestamp: string,
  groupKey?: string,
): Command<DocumentPatch> | null {
  return mapShapesCommand(doc, ids, CMD_SHAPE_RESIZE, g => resizeGeometry(g, from, to), timestamp, groupKey);
}

/**
 * E6.2 — la commande qui déplace l'habillage sélectionné d'un pas. Une forme
 * tournée se déplace aussi : une translation ne la cisaille pas. Les
 * identifiants qui ne sont pas de l'habillage sont ignorés.
 */
export function nudgeShapesCommand(
  doc: EditorDocument,
  ids: readonly string[],
  dx_m: number,
  dy_m: number,
  timestamp: string,
): Command<DocumentPatch> | null {
  if (dx_m === 0 && dy_m === 0) return null;
  return mapShapesCommand(doc, ids, CMD_SHAPE_MOVE, g => nudgeGeometry(g, dx_m, dy_m), timestamp);
}

/**
 * Le rectangle de toute la sélection, habillage et empreintes métier
 * confondus : c'est ce que le cadre de sélection enclôt. Un identifiant qui
 * n'est ni l'un ni l'autre (nœud, arête) n'y entre pas.
 */
export function selectionBounds(
  doc: EditorDocument,
  footprints: readonly { readonly id: string; readonly geometry: { readonly vertices: readonly Point[] } }[],
  ids: readonly string[],
): Bounds | null {
  return unionBounds(ids.map(id => {
    const shape = findShape(doc, id);
    if (shape !== null) return geometryBounds(shape.geometry);
    const footprint = footprints.find(f => f.id === id);
    return footprint === undefined ? null : boundsOfPoints(footprint.geometry.vertices);
  }));
}
