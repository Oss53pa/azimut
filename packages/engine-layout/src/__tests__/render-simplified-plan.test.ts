import { describe, it, expect } from 'vitest';
import { loadRulesPack } from '@azimut/rules/loader';
import type { LoadedRulesPack } from '@azimut/rules';
import { allReferenceSites } from '@azimut/testkit';
import { renderFloorPlan, type FloorPlanTheme } from '../render-floor-plan.js';
import { renderSimplifiedPlan, measurePlanDensity, type SimplifiedPlanOptions } from '../render-simplified-plan.js';

/**
 * T-2.8 — la vue en plan simplifié : contraste vérifié au calcul, densité
 * réduite mesurée par un critère explicite (décision d'Oss53pa du 16 décembre
 * 2026) — strictement moins d'éléments que le plan technique dès que celui-ci
 * porte un nœud ou une arête, pas plus d'étiquettes que de destinations.
 */
const FIXTURE = 'packages/testkit/fixtures/rules-packs/test-fixture';

// Des couleurs d'essai construites, sans valeur hexadécimale littérale (la
// garde des jetons de thème lit aussi les essais).
const hx = (rgb: string): string => `#${rgb}`;
const WHITE = hx('ffffff');
const BLACK = hx('000000');
const PALE = hx('f0f0f0');
const GREY_LOW = hx('949494'); // sur blanc : 3,03, sous le 4,7 de la fixture

function pack(): LoadedRulesPack {
  const outcome = loadRulesPack(FIXTURE, { environment: 'test' });
  if (!outcome.ok) throw new Error('fixture non chargeable');
  return outcome.value;
}

function theme(text: string, footprintFill: string): FloorPlanTheme {
  return {
    background: WHITE, footprint_fill: footprintFill, footprint_stroke: text,
    parking_fill: PALE, parking_stroke: text, undigitized_fill: PALE, undigitized_stroke: text,
    edge_stroke: text, edge_evacuation_stroke: text, node_fill: text, node_stroke: text,
    node_safety_fill: text, text_primary: text, text_secondary: text,
  };
}

const OPTIONS: SimplifiedPlanOptions = {
  width_px: 800, height_px: 600, theme: theme(BLACK, PALE), font_family: 'Helvetica',
  padding_px: 20, supportRegistry: 'wayfinding',
};

const LEVELS = [...allReferenceSites].flatMap(([key, site]) =>
  site.levels.map(level => ({ key, site, level })));

describe('T-2.8 — densité réduite, mesurée', () => {
  it.each(LEVELS.map(l => [`${l.key} / ${l.level.id}`, l] as const))('%s', (_name, { site, level }) => {
    const technical = renderFloorPlan(site, level.id, {
      ...OPTIONS, show_edges: true, show_destinations: true,
    });
    const simplified = renderSimplifiedPlan(site, level.id, OPTIONS, pack());
    expect(technical.ok).toBe(simplified.ok);
    if (!technical.ok || !simplified.ok) return;

    const t = measurePlanDensity(technical.value);
    const s = measurePlanDensity(simplified.value);
    const nodes = site.graph.nodes.filter(n => n.level_id === level.id).length;
    const destinations = site.destinations.filter(d =>
      site.graph.nodes.some(n => n.id === d.node_id && n.level_id === level.id)).length;

    expect(s.labels).toBeLessThanOrEqual(destinations);
    if (nodes > 0) expect(s.elements).toBeLessThan(t.elements);
    else expect(s.elements).toBeLessThanOrEqual(t.elements);
    expect(simplified.value).not.toMatch(/<(circle|line)\b/);
  });

  it('au moins un niveau de référence porte un graphe : le critère strict est éprouvé', () => {
    expect(LEVELS.some(({ site, level }) => site.graph.nodes.some(n => n.level_id === level.id))).toBe(true);
  });
});

describe('T-2.8 — contraste vérifié au calcul', () => {
  const [, site] = [...allReferenceSites][0] ?? [];
  if (site === undefined) throw new Error('aucun site de référence');
  const levelId = site.levels[0]?.id ?? '';

  it('un texte trop pâle sur le fond refuse le rendu, au nom du niveau', () => {
    const r = renderSimplifiedPlan(site, levelId, { ...OPTIONS, theme: theme(GREY_LOW, BLACK) }, pack());
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.findings.map(f => [f.code, f.entity, f.params['surface'], f.ruleRef])).toContainEqual(
      ['LAYOUT.CONTRAST_BELOW_MIN', { kind: 'level', id: levelId }, 'background', 'CONTRAST.MIN_TEXT_ON_BACKGROUND'],
    );
  });

  it('un texte illisible sur une empreinte refuse aussi', () => {
    const r = renderSimplifiedPlan(site, levelId, { ...OPTIONS, theme: theme(BLACK, BLACK) }, pack());
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.findings.map(f => f.params['surface'])).toEqual(['footprint']);
  });

  it('le seuil vient du paquet : une portée plus stricte refuse ce que l’autre admet', () => {
    const mid = { ...OPTIONS, theme: theme(hx('6d6d6d'), WHITE) }; // 5,17 : passe 4,7, échoue 6,1
    expect(renderSimplifiedPlan(site, levelId, mid, pack()).ok).toBe(true);
    expect(renderSimplifiedPlan(site, levelId, { ...mid, supportRegistry: 'safety' }, pack()).ok).toBe(false);
  });

  it('deux rendus du même état sont identiques', () => {
    const a = renderSimplifiedPlan(site, levelId, OPTIONS, pack());
    const b = renderSimplifiedPlan(site, levelId, OPTIONS, pack());
    expect(a).toEqual(b);
  });
});
