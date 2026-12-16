import { type JSX, useMemo } from 'react';
import { useI18n } from '../i18n/useI18n.js';
import type { Finding } from '@azimut/core-model';
import { guardPlacementBookings, auditOptionExpiry, type BookingState } from '../domain/ad-planning.js';
import { guardAdRulesPack } from '@azimut/engine-graph';
import { receiveCreatives } from '../domain/ad-creative-intake.js';
import { sanitizeConfigFrom } from '../domain/asset-sanitizer.js';
import { useSecuritySettings } from '../data/use-security-settings.js';
import { ATTACHED_AD_RULES_PACK } from '../domain/ad-rules-pack.js';
import { EMPTY_ADVERTISING_DATA, loadAdvertising, useRegistry } from '../data/index.js';
import { RegistryStatus } from './register/RegistryStatus.js';
import { creativeRows, type CreativeRow } from './advertising/creative-rows.js';
import { currentAdvertiser } from './advertising/inventory-rows.js';
import {
  Panel,
  DataTable,
  Tag,
  StateBanner,
  SPACE,
  TEXT,
  type Column,
  type Severity,
} from '../components/ui/index.js';
import { PanelGrid, Note } from '../app/templates/index.js';
import { ScreenHeader, MetricRow, type Metric } from '../app/templates/index.js';
import { FindingList } from './message-schedule/FindingList.js';
import { monthsFrom, stateAt, occupancyRate } from './advertising/occupancy.js';

/** Date d'observation : lue une fois ici, jamais dans un moteur (E5.1). */
function observationDate(): string {
  return new Date().toISOString().slice(0, 10);
}

const STATE_SEVERITY: Readonly<Record<BookingState, Severity | undefined>> = {
  free: undefined,
  option: 'warning',
  reserved: 'info',
  occupied: 'valid',
  maintenance: 'warning',
  retired: undefined,
};

const STATE_KEYS = {
  free: 'exploitation.ads.state.free',
  option: 'exploitation.ads.state.option',
  reserved: 'exploitation.ads.state.reserved',
  occupied: 'exploitation.ads.state.occupied',
  maintenance: 'exploitation.ads.state.maintenance',
  retired: 'exploitation.ads.state.retired',
} as const;

type PlacementRow = {
  readonly id: string;
  readonly code: string;
  readonly typology: string;
  readonly area_m2: number;
  readonly advertiser: string | null;
  readonly states: readonly { readonly month: string; readonly state: BookingState }[];
};

/**
 * Module 05 — la régie publicitaire. Le planning d'occupation et le contrôle
 * automatique des visuels ; Azimut émet les états de vente, jamais le livre
 * comptable. Lu en base (0045), ou dans le jeu de démonstration du dépôt de
 * référence.
 */
type AdvertisingViewProps = {
  /** Clé du site dans le dépôt, celle dont la coquille l'a chargé. */
  readonly siteKey: string;
};

