import { type JSX } from 'react';
import { FieldShell } from './Field.js';
import { Icon } from '../Icon.js';
import { SPACE, TEXT, choiceStyle, controlStyle } from './tokens.js';
import { f6, type F6StateProps } from './states.js';
import type { Option } from './Inputs.js';

/**
 * F6, famille « Saisie » — groupe de choix exclusif, sélecteur de rôle de
 * charte, champ de recherche.
 *
 * Les deux premiers sont des boutons radio natifs : au clavier par
 * construction (flèches, espace), annoncés comme un groupe. Le libellé de
 * chaque choix porte les états de F6.1, la case native ne prenant pas de teinte.
 */
export type RadioGroupProps = F6StateProps & {
  readonly label: string;
  readonly options: readonly Option[];
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly hint?: string | undefined;
};

export function RadioGroup({
  label, options, value, onChange, hint, disabled = false, error, loading = false,
}: RadioGroupProps): JSX.Element {
  return (
    <FieldShell label={label} error={error} hint={hint}>
      {({ inputId, describedBy }) => (
        <div
          role="radiogroup"
          aria-label={label}
          aria-describedby={describedBy}
          aria-invalid={error !== undefined ? true : undefined}
          aria-busy={loading ? true : undefined}
          style={{ display: 'flex', flexWrap: 'wrap', gap: SPACE.sm }}
        >
          {options.map(o => (
            <label
              key={o.value}
              {...f6('radio-group', loading)}
              aria-disabled={disabled ? true : undefined}
              style={choiceStyle(error !== undefined, disabled, loading)}
            >
              <input
                type="radio"
                name={inputId}
                value={o.value}
                checked={o.value === value}
                disabled={disabled || loading}
                onChange={() => { onChange(o.value); }}
              />
              {o.label}
            </label>
          ))}
        </div>
      )}
    </FieldShell>
  );
}

/**
 * Un rôle de la charte, tel que la charte le donne.
 *
 * F2.5 : « Les couleurs de contenu, celles des chartes clients et du registre
 * de sécurité, ne passent jamais par les jetons. Elles viennent des données
 * et ne sont ni converties, ni approchées. » `swatch` est donc la valeur
 * d'affichage que la charte porte, reproduite telle quelle.
 */
export type CharterRole = {
  readonly key: string;
  readonly label: string;
  readonly swatch: string;
  /** La référence d'origine (nuancier, code fabricant), quand la charte la donne. */
  readonly reference?: string | undefined;
};

export type CharterRoleSelectProps = F6StateProps & {
  readonly label: string;
  readonly roles: readonly CharterRole[];
  readonly value: string;
  readonly onChange: (key: string) => void;
  readonly hint?: string | undefined;
};

/**
 * E1.4 : « Choisir une couleur » se fait par « rôles de charte », jamais par
 * une couleur directe (E10). Le sélecteur ne propose donc que des rôles, et
 * chacun se lit par son nom : l'échantillon ne fait que le montrer (M7.7, partie M).
 */
export function CharterRoleSelect({
  label, roles, value, onChange, hint, disabled = false, error, loading = false,
}: CharterRoleSelectProps): JSX.Element {
  return (
    <FieldShell label={label} error={error} hint={hint}>
      {({ inputId, describedBy }) => (
        <div
          role="radiogroup"
          aria-label={label}
          aria-describedby={describedBy}
          aria-invalid={error !== undefined ? true : undefined}
          aria-busy={loading ? true : undefined}
          style={{ display: 'flex', flexDirection: 'column', gap: SPACE.xs }}
        >
          {roles.map(role => (
            <label
              key={role.key}
              {...f6('charter-role-select', loading)}
              aria-disabled={disabled ? true : undefined}
              style={{ ...choiceStyle(error !== undefined, disabled, loading), gap: SPACE.sm }}
            >
              <input
                type="radio"
                name={inputId}
                value={role.key}
                checked={role.key === value}
                disabled={disabled || loading}
                onChange={() => { onChange(role.key); }}
              />
              <span
                aria-hidden="true"
                style={{
                  width: SPACE.md, height: SPACE.md, borderRadius: 0, flexShrink: 0,
                  border: '1px solid var(--border-strong)', background: role.swatch,
                }}
              />
              <span>{role.label}</span>
              {role.reference !== undefined && (
                <span style={{ fontSize: TEXT.micro, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                  {role.reference}
                </span>
              )}
            </label>
          ))}
        </div>
      )}
    </FieldShell>
  );
}

export type SearchFieldProps = F6StateProps & {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  /** Le texte d'invite, déjà traduit. */
  readonly placeholder?: string | undefined;
  readonly hint?: string | undefined;
};

/**
 * Le champ de recherche : un champ texte de type `search`, précédé de l'icône
 * de recherche (F9), que le libellé du champ décrit déjà.
 */
export function SearchField({
  label, value, onChange, placeholder, hint, disabled = false, error, loading = false,
}: SearchFieldProps): JSX.Element {
  return (
    <FieldShell label={label} error={error} hint={hint}>
      {({ inputId, describedBy }) => (
        <span style={{ position: 'relative', display: 'flex', alignItems: 'center', color: 'var(--text-muted)' }}>
          <span style={{ position: 'absolute', left: SPACE.sm, display: 'flex' }}>
            <Icon name="search" label={label} />
          </span>
          <input
            {...f6('search-field', loading)}
            id={inputId}
            type="search"
            value={value}
            placeholder={placeholder}
            disabled={disabled}
            readOnly={loading}
            aria-invalid={error !== undefined}
            aria-describedby={describedBy}
            onChange={e => { onChange(e.target.value); }}
            style={{ ...controlStyle(error !== undefined, disabled, loading), width: '100%', paddingLeft: SPACE.xl + SPACE.xs }}
          />
        </span>
      )}
    </FieldShell>
  );
}
