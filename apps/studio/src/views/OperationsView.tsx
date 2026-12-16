import { type JSX, useMemo } from 'react';
import { useSiteData } from '../context/useSiteData.js';
import { useI18n } from '../i18n/useI18n.js';
import { EMPTY_INSPECTION_REGISTRY, type InspectionFinding, type InspectionRound } from '@azimut/core-model';
import { loadInspection, useRegistry } from '../data/index.js';
import { RegistryStatus } from './register/RegistryStatus.js';
import { findingCounts, syncFindings } from './operations/rounds.js';
import { Panel, DataTable, Tag, StateBanner, SPACE, TEXT, type Column } from '../components/ui/index.js';
import { PanelGrid, Note } from '../app/templates/index.js';
import { ScreenHeader, MetricRow, type Metric } from '../app/templates/index.js';
import { FindingList } from './message-schedule/FindingList.js';
import { divergenceReport } from './operations/divergence.js';
import { natureKey } from './operations/labels.js';

/**
 * Module 08 — l'exploitation. La couche de divergence naît du rapprochement
 * entre ce que le carnet prévoit et ce qu'une tournée relève. Une tournée non
 * synchronisée est visible mais pas intégrée : elle ne disparaît pas en
 * silence. Les tournées se lisent en base (0044), ou dans le jeu de
 * démonstration du dépôt de référence.
 */
type OperationsViewProps = {
  /** Clé du site dans le dépôt, celle dont la coquille l'a chargé. */
  readonly siteKey: string;
};

