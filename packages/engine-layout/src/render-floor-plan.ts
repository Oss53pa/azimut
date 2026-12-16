import { escapeXmlAttr } from '@azimut/core-model';
import type {
  SiteData,
  GraphNode,
  Edge,
  Footprint,
  Destination,
  PlanContext,
  Point,
  Outcome,
  Finding,
} from '@azimut/core-model';
import {
  roundSvg, parkingSpacesOfLevel, accessibleSpaceMark, codePointCompare,
} from '@azimut/core-model';
import { accessibleMarkSvg } from './parking-mark.js';

/**
 * L'épaisseur de trait d'une place — S-39, « contour léger ».
 *
 * Plus fin que celui d'une empreinte de bâti, qui vaut 1. Une place est un
 * marquage au sol, elle ne doit pas concurrencer visuellement une cellule
 * commerciale sur le même plan.
 */
const PARKING_STROKE_WIDTH = 0.5;

export type FloorPlanTheme = {
  readonly background: string;
  readonly footprint_fill: string;
  readonly footprint_stroke: string;
  /** Place de stationnement, distincte d'un bâtiment. */
  readonly parking_fill: string;
  readonly parking_stroke: string;
  /** Surface non numérisée : ni vide, ni relevée place par place (S-37). */
  readonly undigitized_fill: string;
  readonly undigitized_stroke: string;
  readonly edge_stroke: string;
  readonly edge_evacuation_stroke: string;
  readonly node_fill: string;
  readonly node_stroke: string;
  readonly node_safety_fill: string;
  readonly text_primary: string;
  readonly text_secondary: string;
};

export type FloorPlanOptions = {
  readonly width_px: number;
  readonly height_px: number;
  readonly theme: FloorPlanTheme;
  readonly font_family: string;
  readonly show_destinations: boolean;
  readonly show_edges: boolean;
  /** T-2.8 : le plan simplifié ne dessine pas les nœuds. Vrai par défaut. */
  readonly show_nodes?: boolean;
  readonly padding_px: number;
};

export type FloorPlanData = {
  /** Les empreintes du niveau qui ne sont pas des places de stationnement. */
  readonly footprints: readonly Footprint[];
  /**
   * Les places d'un parking, au sens de S-35 : une empreinte de nature
   * `parking_space` déclarée par une zone de nature `parking`. Séparées des
   * autres empreintes parce qu'elles se dessinent avant elles, et autrement.
   */
  readonly parkings: readonly Footprint[];
  /**
   * Celles de ces places qu'un fait marque non numérisées — S-37. Ce ne sont
   * pas des emplacements mais des surfaces, et le plan doit les montrer comme
   * telles, faute de quoi un parking à demi relevé se lit comme un parking à
   * demi vide.
   */
  readonly undigitized: readonly Footprint[];
  /**
   * Celles de ces places que l'extension d'A5.3 dit accessibles — S-39. Elles
   * sont déjà dans l'une des deux listes ci-dessus ; celle-ci dit seulement
   * lesquelles portent la marque normalisée.
   */
  readonly accessible: readonly Footprint[];
  readonly nodes: readonly GraphNode[];
  readonly edges: readonly Edge[];
  readonly destinations: readonly Destination[];
};

/** Lot 6 de l'audit : l'échappement unique de `core-model`, apostrophe comprise. */
function esc(s: string): string {
  return escapeXmlAttr(s);
}

function computeBounds(
  outlines: readonly (readonly Point[])[],
  nodes: readonly GraphNode[],
): { min: Point; max: Point } | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let hasPoints = false;

  // Tout ce qui se dessine se cadre. Une emprise de parking déborde presque
  // toujours du bâti, et une surface non numérisée peut border la page : les
  // omettre du cadrage les ferait sortir du plan, silencieusement. La règle
  // tient parce qu'il n'y a plus qu'une liste, et non une boucle par famille
  // qu'on oublierait d'allonger.
  for (const outline of outlines) {
    for (const v of outline) {
      minX = Math.min(minX, v.x_m);
      minY = Math.min(minY, v.y_m);
      maxX = Math.max(maxX, v.x_m);
      maxY = Math.max(maxY, v.y_m);
      hasPoints = true;
    }
  }

  for (const n of nodes) {
    minX = Math.min(minX, n.position.x_m);
    minY = Math.min(minY, n.position.y_m);
    maxX = Math.max(maxX, n.position.x_m);
    maxY = Math.max(maxY, n.position.y_m);
    hasPoints = true;
  }

  if (!hasPoints) return null;
  return {
    min: { x_m: minX, y_m: minY },
    max: { x_m: maxX, y_m: maxY },
  };
}

