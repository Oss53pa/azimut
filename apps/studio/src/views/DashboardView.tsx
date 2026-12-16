import { type JSX, useMemo } from 'react';
import { useSiteData } from '../context/useSiteData.js';
import { useSiteVocabulary } from '../context/useSiteVocabulary.js';
import { useI18n } from '../i18n/useI18n.js';
import { evaluatePublishGate } from '../publish-gate.js';
import type { Finding } from '@azimut/core-model';
import type { ViewId } from '../views.js';
import { guardPlacementBookings, auditOptionExpiry } from '../domain/ad-planning.js';
import { EMPTY_INSPECTION_REGISTRY, EMPTY_WORKSITE_REGISTRY, codePointCompare } from '@azimut/core-model';
import { EMPTY_ADVERTISING_DATA, loadAdvertising, loadInspection, loadWorksite, useRegistry } from '../data/index.js';
import { syncFindings } from './operations/rounds.js';
import { openReserveFindings } from './worksite/rows.js';
import { PRODUCT_MODULES } from '../product-map.js';
import { Button, Panel, Tag, SPACE, TEXT, severityColor } from '../components/ui/index.js';
import { PanelGrid, Note } from '../app/templates/index.js';
import { MetricRow, type Metric } from '../app/templates/index.js';
import { FindingList } from './message-schedule/FindingList.js';

type DashboardViewProps = {
  readonly onNavigate: (view: ViewId) => void;
  /** Clé du site dans le dépôt, celle dont la coquille l'a chargé. */
  readonly siteKey: string;
};

function findingsOf(result: { ok: boolean; warnings?: Finding[]; findings?: Finding[] }): readonly Finding[] {
  return result.ok ? (result.warnings ?? []) : (result.findings ?? []);
}

type QueueEntry = {
  readonly id: string;
  readonly findings: readonly Finding[];
  readonly labelKey: 'steering.dashboard.queue.foundation' | 'steering.dashboard.queue.ads'
  | 'steering.dashboard.queue.worksite' | 'steering.dashboard.queue.operations';
  readonly view: ViewId;
};

/**
 * H10 — le tableau de bord ne montre que ce qui attend une action.
 *
 * Les compteurs de niveaux, de nœuds et de destinations appartiennent au
 * socle, pas ici : ce qui figure sur cet écran est ce qu'un utilisateur doit
 * traiter, chaque ligne menant à l'écran qui permet de le faire.
 */