export function OperationsView({ siteKey }: OperationsViewProps): JSX.Element {
  const site = useSiteData();
  const { t } = useI18n();
  const profile = site.travel_profiles[0];
  const state = useRegistry(loadInspection, EMPTY_INSPECTION_REGISTRY, siteKey);
  const { rounds, findings: observations } = state.registry;

  const pendingFindings = useMemo(() => syncFindings(rounds), [rounds]);
  const counts = useMemo(() => findingCounts(observations), [observations]);

  const divergence = useMemo(
    () => (profile === undefined ? null : divergenceReport(site, profile)),
    [site, profile],
  );

  const header = (
    <ScreenHeader eyebrow={t('exploitation.operations.eyebrow')} title={t('exploitation.operations.title')} subtitle={t('exploitation.operations.subtitle')} />
  );
  if (state.status !== 'ready') return <div>{header}<RegistryStatus state={state} /></div>;

  const nature = (k: string): string => { const key = natureKey(k); return key === null ? k : t(key); };
  const pendingRounds = rounds.filter(r => r.sync_state === 'pending');
  const blockingObservations = observations.filter(o => o.severity === 'blocking');

  const metrics: readonly Metric[] = [
    { id: 'tracked', label: t('exploitation.operations.metric.tracked'), value: String(site.supports.length) },
    { id: 'rounds', label: t('exploitation.operations.metric.rounds'), value: String(rounds.length) },
    {
      id: 'pending',
      label: t('exploitation.operations.metric.pending'),
      value: String(pendingRounds.length),
      severity: pendingRounds.length > 0 ? 'warning' : 'valid',
    },
    { id: 'observations', label: t('exploitation.operations.metric.observations'), value: String(observations.length) },
    {
      id: 'blocking',
      label: t('exploitation.operations.metric.blocking'),
      value: String(blockingObservations.length),
      severity: blockingObservations.length > 0 ? 'blocking' : 'valid',
    },
  ];

  const roundColumns: readonly Column<InspectionRound>[] = [
    { id: 'id', header: t('exploitation.operations.col.round'), cell: r => r.id },
    { id: 'zone', header: t('exploitation.operations.col.zone'), cell: r => r.zone_label },
    { id: 'date', header: t('exploitation.operations.col.surveyed'), cell: r => r.surveyed_on ?? t('exploitation.operations.round.planned') },
    { id: 'surveyor', header: t('exploitation.operations.col.surveyor'), cell: r => r.surveyor_id ?? '—' },
    { id: 'count', header: t('exploitation.operations.col.observations'), numeric: true, cell: r => String(counts.get(r.id) ?? 0) },
    {
      id: 'sync',
      header: t('exploitation.operations.col.sync'),
      cell: r => (
        <Tag
          label={r.sync_state === 'synced' ? t('exploitation.operations.sync.synced') : t('exploitation.operations.sync.pending')}
          severity={r.sync_state === 'synced' ? 'valid' : 'warning'}
        />
      ),
    },
  ];

  const observationColumns: readonly Column<InspectionFinding>[] = [
    { id: 'id', header: t('exploitation.operations.col.observation'), cell: o => o.id },
    { id: 'support', header: t('exploitation.operations.col.support'), cell: o => o.support_id },
    { id: 'nature', header: t('exploitation.operations.col.nature'), cell: o => nature(o.nature_key) },
    { id: 'round', header: t('exploitation.operations.col.round'), cell: o => o.round_id },
    {
      id: 'severity',
      header: t('exploitation.operations.col.severity'),
      cell: o => (
        <Tag
          label={o.severity === 'blocking' ? t('shell.severity.blocking') : t('shell.severity.warning')}
          severity={o.severity}
        />
      ),
    },
  ];

  return (
    <div>
      {header}
      <RegistryStatus state={state} />
      <div style={{ display: 'grid', gap: SPACE.sm, marginBottom: SPACE.md }}>
        {pendingRounds.length > 0 && (
          <StateBanner
            severity="warning"
            code="SURVEY.SYNC_PENDING"
            message={t('exploitation.operations.pending.message', { count: pendingRounds.length })}
          />
        )}
      </div>

      <MetricRow metrics={metrics} />

      <div style={{ marginTop: SPACE.lg }}>
        <Panel title={t('exploitation.operations.panel.rounds')} padded={false}>
          <DataTable columns={roundColumns} rows={rounds} rowKey={r => r.id} empty={t('exploitation.operations.rounds.empty')} />
        </Panel>
      </div>

      <div style={{ marginTop: SPACE.lg }}>
        <Panel title={t('exploitation.operations.panel.observations')} padded={false}>
          <DataTable
            columns={observationColumns}
            rows={observations}
            rowKey={o => o.id}
            empty={t('exploitation.operations.observations.empty')}
          />
        </Panel>
      </div>

      <div style={{ marginTop: SPACE.lg }}>
        <PanelGrid min={300}>
          <Panel title={t('exploitation.operations.panel.divergence')} note={t('exploitation.operations.panel.divergence.note')}>
            {divergence === null ? (
              <p style={{ margin: 0, fontSize: TEXT.small, color: 'var(--text-muted)' }}>
                {t('exploitation.operations.divergence.unavailable')}
              </p>
            ) : (
              <dl style={{ margin: 0, display: 'grid', gap: SPACE.xs, fontSize: TEXT.small }}>
                <DivergenceRow label={t('exploitation.operations.divergence.superfluous')} value={String(divergence.superfluous_count)} />
                <DivergenceRow label={t('exploitation.operations.divergence.uncovered')} value={String(divergence.uncovered_count)} />
                <DivergenceRow label={t('exploitation.operations.divergence.orientation')} value={String(divergence.orientation_count)} />
                <DivergenceRow label={t('exploitation.operations.divergence.undersized')} value={String(divergence.undersized_count)} />
              </dl>
            )}
            <Note>{t('exploitation.operations.divergence.explain')}</Note>
          </Panel>

          <Panel title={t('exploitation.operations.panel.sync')}>
            <FindingList findings={pendingFindings} empty={t('exploitation.operations.sync.empty')} />
          </Panel>
        </PanelGrid>
      </div>

      <Note>{t('exploitation.operations.note')}</Note>
    </div>
  );
}

type DivergenceRowProps = {
  readonly label: string;
  readonly value: string;
};

function DivergenceRow({ label, value }: DivergenceRowProps): JSX.Element {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: SPACE.md }}>
      <dt style={{ color: 'var(--text-secondary)' }}>{label}</dt>
      <dd style={{ margin: 0, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>{value}</dd>
    </div>
  );
}
