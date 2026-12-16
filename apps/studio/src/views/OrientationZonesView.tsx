import { type JSX, useMemo, useState } from 'react';
import type { NamingRule } from '@azimut/core-model';
import { useSiteData } from '../context/useSiteData.js';
import { useSiteWayfinding } from '../context/useSiteWayfinding.js';
import { useI18n } from '../i18n/useI18n.js';
import { DataTable, Panel, Tag, SPACE, type Column } from '../components/ui/index.js';
import { Note } from '../app/templates/index.js';
import { RegisterLayout, Inspector, InspectorEmpty, type RegisterFilter } from '../app/templates/index.js';
import { zoneRows, type ZoneRow } from './wayfinding/zone-rows.js';
import { RegistryBanner } from './wayfinding/RegistryBanner.js';
import { siteLabels } from './register/labels.js';
import { formatNumber } from './register/format.js';

const ALL = 'all';
const ANOMALIES = 'anomalies';

const hasAnomaly = (r: ZoneRow): boolean => r.missingFootprints.length > 0 || r.sharedFootprints.length > 0;

/**
 * Module 02 — le zonage d'orientation (N2.2), au gabarit « registre ». Les
 * zones et les règles de nommage sont lues du registre du wayfinding ; la
 * surface et les destinations d'une zone se calculent depuis ses empreintes.
 * L'écran lit, il n'écrit pas.
 */
