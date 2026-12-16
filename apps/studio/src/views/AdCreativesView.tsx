import { SafeSvg } from '../components/SafeSvg.js';
import { type JSX, useMemo, useState } from 'react';
import type { AdCreativeVerdict } from '@azimut/core-model';
import { useI18n } from '../i18n/useI18n.js';
import { receiveCreatives } from '../domain/ad-creative-intake.js';
import { sanitizeConfigFrom } from '../domain/asset-sanitizer.js';
import { useSecuritySettings } from '../data/use-security-settings.js';
import { EMPTY_ADVERTISING_DATA, loadAdvertising, useRegistry } from '../data/index.js';
import {
  DataTable,
  Tag,
  StateBanner,
  SPACE,
  TEXT,
  type Column,
  type Severity,
} from '../components/ui/index.js';
import {
  RegisterLayout,
  Inspector,
  InspectorEmpty,
  type RegisterFilter,
  type InspectorSection,
} from '../app/templates/index.js';
import { FindingList } from './message-schedule/FindingList.js';
import { RegistryStatus } from './register/RegistryStatus.js';
import { creativeRows, type CreativeRow } from './advertising/creative-rows.js';
import { formatNumber } from './register/format.js';

const ALL = 'all';
const CONFORM = 'conform';
const REWORK = 'rework';
const REVIEW = 'review';
const MB = 1024 * 1024;

const VERDICT_KEYS = {
  approved: 'exploitation.ads.verdict.approved',
  refused: 'exploitation.ads.verdict.refused',
  human_review: 'exploitation.ads.verdict.review',
} as const satisfies Readonly<Record<AdCreativeVerdict, string>>;

const VERDICT_SEVERITY: Readonly<Record<AdCreativeVerdict, Severity>> = {
  approved: 'valid',
  refused: 'blocking',
  human_review: 'warning',
};

type AdCreativesViewProps = {
  /** Clé du site dans le dépôt, celle dont la coquille l'a chargé. */
  readonly siteKey: string;
};

/**
 * Module 05 — la réception des visuels (H4.6), au gabarit « registre ».
 *
 * Un visuel en réception passe par l'assainissement (M05.R5, partie N) puis
 * par le garde de la fiche technique : format, résolution, zone de sécurité,
 * profil, poids. Un visuel enregistré en base l'a déjà été, son état se lit.
 * Le contrôle porte sur la fabricabilité, jamais sur le contenu ; la décision
 * finale reste humaine.
 */
