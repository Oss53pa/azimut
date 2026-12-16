import type { Finding, Outcome, PlanContext, SiteData } from '@azimut/core-model';
import { checkContrast, type LoadedRulesPack } from '@azimut/rules';
import { renderFloorPlan, type FloorPlanOptions } from './render-floor-plan.js';

/**
 * T-2.8 — la vue en plan simplifié (A7.3 `renderSimplifiedPlan`, A11.3).
 *
 * C'est le plan du niveau, moins ce qui sert à le construire : ni nœuds, ni
 * arêtes, une étiquette par destination au plus. Les empreintes, les places,
 * les surfaces non numérisées et la marque d'une place accessible restent :
 * ce sont elles que l'usager lit.
 *
 * Le contraste est vérifié au calcul, avant tout dessin, par le paquet de
 * règles (INV-5) : le texte sur le fond, et le texte sur une empreinte, où
 * s'écrivent les étiquettes. Un contraste insuffisant refuse le rendu.
 *
 * La densité réduite se mesure par un critère explicite, décidé par Oss53pa le
 * 16 décembre 2026 : le plan simplifié d'un niveau dessine strictement moins
 * d'éléments que son plan technique dès que celui-ci porte un nœud ou une
 * arête, et pas plus d'étiquettes que le niveau n'a de destinations. La
 * mesure est `measurePlanDensity`, un comptage du SVG.
 *
 * A7.3 range cette fonction dans `engine-iso`. Elle est ici parce que le plan
 * qu'elle simplifie est ici, et qu'un moteur ne dépend pas d'un autre.
 */
export type SimplifiedPlanOptions =
  Omit<FloorPlanOptions, 'show_edges' | 'show_destinations' | 'show_nodes'> & {
    /** La portée des règles de contraste, comme pour une face. */
    readonly supportRegistry: string;
    readonly context?: string;
  };

export function renderSimplifiedPlan(
  site: SiteData,
  levelId: string,
  options: SimplifiedPlanOptions,
  pack: LoadedRulesPack,
  planContext: PlanContext = {},
): Outcome<string> {
  const scope = options.context !== undefined
    ? { supportRegistry: options.supportRegistry, context: options.context }
    : { supportRegistry: options.supportRegistry };
  const findings: Finding[] = [];
  const pairs = [
    { background: options.theme.background, surface: 'background' },
    { background: options.theme.footprint_fill, surface: 'footprint' },
  ];
  for (const pair of pairs) {
    const checked = checkContrast(pack, {
      ...scope,
      code: 'CONTRAST.MIN_TEXT_ON_BACKGROUND',
      foreground_hex: options.theme.text_primary,
      background_hex: pair.background,
      entity_id: levelId,
    });
    if (!checked.ok) {
      for (const f of checked.findings) {
        findings.push({
          ...f,
          entity: { kind: 'level', id: levelId },
          params: { ...f.params, surface: pair.surface },
        });
      }
    }
  }
  if (findings.length > 0) return { ok: false, findings };

  return renderFloorPlan(site, levelId, {
    width_px: options.width_px,
    height_px: options.height_px,
    theme: options.theme,
    font_family: options.font_family,
    padding_px: options.padding_px,
    show_edges: false,
    show_nodes: false,
    show_destinations: true,
  }, planContext);
}

export type PlanDensity = {
  /** Éléments dessinés : polygones, traits, cercles, chemins, rectangles. */
  readonly elements: number;
  /** Étiquettes : éléments `<text>`. */
  readonly labels: number;
};

/** T-2.8 — la densité d'un plan rendu, comptée dans son SVG. */
export function measurePlanDensity(svg: string): PlanDensity {
  const count = (pattern: RegExp): number => svg.match(pattern)?.length ?? 0;
  return {
    elements: count(/<(polygon|polyline|line|circle|ellipse|path|rect)\b/g),
    labels: count(/<text\b/g),
  };
}
