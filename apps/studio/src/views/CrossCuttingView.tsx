import { type JSX, useMemo } from 'react';
import { useI18n } from '../i18n/useI18n.js';
import { MESSAGES_FR, MESSAGES_EN } from '../i18n/messages.js';
import { ERROR_CATALOG } from '@azimut/core-model';
import { isModuleNavigable, isModuleExportReadable } from '../domain/module-entitlement.js';
import type { ModuleEntitlement } from '../domain/module-entitlement.js';
import { PRODUCT_MODULES, type ProductModule } from '../product-map.js';
import { Panel, DataTable, Tag, StateBanner, SPACE, TEXT, type Column } from '../components/ui/index.js';
import { PanelGrid, Note } from '../app/templates/index.js';
import { ScreenHeader, MetricRow, type Metric } from '../app/templates/index.js';

/**
 * Abonnements de démonstration : les douze modules actifs, sauf le portefeuille
 * suspendu et les parcours clients à l'essai, pour que les deux règles de I5.2
 * — absent de la navigation, mais lisible en export — soient observables.
 */
const DEMO_ENTITLEMENTS: readonly ModuleEntitlement[] = PRODUCT_MODULES.map(
  (module): ModuleEntitlement => ({
    module_key: module.number,
    state: module.number === '10' ? 'suspended' : module.number === '03' ? 'trial' : 'active',
    from_date: '2026-01-01',
    to_date: null,
  }),
);

type ModuleRight = {
  readonly module: ProductModule;
  readonly navigable: boolean;
  readonly exportable: boolean;
};

/** Ce qui manque encore au module 11, énoncé plutôt que simulé. */
const MISSING_BRICKS = [
  'steering.crosscutting.missing.notifications',
  'steering.crosscutting.missing.search',
  'steering.crosscutting.missing.attachments',
  'steering.crosscutting.missing.tasks',
] as const;

/**
 * Module 11 — les fonctions transverses. Deux briques existent et sont
 * mesurables ici : l'internationalisation et les droits par module. Les quatre
 * autres n'existent pas, et l'écran le dit au lieu de les mimer.
 */
export function CrossCuttingView(): JSX.Element {
  const { t, lang, setLang } = useI18n();
  const today = new Date().toISOString().slice(0, 10);

  const rights = useMemo<readonly ModuleRight[]>(() =>
    PRODUCT_MODULES.map((module): ModuleRight => ({
      module,
      navigable: isModuleNavigable(DEMO_ENTITLEMENTS, module.number, today),
      exportable: isModuleExportReadable(DEMO_ENTITLEMENTS, module.number, today),
    })), [today]);

  const keyCount = Object.keys(MESSAGES_FR).length;
  const translated = Object.keys(MESSAGES_EN).filter(
    key => (MESSAGES_EN as Record<string, string>)[key] !== undefined,
  ).length;
  const errorCodes = Object.keys(ERROR_CATALOG).length;

  const metrics: readonly Metric[] = [
    { id: 'keys', label: t('steering.crosscutting.metric.keys'), value: String(keyCount) },
    {
      id: 'coverage',
      label: t('steering.crosscutting.metric.coverage'),
      value: `${String(Math.round((translated / Math.max(keyCount, 1)) * 100))} %`,
      severity: translated === keyCount ? 'valid' : 'warning',
    },
    { id: 'codes', label: t('steering.crosscutting.metric.codes'), value: String(errorCodes) },
    {
      id: 'navigable',
      label: t('steering.crosscutting.metric.navigable'),
      value: String(rights.filter(r => r.navigable).length),
    },
    {
      id: 'missing',
      label: t('steering.crosscutting.metric.missing'),
      value: String(MISSING_BRICKS.length),
      severity: 'warning',
    },
  ];

  const columns: readonly Column<ModuleRight>[] = [
    { id: 'number', header: t('steering.crosscutting.col.module'), cell: r => r.module.number },
    { id: 'name', header: t('steering.crosscutting.col.name'), cell: r => t(r.module.nameKey) },
    {
      id: 'state',
      header: t('steering.crosscutting.col.subscription'),
      cell: r => {
        const entitlement = DEMO_ENTITLEMENTS.find(e => e.module_key === r.module.number);
        const state = entitlement?.state ?? 'expired';
        return <Tag label={t(STATE_KEYS[state])} severity={state === 'active' ? 'valid' : 'warning'} />;
      },
    },
    {
      id: 'navigable',
      header: t('steering.crosscutting.col.navigable'),
      cell: r => (
        <Tag
          label={r.navigable ? t('steering.crosscutting.yes') : t('steering.crosscutting.no')}
          severity={r.navigable ? 'valid' : 'warning'}
        />
      ),
    },
    {
      id: 'export',
      header: t('steering.crosscutting.col.export'),
      cell: r => (
        <Tag
          label={r.exportable ? t('steering.crosscutting.yes') : t('steering.crosscutting.no')}
          severity={r.exportable ? 'valid' : 'blocking'}
        />
      ),
    },
  ];

  return (
    <div>
      <ScreenHeader
        eyebrow={t('steering.crosscutting.eyebrow')}
        title={t('steering.crosscutting.title')}
        subtitle={t('steering.crosscutting.subtitle')}
      />

      <div style={{ marginBottom: SPACE.md }}>
        <StateBanner
          severity="info"
          message={t('steering.crosscutting.entitlements.message')}
          hint={t('steering.crosscutting.entitlements.hint')}
        />
      </div>

      <MetricRow metrics={metrics} />

      <div style={{ marginTop: SPACE.lg }}>
        <PanelGrid min={300}>
          <Panel title={t('steering.crosscutting.panel.language')}>
            <div style={{ display: 'flex', gap: SPACE.sm }}>
              {(['fr', 'en'] as const).map(code => (
                <button
                  key={code}
                  type="button"
                  onClick={() => { setLang(code); }}
                  style={{
                    border: `1px solid ${lang === code ? 'var(--accent)' : 'var(--border-interactive)'}`,
                    background: lang === code ? 'var(--accent-soft)' : 'var(--surface-panel)',
                    color: lang === code ? 'var(--accent)' : 'var(--text-primary)',
                    borderRadius: 4,
                    padding: '4px 12px',
                    fontSize: TEXT.small,
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                    textTransform: 'uppercase',
                  }}
                >
                  {code}
                </button>
              ))}
            </div>
            <Note>{t('steering.crosscutting.language.note')}</Note>
          </Panel>

          <Panel title={t('steering.crosscutting.panel.missing')} note={String(MISSING_BRICKS.length)}>
            <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: SPACE.xs, fontSize: TEXT.small, color: 'var(--text-secondary)' }}>
              {MISSING_BRICKS.map(key => (
                <li key={key}>{t(key)}</li>
              ))}
            </ul>
            <Note>{t('steering.crosscutting.missing.note')}</Note>
          </Panel>
        </PanelGrid>
      </div>

      <div style={{ marginTop: SPACE.lg }}>
        <Panel title={t('steering.crosscutting.panel.rights')} note={t('steering.crosscutting.panel.rights.note')} padded={false}>
          <DataTable columns={columns} rows={rights} rowKey={r => r.module.number} empty={t('steering.crosscutting.rights.empty')} />
        </Panel>
      </div>

      <Note>{t('steering.crosscutting.note')}</Note>
    </div>
  );
}

const STATE_KEYS = {
  active: 'steering.crosscutting.state.active',
  trial: 'steering.crosscutting.state.trial',
  suspended: 'steering.crosscutting.state.suspended',
  expired: 'steering.crosscutting.state.expired',
} as const;
