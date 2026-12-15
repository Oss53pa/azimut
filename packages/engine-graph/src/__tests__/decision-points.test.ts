import { describe, it, expect } from 'vitest';
import { deriveDecisionPoints } from '../decision-points.js';
import {
  refMinimal,
  refBroken,
  refAdversarial,
  refMultilevel,
} from '@azimut/testkit';
import type { SiteData, TravelProfile } from '@azimut/core-model';

function getProfile(
  profiles: readonly TravelProfile[],
  idx: number,
): TravelProfile {
  const p = profiles[idx];
  if (!p) throw new Error(`No profile at index ${idx}`);
  return p;
}

const stdProfile = getProfile(refMinimal.travel_profiles, 0);

describe('deriveDecisionPoints', () => {
  it('identifies junction in refMinimal as decision point', () => {
    const result = deriveDecisionPoints(
      refMinimal,
      stdProfile,
      refMinimal.destinations,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      const ids = result.value.map((dp) => dp.node_id);
      expect(ids).toContain('n-junction');
      const junction = result.value.find(
        (dp) => dp.node_id === 'n-junction',
      );
      // Cinq arêtes ; arrivé par l'une, quatre issues : le demi-tour n'est
      // pas un choix (T-1.11, décision d'Oss53pa du 15 décembre 2026).
      expect(junction?.branch_count).toBe(4);
    }
  });

  it('entrance with single edge is NOT a decision point', () => {
    const result = deriveDecisionPoints(
      refMinimal,
      stdProfile,
      refMinimal.destinations,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      const ids = result.value.map((dp) => dp.node_id);
      expect(ids).not.toContain('n-entrance');
    }
  });

  it('destination_access with single edge is NOT a decision point', () => {
    const result = deriveDecisionPoints(
      refMinimal,
      stdProfile,
      refMinimal.destinations,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      const ids = result.value.map((dp) => dp.node_id);
      expect(ids).not.toContain('n-dest-a');
    }
  });

  it('node B in refAdversarial is a decision point (3 branches)', () => {
    const advProfile = getProfile(refAdversarial.travel_profiles, 0);
    const result = deriveDecisionPoints(
      refAdversarial,
      advProfile,
      refAdversarial.destinations,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      const b = result.value.find((dp) => dp.node_id === 'n-adv-b');
      expect(b).toBeDefined();
      // Trois arêtes, deux issues une fois arrivé : le demi-tour ne compte pas.
      expect(b?.branch_count).toBe(2);
    }
  });

  it('destination node is excluded from decision points', () => {
    const advProfile = getProfile(refAdversarial.travel_profiles, 0);
    const result = deriveDecisionPoints(
      refAdversarial,
      advProfile,
      refAdversarial.destinations,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      const ids = result.value.map((dp) => dp.node_id);
      expect(ids).not.toContain('n-adv-c');
    }
  });

  it('orphan node is not a decision point', () => {
    const brkProfile = getProfile(refBroken.travel_profiles, 0);
    const result = deriveDecisionPoints(
      refBroken,
      brkProfile,
      refBroken.destinations,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      const ids = result.value.map((dp) => dp.node_id);
      expect(ids).not.toContain('n-brk-orphan');
    }
  });

  it('deterministic: identical results on two calls (INV-4)', () => {
    const r1 = deriveDecisionPoints(
      refMinimal,
      stdProfile,
      refMinimal.destinations,
    );
    const r2 = deriveDecisionPoints(
      refMinimal,
      stdProfile,
      refMinimal.destinations,
    );
    expect(r1).toStrictEqual(r2);
  });

  it('accessible profile reduces branch count', () => {
    const mixedSite: SiteData = {
      ...refMinimal,
      graph: {
        ...refMinimal.graph,
        edges: refMinimal.graph.edges.map((e) =>
          e.id === 'e-02' ? { ...e, accessible: false } : e,
        ),
      },
    };
    const accProfile: TravelProfile = {
      ...stdProfile,
      id: 'tp-accessible',
      key: 'accessible',
      require_accessible: true,
    };
    const result = deriveDecisionPoints(
      mixedSite,
      accProfile,
      refMinimal.destinations,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      const junction = result.value.find(
        (dp) => dp.node_id === 'n-junction',
      );
      // Quatre arêtes praticables, trois issues une fois arrivé.
      expect(junction?.branch_count).toBe(3);
    }
  });

  it('handles empty graph', () => {
    const empty: SiteData = {
      ...refMinimal,
      graph: { nodes: [], edges: [], vertical_links: [], building_links: [] },
      destinations: [],
      destination_names: [],
    };
    const result = deriveDecisionPoints(empty, stdProfile, []);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toHaveLength(0);
    }
  });

  it('self-loop edge does not inflate degree', () => {
    const selfLoopSite: SiteData = {
      ...refMinimal,
      graph: {
        ...refMinimal.graph,
        edges: [
          ...refMinimal.graph.edges,
          {
            id: 'e-self',
            org_id: 'org-ref',
            from_node_id: 'n-entrance',
            to_node_id: 'n-entrance',
            length_m: 0,
            width_m: 1,
            slope_pct: 0,
            accessible: true,
            direction: 'both' as const,
            evacuation_route: false,
          },
        ],
      },
    };
    const result = deriveDecisionPoints(
      selfLoopSite,
      stdProfile,
      refMinimal.destinations,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      const ids = result.value.map((dp) => dp.node_id);
      // Entrance still has only 1 real edge → not a decision point
      expect(ids).not.toContain('n-entrance');
    }
  });

  it('forward-only edge increments only from-node degree', () => {
    const fwdSite: SiteData = {
      ...refMinimal,
      graph: {
        ...refMinimal.graph,
        edges: refMinimal.graph.edges.map((e) => ({
          ...e,
          direction: 'forward' as const,
        })),
      },
    };
    const result = deriveDecisionPoints(
      fwdSite,
      stdProfile,
      refMinimal.destinations,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // With forward-only edges, to-nodes don't see traversals from them
    // n-junction: still has 3 forward out-edges → degree 3 → DP
    const dp = result.value.find((p) => p.node_id === 'n-junction');
    expect(dp).toBeDefined();
  });

  it('T-1.11 : un nœud de couloir traversé (deux arêtes) n’est pas un point de décision', () => {
    // Une chaîne 1-2-3 : arrivé en 2 par l'une, il ne reste qu'une issue.
    // « Un nœud à une seule issue n'est jamais un point de décision. »
    const ySite: SiteData = {
      ...refMinimal,
      destinations: [],
      graph: {
        nodes: [
          { id: 'n-1', org_id: 'org-test-001', level_id: 'lvl-gf', kind: 'junction' as const, position: { x_m: 0, y_m: 0 }, label: '1' },
          { id: 'n-2', org_id: 'org-test-001', level_id: 'lvl-gf', kind: 'junction' as const, position: { x_m: 1, y_m: 0 }, label: '2' },
          { id: 'n-3', org_id: 'org-test-001', level_id: 'lvl-gf', kind: 'junction' as const, position: { x_m: 2, y_m: 0 }, label: '3' },
        ],
        edges: [
          { id: 'e-12', org_id: 'org-test-001', from_node_id: 'n-1', to_node_id: 'n-2', direction: 'both' as const, accessible: true, evacuation_route: false, length_m: 1, width_m: 1.5, slope_pct: 0 },
          { id: 'e-23', org_id: 'org-test-001', from_node_id: 'n-2', to_node_id: 'n-3', direction: 'both' as const, accessible: true, evacuation_route: false, length_m: 1, width_m: 1.5, slope_pct: 0 },
        ],
        vertical_links: [],
        building_links: [],
      },
    };
    const result = deriveDecisionPoints(ySite, stdProfile, []);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.map(p => p.node_id)).toEqual([]);
  });

  it('T-1.11 : une entrée à deux issues est un point de décision, on y part sans être arrivé', () => {
    const node = (id: string, kind: 'entrance' | 'junction') =>
      ({ id, org_id: 'org-test-001', level_id: 'lvl-gf', kind, position: { x_m: 0, y_m: 0 }, label: id });
    const edge = (id: string, from: string, to: string) =>
      ({ id, org_id: 'org-test-001', from_node_id: from, to_node_id: to, direction: 'both' as const, accessible: true, evacuation_route: false, length_m: 1, width_m: 1.5, slope_pct: 0 });
    const site: SiteData = {
      ...refMinimal,
      destinations: [],
      graph: {
        nodes: [node('n-e', 'entrance'), node('n-a', 'junction'), node('n-b', 'junction')],
        edges: [edge('e-ea', 'n-e', 'n-a'), edge('e-eb', 'n-e', 'n-b')],
        vertical_links: [],
        building_links: [],
      },
    };
    const result = deriveDecisionPoints(site, stdProfile, []);
    expect(result.ok && result.value).toEqual([{ node_id: 'n-e', branch_count: 2 }]);
  });

  it('T-1.11 : une arête à sens unique compte ses issues dans le sens de la marche', () => {
    const node = (id: string) =>
      ({ id, org_id: 'org-test-001', level_id: 'lvl-gf', kind: 'junction' as const, position: { x_m: 0, y_m: 0 }, label: id });
    const edge = (id: string, from: string, to: string, direction: 'both' | 'forward') =>
      ({ id, org_id: 'org-test-001', from_node_id: from, to_node_id: to, direction, accessible: true, evacuation_route: false, length_m: 1, width_m: 1.5, slope_pct: 0 });
    // Un carrefour en T dont une branche est à sens unique vers le carrefour :
    // arrivé par elle, deux issues ; arrivé par une autre, une seule.
    const site: SiteData = {
      ...refMinimal,
      destinations: [],
      graph: {
        nodes: [node('n-c'), node('n-1'), node('n-2'), node('n-3')],
        edges: [edge('e-1', 'n-1', 'n-c', 'forward'), edge('e-2', 'n-c', 'n-2', 'both'), edge('e-3', 'n-c', 'n-3', 'both')],
        vertical_links: [],
        building_links: [],
      },
    };
    const result = deriveDecisionPoints(site, stdProfile, []);
    expect(result.ok && result.value.find(p => p.node_id === 'n-c')).toEqual({ node_id: 'n-c', branch_count: 2 });
  });

  it('dead-end junction (degree 1) is not a decision point', () => {
    const brkProfile = getProfile(refBroken.travel_profiles, 0);
    const result = deriveDecisionPoints(refBroken, brkProfile, refBroken.destinations);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const ids = result.value.map((dp) => dp.node_id);
    expect(ids).not.toContain('n-brk-deadend');
  });

  it('backward-only edge increments only to-node degree', () => {
    const bwdSite: SiteData = {
      ...refMinimal,
      graph: {
        ...refMinimal.graph,
        edges: refMinimal.graph.edges.map((e) => ({
          ...e,
          direction: 'backward' as const,
        })),
      },
    };
    const result = deriveDecisionPoints(bwdSite, stdProfile, refMinimal.destinations);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // With backward-only, from_node cannot traverse → degree comes from to-side only
    const dp = result.value.find((p) => p.node_id === 'n-junction');
    // n-junction is from_node on most edges → cannot traverse backward → low degree
    expect(dp).toBeUndefined();
  });

  it('fully inaccessible graph yields zero decision points', () => {
    const inaccessibleSite: SiteData = {
      ...refMinimal,
      graph: {
        ...refMinimal.graph,
        edges: refMinimal.graph.edges.map((e) => ({
          ...e,
          accessible: false,
        })),
      },
    };
    const accProfile: TravelProfile = {
      ...stdProfile,
      id: 'tp-acc',
      key: 'accessible',
      require_accessible: true,
    };
    const result = deriveDecisionPoints(
      inaccessibleSite,
      accProfile,
      refMinimal.destinations,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toHaveLength(0);
    }
  });

  it('handles edges referencing orphan node ids (fallback ?? 0)', () => {
    // Edge endpoints not in nodes array — outDegree.get returns undefined
    const site: SiteData = {
      ...refMinimal,
      graph: {
        ...refMinimal.graph,
        edges: [
          ...refMinimal.graph.edges,
          {
            id: 'e-orphan',
            org_id: 'org-test-001',
            from_node_id: 'n-orphan-a',
            to_node_id: 'n-orphan-b',
            width_m: 2,
            slope_pct: 0,
            accessible: true,
            direction: 'both' as const,
            evacuation_route: false,
            length_m: 5,
          },
        ],
      },
    };
    // Should not crash — orphan edges increment via ?? 0 but orphan nodes
    // are not in the nodes array so they never appear in sorted results.
    const result = deriveDecisionPoints(site, stdProfile, refMinimal.destinations);
    expect(result.ok).toBe(true);
  });

  it('returns decision points sorted by node id', () => {
    const mlProfile = getProfile(refMultilevel.travel_profiles, 0);
    const result = deriveDecisionPoints(refMultilevel, mlProfile, refMultilevel.destinations);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const ids = result.value.map((dp) => dp.node_id);
    expect(ids.length).toBeGreaterThan(1);
    const sorted = [...ids].sort();
    expect(ids).toEqual(sorted);
  });

  it('excluded_edge_kinds reduces traversable edges and branch count', () => {
    const evacProfile = refMultilevel.travel_profiles.find((p) => p.key === 'evacuation');
    if (!evacProfile) return;
    expect(evacProfile.excluded_edge_kinds).toContain('elevator');
    const stdMl = refMultilevel.travel_profiles[0];
    if (!stdMl) return;
    const stdResult = deriveDecisionPoints(refMultilevel, stdMl, refMultilevel.destinations);
    const evacResult = deriveDecisionPoints(refMultilevel, evacProfile, refMultilevel.destinations);
    expect(stdResult.ok).toBe(true);
    expect(evacResult.ok).toBe(true);
    if (!stdResult.ok || !evacResult.ok) return;
    // With elevator excluded, hall node should have fewer branches
    const hallStd = stdResult.value.find((dp) => dp.node_id === 'n-ml-hall');
    const hallEvac = evacResult.value.find((dp) => dp.node_id === 'n-ml-hall');
    if (hallStd && hallEvac) {
      expect(hallStd.branch_count).toBeGreaterThanOrEqual(hallEvac.branch_count);
    }
  });
});
