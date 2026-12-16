import { type JSX, useMemo, useState } from 'react';
import { WORK_ORDER_STATES, type WorkOrder, type WorkOrderState } from '@azimut/core-model';
import { useI18n } from '../i18n/useI18n.js';
import { appRepository, useMaintenanceRegistryLoad } from '../data/index.js';
import { DataTable, Tag, type Column, type Severity } from '../components/ui/index.js';
import { RegisterLayout, Inspector, InspectorEmpty, type RegisterFilter } from '../app/templates/index.js';
import { jsonText } from './operations/fleet-rows.js';
import { MaintenanceBanner } from './operations/MaintenanceBanner.js';
import { formatDay } from './register/format.js';
import { formatMoney } from './budget/money.js';

const ALL = 'all';
const EMPTY = '—';
/** Longueur de la référence affichée : le début de l'identifiant, rien de calculé. */
const REF_LENGTH = 8;

const STATE_SEVERITY: Readonly<Record<WorkOrderState, Severity>> = {
  draft: 'info',
  issued: 'warning',
  in_progress: 'warning',
  done: 'valid',
  cancelled: 'blocking',
};

type OpsWorkOrdersViewProps = {
  /** Clé du site dans le dépôt, celle dont la coquille l'a chargé. */
  readonly siteKey: string;
};

/**
 * Module 08 — les ordres de travaux (A5.7), au gabarit « registre », lus en
 * base. Un ordre naît d'une décision humaine (E3) : l'écran n'en crée ni n'en
 * fait avancer aucun. Le coût est en unité mineure avec sa devise (H8).
 */
export function OpsWorkOrdersView({ siteKey }: OpsWorkOrdersViewProps): JSX.Element {
  const { t, lang } = useI18n();
  const repository = useMemo(() => appRepository(), []);
  const state = useMaintenanceRegistryLoad(repository, siteKey);
  const [filter, setFilter] = useState(ALL);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const orders = state.registry.work_orders;
  const banner = (
    <MaintenanceBanner state={state} empty={orders.length === 0} emptyMessage={t('exploitation.workorders.empty.registry')} />
  );
  if (state.status !== 'ready') return <div>{banner}</div>;

  const day = (iso: string | null): string => (iso === null ? EMPTY : formatDay(iso.slice(0, 10), lang) ?? iso);
  const cost = (o: WorkOrder): string => formatMoney(o.estimated_cost, lang, t('exploitation.workorders.cost.none'));
  const stateLabel = (s: WorkOrderState): string => t(`exploitation.workorders.state.${s}`);
  const ref = (o: WorkOrder): string => o.id.slice(0, REF_LENGTH);

  const visible = filter === ALL ? orders : orders.filter(o => o.state === filter);
  const selected = orders.find(o => o.id === selectedId) ?? visible[0] ?? null;
  const present = WORK_ORDER_STATES.filter(s => orders.some(o => o.state === s));

  const filters: readonly RegisterFilter[] = [
    { id: ALL, label: t('exploitation.workorders.filter.all') },
    ...present.map(s => ({ id: s, label: stateLabel(s) })),
  ];

  const columns: readonly Column<WorkOrder>[] = [
    { id: 'ref', header: t('exploitation.workorders.col.ref'), cell: ref },
    { id: 'state', header: t('exploitation.workorders.col.state'), cell: o => <Tag label={stateLabel(o.state)} severity={STATE_SEVERITY[o.state]} /> },
    { id: 'created', header: t('exploitation.workorders.col.created'), cell: o => day(o.created_at) },
    { id: 'closed', header: t('exploitation.workorders.col.closed'), cell: o => day(o.closed_at) },
    { id: 'cost', header: t('exploitation.workorders.col.cost'), numeric: true, cell: cost },
    { id: 'scope', header: t('exploitation.workorders.col.scope'), cell: o => jsonText(o.scope) || EMPTY },
  ];

  const inspector = selected === null
    ? <InspectorEmpty text={t('exploitation.workorders.inspector.empty')} />
    : (
      <Inspector
        title={ref(selected)}
        subtitle={t('exploitation.workorders.inspector.subtitle', { state: stateLabel(selected.state), date: day(selected.created_at) })}
        sections={[
          {
            id: 'order',
            title: t('exploitation.workorders.section.order'),
            rows: [
              { id: 'state', label: t('exploitation.workorders.col.state'), value: stateLabel(selected.state) },
              { id: 'created', label: t('exploitation.workorders.col.created'), value: day(selected.created_at) },
              { id: 'closed', label: t('exploitation.workorders.col.closed'), value: day(selected.closed_at) },
              { id: 'scope', label: t('exploitation.workorders.col.scope'), value: jsonText(selected.scope) || EMPTY },
            ],
          },
          {
            id: 'cost',
            title: t('exploitation.workorders.col.cost'),
            note: t('exploitation.workorders.section.cost.note'),
            rows: [
              { id: 'cost', label: t('exploitation.workorders.col.cost'), value: cost(selected) },
              { id: 'currency', label: t('exploitation.workorders.field.currency'), value: selected.estimated_cost?.currency ?? '—' },
            ],
          },
        ]}
      />
    );

  return (
    <div>
      {banner}
      <RegisterLayout
        title={t('exploitation.workorders.title')}
        summary={t('exploitation.workorders.summary', {
          count: orders.length,
          active: orders.filter(o => o.state === 'issued' || o.state === 'in_progress').length,
        })}
        filtersLabel={t('conception.register.filters')}
        filters={filters}
        filter={filter}
        onFilter={id => { setFilter(id); setSelectedId(null); }}
        shown={t('exploitation.workorders.shown', { count: visible.length })}
        inspector={inspector}
        note={t('exploitation.workorders.note')}
      >
        <DataTable
          columns={columns}
          rows={visible}
          rowKey={o => o.id}
          empty={t('exploitation.workorders.empty')}
          onSelect={o => { setSelectedId(o.id); }}
          selectedKey={selected?.id}
        />
      </RegisterLayout>
    </div>
  );
}
