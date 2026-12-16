/**
 * Les graduations des règles (F6, zone de travail) : un pas « rond » — 1, 2 ou
 * 5 fois une puissance de dix, en mètres — choisi pour que deux graduations
 * voisines restent séparées d'au moins `MIN_TICK_PX` à l'écran, quel que soit
 * le zoom. C'est une règle de lisibilité de l'interface, non une valeur
 * normative : elle ne concerne ni les panneaux ni leurs cotes.
 */

/** L'écart minimal entre deux graduations, en pixels : la place d'un libellé de cote. */
export const MIN_TICK_PX = 64;

/** Au-delà, la fenêtre ne peut pas montrer autant de graduations lisibles : rien n'est tracé. */
const MAX_TICKS = 200;

const MANTISSAS = [1, 2, 5] as const;

export type RulerStep = { readonly value_m: number; readonly decimals: number };

/**
 * Le plus petit pas rond qui vaut au moins `min_m`. L'appelant mesure `min_m`
 * — ce que couvrent `MIN_TICK_PX` à l'écran — par la transformation unique ;
 * ce module ne connaît pas l'échelle de la vue.
 */
export function rulerStep(min_m: number): RulerStep {
  const wanted = Number.isFinite(min_m) && min_m > 0 ? min_m : 1;
  let exponent = Math.floor(Math.log10(wanted));
  for (;;) {
    for (const mantissa of MANTISSAS) {
      const value = mantissa * 10 ** exponent;
      if (value >= wanted) {
        // Arrondi à l'écriture décimale du pas : 0.1 + 0.2 ne doit pas devenir 0.30000000000000004.
        const decimals = Math.max(0, -exponent);
        return { value_m: Number(value.toFixed(decimals)), decimals };
      }
    }
    exponent += 1;
  }
}

/** Les graduations comprises dans [min, max], multiples entiers du pas. */
export function rulerTicks(min_m: number, max_m: number, step_m: number): readonly number[] {
  if (!(step_m > 0) || !Number.isFinite(min_m) || !Number.isFinite(max_m) || max_m < min_m) return [];
  const first = Math.ceil(min_m / step_m);
  const last = Math.floor(max_m / step_m);
  if (last - first + 1 > MAX_TICKS) return [];
  const decimals = Math.max(0, Math.ceil(-Math.log10(step_m)));
  const out: number[] = [];
  for (let k = first; k <= last; k += 1) out.push(Number((k * step_m).toFixed(decimals)) + 0);
  return out;
}