export function DashboardView({ onNavigate, siteKey }: DashboardViewProps): JSX.Element {
  const site = useSiteData();
  const vocabulary = useSiteVocabulary();
  const { t, lang } = useI18n();
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const longDate = now.toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  // Une file vide tant que la lecture n'a pas abouti : le tableau de bord ne
  // montre que ce qui attend une action, et une lecture en cours n'en est pas.
  const worksite = useRegistry(loadWorksite, EMPTY_WORKSITE_REGISTRY, siteKey);
  const worksiteReserves = worksite.registry.reserves;
  const inspection = useRegistry(loadInspection, EMPTY_INSPECTION_REGISTRY, siteKey);
  const rounds = inspection.registry.rounds;
  const advertising = useRegistry(loadAdvertising, EMPTY_ADVERTISING_DATA, siteKey);
  const { bookings: adBookings, options: adOptions } = advertising.registry.registry;

  const gate = useMemo(
    () => evaluatePublishGate(site, vocabulary),
    [site, vocabulary],
  );
  const siteFindings = gate.findings;

  const queues = useMemo<readonly QueueEntry[]>(() => {
    const bookings = guardPlacementBookings(adBookings);
    const options = auditOptionExpiry(adOptions, today);

    return [
      { id: 'foundation', findings: siteFindings, labelKey: 'steering.dashboard.queue.foundation', view: 'foundation' },
      {
        id: 'ads',
        findings: [...findingsOf(bookings), ...findingsOf(options)],
        labelKey: 'steering.dashboard.queue.ads',
        view: 'advertising',
      },
      { id: 'worksite', findings: openReserveFindings(worksiteReserves), labelKey: 'steering.dashboard.queue.worksite', view: 'worksite' },
      { id: 'operations', findings: syncFindings(rounds), labelKey: 'steering.dashboard.queue.operations', view: 'operations' },
    ];
  }, [siteFindings, today, worksiteReserves, rounds, adBookings, adOptions]);

  const all = queues.flatMap(q => q.findings);
  const blocking = all.filter(f => f.severity === 'blocking');
  const warnings = all.filter(f => f.severity === 'warning');
  const info = all.filter(f => f.severity === 'info');
  // Un vocabulaire non lu ne vaut pas un vocabulaire vide : tant qu'il manque,
  // la case ne passe pas au vert, et la note dit pourquoi plutôt que de laisser
  // croire à des anomalies qu'on n'a pas trouvées.
  //
  // Les bloquantes comptées ici dépassent celles du site : l'affichage, le
  // chantier et l'exploitation entrent dans le même total, et une seule suffit
  // à refuser. La porte, elle, ne connaît que le site.
  const vocabReady = gate.vocabularyRefusal === 'none';
  const publishable = blocking.length === 0 && vocabReady;

  const metrics: readonly Metric[] = [
    {
      id: 'blocking',
      label: t('steering.dashboard.metric.blocking'),
      value: String(blocking.length),
      note: t('steering.dashboard.metric.blocking.note'),
      severity: blocking.length > 0 ? 'blocking' : 'valid',
    },
    { id: 'warnings', label: t('steering.dashboard.metric.warnings'), value: String(warnings.length), severity: 'warning' },
    { id: 'info', label: t('steering.dashboard.metric.info'), value: String(info.length), severity: 'info' },
    {
      id: 'publishable',
      label: t('steering.dashboard.metric.publishable'),
      value: publishable ? t('steering.dashboard.publishable.yes') : t('steering.dashboard.publishable.no'),
      ...(publishable
        ? {}
        : {
            note: vocabReady
              ? t('steering.dashboard.publishable.note', { count: blocking.length })
              : t('steering.dashboard.publishable.vocab', { status: gate.vocabularyRefusal }),
          }),
      severity: publishable ? 'valid' : 'blocking',
    },
    {
      id: 'modules',
      label: t('steering.dashboard.metric.modules'),
      value: String(PRODUCT_MODULES.filter(m => m.engine !== 'absent').length),
      note: t('steering.dashboard.metric.modules.note', { total: PRODUCT_MODULES.length }),
    },
  ];

  return (
    <div>
      <div style={{
        display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
        flexWrap: 'wrap', gap: SPACE.lg, marginBottom: SPACE.xl,
      }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: TEXT.small, color: 'var(--text-muted)' }}>
            {t('shell.home.greeting', { date: longDate })}
          </div>
          <h1 style={{ margin: `${String(SPACE.xs)}px 0`, fontSize: TEXT.title, fontWeight: 500 }}>
            {site.site.name}
          </h1>
          <div style={{ fontSize: TEXT.body, color: 'var(--text-secondary)' }}>
            {t('shell.home.subtitle', {
              building: site.buildings[0]?.name ?? t('shell.header.building.fallback'),
              organization: site.organization.name,
            })}
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: SPACE.sm }}>
          <Button onClick={() => { onNavigate('editor'); }}>{t('shell.home.action.plan')}</Button>
          <Button onClick={() => { onNavigate('faces'); }}>{t('shell.home.action.signage')}</Button>
          <Button rank="primary" onClick={() => { onNavigate('deliverables'); }}>
            {t('shell.home.action.deliverables')}
          </Button>
        </div>
      </div>

      <MetricRow metrics={metrics} />

      <div style={{ marginTop: SPACE.lg }}>
        <PanelGrid min={320}>
          {queues.map(queue => (
            <Panel
              key={queue.id}
              title={t(queue.labelKey)}
              note={String(queue.findings.length)}
            >
              <FindingList
                findings={[...queue.findings].sort(bySeverity)}
                empty={t('steering.dashboard.queue.empty')}
                limit={5}
              />
              <button
                type="button"
                onClick={() => { onNavigate(queue.view); }}
                style={{
                  marginTop: SPACE.md,
                  border: '1px solid var(--border-interactive)',
                  background: 'var(--surface-panel)',
                  color: 'var(--text-primary)',
                  borderRadius: 4,
                  padding: '4px 12px',
                  fontSize: TEXT.small,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                }}
              >
                {t('steering.dashboard.queue.open')}
              </button>
            </Panel>
          ))}
        </PanelGrid>
      </div>

      <div style={{ marginTop: SPACE.lg }}>
        <Panel title={t('steering.dashboard.panel.severity')} note={String(all.length)}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: SPACE.sm }}>
            <Tag label={t('steering.dashboard.tag.blocking', { count: blocking.length })} severity="blocking" />
            <Tag label={t('steering.dashboard.tag.warning', { count: warnings.length })} severity="warning" />
            <Tag label={t('steering.dashboard.tag.info', { count: info.length })} severity="info" />
          </div>
          <div style={{
            marginTop: SPACE.md,
            height: 6,
            borderRadius: 4,
            display: 'flex',
            overflow: 'hidden',
            background: 'var(--surface-sunken)',
          }}>
            {([
              ['blocking', blocking.length],
              ['warning', warnings.length],
              ['info', info.length],
            ] as const).map(([severity, count]) => (
              <div
                key={severity}
                style={{
                  width: `${String(all.length === 0 ? 0 : (count / all.length) * 100)}%`,
                  background: severityColor(severity),
                }}
              />
            ))}
          </div>
          <Note>{t('steering.dashboard.panel.severity.note')}</Note>
        </Panel>
      </div>

      <Note>{t('steering.dashboard.note')}</Note>
    </div>
  );
}

const SEVERITY_RANK: Readonly<Record<string, number>> = {
  blocking: 0,
  warning: 1,
  info: 2,
};

function bySeverity(a: Finding, b: Finding): number {
  return (SEVERITY_RANK[a.severity] ?? 3) - (SEVERITY_RANK[b.severity] ?? 3)
    || codePointCompare(a.code, b.code);
}
