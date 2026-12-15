/**
 * E7.2 et T-1.2c — division et fusion de cellules, sur des polygones simples
 * quelconques, et non plus sur des rectangles donnés par leurs bornes.
 *
 * E7.4 : « un résultat invalide annule l'opération au lieu de produire une
 * géométrie dégénérée ». Chaque fonction rend donc un résultat, ou `null` quand
 * l'opération ne se laisse pas faire proprement ; l'appelant le traduit en
 * `EDIT.BOOLEAN_RESULT_INVALID`. Les contrôles de saisie (polygone simple,
 * surface au-dessus de la tolérance, code) restent ceux de `acceptFootprint`,
 * que l'appelant applique à chaque pièce.
 *
 * Fonctions pures, sans bibliothèque de géométrie (A3.3). Les tolérances sont
 * celles du modèle (`tolerance.ts`), aucune n'est posée ici.
 */
import type { Point } from '@azimut/core-model';
import { POINT_COINCIDENCE_M, POLYGON_MIN_AREA_M2, quantizePoint, signedArea } from '@azimut/core-model';

type Line = { readonly a: Point; readonly b: Point };

/** Distance signée d'un point à la droite (a, b), en mètres. */
function sideOf(p: Point, line: Line): number {
  const dx = line.b.x_m - line.a.x_m;
  const dy = line.b.y_m - line.a.y_m;
  const length = Math.hypot(dx, dy);
  return (dx * (p.y_m - line.a.y_m) - dy * (p.x_m - line.a.x_m)) / length;
}

function sideClass(distance: number): -1 | 0 | 1 {
  if (Math.abs(distance) < POINT_COINCIDENCE_M) return 0;
  return distance > 0 ? 1 : -1;
}

function interpolate(p: Point, q: Point, dp: number, dq: number): Point {
  const t = dp / (dp - dq);
  return { x_m: p.x_m + t * (q.x_m - p.x_m), y_m: p.y_m + t * (q.y_m - p.y_m) };
}

/**
 * Divise un contour par une droite. La droite doit couper le contour en
 * exactement deux points, et laisser une pièce de chaque côté ; sinon `null`
 * (droite qui manque le contour, qui le frôle, ou qui le traverse plus de deux
 * fois sur une forme concave).
 */
export function splitPolygon(
  vertices: readonly Point[], cutA: Point, cutB: Point,
): readonly [readonly Point[], readonly Point[]] | null {
  if (Math.hypot(cutB.x_m - cutA.x_m, cutB.y_m - cutA.y_m) < POINT_COINCIDENCE_M) return null;
  const line = { a: cutA, b: cutB };
  // Le contour parcouru, points de coupe insérés ; chaque point retient son côté.
  const ring: { readonly p: Point; readonly side: -1 | 0 | 1 }[] = [];
  for (let i = 0; i < vertices.length; i += 1) {
    const p = vertices[i];
    const q = vertices[(i + 1) % vertices.length];
    if (p === undefined || q === undefined) return null;
    const dp = sideOf(p, line);
    const dq = sideOf(q, line);
    const sp = sideClass(dp);
    const sq = sideClass(dq);
    ring.push({ p, side: sp });
    if (sp !== 0 && sq !== 0 && sp !== sq) ring.push({ p: interpolate(p, q, dp, dq), side: 0 });
  }
  const cuts = ring.map((r, i) => (r.side === 0 ? i : -1)).filter(i => i >= 0);
  if (cuts.length !== 2) return null;
  const [first, second] = cuts as [number, number];
  const pieceA = ring.slice(first, second + 1);
  const pieceB = [...ring.slice(second), ...ring.slice(0, first + 1)];
  const sideOfPiece = (piece: readonly { readonly side: number }[]): number | null => {
    const sides = new Set(piece.filter(r => r.side !== 0).map(r => r.side));
    return sides.size === 1 ? [...sides][0] ?? null : null;
  };
  const sa = sideOfPiece(pieceA);
  const sb = sideOfPiece(pieceB);
  if (sa === null || sb === null || sa === sb) return null;
  return [pieceA.map(r => r.p), pieceB.map(r => r.p)];
}