type Transform = {
  readonly scale: number;
  readonly offsetX: number;
  readonly offsetY: number;
};

function computeTransform(
  bounds: { min: Point; max: Point },
  width: number,
  height: number,
  padding: number,
): Transform {
  const availW = width - 2 * padding;
  const availH = height - 2 * padding;
  const worldW = bounds.max.x_m - bounds.min.x_m;
  const worldH = bounds.max.y_m - bounds.min.y_m;

  const scaleX = worldW > 0 ? availW / worldW : 1;
  const scaleY = worldH > 0 ? availH / worldH : 1;
  const scale = Math.min(scaleX, scaleY);

  const usedW = worldW * scale;
  const usedH = worldH * scale;

  return {
    scale,
    offsetX: padding + (availW - usedW) / 2 - bounds.min.x_m * scale,
    offsetY: padding + (availH - usedH) / 2 - bounds.min.y_m * scale,
  };
}

function tx(p: Point, t: Transform): { x: number; y: number } {
  return {
    x: roundSvg(p.x_m * t.scale + t.offsetX),
    y: roundSvg(p.y_m * t.scale + t.offsetY),
  };
}

const SAFETY_KINDS = new Set([
  'emergency_exit',
  'security_post',
]);

function nodeRadius(kind: string): number {
  if (kind === 'entrance') return 6;
  if (kind === 'elevator' || kind === 'stair' || kind === 'escalator') return 5;
  if (SAFETY_KINDS.has(kind)) return 5;
  if (kind === 'destination_access') return 4;
  return 3;
}

function filterLevelData(
  site: SiteData,
  levelId: string,
  context: PlanContext,
): FloorPlanData {
  const levelFootprints = site.footprints.filter(
    (f) => f.level_id === levelId,
  );
  const nodes = site.graph.nodes.filter(
    (n) => n.level_id === levelId,
  );
  const nodeIdSet = new Set(nodes.map((n) => n.id));
  const edges = site.graph.edges.filter(
    (e) => nodeIdSet.has(e.from_node_id) && nodeIdSet.has(e.to_node_id),
  );
  const destinations = site.destinations.filter(
    (d) => nodeIdSet.has(d.node_id),
  );
  const view = parkingSpacesOfLevel(site, levelId, context.facts ?? []);

  const parkings: Footprint[] = [];
  const undigitized: Footprint[] = [];
  const accessible: Footprint[] = [];
  const plain: Footprint[] = [];
  for (const footprint of levelFootprints) {
    if (!view.spaces.has(footprint.id)) {
      plain.push(footprint);
      continue;
    }
    if (view.undigitized.has(footprint.id)) undigitized.push(footprint);
    else parkings.push(footprint);
    if (view.accessible.has(footprint.id)) accessible.push(footprint);
  }

  return {
    footprints: plain, parkings, undigitized, accessible,
    nodes, edges, destinations,
  };
}

