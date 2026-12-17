import { type JSX, useMemo, useState } from 'react';
import { isLocalInstant, isNodeKind, type TravelProfile } from '@azimut/core-model';
import { useSiteData } from '../context/useSiteData.js';
import { useI18n } from '../i18n/useI18n.js';
import type { UiMessageKey } from '../i18n/messages.js';
import { DataTable, Tag, TextField, StateBanner, SPACE, type Column } from '../components/ui/index.js';
import { RegisterLayout, Inspector, InspectorEmpty, type RegisterFilter } from '../app/templates/index.js';
import { ClosuresPanel } from './closures/ClosuresPanel.js';
import { ProfileForm } from './profiles/ProfileForm.js';
import { edgesClosedAt } from './closures/closure-rows.js';
import { profileRoutes, type ProfileRoutes } from '../domain/profile-routes.js';
import { formatNumber } from './register/format.js';

const ALL = 'all';
const ACCESSIBLE = 'accessible';
const EMPTY = '—';

type ProfileRow = { readonly profile: TravelProfile; readonly routes: ProfileRoutes | undefined };

/**
 * Module 03 — les profils de déplacement, au gabarit « registre ». Un profil
 * se lit par ses contraintes (types de passage exclus, accessibilité exigée,
 * horaires respectés) et par ce qu'elles font aux itinéraires du site :
 * combien aboutissent, combien restent sans solution, de combien ils
 * s'allongent face au profil de référence.
 */
