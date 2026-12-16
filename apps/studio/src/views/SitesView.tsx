import { type JSX, useMemo, useState } from 'react';
import { useI18n } from '../i18n/useI18n.js';
import { sitesByName } from '../state/site-order.js';
import { isBound } from '@azimut/core-model';
import { rulesPackLabel } from '../state/rules-pack-label.js';
import { appRepository, useSiteList, type SiteSummary } from '../data/index.js';
import { Panel, DataTable, Tag, StateBanner, SPACE, TEXT, type Column } from '../components/ui/index.js';
import { Note } from '../app/templates/index.js';
import { ScreenHeader, MetricRow, type Metric, type ScreenAction } from '../app/templates/index.js';

type SitesViewProps = {
  readonly currentKey: string;
  readonly onOpenSite: (key: string) => void;
  /**
   * M1 (partie M) — « Création réservée à `admin` et `designer` ».
   *
   * Absente, l'action n'est pas dessinée : F5bis.2 veut qu'une action non
   * permise soit absente, jamais grisée.
   */
  readonly onCreate?: (() => void) | undefined;
};

/**
 * Module 01 · écran M1 (partie M) — la liste des sites.
 *
 * Elle vient du dépôt, quel qu'il soit : les sites de référence quand aucune
 * URL n'est configurée, le dépôt réel sinon. L'écran dit toujours laquelle des
 * deux, parce qu'une liste de sites ne se lit pas de la même façon selon qu'on
 * regarde des cas d'essai ou des sites réels.
 */
export function SitesView({ currentKey, onOpenSite, onCreate }: SitesViewProps): JSX.Element {
  const { t, lang } = useI18n();
  const repository = useMemo(() => appRepository(), []);
  const { state, reload } = useSiteList(repository);
  const [query, setQuery] = useState('');

  const sites = state.status === 'ready' ? sitesByName(state.value, lang) : [];
  const filtered = sites.filter(site =>
    query.length === 0 || site.name.toLowerCase().includes(query.toLowerCase()),
  );

  const bound = sites.filter(site => isBound(site.rules_bindings)).length;
  const countries = new Set(sites.map(site => site.country_code));

  const metrics: readonly Metric[] = [
    { id: 'sites', label: t('conception.sites.metric.sites'), value: String(sites.length) },
    { id: 'countries', label: t('conception.sites.metric.countries'), value: String(countries.size) },
    {
      id: 'bound',
      label: t('conception.sites.metric.bound'),
      value: `${String(bound)} / ${String(sites.length)}`,
      severity: bound === sites.length && sites.length > 0 ? 'valid' : 'warning',
    },
  ];

  const actions: readonly ScreenAction[] = [
    ...(onCreate === undefined
      ? []
      : [{ id: 'create', label: t('conception.sites.create.open'), onSelect: onCreate }]),
    { id: 'reload', label: t('conception.sites.action.reload'), onSelect: reload },
  ];

  const columns: readonly Column<SiteSummary>[] = [
    {
      id: 'name',
      header: t('conception.sites.col.name'),
      cell: site => (
        <span style={{ fontWeight: site.id === currentKey ? 500 : 400 }}>{site.name}</span>
      ),
    },
    { id: 'country', header: t('conception.sites.col.country'), cell: site => site.country_code },
    {
      id: 'pack',
      header: t('conception.sites.col.rulespack'),
      cell: site => rulesPackLabel(site.rules_bindings)
        ?? <Tag label={t('conception.sites.pack.none')} severity="warning" />,
    },
    { id: 'org', header: t('conception.sites.col.organization'), cell: site => site.org_id },
    {
      id: 'open',
      header: t('conception.sites.col.action'),
      cell: site => (
        <button
          type="button"
          onClick={() => { onOpenSite(site.id); }}
          style={{
            border: '1px solid var(--border-interactive)',
            background: 'var(--surface-panel)',
            color: 'var(--text-primary)',
            borderRadius: 4,
            padding: '2px 8px',
            fontSize: TEXT.micro,
            fontFamily: 'inherit',
            cursor: 'pointer',
          }}
        >
          {site.id === currentKey ? t('conception.sites.action.current') : t('conception.sites.action.open')}
        </button>
      ),
    },
  ];

  const isReference = repository.kind === 'reference';

  return (
    <div>
      <ScreenHeader
        eyebrow={t('conception.sites.eyebrow')}
        title={t('conception.sites.title')}
        subtitle={t('conception.sites.subtitle')}
        actions={actions}
      />

      <div style={{ display: 'grid', gap: SPACE.sm, marginBottom: SPACE.md }}>
        <StateBanner
          severity={isReference ? 'warning' : 'info'}
          message={t(isReference ? 'conception.sites.source.reference' : 'conception.sites.source.repository')}
          hint={t(isReference ? 'conception.sites.source.reference.hint' : 'conception.sites.source.repository.hint')}
        />
        {state.status === 'loading' && (
          <StateBanner severity="info" message={t('conception.sites.state.loading')} />
        )}
        {state.status === 'failed' && (
          <StateBanner
            severity={state.error.failure === 'offline' ? 'warning' : 'blocking'}
            message={t(`conception.repo.failure.${state.error.failure}`)}
            hint={t(`conception.repo.failure.${state.error.failure}.hint`)}
          />
        )}
      </div>

      <MetricRow metrics={metrics} />

      <div style={{ margin: `${String(SPACE.lg)}px 0 ${String(SPACE.sm)}px` }}>
        <input
          type="search"
          value={query}
          onChange={(e) => { setQuery(e.target.value); }}
          aria-label={t('conception.sites.search.label')}
          placeholder={t('conception.sites.search.label')}
          style={{
            border: '1px solid var(--border-interactive)',
            background: 'var(--surface-panel)',
            color: 'var(--text-primary)',
            borderRadius: 4,
            padding: '4px 8px',
            fontSize: TEXT.small,
            fontFamily: 'inherit',
            minWidth: 220,
          }}
        />
      </div>

      <Panel
        title={t('conception.sites.panel.list')}
        note={t('conception.sites.panel.note', { count: filtered.length })}
        padded={false}
      >
        <DataTable
          columns={columns}
          rows={filtered}
          rowKey={site => site.id}
          selectedKey={currentKey}
          empty={state.status === 'ready' ? t('conception.sites.empty') : t('conception.sites.state.loading')}
        />
      </Panel>

      <div style={{
        marginTop: SPACE.md,
        display: 'flex',
        gap: SPACE.sm,
        alignItems: 'baseline',
        flexWrap: 'wrap',
      }}>
        <span style={{ fontSize: TEXT.micro, color: 'var(--text-secondary)' }}>
          {t('conception.sites.source.origin')}
        </span>
        <span style={{
          fontFamily: 'var(--font-mono)',
          fontSize: TEXT.micro,
          color: 'var(--text-muted)',
          overflowWrap: 'anywhere',
        }}>
          {repository.origin}
        </span>
      </div>

      <Note>{t('conception.sites.note')}</Note>
    </div>
  );
}