export function renderFloorPlan(
  site: SiteData,
  levelId: string,
  options: FloorPlanOptions,
  /**
   * Ce que le plan lit en plus de la scène : les faits d'A5.11 et le
   * pictogramme normalisé d'une place accessible. Facultatif et vide par
   * défaut — un appelant qui ne passe rien obtient un plan où toute place est
   * une place ordinaire et sans marque, ce qui est le rendu d'un site qui ne
   * déclare ni l'un ni l'autre.
   */
  context: PlanContext = {},
): Outcome<string> {
  const level = site.levels.find((l) => l.id === levelId);
  if (!level) {
    const f: Finding = {
      code: 'LAYOUT.FLOOR_PLAN_LEVEL_NOT_FOUND',
      severity: 'blocking',
      entity: { kind: 'level', id: levelId },
      params: { level_id: levelId },
      ruleRef: null,
    };
    return { ok: false, findings: [f] };
  }

  const data = filterLevelData(site, levelId, context);
  const outlines: (readonly Point[])[] = [
    ...data.footprints.map((f) => f.geometry.vertices),
    ...data.parkings.map((p) => p.geometry.vertices),
    ...data.undigitized.map((a) => a.geometry.vertices),
  ];
  const bounds = computeBounds(outlines, data.nodes);
  const warnings: Finding[] = [];

  if (!bounds) {
    warnings.push({
      code: 'LAYOUT.FLOOR_PLAN_EMPTY_LEVEL',
      severity: 'warning',
      entity: { kind: 'level', id: levelId },
      params: { level_id: levelId },
      ruleRef: null,
    });
    const svg = [
      `<svg xmlns="http://www.w3.org/2000/svg"`,
      ` width="${options.width_px}" height="${options.height_px}"`,
      ` viewBox="0 0 ${options.width_px} ${options.height_px}">`,
      `<rect width="100%" height="100%"`,
      ` fill="${esc(options.theme.background)}" />`,
      `<text x="${options.width_px / 2}" y="${options.height_px / 2}"`,
      ` text-anchor="middle" dominant-baseline="central"`,
      ` font-family="${esc(options.font_family)}" font-size="14"`,
      ` fill="${esc(options.theme.text_secondary)}">`,
      `${esc(level.name)} — aucun élément</text>`,
      `</svg>`,
    ].join('');
    return { ok: true, value: svg, warnings };
  }

  const t = computeTransform(
    bounds,
    options.width_px,
    options.height_px,
    options.padding_px,
  );

  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg"` +
    ` width="${options.width_px}" height="${options.height_px}"` +
    ` viewBox="0 0 ${options.width_px} ${options.height_px}">`,
  );

  parts.push(
    `<rect width="100%" height="100%"` +
    ` fill="${esc(options.theme.background)}" />`,
  );

  // Les places d'abord : c'est le sol, les bâtiments s'y posent. Les dessiner
  // après recouvrirait une empreinte de bâti par une place.
  const sortedParkings = [...data.parkings].sort(
    (a, b) => codePointCompare(a.id, b.id),
  );
  for (const park of sortedParkings) {
    if (park.geometry.vertices.length < 3) continue;
    const points = park.geometry.vertices
      .map((v) => {
        const p = tx(v, t);
        return `${p.x},${p.y}`;
      })
      .join(' ');
    parts.push(
      `<polygon points="${points}"` +
      ` fill="${esc(options.theme.parking_fill)}"` +
      ` stroke="${esc(options.theme.parking_stroke)}"` +
      ` stroke-width="${PARKING_STROKE_WIDTH}" />`,
    );
  }

  // Les surfaces non numérisées juste après les places, avant le bâti : elles
  // qualifient le sol qu'elles recouvrent.
  //
  // Elles ont toujours un tracé, désormais : ce sont des empreintes, et A5.2
  // exige d'une empreinte un polygone fermé d'au moins trois sommets. La limite
  // de l'ancien modèle — une surface déclarée hors des empreintes pouvait
  // n'avoir aucune géométrie, et le plan restait muet là où le contrôle savait — tombe avec
  // lui.
  const sortedUndigitized = [...data.undigitized].sort(
    (a, b) => codePointCompare(a.id, b.id),
  );
  for (const area of sortedUndigitized) {
    const verts = area.geometry.vertices;
    if (verts.length < 3) continue;
    const points = verts
      .map((v) => {
        const p = tx(v, t);
        return `${p.x},${p.y}`;
      })
      .join(' ');
    parts.push(
      `<polygon points="${points}"` +
      ` fill="${esc(options.theme.undigitized_fill)}"` +
      ` stroke="${esc(options.theme.undigitized_stroke)}"` +
      ` stroke-width="${PARKING_STROKE_WIDTH}"` +
      ` stroke-dasharray="2 3" />`,
    );
  }

  // S-39 — la marque d'une place accessible, après les places et les surfaces,
  // avant le bâti. Elle est dessinée par-dessus la place qu'elle qualifie.
  //
  // La fonction n'est demandée que s'il y a une place à marquer : un niveau
  // sans place accessible ne réclame rien, et n'a donc rien à signaler.
  // Demandée et non désignée, la marque est omise et l'avertissement porté au
  // rendu ; demandée et ambiguë, le plan refuse — choisir entre deux
  // pictogrammes serait décider à la place de celui qui a désigné.
  if (data.accessible.length > 0) {
    const mark = accessibleSpaceMark(site);
    if (mark.finding !== null) {
      if (mark.finding.severity === 'blocking') {
        return { ok: false, findings: [mark.finding] };
      }
      warnings.push(mark.finding);
    }
    if (mark.pictogram !== null) {
      for (const space of [...data.accessible].sort(
        (a, b) => codePointCompare(a.id, b.id),
      )) {
        const projected = space.geometry.vertices.map((v) => tx(v, t));
        parts.push(accessibleMarkSvg(
          space, projected, mark.pictogram, options.theme.text_primary,
        ));
      }
    }
  }

  const sortedFootprints = [...data.footprints].sort(
    (a, b) => codePointCompare(a.id, b.id),
  );
  for (const fp of sortedFootprints) {
    const points = fp.geometry.vertices
      .map((v) => {
        const p = tx(v, t);
        return `${p.x},${p.y}`;
      })
      .join(' ');
    parts.push(
      `<polygon points="${points}"` +
      ` fill="${esc(options.theme.footprint_fill)}"` +
      ` stroke="${esc(options.theme.footprint_stroke)}"` +
      ` stroke-width="1" />`,
    );
  }

  if (options.show_edges) {
    const nodeMap = new Map(data.nodes.map((n) => [n.id, n]));
    const sortedEdges = [...data.edges].sort(
      (a, b) => codePointCompare(a.id, b.id),
    );
    for (const e of sortedEdges) {
      const from = nodeMap.get(e.from_node_id);
      const to = nodeMap.get(e.to_node_id);
      if (!from || !to) continue;
      const p1 = tx(from.position, t);
      const p2 = tx(to.position, t);
      const stroke = e.evacuation_route
        ? options.theme.edge_evacuation_stroke
        : options.theme.edge_stroke;
      const dashArray = e.evacuation_route
        ? ' stroke-dasharray="6 3"'
        : '';
      parts.push(
        `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}"` +
        ` stroke="${esc(stroke)}" stroke-width="1.5"${dashArray} />`,
      );
    }
  }

  const sortedNodes = [...data.nodes].sort(
    (a, b) => codePointCompare(a.id, b.id),
  );
  for (const n of options.show_nodes === false ? [] : sortedNodes) {
    const p = tx(n.position, t);
    const r = nodeRadius(n.kind);
    const fill = SAFETY_KINDS.has(n.kind)
      ? options.theme.node_safety_fill
      : options.theme.node_fill;
    parts.push(
      `<circle cx="${p.x}" cy="${p.y}" r="${r}"` +
      ` fill="${esc(fill)}"` +
      ` stroke="${esc(options.theme.node_stroke)}"` +
      ` stroke-width="1" />`,
    );
  }

  if (options.show_destinations) {
    const sortedDests = [...data.destinations].sort(
      (a, b) => a.display_priority - b.display_priority
        || codePointCompare(a.id, b.id),
    );
    for (const d of sortedDests) {
      const node = data.nodes.find((n) => n.id === d.node_id);
      if (!node) continue;
      const p = tx(node.position, t);
      parts.push(
        `<text x="${p.x}" y="${p.y - 8}"` +
        ` text-anchor="middle" font-size="10"` +
        ` font-family="${esc(options.font_family)}"` +
        ` fill="${esc(options.theme.text_primary)}">` +
        `${esc(d.occupant_name)}</text>`,
      );
    }
  }

  parts.push('</svg>');

  return { ok: true, value: parts.join(''), warnings };
}