export function AdvertisingView({ siteKey }: AdvertisingViewProps): JSX.Element {
  const { t } = useI18n();
  const settings = useSecuritySettings();
  const today = observationDate();
  const months = useMemo(() => monthsFrom(today, 6), [today]);
  const state = useRegistry(loadAdvertising, EMPTY_ADVERTISING_DATA, siteKey);
  const { registry, reception, creative_spec: spec } = state.registry;
  const { placements, bookings, options } = registry;

  const conflicts = useMemo<readonly Finding[]>(() => {
    const result = guardPlacementBookings(bookings);
    return result.ok ? [] : result.findings;
  }, [bookings]);

  const expiredOptions = useMemo<readonly Finding[]>(() => {
    const result = auditOptionExpiry(options, today);
    return result.ok ? result.warnings : result.findings;
  }, [options, today]);

  /**
   * M05.R7 — les règles publicitaires viennent d'une extension du paquet de règles.
   * En son absence, le module lève une anomalie et n'invente aucune règle : les
   * contrôles techniques de M05.R6 (partie N) continuent, les appréciations déclaratives, non,
   * puisqu'elles reposeraient sur un règlement que personne n'a versé.
   */
  const rulesPackFindings = useMemo<readonly Finding[]>(() => {
    const result = guardAdRulesPack(ATTACHED_AD_RULES_PACK);
    return result.ok ? [] : result.findings;
  }, []);

  /**
   * M05.R5 (partie N) puis M05.R6 — chaque visuel reçu passe par l'assainissement avant tout, puis
   * par sa fiche technique. L'écran ne contrôle rien lui-même : il affiche le
   * constat de réception.
   */
  // Sans fiche technique, rien ne se reçoit : aucune n'est inventée.
  const intakes = useMemo(
    () => (spec === null ? [] : receiveCreatives(
      reception, spec, settings === null ? null : sanitizeConfigFrom(settings, false))),
    [reception, spec, settings],
  );
  const creatives = useMemo(
    () => creativeRows(registry.creatives, reception, intakes, spec),
    [registry, reception, intakes, spec],
  );
  const unrenderable = creatives.filter(c => !c.renderable).length;

  const rows = useMemo<readonly PlacementRow[]>(() =>
    placements.map((placement): PlacementRow => ({
      id: placement.id,
      code: placement.code,
      typology: placement.typology_key,
      area_m2: placement.area_m2,
      advertiser: currentAdvertiser(bookings, placement.id, today),
      states: months.map(month => ({
        month,
        state: stateAt(bookings, placement.id, month),
      })),
    })), [placements, bookings, months, today]);

  const header = <ScreenHeader eyebrow={t('exploitation.ads.eyebrow')} title={t('exploitation.ads.title')} subtitle={t('exploitation.ads.subtitle')} />;
  if (state.status !== 'ready') return <div>{header}<RegistryStatus state={state} /></div>;

  const firstMonth = months[0] ?? '';
  const rate = occupancyRate(bookings, placements.map(p => p.id), firstMonth);
  const toReview = creatives.filter(c => c.verdict === 'human_review').length;

  const metrics: readonly Metric[] = [
    { id: 'rate', label: t('exploitation.ads.metric.rate'), value: `${String(rate)} %`, note: firstMonth },
    { id: 'placements', label: t('exploitation.ads.metric.placements'), value: String(placements.length) },
    {
      id: 'conflicts',
      label: t('exploitation.ads.metric.conflicts'),
      value: String(conflicts.length),
      severity: conflicts.length > 0 ? 'blocking' : 'valid',
    },
    {
      id: 'options',
      label: t('exploitation.ads.metric.expired'),
      value: String(expiredOptions.length),
      severity: expiredOptions.length > 0 ? 'warning' : 'valid',
    },
    { id: 'review', label: t('exploitation.ads.metric.review'), value: String(toReview) },
    {
      id: 'unrenderable',
      label: t('exploitation.ads.metric.unrenderable'),
      value: String(unrenderable),
      note: t('exploitation.ads.metric.unrenderable.note'),
      severity: unrenderable > 0 ? 'warning' : 'valid',
    },
  ];

  const columns: readonly Column<PlacementRow>[] = [
    { id: 'id', header: t('exploitation.ads.col.placement'), cell: r => r.code },
    { id: 'typology', header: t('exploitation.ads.col.typology'), cell: r => r.typology },
    { id: 'area', header: t('exploitation.ads.col.area'), numeric: true, cell: r => r.area_m2.toFixed(1) },
    ...months.map((month): Column<PlacementRow> => ({
      id: month,
      header: month.slice(5),
      cell: r => {
        const found = r.states.find(s => s.month === month);
        const state: BookingState = found?.state ?? 'free';
        return <Tag label={t(STATE_KEYS[state])} severity={STATE_SEVERITY[state]} muted={state === 'free'} />;
      },
    })),
    {
      id: 'advertiser',
      header: t('exploitation.ads.col.advertiser'),
      cell: r => r.advertiser ?? t('exploitation.ads.noadvertiser'),
    },
  ];

  const creativeColumns: readonly Column<CreativeRow>[] = [
    { id: 'id', header: t('exploitation.ads.creative.col.id'), cell: c => c.creative.id },
    { id: 'placement', header: t('exploitation.ads.creative.col.placement'), cell: c => c.placement_id },
    {
      id: 'intake',
      header: t('exploitation.ads.creative.col.intake'),
      cell: c => (
        <Tag
          label={t(SANITATION_KEYS[c.sanitation])}
          severity={c.sanitation === 'clean' ? 'valid' : c.sanitation === 'failed' ? 'blocking' : 'warning'}
        />
      ),
    },
    {
      id: 'checks',
      header: t('exploitation.ads.creative.col.checks'),
      cell: c => {
        if (c.mismatches === null) return t('exploitation.adcreatives.control.unchecked');
        if (c.findings.length === 0) return t('exploitation.ads.creative.conform');
        return c.findings
          .map(f => String(f.params['axis'] ?? f.params['reason'] ?? ''))
          .join(' · ');
      },
    },
    {
      id: 'verdict',
      header: t('exploitation.ads.creative.col.verdict'),
      cell: c => (
        <Tag
          label={t(VERDICT_KEYS[c.verdict])}
          severity={c.verdict === 'approved' ? 'valid' : c.verdict === 'refused' ? 'blocking' : 'warning'}
        />
      ),
    },
  ];

  return (
    <div>
      {header}
      <RegistryStatus state={state} />
      <div style={{ display: 'grid', gap: SPACE.sm, marginBottom: SPACE.md }}>
        {rulesPackFindings.length > 0 && (
          <StateBanner
            severity="blocking"
            code="AD.RULES_PACK_MISSING"
            message={t('exploitation.ads.rulespack.missing')}
            hint={t('exploitation.ads.rulespack.hint')}
          />
        )}
        {spec === null && <StateBanner severity="info" message={t('exploitation.ads.nospec')} hint={t('exploitation.ads.nospec.hint')} />}
      </div>

      <MetricRow metrics={metrics} />

      <div style={{ marginTop: SPACE.lg }}>
        <Panel title={t('exploitation.ads.panel.schedule')} note={t('exploitation.ads.panel.schedule.note', { date: today })} padded={false}>
          <DataTable columns={columns} rows={rows} rowKey={r => r.id} empty={t('exploitation.ads.empty')} />
        </Panel>
      </div>

      <div style={{ marginTop: SPACE.lg }}>
        <Panel title={t('exploitation.ads.panel.creatives')} note={t('exploitation.ads.panel.creatives.note')} padded={false}>
          <DataTable
            columns={creativeColumns}
            rows={creatives}
            rowKey={c => c.creative.id}
            empty={t('exploitation.ads.creatives.empty')}
          />
        </Panel>
      </div>

      <div style={{ marginTop: SPACE.lg }}>
        <PanelGrid min={300}>
          <Panel title={t('exploitation.ads.panel.conflicts')}>
            <FindingList findings={conflicts} empty={t('exploitation.ads.conflicts.empty')} />
          </Panel>
          <Panel title={t('exploitation.ads.panel.options')}>
            <FindingList findings={expiredOptions} empty={t('exploitation.ads.options.empty')} />
          </Panel>
          <Panel title={t('exploitation.ads.panel.rulespack')}>
            <FindingList findings={rulesPackFindings} empty={t('exploitation.ads.rulespack.attached')} />
            <Note>{t('exploitation.ads.rulespack.note')}</Note>
          </Panel>
          <Panel title={t('exploitation.ads.panel.intake')}>
            <FindingList
              findings={creatives.flatMap(c => c.findings)}
              empty={t('exploitation.ads.intake.empty')}
              limit={8}
            />
            <Note>{t('exploitation.ads.intake.note')}</Note>
          </Panel>
          <Panel title={t('exploitation.ads.panel.spec')}>
            {spec === null
              ? <p style={{ margin: 0, fontSize: TEXT.small, color: 'var(--text-muted)' }}>{t('exploitation.ads.nospec')}</p>
              : (
                <dl style={{ margin: 0, display: 'grid', gap: SPACE.xs, fontSize: TEXT.small }}>
                  <SpecRow label={t('exploitation.ads.spec.format')} value={spec.format} />
                  <SpecRow label={t('exploitation.ads.spec.resolution')} value={`${String(spec.min_resolution_dpi)} dpi`} />
                  <SpecRow label={t('exploitation.ads.spec.safezone')} value={`${String(spec.safe_zone_mm)} mm`} />
                  <SpecRow label={t('exploitation.ads.spec.profile')} value={spec.color_profile} />
                  <SpecRow
                    label={t('exploitation.ads.spec.weight')}
                    value={`${String(Math.round(spec.max_weight_bytes / 1_048_576))} Mo`}
                  />
                </dl>
              )}
            <Note>{t('exploitation.ads.spec.note')}</Note>
          </Panel>
        </PanelGrid>
      </div>

      <Note>{t('exploitation.ads.note')}</Note>
    </div>
  );
}

const SANITATION_KEYS = {
  clean: 'exploitation.ads.sanitation.clean',
  failed: 'exploitation.ads.sanitation.failed',
  deferred: 'exploitation.ads.sanitation.deferred',
} as const;

const VERDICT_KEYS = {
  approved: 'exploitation.ads.verdict.approved',
  refused: 'exploitation.ads.verdict.refused',
  human_review: 'exploitation.ads.verdict.review',
} as const;

type SpecRowProps = {
  readonly label: string;
  readonly value: string;
};

function SpecRow({ label, value }: SpecRowProps): JSX.Element {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: SPACE.md }}>
      <dt style={{ color: 'var(--text-secondary)' }}>{label}</dt>
      <dd style={{ margin: 0, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>{value}</dd>
    </div>
  );
}
