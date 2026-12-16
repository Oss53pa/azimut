import { type JSX } from 'react';
import type { Translate } from '../../i18n/index.js';
import type { F6Key, F6State } from '../../components/ui/f6.js';
import {
  AnomalyRow, CharterRoleSelect, CollapsibleSection, ContextMenu, FilePicker, IconButton, Menu,
  Progress, RadioGroup, SearchField, Separator, SideSheet, SyncIndicator, Tabs, Tooltip, Tree,
} from '../../components/ui/index.js';
import type { TreeNode } from '../../components/ui/index.js';
import { SAMPLE_CHARTER_ROLES } from './gallery-charter.js';

/**
 * T-0.13, lot 2 — ce que la galerie pose dans les composants construits au
 * second lot. Même contrat que `gallery-entries.tsx`.
 */
type Sample = { readonly state: F6State; readonly t: Translate };
type Renderer = (sample: Sample) => JSX.Element;

function stateProps({ state, t }: Sample) {
  return {
    disabled: state === 'disabled',
    loading: state === 'loading',
    error: state === 'error' ? t('shell.gallery.sample.error') : undefined,
  };
}

const noop = (): void => undefined;

function treeNodes(t: Translate): readonly TreeNode[] {
  return [
    {
      id: 'building-a', label: t('shell.gallery.sample.tree.building_a'),
      children: [
        { id: 'ground', label: t('shell.gallery.sample.level.ground') },
        { id: 'first', label: t('shell.gallery.sample.level.first') },
      ],
    },
    { id: 'building-b', label: t('shell.gallery.sample.tree.building_b'), children: [{ id: 'b-ground', label: t('shell.gallery.sample.level.ground') }] },
  ];
}

const EXPANDED: ReadonlySet<string> = new Set(['building-a']);

export const GALLERY_ENTRIES_2: Partial<Record<F6Key, Renderer>> = {
  'charter-role-select': s => (
    <CharterRoleSelect {...stateProps(s)} label={s.t('shell.gallery.sample.role')} value="text" onChange={noop}
      roles={SAMPLE_CHARTER_ROLES.map(role => ({ ...role, label: s.t(role.labelKey) }))} />
  ),
  'radio-group': s => (
    <RadioGroup {...stateProps(s)} label={s.t('shell.gallery.sample.mount')} value="wall" onChange={noop}
      options={[
        { value: 'wall', label: s.t('shell.gallery.sample.mount.wall') },
        { value: 'ceiling', label: s.t('shell.gallery.sample.mount.ceiling') },
        { value: 'floor', label: s.t('shell.gallery.sample.mount.floor') },
      ]} />
  ),
  'search-field': s => (
    <SearchField {...stateProps(s)} label={s.t('shell.gallery.sample.search')} value="S-0" onChange={noop}
      placeholder={s.t('shell.gallery.sample.search.placeholder')} />
  ),
  'collapsible-section': s => (
    <CollapsibleSection {...stateProps(s)} title={s.t('shell.gallery.sample.section')} open onToggle={noop}>
      {s.t('shell.gallery.sample.section.body')}
    </CollapsibleSection>
  ),
  tree: s => (
    <Tree {...stateProps(s)} label={s.t('shell.gallery.sample.tree')} nodes={treeNodes(s.t)} expanded={EXPANDED}
      selected="ground" onToggle={noop} onSelect={noop} />
  ),
  tabs: s => (
    <Tabs {...stateProps(s)} label={s.t('shell.gallery.sample.tabs')} active="front" onSelect={noop}
      tabs={[
        { id: 'front', label: s.t('shell.gallery.sample.tab.front') },
        { id: 'back', label: s.t('shell.gallery.sample.tab.back') },
        { id: 'placement', label: s.t('shell.gallery.sample.tab.placement') },
      ]} />
  ),
  separator: s => <Separator {...stateProps(s)} />,
  'anomaly-row': s => (
    <AnomalyRow {...stateProps(s)} severity="blocking" severityLabel={s.t('shell.gallery.sample.anomaly.severity')}
      code="LAYOUT.CHAR_HEIGHT_BELOW_MIN" entity={s.t('shell.gallery.sample.anomaly.entity')}
      message={s.t('shell.gallery.sample.anomaly.message')} reference="LEGIBILITY.MIN_CHAR_HEIGHT" onOpen={noop} />
  ),
  tooltip: s => (
    <Tooltip {...stateProps(s)} text={s.t('shell.gallery.sample.tooltip')} open>
      <span style={{ fontFamily: 'var(--font-mono)' }}>{s.t('shell.gallery.sample.tooltip.trigger')}</span>
    </Tooltip>
  ),
  progress: s => (
    <Progress {...stateProps(s)} label={s.t('shell.gallery.sample.progress')} value={3 / 7}
      valueText={s.t('shell.gallery.sample.progress.value')} />
  ),
  'sync-indicator': s => (
    <SyncIndicator {...stateProps(s)} label={s.t('shell.sync.label')} value={s.t('shell.sync.synced')} severity="valid" />
  ),
  'icon-button': s => <IconButton {...stateProps(s)} label={s.t('shell.gallery.sample.icon')} icon="layers" onClick={noop} />,
  menu: s => (
    <Menu {...stateProps(s)} label={s.t('shell.gallery.sample.menu')} open onOpenChange={noop} onSelect={noop} takeFocus={false}
      items={[
        { id: 'pdf', label: s.t('shell.gallery.sample.menu.pdf') },
        { id: 'csv', label: s.t('shell.gallery.sample.menu.csv') },
        { id: 'kiosk', label: s.t('shell.gallery.sample.menu.kiosk'), disabled: true },
      ]} />
  ),
  'context-menu': s => (
    <ContextMenu {...stateProps(s)} label={s.t('shell.gallery.sample.context')} at={{ x: 8, y: 8 }}
      onSelect={noop} onClose={noop} takeFocus={false}
      items={[
        { id: 'edit', label: s.t('shell.gallery.sample.context.edit') },
        { id: 'duplicate', label: s.t('shell.gallery.sample.context.duplicate') },
        { id: 'remove', label: s.t('shell.gallery.sample.context.remove') },
      ]} />
  ),
  'side-sheet': s => (
    <SideSheet {...stateProps(s)} title={s.t('shell.gallery.sample.sheet')} closeLabel={s.t('shell.gallery.sample.sheet.close')}
      onClose={noop} takeFocus={false}>
      {s.t('shell.gallery.sample.sheet.body')}
    </SideSheet>
  ),
  'file-picker': s => (
    <FilePicker {...stateProps(s)} label={s.t('shell.gallery.sample.file')} actionLabel={s.t('shell.gallery.sample.file.action')}
      status={s.t('shell.gallery.sample.file.status')} hint={s.t('shell.gallery.sample.file.hint')}
      accept="application/pdf,image/png,image/jpeg" onFiles={noop} />
  ),
};
