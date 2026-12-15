import { type JSX, useState } from 'react';
import type { Support } from '@azimut/core-model';
import { useI18n } from '../../i18n/useI18n.js';
import { Button, NumericField, SelectField } from '../../components/ui/index.js';
import { SPACE, TEXT } from '../../components/ui/tokens.js';
import type { CommandWrite } from '../../state/use-command-write.js';
import { currentDimensions, dimensionsCommand } from '../../state/dimensions-override.js';
import type { DimensionsDraft } from '../../state/dimensions-override.js';

/**
 * T-2.4 et E11 — « déclarer une dérogation de format ». Le mode calculé laisse
 * le compilateur dimensionner ; le mode saisi fixe la largeur et la hauteur et
 * bascule `dimensions_source`. Monté avec une clé par support : changer de
 * support repart de ses valeurs en base. La règle est dans
 * `state/dimensions-override.ts`.
 */
export function DimensionsForm({ support, write }: {
  readonly support: Support;
  readonly write: CommandWrite;
}): JSX.Element {
  const { t } = useI18n();
  const [draft, setDraft] = useState<DimensionsDraft>(() => currentDimensions(support));
  const inactive = write.readonly || write.busy;
  const overridden = draft.mode === 'overridden';

  function submit(): void {
    void write.send(dimensionsCommand(support, draft, { timestamp: new Date().toISOString() }), 'conception.dims.saved');
  }

  return (
    <section aria-label={t('conception.dims.title')} style={{ padding: '12px 16px', display: 'grid', gap: SPACE.md }}>
      <SelectField
        label={t('conception.dims.mode')}
        value={draft.mode}
        options={[
          { value: 'computed', label: t('conception.dims.mode.computed') },
          { value: 'overridden', label: t('conception.dims.mode.overridden') },
        ]}
        onChange={value => { setDraft(d => ({ ...d, mode: value === 'overridden' ? 'overridden' : 'computed' })); }}
        disabled={inactive}
      />
      <div style={{ display: 'flex', gap: SPACE.md, flexWrap: 'wrap' }}>
        <NumericField label={t('conception.dims.width')} unit={t('conception.unit.millimetre')} step={1} min={1} value={draft.width_mm}
          disabled={inactive || !overridden} onChange={value => { setDraft(d => ({ ...d, width_mm: value })); }} />
        <NumericField label={t('conception.dims.height')} unit={t('conception.unit.millimetre')} step={1} min={1} value={draft.height_mm}
          disabled={inactive || !overridden} onChange={value => { setDraft(d => ({ ...d, height_mm: value })); }} />
      </div>
      <p style={{ margin: 0, fontSize: TEXT.small, color: 'var(--text-muted)' }}>{t('conception.dims.hint')}</p>
      <div>
        <Button rank="primary" onClick={submit} disabled={inactive}>{t('conception.dims.save')}</Button>
      </div>
    </section>
  );
}
