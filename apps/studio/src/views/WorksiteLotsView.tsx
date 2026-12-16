import { type JSX, useMemo, useState } from 'react';
import { useI18n } from '../i18n/useI18n.js';
import { EMPTY_WORKSITE_REGISTRY } from '@azimut/core-model';
import { useSiteData } from '../context/useSiteData.js';
import { loadWorksite, useRegistry } from '../data/index.js';
import { DataTable, Tag, type Column } from '../components/ui/index.js';
import { RegisterLayout, Inspector, InspectorEmpty, type RegisterFilter } from '../app/templates/index.js';
import { RegistryStatus } from './register/RegistryStatus.js';
import { lotRows, type LotRow } from './worksite/rows.js';
import { LOT_STATE_KEYS, LOT_STATE_SEVERITY } from './worksite/labels.js';

const ALL = 'all';

/**
 * Module 07 — l'allotissement (H6.2), au gabarit « registre » : un lot par
 * ligne, son fabricant, son état, et les réserves de pose qui l'empêchent
 * d'être déclaré posé. Le nombre de supports d'un lot se compte, il ne se
 * saisit pas. Lu en base (0042), ou dans le jeu de démonstration du dépôt de
 * référence.
 */
type WorksiteLotsViewProps = {
  /** Clé du site dans le dépôt, celle dont la coquille l'a chargé. */
  readonly siteKey: string;
};

export function WorksiteLotsView({ siteKey }: WorksiteLotsViewProps): JSX.Element {
  const site = useSiteData();
  const { t } = useI18n();
  const state = useRegistry(loadWorksite, EMPTY_WORKSITE_REGISTRY, siteKey);
  const [filter, setFilter] = useState(ALL);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const rows = useMemo(() => lotRows(state.registry.lots, state.registry.reserves), [state.registry]);
  const supportCodes = useMemo(() => new Map(site.supports.map(s => [s.id, s.code ?? s.id])), [site]);

  if (state.status !== 'ready') return <RegistryStatus state={state} />;

  const visible = filter === ALL ? rows : rows.filter(r => r.lot.state === filter);
  const selected = rows.find(r => r.lot.id === selectedId) ?? visible[0] ?? null;
  const states = [...new Set(rows.map(r => r.lot.state))];

  const filters: readonly RegisterFilter[] = [
    { id: ALL, label: t('realisation.worksitelots.filter.all') },
    ...states.map(s => ({ id: s, label: t(LOT_STATE_KEYS[s]) })),
  ];

  const columns: readonly Column<LotRow>[] = [
    { id: 'lot', header: t('realisation.worksite.col.lot'), cell: r => r.lot.code },
    { id: 'manufacturer', header: t('realisation.worksite.col.manufacturer'), cell: r => r.lot.manufacturer_name },
    { id: 'supports', header: t('realisation.worksite.col.supports'), numeric: true, cell: r => String(r.lot.support_ids.length) },
    {
      id: 'state',
      header: t('realisation.worksite.col.state'),
      cell: r => <Tag label={t(LOT_STATE_KEYS[r.lot.state])} severity={LOT_STATE_SEVERITY[r.lot.state]} />,
    },
    {
      id: 'open',
      header: t('realisation.worksite.metric.reserves'),
      cell: r => (r.open === 0
        ? <Tag label={t('realisation.worksitelots.reserves.none')} severity="valid" />
        : <Tag label={String(r.open)} severity="warning" />),
    },
  ];

  const inspector = selected === null
    ? <InspectorEmpty text={t('realisation.worksitelots.inspector.empty')} />
    : (
      <Inspector
        title={selected.lot.code}
        subtitle={t('realisation.worksitelots.inspector.subtitle', {
          manufacturer: selected.lot.manufacturer_name,
          state: t(LOT_STATE_KEYS[selected.lot.state]),
        })}
        sections={[
          {
            id: 'reserves',
            title: t('realisation.worksite.panel.reserves'),
            rows: selected.reserves.map(r => ({
              id: r.reserve.id,
              label: t('realisation.worksitelots.reserve.label', {
                reserve: r.reserve.id,
                support: supportCodes.get(r.reserve.support_id) ?? r.reserve.support_id,
              }),
              value: r.finding === null ? t('realisation.worksite.reserve.lifted') : t('realisation.worksite.reserve.open'),
            })),
          },
          {
            id: 'computed',
            title: t('conception.sitesheet.section.computed'),
            note: t('realisation.worksitelots.section.computed.note'),
            rows: [
              { id: 'supports', label: t('realisation.worksite.col.supports'), value: String(selected.lot.support_ids.length), computed: true },
              { id: 'open', label: t('realisation.worksite.metric.reserves'), value: String(selected.open), computed: true },
              {
                id: 'ready',
                label: t('realisation.worksitelots.field.ready'),
                value: selected.open === 0 ? t('conception.placement.point.yes') : t('conception.placement.point.no'),
                computed: true,
              },
            ],
          },
        ]}
      />
    );

  return (
    <div>
      <RegistryStatus state={state} />
      <RegisterLayout
        title={t('realisation.worksite.panel.lots')}
        summary={t('realisation.worksitelots.summary', {
          lots: rows.length,
          supports: rows.reduce((n, r) => n + r.lot.support_ids.length, 0),
        })}
        filtersLabel={t('conception.register.filters')}
        filters={filters}
        filter={filter}
        onFilter={id => { setFilter(id); setSelectedId(null); }}
        shown={t('realisation.worksitelots.shown', { count: visible.length })}
        inspector={inspector}
        note={t('realisation.worksitelots.note')}
      >
        <DataTable
          columns={columns}
          rows={visible}
          rowKey={r => r.lot.id}
          empty={t('realisation.worksite.lots.empty')}
          onSelect={r => { setSelectedId(r.lot.id); }}
          selectedKey={selected?.lot.id}
        />
      </RegisterLayout>
    </div>
  );
}
