import { type JSX, useMemo, useState } from 'react';
import { useSiteData } from '../context/useSiteData.js';
import { useSiteWayfinding } from '../context/useSiteWayfinding.js';
import { useI18n } from '../i18n/useI18n.js';
import { DataTable, Tag, StateBanner, type Column, type Severity } from '../components/ui/index.js';
import { RegisterLayout, Inspector, InspectorEmpty, type RegisterFilter } from '../app/templates/index.js';
import { staggeringPlan, type StaggeringSequence } from '../domain/staggering.js';
import { buildScheduleModel, declaredInformationLevels, NO_WAYFINDING_RULES } from './message-schedule/schedule-model.js';
import { siteLabels } from './register/labels.js';
import { UntypedSupportsBanner } from './signage/UntypedSupportsBanner.js';
import { formatNumber } from './register/format.js';

const ALL = 'all';

type Continuity = 'continuous' | 'broken' | 'unannounced';

function continuityOf(s: StaggeringSequence): Continuity {
  if (s.breaks.length > 0) return 'broken';
  const points = s.steps.filter(step => !step.arrival);
  if (points.length > 0 && points.every(step => !step.announced)) return 'unannounced';
  return 'continuous';
}

const CONTINUITY_SEVERITY: Readonly<Record<Continuity, Severity>> = {
  continuous: 'valid',
  broken: 'blocking',
  unannounced: 'warning',
};

/**
 * Module 02 — le plan de jalonnement (H2.4), au gabarit « registre » : un
 * parcours par ligne, de chaque entrée vers chaque destination, et la suite de
 * ses points de décision avec ce que le tableau des messages y annonce.
 */
export function StaggeringView(): JSX.Element {
  const site = useSiteData();
  const { t, lang } = useI18n();
  const wayfinding = useSiteWayfinding();
  const profile = site.travel_profiles[0];
  const [filter, setFilter] = useState(ALL);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const labels = useMemo(() => siteLabels(site, lang), [site, lang]);

  const plan = useMemo(() => {
    if (profile === undefined) return null;
    // Le même tableau que l'écran « Messages » calcule par défaut : première
    // typologie, aucune règle plafond, niveaux d'information déclarés.
    const model = buildScheduleModel(site, profile, {
      supportTypeKey: site.support_types[0]?.key ?? '',
      version: 1,
      rules: NO_WAYFINDING_RULES,
      informationLevels: declaredInformationLevels(site, wayfinding.registry.information_levels),
      lang,
    });
    return staggeringPlan(site, profile, model.schedule);
  }, [site, profile, lang, wayfinding]);

  if (profile === undefined || plan === null) {
    return <StateBanner severity="warning" message={t('conception.staggering.noprofile')} />;
  }

  const origins = [...new Set(plan.sequences.map(s => s.originNodeId))];
  const visible = filter === ALL ? plan.sequences : plan.sequences.filter(s => s.originNodeId === filter);
  const selected = plan.sequences.find(s => s.id === selectedId) ?? visible[0] ?? null;
  const broken = plan.sequences.filter(s => s.breaks.length > 0).length;

  const filters: readonly RegisterFilter[] = [
    { id: ALL, label: t('conception.staggering.filter.all') },
    ...origins.map(id => ({ id, label: t('conception.staggering.filter.from', { origin: labels.node(id) }) })),
  ];

  const columns: readonly Column<StaggeringSequence>[] = [
    { id: 'origin', header: t('conception.staggering.col.origin'), cell: s => labels.node(s.originNodeId) },
    { id: 'destination', header: t('conception.staggering.col.destination'), cell: s => labels.destination(s.destinationId) },
    { id: 'points', header: t('conception.staggering.col.points'), numeric: true, cell: s => String(s.steps.length - 1) },
    {
      id: 'announced',
      header: t('conception.staggering.col.announced'),
      numeric: true,
      cell: s => `${String(s.steps.filter(x => !x.arrival && x.announced).length)} / ${String(s.steps.length - 1)}`,
    },
    { id: 'length', header: t('conception.staggering.col.length'), numeric: true, cell: s => formatNumber(s.lengthM, lang, 2) },
    {
      id: 'continuity',
      header: t('conception.staggering.col.continuity'),
      cell: s => {
        const c = continuityOf(s);
        return <Tag label={t(`conception.staggering.continuity.${c}`)} severity={CONTINUITY_SEVERITY[c]} />;
      },
    },
  ];

  const inspector = selected === null
    ? <InspectorEmpty text={t('conception.staggering.inspector.empty')} />
    : (
      <Inspector
        title={labels.destination(selected.destinationId)}
        subtitle={t('conception.staggering.inspector.subtitle', { origin: labels.node(selected.originNodeId), profile: profile.name })}
        sections={[
          {
            id: 'steps',
            title: t('conception.staggering.section.steps'),
            rows: selected.steps.map((step, i) => ({
              id: `${step.nodeId}-${String(i)}`,
              label: labels.node(step.nodeId),
              value: step.arrival
                ? t('conception.staggering.step.arrival')
                : step.announced ? t('conception.staggering.step.announced') : t('conception.staggering.step.silent'),
            })),
          },
          {
            id: 'computed',
            title: t('conception.sitesheet.section.computed'),
            note: t('conception.staggering.section.computed.note'),
            rows: [
              { id: 'length', label: t('conception.staggering.field.length'), value: formatNumber(selected.lengthM, lang, 2), unit: 'm', computed: true },
              { id: 'points', label: t('conception.staggering.col.points'), value: String(selected.steps.length - 1), computed: true },
              { id: 'breaks', label: t('conception.staggering.field.breaks'), value: String(selected.breaks.length), computed: true },
            ],
          },
        ]}
      />
    );

  return (
    <div>
      <UntypedSupportsBanner assumedTypeKey={site.support_types[0]?.key ?? ''} />
      <RegisterLayout
        title={t('conception.staggering.title')}
        summary={t('conception.staggering.summary', { sequences: plan.sequences.length, points: plan.decisionPoints, broken })}
        filtersLabel={t('conception.register.filters')}
        filters={filters}
        filter={filter}
        onFilter={id => { setFilter(id); setSelectedId(null); }}
        shown={t('conception.staggering.shown', { count: visible.length })}
        inspector={inspector}
        note={t('conception.staggering.note')}
      >
        <DataTable
          columns={columns}
          rows={visible}
          rowKey={s => s.id}
          empty={t('conception.staggering.empty')}
          onSelect={s => { setSelectedId(s.id); }}
          selectedKey={selected?.id}
        />
      </RegisterLayout>
    </div>
  );
}
