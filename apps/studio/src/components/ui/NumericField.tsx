import { type JSX } from 'react';
import { FieldShell } from './Field.js';
import { controlStyle } from './tokens.js';
import { f6 } from './states.js';

/**
 * F6, famille « Saisie » — champ numérique avec unité, et champ d'angle.
 *
 * F6.1 est sans réserve : « Un champ numérique affiche toujours son unité. Un
 * champ dimensionnel sans unité affichée est refusé en revue. » L'unité est
 * donc obligatoire dans le type, pas facultative.
 *
 * M7.2 (partie M) : « Toute valeur saisissable au pointeur l'est aussi au
 * clavier, en numérique, dans le panneau et non dans un menu secondaire. »
 * C'est ce champ qui tient cette promesse partout où un geste pose une valeur.
 */
/**
 * Ce que porte un champ numérique qui ne mesure rien.
 *
 * F6.1 dit : « Un champ numérique affiche toujours son unité. Un **champ
 * dimensionnel** sans unité affichée est refusé en revue. » Le type rendait
 * l'unité obligatoire pour tous, ce qui est plus strict que la règle : le rang
 * d'un niveau (M1bis, partie M) est un ordinal, il n'a pas de dimension et
 * aucune unité ne lui convient.
 *
 * Ce jeton le déclare en toutes lettres, là où `''` l'aurait tu. Il ne
 * s'emploie que pour un rang ou un décompte, jamais pour une grandeur.
 */
export const DIMENSIONLESS = '\u0000dimensionless';

export type NumericFieldProps = {
  readonly label: string;
  /**
   * Obligatoire (F6.1). Écrire `''` serait un contournement ; un champ sans
   * dimension porte `DIMENSIONLESS`, qui dit la même chose sans le cacher.
   */
  readonly unit: string;
  readonly value: number | null;
  readonly onChange: (value: number | null) => void;
  readonly step?: number | undefined;
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  readonly error?: string | undefined;
  readonly hint?: string | undefined;
  readonly disabled?: boolean | undefined;
  /** M7.3 (partie M) : la valeur est calculée, donc en lecture seule. */
  readonly computed?: boolean | undefined;
  readonly loading?: boolean | undefined;
  /** L'entrée de F6 que ce champ réalise : le champ d'angle est le même contrôle. */
  readonly f6Key?: 'numeric-field' | 'angle-field' | undefined;
};

export function NumericField({
  label, unit, value, onChange, step, min, max, error, hint,
  disabled = false, computed = false, loading = false, f6Key = 'numeric-field',
}: NumericFieldProps): JSX.Element {
  return (
    <FieldShell
      label={label}
      unit={unit === DIMENSIONLESS ? undefined : unit}
      error={error}
      hint={hint}
      computed={computed}
    >
      {({ inputId, describedBy }) => (
        <input
          {...f6(f6Key, loading)}
          id={inputId}
          type="number"
          inputMode="decimal"
          value={value === null ? '' : String(value)}
          step={step}
          min={min}
          max={max}
          // M7.3 (partie M) : une valeur calculée ne se saisit pas. Le champ
          // reste lisible et atteignable au clavier, mais refuse la frappe.
          readOnly={computed || loading}
          disabled={disabled}
          aria-invalid={error !== undefined}
          aria-readonly={computed}
          aria-describedby={describedBy}
          onChange={e => {
            const raw = e.target.value;
            onChange(raw === '' ? null : Number(raw));
          }}
          style={controlStyle(error !== undefined, disabled || computed, loading)}
        />
      )}
    </FieldShell>
  );
}

/**
 * F6 — champ d'angle. Un champ numérique dont l'unité est fixée et le domaine
 * celui de D1.3 : [0, 360[, convention compas.
 */
export type AngleFieldProps = Omit<NumericFieldProps, 'unit' | 'min' | 'max' | 'step' | 'f6Key'>;

export function AngleField(props: AngleFieldProps): JSX.Element {
  return <NumericField {...props} unit="°" min={0} max={359.99} step={0.01} f6Key="angle-field" />;
}
