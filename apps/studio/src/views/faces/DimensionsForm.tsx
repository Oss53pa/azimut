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
    void write.send(dimensionsCommand(support, draft, { timestamp: new Date().toISOString() }), 'dims.saved');
  }

  return (
    <section aria-label={t('dims.title')} style={{ padding: '12px 16px', display: 'grid', gap: SPACE.md }}>
      <SelectField
        label={t('dims.mode')}
        value={draft.mode}
        options={[
          { value: 'computed', label: t('dims.mode.computed') },
          { value: 'overridden', label: t('dims.mode.overridden') },
        ]}
        onChange={value => { setDraft(d => ({ ...d, mode: value === 'overridden' ? 'overridden' : 'computed' })); }}
        disabled={inactive}
      />
      <div style={{ display: 'flex', gap: SPACE.md, flexWrap: 'wrap' }}>
        <NumericField label={t('dims.width')} unit={t('unit.millimetre')} step={1} min={1} value={draft.width_mm}
          disabled={inactive || !overridden} onChange={value => { setDraft(d => ({ ...d, width_mm: value })); }} />
        <NumericField label={t('dims.height')} unit={t('unit.millimetre')} step={1} min={1} value={draft.height_mm}
          disabled={inactive || !overridden} onChange={value => { setDraft(d => ({ ...d, height_mm: value })); }} />
      </div>
      <p style={{ margin: 0, fontSize: TEXT.small, color: 'var(--text-muted)' }}>{t('dims.hint')}</p>
      <div>
        <Button rank="primary" onClick={submit} disabled={inactive}>{t('dims.save')}</Button>
      </div>
    </section>
  );
}