export function AdCreativesView({ siteKey }: AdCreativesViewProps): JSX.Element {
  const { t, lang } = useI18n();
  const settings = useSecuritySettings();
  const state = useRegistry(loadAdvertising, EMPTY_ADVERTISING_DATA, siteKey);
  const [filter, setFilter] = useState(ALL);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { registry, reception, creative_spec: spec } = state.registry;

  const rows = useMemo<readonly CreativeRow[]>(() => {
    // Sans fiche technique, rien ne se reçoit : l'assainissement exige la
    // fiche pour son contrôle de conformité, et aucune n'est inventée.
    const limits = settings === null ? null : sanitizeConfigFrom(settings, false);
    const intakes = spec === null ? [] : receiveCreatives(reception, spec, limits);
    return creativeRows(registry.creatives, reception, intakes, spec);
  }, [registry, reception, spec, settings]);

  if (state.status !== 'ready') return <RegistryStatus state={state} />;

  const visible = rows.filter(r => {
    if (filter === CONFORM) return r.mismatches === 0;
    if (filter === REWORK) return r.mismatches !== null && r.mismatches > 0;
    if (filter === REVIEW) return r.verdict === 'human_review';
    return true;
  });
  const selected = rows.find(r => r.creative.id === selectedId) ?? visible[0] ?? null;

  const filters: readonly RegisterFilter[] = [
    { id: ALL, label: t('exploitation.adcreatives.filter.all') },
    { id: CONFORM, label: t('exploitation.adcreatives.filter.conform') },
    { id: REWORK, label: t('exploitation.adcreatives.filter.rework') },
    { id: REVIEW, label: t('exploitation.adcreatives.filter.review') },
  ];

  const control = (r: CreativeRow): JSX.Element => {
    if (r.mismatches === null) return <Tag label={t('exploitation.adcreatives.control.unchecked')} muted />;
    return r.mismatches === 0
      ? <Tag label={t('exploitation.adcreatives.control.ok')} severity="valid" />
      : <Tag label={t('exploitation.adcreatives.control.mismatch', { count: r.mismatches })} severity="blocking" />;
  };
  const origin = (r: CreativeRow): string => t(r.origin === 'stored' ? 'exploitation.adcreatives.origin.stored' : 'exploitation.adcreatives.origin.received');

  const columns: readonly Column<CreativeRow>[] = [
    { id: 'id', header: t('exploitation.adcreatives.col.creative'), cell: r => r.creative.id },
    { id: 'placement', header: t('exploitation.ads.col.placement'), cell: r => r.placement_id },
    { id: 'format', header: t('exploitation.ads.spec.format'), cell: r => r.creative.format },
    { id: 'dpi', header: t('exploitation.adcreatives.col.dpi'), numeric: true, cell: r => String(r.creative.resolution_dpi) },
    { id: 'weight', header: t('exploitation.adcreatives.col.weight'), numeric: true, cell: r => formatNumber(r.creative.weight_bytes / MB, lang, 1) },
    { id: 'control', header: t('exploitation.adcreatives.col.control'), cell: control },
    { id: 'sanitation', header: t('exploitation.adcreatives.col.sanitation'), cell: r => t(`exploitation.ads.sanitation.${r.sanitation}`) },
    {
      id: 'verdict',
      header: t('exploitation.adcreatives.col.verdict'),
      cell: r => <Tag label={t(VERDICT_KEYS[r.verdict])} severity={VERDICT_SEVERITY[r.verdict]} />,
    },
  ];

  const sections = (r: CreativeRow): readonly InspectorSection[] => [
    {
      id: 'received',
      title: t('exploitation.adcreatives.section.received'),
      rows: [
        { id: 'format', label: t('exploitation.ads.spec.format'), value: r.creative.format },
        { id: 'dpi', label: t('exploitation.adcreatives.field.resolution'), value: String(r.creative.resolution_dpi), unit: 'dpi' },
        { id: 'safe', label: t('exploitation.ads.spec.safezone'), value: String(r.creative.safe_zone_mm), unit: 'mm' },
        { id: 'profile', label: t('exploitation.ads.spec.profile'), value: r.creative.color_profile },
        { id: 'weight', label: t('exploitation.adcreatives.field.weight'), value: formatNumber(r.creative.weight_bytes / MB, lang, 1), unit: 'Mo' },
      ],
    },
    ...(spec === null ? [] : [{
      id: 'spec',
      title: t('exploitation.adcreatives.section.spec'),
      note: t('exploitation.ads.spec.note'),
      rows: [
        { id: 'format', label: t('exploitation.ads.spec.format'), value: spec.format },
        { id: 'dpi', label: t('exploitation.ads.spec.resolution'), value: String(spec.min_resolution_dpi), unit: 'dpi' },
        { id: 'safe', label: t('exploitation.ads.spec.safezone'), value: String(spec.safe_zone_mm), unit: 'mm' },
        { id: 'profile', label: t('exploitation.ads.spec.profile'), value: spec.color_profile },
        { id: 'weight', label: t('exploitation.ads.spec.weight'), value: formatNumber(spec.max_weight_bytes / MB, lang, 1), unit: 'Mo' },
      ],
    }]),
    {
      id: 'computed',
      title: t('conception.sitesheet.section.computed'),
      rows: [
        {
          id: 'mismatches', label: t('exploitation.adcreatives.field.mismatches'),
          value: r.mismatches === null ? t('exploitation.adcreatives.control.unchecked') : String(r.mismatches), computed: true,
        },
        { id: 'sanitation', label: t('exploitation.adcreatives.col.sanitation'), value: t(`exploitation.ads.sanitation.${r.sanitation}`), computed: true },
        { id: 'origin', label: t('exploitation.adcreatives.col.origin'), value: origin(r) },
      ],
    },
  ];

  const inspector = selected === null
    ? <InspectorEmpty text={t('exploitation.adcreatives.inspector.empty')} />
    : (
      <Inspector
        title={selected.creative.id}
        subtitle={t('exploitation.adcreatives.inspector.subtitle', {
          placement: selected.placement_id,
          verdict: t(VERDICT_KEYS[selected.verdict]),
        })}
        sections={sections(selected)}
      >
        <section style={{ padding: '12px 16px' }}>
          {selected.renderable && selected.clean_svg !== undefined && (
            <SafeSvg
              className="az-svg-fit"
              role="img"
              aria-label={t('exploitation.adcreatives.preview.aria', { creative: selected.creative.id })}
              style={{ border: '1px solid var(--border-hairline)', borderRadius: 4, marginBottom: SPACE.sm, color: 'var(--text-primary)' }}
              profile="asset"
              markup={selected.clean_svg}
            />
          )}
          <FindingList findings={selected.findings} empty={t('exploitation.adcreatives.findings.none')} />
          <p style={{ margin: `${String(SPACE.sm)}px 0 0`, fontSize: TEXT.micro, color: 'var(--text-muted)' }}>
            {t('exploitation.adcreatives.inspector.note')}
          </p>
        </section>
      </Inspector>
    );

  return (
    <div>
      <RegistryStatus state={state} />
      {spec === null && (
        <div style={{ marginBottom: SPACE.lg }}>
          <StateBanner severity="info" message={t('exploitation.ads.nospec')} hint={t('exploitation.ads.nospec.hint')} />
        </div>
      )}
      <RegisterLayout
        title={t('exploitation.adcreatives.title')}
        summary={t('exploitation.adcreatives.summary', {
          count: rows.length,
          rework: rows.filter(r => r.mismatches !== null && r.mismatches > 0).length,
        })}
        filtersLabel={t('conception.register.filters')}
        filters={filters}
        filter={filter}
        onFilter={id => { setFilter(id); setSelectedId(null); }}
        shown={t('exploitation.adcreatives.shown', { count: visible.length })}
        inspector={inspector}
        note={t('exploitation.adcreatives.note')}
      >
        <DataTable
          columns={columns}
          rows={visible}
          rowKey={r => r.creative.id}
          empty={t('exploitation.adcreatives.empty')}
          onSelect={r => { setSelectedId(r.creative.id); }}
          selectedKey={selected?.creative.id}
        />
      </RegisterLayout>
    </div>
  );
}
