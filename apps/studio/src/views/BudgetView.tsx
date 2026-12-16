import { type JSX, useMemo } from 'react';
import {
  EMPTY_BUDGET_REGISTRY, EMPTY_WORKSITE_REGISTRY, type BudgetLine, type CostReference, type Money,
} from '@azimut/core-model';
import { useSiteData } from '../context/useSiteData.js';
import { useI18n } from '../i18n/useI18n.js';
import { loadBudget, loadWorksite, useRegistry } from '../data/index.js';
import { Panel, DataTable, Tag, StateBanner, SPACE, type Column } from '../components/ui/index.js';
import { PanelGrid, Note } from '../app/templates/index.js';
import { ScreenHeader, MetricRow, type Metric } from '../app/templates/index.js';
import { FindingList } from './message-schedule/FindingList.js';
import { RegistryStatus } from './register/RegistryStatus.js';
import { formatMoney as formatMoneyIn, variance } from './budget/money.js';
import { phaseKey } from './budget/labels.js';
import { missingCostFindings } from './budget/cited.js';

type BudgetViewProps = {
  /** Clé du site dans le dépôt, celle dont la coquille l'a chargé. */
  readonly siteKey: string;
};

/**
 * Module 09 — budget et estimation. Une typologie sans coût de référence
 * n'est pas chiffrée au hasard : la ligne reste non chiffrée et le dit. Lu en
 * base (0043), ou dans le jeu de démonstration du dépôt de référence.
 */
