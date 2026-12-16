import { type JSX, useMemo, useState } from 'react';
import { useSiteData } from '../context/useSiteData.js';
import { useI18n } from '../i18n/useI18n.js';
import type { UiMessageKey } from '../i18n/messages.js';
import { DataTable, Tag, type Column, type Severity } from '../components/ui/index.js';
import { RegisterLayout, Inspector, InspectorEmpty, type RegisterFilter } from '../app/templates/index.js';
import { levelRows, type LevelRow, type PlanState } from './register/site-sheet-rows.js';
import { formatDay, formatNumber } from './register/format.js';
import { rulesPackLabel } from '../state/rules-pack-label.js';

const ALL = 'all';
const EMPTY = '—';

const PLAN_STATE: Readonly<Record<PlanState, { readonly key: UiMessageKey; readonly severity: Severity }>> = {
  calibrated: { key: 'conception.sitesheet.plan.calibrated', severity: 'valid' },
  uncalibrated: { key: 'conception.sitesheet.plan.uncalibrated', severity: 'warning' },
  absent: { key: 'conception.sitesheet.plan.absent', severity: 'blocking' },
};

/**
 * Module 01 — la fiche de site, au gabarit « registre » de la maquette : les
 * niveaux de chaque bâtiment, leur fond de plan et son calage, et ce que le
 * site porte sur chacun. Les surfaces et les comptes sont calculés.
 */
export function SiteSheetView(): JSX.Element {
  const site = useSiteData();
  const { t, lang } = useI18n();
  const rows = useMemo(() => levelRows(site, lang), [site, lang]);
  const [filter, setFilter] = useState(ALL);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const visible = filter === ALL ? rows : rows.filter(r => r.buildingId === filter);
  const selected = rows.find(r => r.id === selectedId) ?? visible[0] ?? null;

  const filters: readonly RegisterFilter[] = [
    { id: ALL, label: t('conception.sitesheet.filter.all') },
    ...site.buildings.map(b => ({ id: b.id, label: b.name })),
  ];

  const columns: readonly Column<LevelRow>[] = [
    { id: 'level', header: t('conception.sitesheet.col.level'), cell: r => r.name },
    { id: 'building', header: t('conception.sitesheet.col.building'), cell: r => r.buildingName },
    { id: 'elevation', header: t('conception.sitesheet.col.elevation'), numeric: true, cell: r => formatNumber(r.elevationM, lang, 2) },
    { id: 'plan', header: t('conception.sitesheet.col.plan'), cell: r => r.planFile ?? EMPTY },
    {
      id: 'state',
      header: t('conception.sitesheet.col.state'),
      cell: r => <Tag label={t(PLAN_STATE[r.planState].key)} severity={PLAN_STATE[r.planState].severity} />,
    },
    {
      id: 'area',
      header: t('conception.sitesheet.col.area'),
      numeric: true,
      cell: r => (r.footprints === 0 ? EMPTY : formatNumber(r.footprintAreaM2, lang, 2)),
    },
    { id: 'updated', header: t('conception.sitesheet.col.updated'), cell: r => formatDay(r.updatedAt, lang) ?? EMPTY },
  ];

  const inspector = selected === null
    ? <InspectorEmpty text={t('conception.sitesheet.inspector.empty')} />
    : (
      <Inspector
        title={selected.name}
        subtitle={t('conception.sitesheet.inspector.subtitle', {
          building: selected.buildingName,
          state: t(PLAN_STATE[selected.planState].key),
        })}
        sections={[
          {
            id: 'site',
            title: t('conception.sitesheet.section.site'),
            rows: [
              { id: 'name', label: t('conception.sitesheet.field.name'), value: site.site.name },
              { id: 'country', label: t('conception.sitesheet.field.country'), value: site.site.country_code },
              { id: 'timezone', label: t('conception.sitesheet.field.timezone'), value: site.site.timezone },
              { id: 'langs', label: t('conception.sitesheet.field.langs'), value: site.site.active_langs.join(' · ') },
              {
                id: 'rules',
                label: t('conception.sitesheet.field.rules'),
                value: rulesPackLabel(site.rules_bindings) ?? t('conception.sitesheet.field.rules.none'),
              },
            ],
          },
          {
            id: 'level',
            title: t('conception.sitesheet.section.level'),
            rows: [
              { id: 'elevation', label: t('conception.sitesheet.field.elevation'), value: formatNumber(selected.elevationM, lang, 2), unit: 'm' },
              { id: 'ordinal', label: t('conception.sitesheet.field.ordinal'), value: String(selected.ordinal) },
              { id: 'plan', label: t('conception.sitesheet.field.plan'), value: selected.planFile ?? EMPTY },
            ],
          },
          {
            id: 'computed',
            title: t('conception.sitesheet.section.computed'),
            note: t('conception.sitesheet.section.computed.note'),
            rows: [
              { id: 'area', label: t('conception.sitesheet.field.area'), value: formatNumber(selected.footprintAreaM2, lang, 2), unit: 'm²', computed: true },
              { id: 'footprints', label: t('conception.sitesheet.field.footprints'), value: String(selected.footprints), computed: true },
              { id: 'nodes', label: t('conception.sitesheet.field.nodes'), value: String(selected.nodes), computed: true },
              { id: 'supports', label: t('conception.sitesheet.field.supports'), value: String(selected.supports), computed: true },
              { id: 'destinations', label: t('conception.sitesheet.field.destinations'), value: String(selected.destinations), computed: true },
            ],
          },
        ]}
      />
    );

  return (
    <RegisterLayout
      title={t('conception.sitesheet.title')}
      summary={t('conception.sitesheet.summary', {
        site: site.site.name,
        buildings: site.buildings.length,
        levels: rows.length,
      })}
      filtersLabel={t('conception.register.filters')}
      filters={filters}
      filter={filter}
      onFilter={id => { setFilter(id); setSelectedId(null); }}
      shown={t('conception.sitesheet.shown', { count: visible.length })}
      inspector={inspector}
      note={t('conception.sitesheet.note')}
    >
      <DataTable
        columns={columns}
        rows={visible}
        rowKey={r => r.id}
        empty={t('conception.sitesheet.empty')}
        onSelect={r => { setSelectedId(r.id); }}
        selectedKey={selected?.id}
      />
    </RegisterLayout>
  );
}
