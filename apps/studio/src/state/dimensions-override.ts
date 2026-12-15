/**
 * T-2.4 et E11 — la dérogation de format d'un support.
 *
 * « Le passage en mode saisi manuel bascule `dimensions_source` et déclenche
 * un contrôle bloquant si le format devient non conforme. » Ce module bâtit la
 * bascule : en mode saisi, la largeur et la hauteur sont celles de
 * l'opérateur et `dimensions_source` vaut `overridden` ; revenir au calcul
 * efface les cotes et remet `computed`. Le contrôle de conformité est celui du
 * compilateur (`LAYOUT.DIMENSIONS_OVERRIDDEN_NONCONFORM`), qui seul porte le
 * paquet de règles : l'atelier ne juge pas une hauteur de caractère qu'il ne
 * connaît pas (INV-5).
 *
 * Les colonnes appartiennent au module 04 (L0, `SUPPORT_COLUMN_OWNER`). La base
 * revalide : cotes positives, et une dérogation sans cote refusée (0091).
 */
import type { EntityCommand, FormOutcome, Support } from '@azimut/core-model';
import { asFormOutcome, buildCommand, notice } from '@azimut/core-model';

export type DimensionsMode = 'computed' | 'overridden';

export type DimensionsDraft = {
  readonly mode: DimensionsMode;
  readonly width_mm: number | null;
  readonly height_mm: number | null;
};

const positiveInteger = (value: number | null): value is number =>
  value !== null && Number.isInteger(value) && value > 0;

/** Le mode et les cotes portés aujourd'hui par le support. */
export function currentDimensions(support: Support): DimensionsDraft {
  return {
    mode: support.dimensions_source === 'overridden' ? 'overridden' : 'computed',
    width_mm: support.width_mm ?? null,
    height_mm: support.height_mm ?? null,
  };
}

export function dimensionsCommand(
  support: Support,
  draft: DimensionsDraft,
  write: { readonly timestamp: string },
): FormOutcome<readonly EntityCommand[]> {
  if (draft.mode === 'overridden' && (!positiveInteger(draft.width_mm) || !positiveInteger(draft.height_mm))) {
    return { ok: false, findings: [], notices: [notice('shell.form.dimensions.required')] };
  }
  const after = draft.mode === 'overridden'
    ? { width_mm: draft.width_mm, height_mm: draft.height_mm, dimensions_source: 'overridden' }
    : { width_mm: null, height_mm: null, dimensions_source: 'computed' };
  const before = {
    width_mm: support.width_mm ?? null,
    height_mm: support.height_mm ?? null,
    dimensions_source: support.dimensions_source ?? null,
  };
  if (before.width_mm === after.width_mm && before.height_mm === after.height_mm
    && (before.dimensions_source ?? 'computed') === after.dimensions_source) {
    return { ok: false, findings: [], notices: [notice('shell.form.dimensions.unchanged', 'warning')] };
  }
  const built = buildCommand({
    operation: 'update', module: '04-signaletique', table: 'support', id: support.id, org_id: support.org_id,
    before, after, timestamp: write.timestamp, groupKey: `dimensions:${support.id}`,
  });
  return asFormOutcome(built.ok ? { ok: true, value: [built.value], warnings: [] } : built);
}