export function ProfilesView(): JSX.Element {
  const site = useSiteData();
  const { t, lang } = useI18n();
  const [filter, setFilter] = useState(ALL);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // T-1.9 — le profil en cours de modification ; `null`, le formulaire en déclare un.
  const [editingId, setEditingId] = useState<string | null>(null);
  // A5.3 — instant simulé, heure locale du site : lu ici, jamais dans le moteur.
  const [instant, setInstant] = useState('');
  const at = isLocalInstant(instant) ? instant : undefined;

  const rows = useMemo<readonly ProfileRow[]>(() => {
    const routes = new Map(profileRoutes(site, at).map(r => [r.profileId, r]));
    return site.travel_profiles.map(profile => ({ profile, routes: routes.get(profile.id) }));
  }, [site, at]);
  const closedNow = useMemo(() => (at === undefined ? [] : edgesClosedAt(site, at)), [site, at]);

  const visible = filter === ALL ? rows : rows.filter(r => r.profile.require_accessible);
  const selected = rows.find(r => r.profile.id === selectedId) ?? visible[0] ?? null;
  const reference = site.travel_profiles[0];
  const editing = site.travel_profiles.find(p => p.id === editingId) ?? null;

  const kindLabel = (kind: string): string => (isNodeKind(kind)
    ? t(`conception.graph.node.kind.${kind}` as UiMessageKey)
    : kind);
  const constraints = (p: TravelProfile): string => {
    const parts = [
      ...(p.require_accessible ? [t('conception.profiles.constraint.accessible')] : []),
      ...p.excluded_edge_kinds.map(k => t('conception.profiles.constraint.without', { kind: kindLabel(k).toLocaleLowerCase(lang) })),
      ...(p.honor_hours ? [t('conception.profiles.constraint.hours')] : []),
    ];
    return parts.length === 0 ? t('conception.profiles.constraint.none') : parts.join(' · ');
  };
  const detour = (r: ProfileRoutes | undefined): string => (r?.meanDetour === null || r === undefined
    ? EMPTY
    : `${r.meanDetour >= 0 ? '+' : ''}${formatNumber(r.meanDetour * 100, lang, 1)} %`);

  const filters: readonly RegisterFilter[] = [
    { id: ALL, label: t('conception.profiles.filter.all') },
    { id: ACCESSIBLE, label: t('conception.profiles.filter.accessible') },
  ];

  const columns: readonly Column<ProfileRow>[] = [
    { id: 'key', header: t('conception.profiles.col.key'), cell: r => r.profile.key },
    { id: 'name', header: t('conception.profiles.col.name'), cell: r => r.profile.name },
    { id: 'constraints', header: t('conception.profiles.col.constraints'), cell: r => constraints(r.profile) },
    {
      id: 'routes',
      header: t('conception.profiles.col.routes'),
      numeric: true,
      cell: r => `${String(r.routes?.solved ?? 0)} / ${String(r.routes?.pairs ?? 0)}`,
    },
    {
      id: 'unsolved',
      header: t('conception.profiles.col.unsolved'),
      cell: r => ((r.routes?.unsolved ?? 0) > 0
        ? <Tag label={String(r.routes?.unsolved ?? 0)} severity="warning" />
        : '0'),
    },
    { id: 'detour', header: t('conception.profiles.col.detour'), numeric: true, cell: r => detour(r.routes) },
  ];

  const yesNo = (v: boolean): string => (v ? t('conception.placement.point.yes') : t('conception.placement.point.no'));

  const inspector = selected === null
    ? <InspectorEmpty text={t('conception.profiles.inspector.empty')} />
    : (
      <Inspector
        title={selected.profile.key}
        subtitle={selected.profile.id === reference?.id
          ? t('conception.profiles.inspector.reference', { name: selected.profile.name })
          : selected.profile.name}
        sections={[
          {
            id: 'constraints',
            title: t('conception.profiles.section.constraints'),
            rows: [
              { id: 'accessible', label: t('conception.profiles.field.accessible'), value: yesNo(selected.profile.require_accessible) },
              { id: 'hours', label: t('conception.profiles.field.hours'), value: yesNo(selected.profile.honor_hours) },
              ...selected.profile.excluded_edge_kinds.map(k => ({
                id: `x-${k}`, label: kindLabel(k), value: t('conception.profiles.field.excluded'),
              })),
            ],
          },
          {
            id: 'computed',
            title: t('conception.sitesheet.section.computed'),
            note: t('conception.profiles.section.computed.note'),
            rows: [
              { id: 'solved', label: t('conception.profiles.field.solved'), value: String(selected.routes?.solved ?? 0), computed: true },
              { id: 'unsolved', label: t('conception.profiles.col.unsolved'), value: String(selected.routes?.unsolved ?? 0), computed: true },
              { id: 'detour', label: t('conception.profiles.col.detour'), value: detour(selected.routes), computed: true },
            ],
          },
        ]}
      />
    );

  return (
    <div>
      <div style={{ maxWidth: 360, marginBottom: SPACE.lg }}>
        <TextField
          label={t('conception.closures.at.label')}
          value={instant}
          onChange={setInstant}
          hint={t('conception.closures.at.hint')}
          error={instant !== '' && at === undefined ? t('conception.closures.at.invalid') : undefined}
        />
      </div>
      {closedNow.length > 0 && (
        <div style={{ marginBottom: SPACE.lg }}>
          <StateBanner severity="warning" message={t('conception.closures.active', { count: closedNow.length })} />
        </div>
      )}
      <RegisterLayout
        title={t('conception.profiles.title')}
        summary={t('conception.profiles.summary', { count: rows.length, site: site.site.name })}
        filtersLabel={t('conception.register.filters')}
        filters={filters}
        filter={filter}
        onFilter={id => { setFilter(id); setSelectedId(null); }}
        shown={t('conception.profiles.shown', { count: visible.length })}
        inspector={inspector}
        note={t('conception.profiles.note')}
      >
        <DataTable
          columns={columns}
          rows={visible}
          rowKey={r => r.profile.id}
          empty={t('conception.profiles.empty')}
          onSelect={r => { setSelectedId(r.profile.id); }}
          selectedKey={selected?.profile.id}
        />
      </RegisterLayout>
      <div style={{ marginTop: SPACE.lg, maxWidth: 640 }}>
        <ProfileForm
          key={editing?.id ?? 'new'}
          profile={editing}
          selected={selected?.profile ?? null}
          onEdit={p => { setSelectedId(p.id); setEditingId(p.id); }}
          onNew={() => { setEditingId(null); }}
        />
      </div>
      <div style={{ marginTop: SPACE.lg }}>
        <ClosuresPanel />
      </div>
    </div>
  );
}