export function BudgetView({ siteKey }: BudgetViewProps): JSX.Element {
  const site = useSiteData();
  const { t, lang } = useI18n();
  const state = useRegistry(loadBudget, EMPTY_BUDGET_REGISTRY, siteKey);
  const worksite = useRegistry(loadWorksite, EMPTY_WORKSITE_REGISTRY, siteKey);
  const lotCodes = useMemo(() => new Map(worksite.registry.lots.map(l => [l.id, l.code])), [worksite.registry]);
  const { cost_references: references, budget_lines: lines } = state.registry;
  const formatMoney = (money: Money | null, unpriced: string): string => formatMoneyIn(money, lang, unpriced);
  const missing = useMemo(() => missingCostFindings(site, references), [site, references]);

  const header = <ScreenHeader eyebrow={t('steering.budget.eyebrow')} title={t('steering.budget.title')} subtitle={t('steering.budget.subtitle')} />;
  if (state.status !== 'ready') return <div>{header}<RegistryStatus state={state} /></div>;

  const currencies = new Set<string>();
  let committedMinor = 0;
  let actualMinor = 0;
  for (const line of lines) {
    const quoted = line.quoted;
    const actual = line.actual;
    if (quoted !== null) { currencies.add(quoted.currency); committedMinor += quoted.minor; }
    if (actual !== null) { currencies.add(actual.currency); actualMinor += actual.minor; }
  }
  const singleCurrency = currencies.size <= 1;
  const currency = [...currencies][0] ?? 'EUR';
  const unpriced = lines.filter(l => l.estimated === null).length;

  const metrics: readonly Metric[] = [
    {
      id: 'committed',
      label: t('steering.budget.metric.committed'),
      value: singleCurrency
        ? formatMoney({ minor: committedMinor, currency }, t('steering.budget.unpriced'))
        : t('steering.budget.mixed'),
    },
    {
      id: 'actual',
      label: t('steering.budget.metric.actual'),
      value: singleCurrency
        ? formatMoney({ minor: actualMinor, currency }, t('steering.budget.unpriced'))
        : t('steering.budget.mixed'),
    },
    {
      id: 'unpriced',
      label: t('steering.budget.metric.unpriced'),
      value: String(unpriced),
      severity: unpriced > 0 ? 'warning' : 'valid',
    },
    {
      id: 'missing',
      label: t('steering.budget.metric.missingrefs'),
      value: String(missing.length),
      severity: missing.length > 0 ? 'warning' : 'valid',
    },
    { id: 'currencies', label: t('steering.budget.metric.currencies'), value: [...currencies].sort().join(' · ') },
  ];

  const lineColumns: readonly Column<BudgetLine>[] = [
    { id: 'phase', header: t('steering.budget.col.phase'), cell: l => { const key = phaseKey(l.phase_key); return key === null ? l.phase_key : t(key); } },
    { id: 'lot', header: t('steering.budget.col.lot'), cell: l => (l.lot_id === null ? '—' : lotCodes.get(l.lot_id) ?? l.lot_id) },
    {
      id: 'estimated',
      header: t('steering.budget.col.estimated'),
      numeric: true,
      cell: l => formatMoney(l.estimated, t('steering.budget.unpriced')),
    },
    {
      id: 'quoted',
      header: t('steering.budget.col.quoted'),
      numeric: true,
      cell: l => formatMoney(l.quoted, '—'),
    },
    {
      id: 'actual',
      header: t('steering.budget.col.actual'),
      numeric: true,
      cell: l => formatMoney(l.actual, '—'),
    },
    {
      id: 'variance',
      header: t('steering.budget.col.variance'),
      numeric: true,
      cell: l => {
        const v = variance(l);
        if (v === null) return <Tag label={t('steering.budget.novariance')} muted />;
        return (
          <Tag
            label={`${v > 0 ? '+' : ''}${v.toFixed(1)} %`}
            severity={Math.abs(v) > 5 ? 'warning' : 'valid'}
          />
        );
      },
    },
  ];

  const referenceColumns: readonly Column<CostReference>[] = [
    { id: 'typology', header: t('steering.budget.col.typology'), cell: r => r.typology_key },
    { id: 'substrate', header: t('steering.budget.col.substrate'), cell: r => r.substrate_key },
    { id: 'manufacturer', header: t('steering.budget.col.manufacturer'), cell: r => r.manufacturer_name ?? '—' },
    {
      id: 'cost',
      header: t('steering.budget.col.unitcost'),
      numeric: true,
      cell: r => r.unit_cost === null
        ? <Tag label={t('steering.budget.reference.absent')} severity="warning" />
        : formatMoney(r.unit_cost, t('steering.budget.unpriced')),
    },
    { id: 'since', header: t('steering.budget.col.since'), cell: r => r.since ?? '—' },
  ];

  return (
    <div>
      {header}
      <RegistryStatus state={state} />
      <div style={{ display: 'grid', gap: SPACE.sm, marginBottom: SPACE.md }}>
        {missing.length > 0 && (
          <StateBanner
            severity="warning"
            code="COST.REFERENCE_MISSING"
            message={t('steering.budget.missing.message', { count: missing.length })}
            hint={t('steering.budget.missing.hint')}
          />
        )}
      </div>

      <MetricRow metrics={metrics} />

      <div style={{ marginTop: SPACE.lg }}>
        <Panel title={t('steering.budget.panel.lines')} note={t('steering.budget.panel.lines.note')} padded={false}>
          <DataTable columns={lineColumns} rows={lines} rowKey={l => l.id} empty={t('steering.budget.lines.empty')} />
        </Panel>
      </div>

      <div style={{ marginTop: SPACE.lg }}>
        <PanelGrid min={340}>
          <Panel title={t('steering.budget.panel.references')} note={t('steering.budget.panel.references.note')} padded={false}>
            <DataTable
              columns={referenceColumns}
              rows={references}
              rowKey={r => r.id}
              empty={t('steering.budget.references.empty')}
            />
          </Panel>
          <Panel title={t('steering.budget.panel.audit')} note={String(missing.length)}>
            <FindingList findings={missing} empty={t('steering.budget.audit.empty')} />
            <Note>{t('steering.budget.audit.note')}</Note>
          </Panel>
        </PanelGrid>
      </div>

      <Note>{t('steering.budget.note')}</Note>
    </div>
  );
}
