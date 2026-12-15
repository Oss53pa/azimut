import type {
  SiteData,
  TravelProfile,
  Destination,
  Outcome,
} from '@azimut/core-model';
import { isEdgeTraversableFrom, buildExcludedKindsSet } from './edge-traversal.js';
import { codePointCompare } from '@azimut/core-model';

export type DecisionPoint = {
  readonly node_id: string;
  readonly branch_count: number;
};

export function deriveDecisionPoints(
  // Le graphe seul : un atelier qui ne tient que le graphe en session
  // dérive les mêmes points qu'un site complet.
  site: Pick<SiteData, 'graph'>,
  profile: TravelProfile,
  destinations: readonly Destination[],
): Outcome<readonly DecisionPoint[]> {
  const destNodeIds = new Set(destinations.map((d) => d.node_id));
  const nodeKindMap = new Map<string, string>();
  // T-1.11, décision d'Oss53pa du 15 décembre 2026 : le demi-tour n'est pas
  // un choix. Pour chaque nœud, les arêtes par lesquelles on en part et celles
  // par lesquelles on y arrive, selon le profil.
  const departures = new Map<string, string[]>();
  const arrivals = new Map<string, string[]>();
  for (const n of site.graph.nodes) {
    nodeKindMap.set(n.id, n.kind);
    departures.set(n.id, []);
    arrivals.set(n.id, []);
  }

  const excludedKinds = buildExcludedKindsSet(profile);

  for (const edge of site.graph.edges) {
    if (edge.from_node_id === edge.to_node_id) continue;
    if (isEdgeTraversableFrom(edge, edge.from_node_id, profile, nodeKindMap, excludedKinds)) {
      departures.get(edge.from_node_id)?.push(edge.id);
      arrivals.get(edge.to_node_id)?.push(edge.id);
    }
    if (isEdgeTraversableFrom(edge, edge.to_node_id, profile, nodeKindMap, excludedKinds)) {
      departures.get(edge.to_node_id)?.push(edge.id);
      arrivals.get(edge.from_node_id)?.push(edge.id);
    }
  }

  /**
   * Le nombre de choix qu'offre un nœud : arrivé par une arête, les issues
   * qui restent hors le retour par cette même arête, au mieux des arrivées.
   * Une entrée, d'où un parcours part sans être arrivé, offre toutes ses
   * issues. « Un nœud à une seule issue n'est jamais un point de décision » ;
   * un nœud de couloir traversé n'en offre qu'une.
   */
  function choicesAt(id: string): number {
    const out = departures.get(id) ?? [];
    let best = nodeKindMap.get(id) === 'entrance' ? out.length : 0;
    for (const arrival of arrivals.get(id) ?? []) {
      best = Math.max(best, out.filter(edgeId => edgeId !== arrival).length);
    }
    return best;
  }

  const points: DecisionPoint[] = [];
  const sorted = [...site.graph.nodes].sort((a, b) =>
    codePointCompare(a.id, b.id),
  );

  for (const n of sorted) {
    const choices = choicesAt(n.id);
    if (choices <= 1) continue;
    if (destNodeIds.has(n.id)) continue;
    points.push({
      node_id: n.id,
      branch_count: choices,
    });
  }

  return { ok: true, value: points, warnings: [] };
}
