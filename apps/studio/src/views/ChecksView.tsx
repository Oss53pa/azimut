import { type JSX, useState } from 'react';
import { useSiteData } from '../context/useSiteData.js';
import { useSiteVocabulary } from '../context/useSiteVocabulary.js';
import { useI18n } from '../i18n/useI18n.js';
import { rulesPackLabel } from '../state/rules-pack-label.js';
import { runChecks, validateGraph, validateGeometry, validateDirectory, validateSupports } from '@azimut/engine-graph';
import type { Finding, SiteData, SiteVocabulary } from '@azimut/core-model';
import { downloadText } from '../components/download.js';
import { toChecksCsv } from './checks-export.js';
import { Panel, StateBanner, SPACE, TEXT } from '../components/ui/index.js';
import { Note } from '../app/templates/index.js';
import { ScreenHeader, MetricRow, type Metric, type ScreenAction } from '../app/templates/index.js';
import { FindingList } from './message-schedule/FindingList.js';

type ValidationRun = {
  readonly findings: readonly Finding[];
  readonly checksRun: readonly string[];
  readonly checksSkipped: readonly string[];
  readonly checksUndeclared: readonly string[];
  /** Horodatage du calcul, fourni par l'écran — jamais lu dans un moteur. */
  readonly ranAt: string;
};

function findingsOf(result: { ok: boolean; warnings?: Finding[]; findings?: Finding[] }): readonly Finding[] {
  return result.ok ? (result.warnings ?? []) : (result.findings ?? []);
}

function validate(site: SiteData, vocabulary: SiteVocabulary, ranAt: string): ValidationRun {
  const checks = runChecks(site, vocabulary);
  return {
    findings: [
      ...(checks.ok ? checks.value.findings : checks.findings),
      ...findingsOf(validateGraph(site)),
      ...findingsOf(validateGeometry(site)),
      ...findingsOf(validateDirectory(site)),
      ...findingsOf(validateSupports(site)),
    ],
    checksRun: checks.ok ? checks.value.checks_run : [],
    checksSkipped: checks.ok ? checks.value.checks_skipped : [],
    checksUndeclared: checks.ok ? checks.value.checks_undeclared : [],
    ranAt,
  };
}

/**
 * Tranche M · écran M5 — la validation.
 *
 * Elle ne se lance pas toute seule : un écran vide qui ressemble à une réussite
 * alors que rien n'a été calculé serait le pire des états. Tant que la
 * validation n'a pas tourné, l'écran le dit et n'affiche aucun compteur.
 */
