import { type JSX, useMemo, useState } from 'react';
import { useI18n } from '../i18n/useI18n.js';
import { EMPTY_BUDGET_REGISTRY, type CostReference } from '@azimut/core-model';
import { useSiteData } from '../context/useSiteData.js';
import { loadBudget, useRegistry } from '../data/index.js';
import { DataTable, Tag, type Column } from '../components/ui/index.js';
import { RegisterLayout, Inspector, InspectorEmpty, type RegisterFilter } from '../app/templates/index.js';
import { RegistryStatus } from './register/RegistryStatus.js';
import { citedTypologies, missingCostFindings } from './budget/cited.js';
import { FindingList } from './message-schedule/FindingList.js';
import { formatMoney } from './budget/money.js';

const ALL = 'all';
const PRICED = 'priced';
const UNPRICED = 'unpriced';

/**
 * Module 09 — les coûts de référence (H8), au gabarit « registre ». Un coût
 * absent n'est pas estimé : la typologie reste non chiffrée, et le garde
 * `auditCostReferences` la signale si un support du site la porte. Lu en base
 * (0043), ou dans le jeu de démonstration du dépôt de référence.
 */
type BudgetReferencesViewProps = {
  /** Clé du site dans le dépôt, celle dont la coquille l'a chargé. */
  readonly siteKey: string;
};

export function BudgetReferencesView({ siteKey }: BudgetReferencesViewProps): JSX.Element {
  const site = useSiteData();
  const { t, lang } = useI18n();
  const state = useRegistry(loadBudget, EMPTY_BUDGET_REGISTRY, siteKey);
  const [filter, setFilter] = useState(ALL);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const references = state.registry.cost_references;
  const findings = useMemo(() => missingCostFindings(site, references), [site, references]);
  const cited = useMemo(() => new Set(citedTypologies(site)), [site]);

  if (state.status !== 'ready') return <RegistryStatus state={state} />;
  const rows = references;
  const visible = rows.filter(r => {
    if (filter === PRICED) return r.unit_cost !== null;
    if (filter === UNPRICED) return r.unit_cost === null;
    return true;
  });
  const selected = rows.find(r => r.id === selectedId) ?? visible[0] ?? null;

  const filters: readonly RegisterFilter[] = [
    { id: ALL, label: t('realisation.budgetrefs.filter.all') },
    { id: PRICED, label: t('realisation.budgetrefs.filter.priced') },
    { id: UNPRICED, label: t('realisation.budgetrefs.filter.unpriced') },
  ];
  const stateTag = (r: CostReference): JSX.Element => (r.unit_cost === null
    ? <Tag label={t('realisation.budgetrefs.state.unpriced')} severity="warning" />
    : <Tag label={t('realisation.budgetrefs.state.priced')} severity="valid" />);

  const columns: readonly Column<CostReference>[] = [
    { id: 'typology', header: t('steering.budget.col.typology'), cell: r => r.typology_key },
    { id: 'substrate', header: t('steering.budget.col.substrate'), cell: r => r.substrate_key },
    { id: 'manufacturer', header: t('steering.budget.col.manufacturer'), cell: r => r.manufacturer_name ?? '—' },
    { id: 'state', header: t('realisation.budgetrefs.col.state'), cell: stateTag },
    { id: 'cost', header: t('steering.budget.col.unitcost'), numeric: true, cell: r => formatMoney(r.unit_cost, lang, t('steering.budget.unpriced')) },
    { id: 'since', header: t('steering.budget.col.since'), cell: r => r.since ?? '—' },
  ];

  const inspector = selected === null
    ? <InspectorEmpty text={t('realisation.budgetrefs.inspector.empty')} />
    : (
      <Inspector
        title={selected.typology_key}
        subtitle={t('realisation.budgetrefs.inspector.subtitle', {
          substrate: selected.substrate_key,
          state: selected.unit_cost === null ? t('realisation.budgetrefs.state.unpriced') : t('realisation.budgetrefs.state.priced'),
        })}
        sections={[
          {
            id: 'reference',
            title: t('realisation.budgetrefs.section.reference'),
            rows: [
              { id: 'manufacturer', label: t('steering.budget.col.manufacturer'), value: selected.manufacturer_name ?? '—' },
              { id: 'since', label: t('steering.budget.col.since'), value: selected.since ?? '—' },
              { id: 'currency', label: t('realisation.budgetrefs.field.currency'), value: selected.unit_cost?.currency ?? '—' },
            ],
          },
          {
            id: 'computed',
            title: t('conception.sitesheet.section.computed'),
            rows: [
              { id: 'cost', label: t('steering.budget.col.unitcost'), value: formatMoney(selected.unit_cost, lang, t('steering.budget.unpriced')), computed: true },
              {
                id: 'cited',
                label: t('realisation.budgetrefs.field.cited'),
                value: cited.has(selected.typology_key) ? t('conception.placement.point.yes') : t('conception.placement.point.no'),
                computed: true,
              },
            ],
          },
        ]}
      >
        <section style={{ padding: '12px 16px' }}>
          <FindingList
            findings={findings.filter(f => f.entity?.id === selected.typology_key)}
            empty={t('steering.budget.audit.empty')}
          />
        </section>
      </Inspector>
    );

  return (
    <div>
      <RegistryStatus state={state} />
      <RegisterLayout
        title={t('steering.budget.panel.references')}
        summary={t('realisation.budgetrefs.summary', { count: rows.length, missing: findings.length })}
        filtersLabel={t('conception.register.filters')}
        filters={filters}
        filter={filter}
        onFilter={id => { setFilter(id); setSelectedId(null); }}
        shown={t('realisation.budgetrefs.shown', { count: visible.length })}
        inspector={inspector}
        note={t('steering.budget.audit.note')}
      >
        <DataTable
          columns={columns}
          rows={visible}
          rowKey={r => r.id}
          empty={t('steering.budget.references.empty')}
          onSelect={r => { setSelectedId(r.id); }}
          selectedKey={selected?.id}
        />
      </RegisterLayout>
    </div>
  );
}