const key = (p: Point): string => {
  const q = quantizePoint(p);
  return `${String(q.x_m)},${String(q.y_m)}`;
};

/** Le contour dans le sens trigonométrique. */
function counterClockwise(vertices: readonly Point[]): readonly Point[] {
  return signedArea(vertices) < 0 ? [...vertices].reverse() : vertices;
}

/** Les sommets de `others` posés sur une arête du contour, insérés dans l'ordre de l'arête. */
function withSplitEdges(vertices: readonly Point[], others: readonly Point[]): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < vertices.length; i += 1) {
    const p = vertices[i];
    const q = vertices[(i + 1) % vertices.length];
    if (p === undefined || q === undefined) continue;
    out.push(p);
    const length = Math.hypot(q.x_m - p.x_m, q.y_m - p.y_m);
    const inner = others
      .map(o => ({ o, t: ((o.x_m - p.x_m) * (q.x_m - p.x_m) + (o.y_m - p.y_m) * (q.y_m - p.y_m)) / (length * length) }))
      .filter(({ o, t }) => t > 0 && t < 1 && Math.abs(sideOf(o, { a: p, b: q })) < POINT_COINCIDENCE_M
        && key(o) !== key(p) && key(o) !== key(q))
      .sort((x, y) => x.t - y.t)
      .map(({ o }) => o);
    out.push(...inner);
  }
  return out;
}

/** Retire les sommets alignés avec leurs voisins : le contour garde ses seuls angles. */
function withoutCollinear(vertices: readonly Point[]): Point[] {
  return vertices.filter((p, i) => {
    const prev = vertices[(i - 1 + vertices.length) % vertices.length];
    const next = vertices[(i + 1) % vertices.length];
    if (prev === undefined || next === undefined) return true;
    return Math.abs(sideOf(p, { a: prev, b: next })) >= POINT_COINCIDENCE_M;
  });
}

/**
 * Fusionne deux contours qui partagent au moins un tronçon de bord. Le
 * résultat est un contour unique, sans trou ni pincement, d'aire égale à la
 * somme des deux ; sinon `null` (contours disjoints, qui se recouvrent, ou dont
 * l'union laisserait un trou).
 */
export function mergePolygons(a: readonly Point[], b: readonly Point[]): readonly Point[] | null {
  const ringA = withSplitEdges(counterClockwise(a), b);
  const ringB = withSplitEdges(counterClockwise(b), a);
  const edgesOf = (ring: readonly Point[]): { readonly from: Point; readonly to: Point }[] =>
    ring.map((p, i) => ({ from: p, to: ring[(i + 1) % ring.length] ?? p }));
  const edges = [...edgesOf(ringA), ...edgesOf(ringB)];
  // Un tronçon commun est parcouru dans les deux sens : il disparaît.
  const directed = new Set(edges.map(e => `${key(e.from)}>${key(e.to)}`));
  const kept = edges.filter(e => !directed.has(`${key(e.to)}>${key(e.from)}`));
  if (kept.length === edges.length) return null;

  const outgoing = new Map<string, { readonly from: Point; readonly to: Point }>();
  for (const e of kept) {
    if (outgoing.has(key(e.from))) return null;
    outgoing.set(key(e.from), e);
  }
  const start = kept[0];
  if (start === undefined) return null;
  const loop: Point[] = [];
  let current: { readonly from: Point; readonly to: Point } | undefined = start;
  while (current !== undefined && loop.length <= kept.length) {
    loop.push(current.from);
    if (key(current.to) === key(start.from)) break;
    current = outgoing.get(key(current.to));
  }
  if (loop.length !== kept.length) return null;

  const merged = withoutCollinear(loop);
  const expected = Math.abs(signedArea(a)) + Math.abs(signedArea(b));
  if (Math.abs(Math.abs(signedArea(merged)) - expected) >= POLYGON_MIN_AREA_M2) return null;
  return merged;
}
