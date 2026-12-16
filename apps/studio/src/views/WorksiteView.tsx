import { type JSX, useMemo } from 'react';
import {
  EMPTY_WORKSITE_REGISTRY, type FabricationLot, type InstallSlot, type RecordedReserve,
} from '@azimut/core-model';
import { useI18n } from '../i18n/useI18n.js';
import { loadWorksite, useRegistry } from '../data/index.js';
import { Panel, DataTable, Tag, SPACE, type Column } from '../components/ui/index.js';
import { PanelGrid, Note } from '../app/templates/index.js';
import { ScreenHeader, MetricRow, type Metric } from '../app/templates/index.js';
import { FindingList } from './message-schedule/FindingList.js';
import { RegistryStatus } from './register/RegistryStatus.js';
import { openReserveFindings } from './worksite/rows.js';
import { LOT_STATE_KEYS, observationKey } from './worksite/labels.js';

type WorksiteViewProps = {
  /** Clé du site dans le dépôt, celle dont la coquille l'a chargé. */
  readonly siteKey: string;
};

/**
 * Module 07 — chantier et pose. Un support ne bascule en « posé » qu'une fois
 * ses réserves levées : c'est ce qui donne à la couche de divergence du module
 * 08 une origine connue. Lu en base (0042), ou dans le jeu de démonstration du
 * dépôt de référence.
 */
export function WorksiteView({ siteKey }: WorksiteViewProps): JSX.Element {
  const { t } = useI18n();
  const state = useRegistry(loadWorksite, EMPTY_WORKSITE_REGISTRY, siteKey);
  const { lots, slots, reserves } = state.registry;
  const openReserves = useMemo(() => openReserveFindings(reserves), [reserves]);
  const lotCodes = useMemo(() => new Map(lots.map(l => [l.id, l.code])), [lots]);

  const header = (
    <ScreenHeader eyebrow={t('realisation.worksite.eyebrow')} title={t('realisation.worksite.title')} subtitle={t('realisation.worksite.subtitle')} />
  );
  if (state.status !== 'ready') return <div>{header}<RegistryStatus state={state} /></div>;

  const count = (list: readonly { readonly support_ids: readonly string[] }[]): number =>
    list.reduce((n, item) => n + item.support_ids.length, 0);
  const totalSupports = count(lots);
  const delivered = count(lots.filter(lot => lot.state === 'delivered' || lot.state === 'installed'));
  const planned = count(slots.filter(slot => slot.planned_on !== null));
  const unplanned = count(slots.filter(slot => slot.planned_on === null));

  const metrics: readonly Metric[] = [
    { id: 'ordered', label: t('realisation.worksite.metric.ordered'), value: String(totalSupports) },
    { id: 'delivered', label: t('realisation.worksite.metric.delivered'), value: String(delivered) },
    { id: 'planned', label: t('realisation.worksite.metric.planned'), value: String(planned) },
    {
      id: 'unplanned',
      label: t('realisation.worksite.metric.unplanned'),
      value: String(unplanned),
      severity: unplanned > 0 ? 'warning' : 'valid',
    },
    {
      id: 'reserves',
      label: t('realisation.worksite.metric.reserves'),
      value: String(openReserves.length),
      severity: openReserves.length > 0 ? 'warning' : 'valid',
    },
  ];

  const lotColumns: readonly Column<FabricationLot>[] = [
    { id: 'id', header: t('realisation.worksite.col.lot'), cell: l => l.code },
    { id: 'manufacturer', header: t('realisation.worksite.col.manufacturer'), cell: l => l.manufacturer_name },
    { id: 'count', header: t('realisation.worksite.col.supports'), numeric: true, cell: l => String(l.support_ids.length) },
    {
      id: 'state',
      header: t('realisation.worksite.col.state'),
      cell: l => (
        <Tag
          label={t(LOT_STATE_KEYS[l.state])}
          severity={l.state === 'installed' ? 'valid' : l.state === 'ordered' ? undefined : 'info'}
          muted={l.state === 'ordered'}
        />
      ),
    },
  ];

  const reserveColumns: readonly Column<RecordedReserve>[] = [
    { id: 'id', header: t('realisation.worksite.col.reserve'), cell: r => r.id },
    { id: 'support', header: t('realisation.worksite.col.support'), cell: r => r.support_id },
    { id: 'lot', header: t('realisation.worksite.col.lot'), cell: r => lotCodes.get(r.lot_id) ?? r.lot_id },
    {
      id: 'observation',
      header: t('realisation.worksite.col.observation'),
      cell: r => { const key = observationKey(r.observation_key); return key === null ? r.observation_key : t(key); },
    },
    { id: 'by', header: t('realisation.worksite.col.observedby'), cell: r => r.observed_by },
    {
      id: 'lifted',
      header: t('realisation.worksite.col.lifted'),
      cell: r => (
        <Tag
          label={r.lifted_at !== null ? r.lifted_at.slice(0, 10) : t('realisation.worksite.reserve.open')}
          severity={r.lifted_at !== null ? 'valid' : 'warning'}
        />
      ),
    },
  ];

  const slotColumns: readonly Column<InstallSlot>[] = [
    { id: 'date', header: t('realisation.worksite.col.date'), cell: s => s.planned_on ?? t('realisation.worksite.slot.unplanned') },
    { id: 'zone', header: t('realisation.worksite.col.zone'), cell: s => s.zone_label },
    { id: 'count', header: t('realisation.worksite.col.supports'), numeric: true, cell: s => String(s.support_ids.length) },
    {
      id: 'shift',
      header: t('realisation.worksite.col.shift'),
      cell: s => (
        <Tag
          label={s.night_work ? t('realisation.worksite.shift.night') : t('realisation.worksite.shift.day')}
          muted={!s.night_work}
        />
      ),
    },
  ];

  return (
    <div>
      {header}
      <RegistryStatus state={state} />

      <MetricRow metrics={metrics} />

      <div style={{ marginTop: SPACE.lg }}>
        <PanelGrid min={320}>
          <Panel title={t('realisation.worksite.panel.lots')} padded={false}>
            <DataTable columns={lotColumns} rows={lots} rowKey={l => l.id} empty={t('realisation.worksite.lots.empty')} />
          </Panel>
          <Panel title={t('realisation.worksite.panel.slots')} note={t('realisation.worksite.panel.slots.note')} padded={false}>
            <DataTable columns={slotColumns} rows={slots} rowKey={s => s.id} empty={t('realisation.worksite.slots.empty')} />
          </Panel>
        </PanelGrid>
      </div>

      <div style={{ marginTop: SPACE.lg }}>
        <Panel title={t('realisation.worksite.panel.reserves')} note={t('realisation.worksite.panel.reserves.note')} padded={false}>
          <DataTable
            columns={reserveColumns}
            rows={reserves}
            rowKey={r => r.id}
            empty={t('realisation.worksite.reserves.empty')}
          />
        </Panel>
      </div>

      <div style={{ marginTop: SPACE.lg }}>
        <Panel title={t('realisation.worksite.panel.findings')} note={String(openReserves.length)}>
          <FindingList findings={openReserves} empty={t('realisation.worksite.findings.empty')} />
          <Note>{t('realisation.worksite.findings.note')}</Note>
        </Panel>
      </div>

      <Note>{t('realisation.worksite.note')}</Note>
    </div>
  );
}
