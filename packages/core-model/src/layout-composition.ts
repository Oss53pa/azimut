/**
 * T-2.19 — la composition de page (E9.3, E9.4).
 *
 * `layout_composition` porte « la position du bloc de titre, de la légende,
 * de la rose des vents, des marges » (E9.3). E9.4 ajoute que la légende et la
 * rose « sont générées » : « seule leur position est composée ». Ce module en
 * tire les deux moitiés :
 *
 * - `layoutElementsProblem` relit `elements` comme la base le relit
 *   (`azimut.layout_elements_problem`, migration 0102) : forme fermée, champs
 *   inconnus refusés, nombres bornés. La base fait foi ; ce miroir sert aux
 *   moteurs, qui ne doivent jamais composer une forme que la base refuserait.
 * - `composePage` assemble une page : la position vient de la composition, le
 *   contenu vient des données — la légende de `deriveLegend`, l'angle de la
 *   rose de `compassRoseAngleDeg`. Rien d'autre n'entre.
 *
 * Les dimensions de la page sont une entrée. Le modèle ne porte que le nom du
 * format ; la correspondance entre ce nom et des millimètres n'est écrite
 * nulle part dans le cahier, et ce module ne l'invente pas.
 */
import type { LegendEntry } from './plan-legend.js';
import { compassRoseAngleDeg } from './plan-legend.js';

export const LAYOUT_TARGETS = ['print', 'kiosk', 'web'] as const;
export type LayoutTarget = (typeof LAYOUT_TARGETS)[number];

export const PAGE_FORMATS = [
  'A0_portrait', 'A0_landscape', 'A1_portrait', 'A1_landscape',
  'A2_portrait', 'A2_landscape', 'A3_portrait', 'A3_landscape',
  'A4_portrait', 'A4_landscape', 'kiosk_screen',
] as const;
export type PageFormat = (typeof PAGE_FORMATS)[number];

export const LAYOUT_ANCHORS = [
  'top_left', 'top_center', 'top_right',
  'middle_left', 'center', 'middle_right',
  'bottom_left', 'bottom_center', 'bottom_right',
] as const;
export type LayoutAnchor = (typeof LAYOUT_ANCHORS)[number];

/** Les bornes de saisie de 0102. Bornes de forme, non réglementaires. */
const POSITION_MAX_MM = 2000;
const MARGIN_MAX_MM = 500;

const PLACED = ['title_block', 'legend', 'compass'] as const;
const SIDES = ['top', 'right', 'bottom', 'left'] as const;

/** Un élément posé : un point de la page, et le point de l'élément qui s'y place. */
export type PlacedElement = {
  readonly x_mm: number;
  readonly y_mm: number;
  readonly anchor: LayoutAnchor;
};

export type LayoutElements = {
  readonly title_block: PlacedElement;
  readonly legend: PlacedElement;
  readonly compass: PlacedElement;
  readonly margins_mm: {
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
    readonly left: number;
  };
};

/** Le format convient-il à la cible ? Même règle que la contrainte de 0102. */
export function isFormatCompatible(target: LayoutTarget, format: PageFormat): boolean {
  if (target === 'print') return format !== 'kiosk_screen';
  if (target === 'kiosk') return format === 'kiosk_screen';
  return true;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every(k => allowed.includes(k));
}

function inRange(value: unknown, max: number): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max;
}

/** Le premier écart de `elements`, ou null : le miroir de la fonction de 0102. */
export function layoutElementsProblem(value: unknown): string | null {
  if (!isRecord(value)) return "elements n'est pas un objet";
  if (!hasOnlyKeys(value, [...PLACED, 'margins_mm'])) return 'champ inconnu dans elements';
  for (const name of PLACED) {
    const item = value[name];
    if (
      !isRecord(item)
      || !hasOnlyKeys(item, ['x_mm', 'y_mm', 'anchor'])
      || !inRange(item['x_mm'], POSITION_MAX_MM)
      || !inRange(item['y_mm'], POSITION_MAX_MM)
      || typeof item['anchor'] !== 'string'
      || !(LAYOUT_ANCHORS as readonly string[]).includes(item['anchor'])
    ) {
      return `${name} : position non conforme`;
    }
  }
  const margins = value['margins_mm'];
  if (!isRecord(margins) || !hasOnlyKeys(margins, SIDES)) return 'margins_mm non conforme';
  for (const side of SIDES) {
    if (!inRange(margins[side], MARGIN_MAX_MM)) return `margins_mm.${side} non conforme`;
  }
  return null;
}

/** Restreint une valeur lue à `LayoutElements`, ou lève avec le premier écart. */
export function readLayoutElements(value: unknown): LayoutElements {
  const problem = layoutElementsProblem(value);
  if (problem !== null) throw new Error(`layout_composition : ${problem}`);
  return value as LayoutElements;
}

export type PageSize = { readonly width_mm: number; readonly height_mm: number };

/** Une page composée : des positions venues de la composition, un contenu venu des données. */
export type ComposedPage = {
  readonly page: PageSize;
  /** La zone du plan : la page moins ses marges. */
  readonly content_box: {
    readonly x_mm: number;
    readonly y_mm: number;
    readonly width_mm: number;
    readonly height_mm: number;
  };
  readonly title_block: PlacedElement;
  readonly legend: PlacedElement & { readonly entries: readonly LegendEntry[] };
  readonly compass: PlacedElement & { readonly angle_deg: number };
};

/**
 * Assemble une page. Refuse un élément posé hors de la page et des marges qui
 * ne laissent aucune place au plan : une composition qui ne tient pas sur son
 * format est une erreur de donnée, pas une page à rendre au mieux.
 */
export function composePage(input: {
  readonly page: PageSize;
  readonly elements: unknown;
  readonly legend: readonly LegendEntry[];
  readonly mapRotationDeg: number;
}): ComposedPage {
  const elements = readLayoutElements(input.elements);
  const { width_mm, height_mm } = input.page;
  if (!(width_mm > 0) || !(height_mm > 0)) {
    throw new Error('layout_composition : dimensions de page non positives');
  }
  for (const name of PLACED) {
    const e = elements[name];
    if (e.x_mm > width_mm || e.y_mm > height_mm) {
      throw new Error(`layout_composition : ${name} hors de la page`);
    }
  }
  const m = elements.margins_mm;
  const contentWidth = width_mm - m.left - m.right;
  const contentHeight = height_mm - m.top - m.bottom;
  if (contentWidth <= 0 || contentHeight <= 0) {
    throw new Error('layout_composition : les marges ne laissent aucune place au plan');
  }
  const place = (e: PlacedElement): PlacedElement => ({ x_mm: e.x_mm, y_mm: e.y_mm, anchor: e.anchor });
  return {
    page: { width_mm, height_mm },
    content_box: { x_mm: m.left, y_mm: m.top, width_mm: contentWidth, height_mm: contentHeight },
    title_block: place(elements.title_block),
    legend: { ...place(elements.legend), entries: input.legend },
    compass: { ...place(elements.compass), angle_deg: compassRoseAngleDeg(input.mapRotationDeg) },
  };
}