export function OrientationZonesView(): JSX.Element {
  const site = useSiteData();
  const wayfinding = useSiteWayfinding();
  const { t, lang } = useI18n();
  const [filter, setFilter] = useState(ALL);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const labels = useMemo(() => siteLabels(site, lang), [site, lang]);

  const { zones, naming_rules: rules } = wayfinding.registry;
  const rows = useMemo(() => zoneRows(site, zones), [site, zones]);
  const footprints = useMemo(() => new Map(site.footprints.map(f => [f.id, f])), [site]);

  const visible = rows.filter(r => {
    if (filter === ALL) return true;
    if (filter === ANOMALIES) return hasAnomaly(r);
    return r.zone.kind === filter;
  });
  const selected = rows.find(r => r.zone.id === selectedId) ?? visible[0] ?? null;

  const zoneName = (r: ZoneRow): string => (lang === 'en' ? r.zone.name_en : r.zone.name_fr);
  const kindLabel = (r: ZoneRow): string => t(`conception.zones.kind.${r.zone.kind}`);
  const footprintLabel = (id: string): string => {
    const fp = footprints.get(id);
    if (fp === undefined) return id;
    return `${fp.unit_code ?? id} · ${labels.level(fp.level_id)}`;
  };

  const filters: readonly RegisterFilter[] = [
    { id: ALL, label: t('conception.zones.filter.all') },
    ...[...new Set(rows.map(r => r.zone.kind))].map(kind => ({ id: kind, label: t(`conception.zones.kind.${kind}`) })),
    { id: ANOMALIES, label: t('conception.zones.filter.anomalies') },
  ];

  const columns: readonly Column<ZoneRow>[] = [
    { id: 'code', header: t('conception.zones.col.code'), cell: r => r.zone.code },
    { id: 'name', header: t('conception.zones.col.name'), cell: zoneName },
    { id: 'kind', header: t('conception.zones.col.kind'), cell: kindLabel },
    { id: 'footprints', header: t('conception.zones.col.footprints'), numeric: true, cell: r => String(new Set(r.zone.footprint_ids).size) },
    { id: 'area', header: t('conception.zones.col.area'), numeric: true, cell: r => formatNumber(r.areaM2, lang, 2) },
    { id: 'destinations', header: t('conception.zones.col.destinations'), numeric: true, cell: r => String(r.destinations) },
    {
      id: 'state',
      header: t('conception.zones.col.state'),
      cell: r => {
        if (r.missingFootprints.length > 0) return <Tag label={t('conception.zones.state.missing')} severity="blocking" />;
        if (r.sharedFootprints.length > 0) return <Tag label={t('conception.zones.state.shared')} severity="warning" />;
        return <Tag label={t('conception.zones.state.ok')} severity="valid" />;
      },
    },
  ];

  const ruleColumns: readonly Column<NamingRule>[] = [
    { id: 'target', header: t('conception.naming.col.target'), cell: r => t(`conception.naming.target.${r.target}`) },
    { id: 'pattern', header: t('conception.naming.col.pattern'), cell: r => r.pattern },
    { id: 'max', header: t('conception.naming.col.max'), numeric: true, cell: r => String(r.max_length) },
    { id: 'scope', header: t('conception.naming.col.scope'), cell: r => t(`conception.naming.scope.${r.uniqueness_scope}`) },
  ];

  const footprintState = (r: ZoneRow, id: string): string => {
    if (r.missingFootprints.includes(id)) return t('conception.zones.footprint.missing');
    if (r.sharedFootprints.includes(id)) return t('conception.zones.footprint.shared');
    return t('conception.zones.footprint.present');
  };

  const inspector = selected === null
    ? <InspectorEmpty text={t('conception.zones.inspector.empty')} />
    : (
      <Inspector
        title={zoneName(selected)}
        subtitle={t('conception.zones.inspector.subtitle', { kind: kindLabel(selected), code: selected.zone.code })}
        sections={[
          {
            id: 'zone',
            title: t('conception.zones.section.zone'),
            rows: [
              { id: 'code', label: t('conception.zones.col.code'), value: selected.zone.code },
              { id: 'fr', label: t('conception.zones.field.namefr'), value: selected.zone.name_fr },
              { id: 'en', label: t('conception.zones.field.nameen'), value: selected.zone.name_en },
              { id: 'kind', label: t('conception.zones.col.kind'), value: kindLabel(selected) },
            ],
          },
          {
            id: 'footprints',
            title: t('conception.zones.section.footprints'),
            note: t('conception.zones.section.footprints.note'),
            rows: [...new Set(selected.zone.footprint_ids)].sort().map(id => ({
              id, label: footprintLabel(id), value: footprintState(selected, id),
            })),
          },
          {
            id: 'computed',
            title: t('conception.sitesheet.section.computed'),
            rows: [
              { id: 'area', label: t('conception.zones.col.area'), value: formatNumber(selected.areaM2, lang, 2), unit: 'm²', computed: true },
              { id: 'destinations', label: t('conception.zones.col.destinations'), value: String(selected.destinations), computed: true },
              { id: 'missing', label: t('conception.zones.field.missing'), value: String(selected.missingFootprints.length), computed: true },
              { id: 'shared', label: t('conception.zones.field.shared'), value: String(selected.sharedFootprints.length), computed: true },
            ],
          },
        ]}
      />
    );

  const banner = <RegistryBanner state={wayfinding} empty={zones.length === 0} emptyMessage={t('conception.wfregistry.empty.zones')} />;
  if (wayfinding.status !== 'ready') return <div>{banner}</div>;

  return (
    <div>
      {banner}
      <RegisterLayout
        title={t('conception.zones.title')}
        summary={t('conception.zones.summary', { count: rows.length, rules: rules.length })}
        filtersLabel={t('conception.register.filters')}
        filters={filters}
        filter={filter}
        onFilter={id => { setFilter(id); setSelectedId(null); }}
        shown={t('conception.zones.shown', { count: visible.length })}
        inspector={inspector}
        note={t('conception.zones.note')}
      >
        <DataTable
          columns={columns}
          rows={visible}
          rowKey={r => r.zone.id}
          empty={t('conception.zones.empty')}
          onSelect={r => { setSelectedId(r.zone.id); }}
          selectedKey={selected?.zone.id}
        />
      </RegisterLayout>
      <div style={{ marginTop: SPACE.lg }}>
        <Panel title={t('conception.naming.panel')} note={String(rules.length)} padded={false}>
          <DataTable columns={ruleColumns} rows={rules} rowKey={r => r.id} empty={t('conception.naming.empty')} />
        </Panel>
      </div>
      <Note>{t('conception.naming.note')}</Note>
    </div>
  );
}
