import { type JSX, useMemo } from 'react';
import { NODE_KINDS, type NodeKind } from '@azimut/core-model';
import { useI18n } from '../../i18n/useI18n.js';
import { TextField, MultiChoice, Toggle, type Option } from '../../components/ui/index.js';

export type ProfileFieldValues = {
  readonly name: string;
  readonly excluded: readonly string[];
  readonly accessible: boolean;
  readonly hours: boolean;
};

type ProfileFieldsProps = {
  readonly values: ProfileFieldValues;
  readonly onChange: (values: ProfileFieldValues) => void;
  readonly disabled: boolean;
};

function nodeKindKey(kind: NodeKind): `conception.graph.node.kind.${NodeKind}` {
  return `conception.graph.node.kind.${kind}`;
}

/** Les champs d'un profil que la déclaration et la modification partagent : tout, sauf le code. */
export function ProfileFields({ values, onChange, disabled }: ProfileFieldsProps): JSX.Element {
  const { t } = useI18n();
  const kindOptions: readonly Option[] = useMemo(
    () => NODE_KINDS.map(kind => ({ value: kind, label: t(nodeKindKey(kind)) })),
    [t],
  );
  return (
    <>
      <TextField
        label={t('conception.profiles.form.name')}
        value={values.name}
        onChange={name => { onChange({ ...values, name }); }}
        disabled={disabled}
      />
      <Toggle
        label={t('conception.profiles.form.accessible')}
        checked={values.accessible}
        onChange={accessible => { onChange({ ...values, accessible }); }}
        disabled={disabled}
      />
      <Toggle
        label={t('conception.profiles.form.hours')}
        checked={values.hours}
        onChange={hours => { onChange({ ...values, hours }); }}
        disabled={disabled}
      />
      <MultiChoice
        label={t('conception.profiles.form.excluded')}
        hint={t('conception.profiles.form.excluded.hint')}
        options={kindOptions}
        selected={values.excluded}
        onChange={excluded => { onChange({ ...values, excluded }); }}
        disabled={disabled}
      />
    </>
  );
}
