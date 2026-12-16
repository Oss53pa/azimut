import { type JSX, useMemo, useState } from 'react';
import { useSiteData } from '../context/useSiteData.js';
import { useI18n } from '../i18n/useI18n.js';
import { DataTable, Tag, StateBanner, SPACE, TEXT, type Column } from '../components/ui/index.js';
import { RegisterLayout, Inspector, InspectorEmpty, type RegisterFilter } from '../app/templates/index.js';
import { useCommandWrite } from '../state/use-command-write.js';
import { siteLabels } from './register/labels.js';
import { faceSlots, slotKey, type FaceSlot } from './faces/face-slots.js';
import { FaceForm } from './faces/FaceForm.js';
import { DimensionsForm } from './faces/DimensionsForm.js';
import { FaceBlocks } from './faces/FaceBlocks.js';
import { FacePreview } from './faces/FacePreview.js';
import { FindingList } from './message-schedule/FindingList.js';

const ALL = 'all';
const DECLARED = 'declared';
const UNDECLARED = 'undeclared';

/**
 * Module 04 — les faces des supports (A5.6), au gabarit « registre » : une
 * ligne par face que la typologie prévoit, déclarée ou non. L'inspecteur
 * déclare la face ou modifie son gabarit et ses langues, par commande ; le
 * site se relit ensuite. Sans base configurée, la saisie est inactive.
 */
export function SupportFacesView(): JSX.Element {
  const site = useSiteData();
  const { t, lang } = useI18n();
  const write = useCommandWrite();
  const labels = useMemo(() => siteLabels(site, lang), [site, lang]);
  const rows = useMemo(() => faceSlots(site), [site]);
  const [filter, setFilter] = useState(ALL);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const visible = rows.filter(r => {
    if (filter === DECLARED) return r.face !== undefined;
    if (filter === UNDECLARED) return r.face === undefined;
    return true;
  });
  const selected = rows.find(r => slotKey(r) === selectedKey) ?? visible[0] ?? null;
  // A5.6 — la face nomme son gabarit par sa clé, qui est aussi son nom.
  const templateName = (key: string | undefined): string =>
    key ?? t('conception.supportfaces.template.inherited');
  const level = (r: FaceSlot): string => {
    const id = labels.nodeLevel(r.support.node_id);
    return id === null ? '—' : labels.level(id);
  };

  const filters: readonly RegisterFilter[] = [
    { id: ALL, label: t('conception.supportfaces.filter.all') },
    { id: DECLARED, label: t('conception.supportfaces.filter.declared') },
    { id: UNDECLARED, label: t('conception.supportfaces.filter.undeclared') },
  ];
  const state = (r: FaceSlot): JSX.Element => {
    if (r.outOfRange) return <Tag label={t('conception.supportfaces.state.outofrange')} severity="blocking" />;
    if (r.face === undefined) return <Tag label={t('conception.supportfaces.state.undeclared')} severity="warning" />;
    return <Tag label={t('conception.supportfaces.state.declared')} severity="valid" />;
  };
  const langsOf = (r: FaceSlot): string => (r.face?.langs === undefined || r.face.langs.length === 0
    ? t('conception.supportfaces.langs.none')
    : r.face.langs.join(' · '));

  const columns: readonly Column<FaceSlot>[] = [
    { id: 'support', header: t('conception.supportfaces.col.support'), cell: r => r.support.code ?? r.support.id },
    { id: 'level', header: t('conception.supportfaces.col.level'), cell: level },
    { id: 'face', header: t('conception.supportfaces.col.face'), numeric: true, cell: r => String(r.faceIndex) },
    { id: 'template', header: t('conception.supportfaces.col.template'), cell: r => (r.face === undefined ? '—' : templateName(r.face.template_key)) },
    { id: 'langs', header: t('conception.supportfaces.col.langs'), cell: r => (r.face === undefined ? '—' : langsOf(r)) },
    { id: 'blocks', header: t('conception.supportfaces.col.blocks'), numeric: true, cell: r => String(r.blocks) },
    { id: 'state', header: t('conception.supportfaces.col.state'), cell: state },
  ];

  const inspector = selected === null
    ? <InspectorEmpty text={t('conception.supportfaces.inspector.empty')} />
    : (
      <Inspector
        title={`${selected.support.code ?? selected.support.id} · ${String(selected.faceIndex)}`}
        subtitle={t('conception.supportfaces.inspector.subtitle', { face: selected.faceIndex, node: labels.node(selected.support.node_id) })}
        sections={[]}
      >
        <FacePreview support={selected.support} faceIndex={selected.faceIndex} />
        <FaceForm key={`${slotKey(selected)}:${selected.face?.id ?? 'new'}`} slot={selected} write={write} />
        <DimensionsForm key={`dims:${selected.support.id}`} support={selected.support} write={write} />
        {selected.face === undefined
          ? <p style={{ margin: 0, padding: '0 16px 12px', fontSize: TEXT.small, color: 'var(--text-muted)' }}>{t('conception.faceblocks.undeclared')}</p>
          : <FaceBlocks key={selected.face.id} face={selected.face} write={write} />}
      </Inspector>
    );

  return (
    <div>
      {write.readonly && (
        <div style={{ marginBottom: SPACE.lg }}>
          <StateBanner severity="info" message={t('conception.supportfaces.form.readonly')} />
        </div>
      )}
      {write.done !== null && (
        <div style={{ marginBottom: SPACE.lg }}>
          <StateBanner severity="valid" message={t(write.done)} />
          {write.warnings.length > 0 && (
            <div style={{ marginTop: SPACE.sm }}>
              <FindingList findings={write.warnings} empty="" />
            </div>
          )}
        </div>
      )}
      <RegisterLayout
        title={t('conception.supportfaces.title')}
        summary={t('conception.supportfaces.summary', { count: rows.length, declared: rows.filter(r => r.face !== undefined).length })}
        filtersLabel={t('conception.register.filters')}
        filters={filters}
        filter={filter}
        onFilter={id => { setFilter(id); setSelectedKey(null); }}
        shown={t('conception.supportfaces.shown', { count: visible.length })}
        inspector={inspector}
        note={t('conception.supportfaces.note')}
      >
        <DataTable
          columns={columns}
          rows={visible}
          rowKey={slotKey}
          empty={t('conception.supportfaces.empty')}
          onSelect={r => { setSelectedKey(slotKey(r)); write.clear(); }}
          selectedKey={selected === null ? undefined : slotKey(selected)}
        />
      </RegisterLayout>
    </div>
  );
}