export function ChecksView(): JSX.Element {
  const site = useSiteData();
  const vocabulary = useSiteVocabulary();
  const { t } = useI18n();
  const [run, setRun] = useState<ValidationRun | null>(null);

  function launch(): void {
    setRun(validate(site, vocabulary.vocabulary, new Date().toISOString()));
  }

  const actions: readonly ScreenAction[] = [
    {
      id: 'export',
      label: t('conception.validation.action.export'),
      disabled: run === null,
      onSelect: () => {
        if (run === null) return;
        downloadText(`validation-${site.site.id}.csv`, 'text/csv', toChecksCsv({
          siteId: site.site.id,
          ranAt: run.ranAt,
          findings: run.findings,
          roster: {
            run: run.checksRun,
            skipped: run.checksSkipped,
            undeclared: run.checksUndeclared,
          },
        }));
      },
    },
    {
      id: 'run',
      label: run === null ? t('conception.validation.action.run') : t('conception.validation.action.rerun'),
      primary: true,
      onSelect: launch,
    },
  ];

  if (run === null) {
    return (
      <div>
        <ScreenHeader
          eyebrow={t('conception.validation.eyebrow')}
          title={t('conception.validation.title')}
          subtitle={t('conception.validation.subtitle')}
          actions={actions}
        />
        <StateBanner
          severity="info"
          message={t('conception.validation.neverrun.message')}
          hint={t('conception.validation.neverrun.hint')}
        />
        <Note>{t('conception.validation.note')}</Note>
      </div>
    );
  }

  const blocking = run.findings.filter(f => f.severity === 'blocking');
  const warnings = run.findings.filter(f => f.severity === 'warning');
  const info = run.findings.filter(f => f.severity === 'info');

  const metrics: readonly Metric[] = [
    {
      id: 'blocking',
      label: t('shell.severity.blocking'),
      value: String(blocking.length),
      severity: blocking.length > 0 ? 'blocking' : 'valid',
    },
    { id: 'warnings', label: t('shell.severity.warning'), value: String(warnings.length), severity: 'warning' },
    { id: 'info', label: t('shell.severity.info'), value: String(info.length), severity: 'info' },
    { id: 'run', label: t('conception.validation.metric.run'), value: String(run.checksRun.length) },
    {
      id: 'skipped',
      label: t('conception.validation.metric.skipped'),
      value: String(run.checksSkipped.length),
      note: t('conception.validation.metric.skipped.note'),
      severity: run.checksSkipped.length > 0 ? 'warning' : 'valid',
    },
  ];

  return (
    <div>
      <ScreenHeader
        eyebrow={t('conception.validation.eyebrow')}
        title={t('conception.validation.title')}
        subtitle={t('conception.validation.subtitle')}
        actions={actions}
      >
        <span style={{ fontSize: TEXT.small, color: 'var(--text-secondary)' }}>
          {t('conception.validation.ranat', {
            site: site.site.name,
            pack: rulesPackLabel(site.rules_bindings) ?? t('conception.validation.nopack'),
          })}
        </span>
      </ScreenHeader>

      <MetricRow metrics={metrics} />

      {run.findings.length === 0 && (
        <div style={{ marginTop: SPACE.lg }}>
          <StateBanner
            severity="valid"
            message={t('conception.validation.clean.message', { count: run.checksRun.length })}
            hint={
              run.checksUndeclared.length > 0
                ? t('conception.validation.clean.hint.partial', { count: run.checksUndeclared.length })
                : t('conception.validation.clean.hint')
            }
          />
        </div>
      )}

      {run.checksSkipped.length > 0 && (
        <div style={{ marginTop: SPACE.md }}>
          <StateBanner
            severity="warning"
            code="RULES.PACK_NOT_BOUND"
            message={t('conception.validation.skipped.message', { list: run.checksSkipped.join(', ') })}
            hint={t('conception.validation.skipped.hint')}
          />
        </div>
      )}

      {vocabulary.status === 'loading' && (
        <div style={{ marginTop: SPACE.md }}>
          <StateBanner
            severity="info"
            message={t('conception.validation.vocabloading.message')}
            hint={t('conception.validation.vocabloading.hint')}
          />
        </div>
      )}

      {vocabulary.status === 'failed' && (
        <div style={{ marginTop: SPACE.md }}>
          <StateBanner
            severity="blocking"
            message={t('conception.validation.vocabfailed.message')}
            hint={t('conception.validation.vocabfailed.hint')}
          />
        </div>
      )}

      {run.checksUndeclared.length > 0 && (
        <div style={{ marginTop: SPACE.md }}>
          <StateBanner
            severity="warning"
            message={t('conception.validation.undeclared.message', { list: run.checksUndeclared.join(', ') })}
            hint={t('conception.validation.undeclared.hint')}
          />
        </div>
      )}

      <div style={{ display: 'grid', gap: SPACE.lg, marginTop: SPACE.lg }}>
        {([
          ['blocking', blocking, 'conception.validation.panel.blocking'],
          ['warning', warnings, 'conception.validation.panel.warnings'],
          ['info', info, 'conception.validation.panel.info'],
        ] as const).map(([id, list, titleKey]) => (
          list.length === 0 ? null : (
            <Panel key={id} title={t(titleKey)} note={String(list.length)}>
              <FindingList findings={list} empty={t('conception.validation.group.empty')} />
            </Panel>
          )
        ))}
      </div>

      <Note>{t('conception.validation.note')}</Note>
    </div>
  );
}
