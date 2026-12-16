import { type JSX } from 'react';
import type { Translate } from '../../i18n/index.js';
import type { F6Key, F6State } from '../../components/ui/f6.js';
import {
  AngleField, Button, DataTable, Dialog, MultiChoice, NumericField, Panel, SelectField,
  StateBanner, StatusBar, Tag, TextField, Toggle, Toolbar,
} from '../../components/ui/index.js';
import type { Column } from '../../components/ui/index.js';
import { GALLERY_ENTRIES_2 } from './gallery-entries-2.js';
import { GALLERY_ENTRIES_3 } from './gallery-entries-3.js';

/**
 * T-0.13 — ce que la galerie pose dans chaque composant, pour chaque état.
 *
 * Désactivé, erreur et chargement passent par les propriétés communes
 * (F6StateProps) ; survol, focus et actif sont forcés par la galerie autour
 * du composant, qui reçoit alors les mêmes propriétés qu'au repos.
 */
export type GallerySample = { readonly state: F6State; readonly t: Translate; readonly lang: string };
type Renderer = (sample: GallerySample) => JSX.Element;

function stateProps({ state, t }: GallerySample) {
  return {
    disabled: state === 'disabled',
    loading: state === 'loading',
    error: state === 'error' ? t('shell.gallery.sample.error') : undefined,
  };
}

const noop = (): void => undefined;

type SampleRow = { readonly code: string; readonly height: number };
const ROWS: readonly SampleRow[] = [{ code: 'S-01', height: 1600 }, { code: 'S-02', height: 2100 }];

function columns(t: Translate): readonly Column<SampleRow>[] {
  return [
    { id: 'code', header: t('shell.gallery.sample.table.code'), cell: row => row.code },
    { id: 'height', header: t('shell.gallery.sample.table.height'), numeric: true, cell: row => String(row.height) },
  ];
}

export const GALLERY_ENTRIES: Partial<Record<F6Key, Renderer>> = {
  'text-field': s => (
    <TextField {...stateProps(s)} label={s.t('shell.gallery.sample.label')} value={s.t('shell.gallery.sample.value')}
      hint={s.t('shell.gallery.sample.hint')} onChange={noop} />
  ),
  'numeric-field': s => (
    <NumericField {...stateProps(s)} label={s.t('shell.gallery.sample.width')} unit="mm" value={1200} onChange={noop} />
  ),
  'angle-field': s => (
    <AngleField {...stateProps(s)} label={s.t('shell.gallery.sample.heading')} value={90} onChange={noop} />
  ),
  select: s => (
    <SelectField {...stateProps(s)} label={s.t('shell.gallery.sample.level')} value="ground" onChange={noop}
      options={[
        { value: 'ground', label: s.t('shell.gallery.sample.level.ground') },
        { value: 'first', label: s.t('shell.gallery.sample.level.first') },
      ]} />
  ),
  switch: s => <Toggle {...stateProps(s)} label={s.t('shell.gallery.sample.switch')} checked onChange={noop} />,
  checkbox: s => (
    <MultiChoice {...stateProps(s)} label={s.t('shell.gallery.sample.languages')} selected={['fr']} onChange={noop}
      options={[
        { value: 'fr', label: s.t('shell.gallery.sample.lang.fr') },
        { value: 'en', label: s.t('shell.gallery.sample.lang.en') },
      ]} />
  ),
  panel: s => (
    <Panel {...stateProps(s)} title={s.t('shell.gallery.sample.panel')} note={s.t('shell.gallery.sample.panel.note')}>
      {s.t('shell.gallery.sample.panel.body')}
    </Panel>
  ),
  'data-table': s => (
    <DataTable {...stateProps(s)} columns={columns(s.t)} rows={ROWS} rowKey={row => row.code}
      caption={s.t('shell.gallery.sample.table.caption')} empty={s.t('shell.gallery.sample.table.empty')}
      onSelect={noop} selectedKey="S-02" />
  ),
  toolbar: s => (
    <Toolbar {...stateProps(s)} label={s.t('shell.gallery.sample.toolbar')} active="select" onSelect={noop}
      items={[
        { id: 'select', label: s.t('shell.gallery.sample.tool.select'), key: 'V' },
        { id: 'wall', label: s.t('shell.gallery.sample.tool.wall'), key: 'W' },
      ]} />
  ),
  'status-bar': s => (
    <StatusBar {...stateProps(s)} items={[
      { id: 'scale', label: s.t('shell.gallery.sample.status.scale'), value: '1:100' },
      { id: 'profile', label: s.t('shell.gallery.sample.status.profile'), value: s.t('shell.gallery.sample.status.profile.value') },
    ]} />
  ),
  'status-chip': s => <Tag {...stateProps(s)} label={s.t('shell.gallery.sample.chip')} severity="valid" />,
  banner: s => (
    <StateBanner {...stateProps(s)} severity="warning" code="FONT.NOT_EMBEDDABLE"
      message={s.t('shell.gallery.sample.banner')} hint={s.t('shell.gallery.sample.banner.hint')} />
  ),
  'button-primary': s => <Button {...stateProps(s)} rank="primary" onClick={noop}>{s.t('shell.gallery.sample.action')}</Button>,
  'button-secondary': s => <Button {...stateProps(s)} rank="secondary" onClick={noop}>{s.t('shell.gallery.sample.action')}</Button>,
  'button-quiet': s => <Button {...stateProps(s)} rank="quiet" onClick={noop}>{s.t('shell.gallery.sample.action')}</Button>,
  dialog: s => (
    <Dialog {...stateProps(s)} title={s.t('shell.gallery.sample.dialog')} onClose={noop} takeFocus={false}
      actions={(
        <>
          <Button rank="quiet" onClick={noop}>{s.t('shell.gallery.sample.dialog.cancel')}</Button>
          <Button rank="primary" onClick={noop}>{s.t('shell.gallery.sample.dialog.confirm')}</Button>
        </>
      )}>
      {s.t('shell.gallery.sample.dialog.body')}
    </Dialog>
  ),
  ...GALLERY_ENTRIES_2,
  ...GALLERY_ENTRIES_3,
};
