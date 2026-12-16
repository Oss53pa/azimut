import { type JSX } from 'react';
import type { F6Key } from '../../components/ui/f6.js';
import {
  Guides, Minimap, Rulers, SelectionFrame, TransformHandles, WorkView,
} from '../../viewport/workspace/index.js';
import type { HandleId } from '../../viewport/workspace/index.js';
import { formatNumber } from '../../views/register/format.js';
import type { GallerySample } from './gallery-entries.js';
import { MINIMAP, OUTLINES, SELECTED, VIEW, VIEWPORT, ZOOMED } from './gallery-scene.js';
import { Scene, Surface } from './gallery-surface.js';

/**
 * T-0.13, lot 3 — ce que la galerie pose dans la zone de travail : un niveau
 * fictif de deux cellules, en mètres, porté dans la vue par la transformation
 * unique. Hors de la ligne « vue », le composant éprouvé est posé sur une
 * surface d'exemple qui n'est pas une entrée de F6 : le geste forcé de la
 * galerie le vise, lui, et non la vue qui le porte.
 */
type Renderer = (sample: GallerySample) => JSX.Element;

function stateProps({ state, t }: GallerySample) {
  return {
    disabled: state === 'disabled',
    loading: state === 'loading',
    error: state === 'error' ? t('shell.gallery.sample.error') : undefined,
  };
}

const noop = (): void => undefined;

function handleLabels(t: GallerySample['t']): Readonly<Record<HandleId, string>> {
  return {
    nw: t('shell.gallery.sample.handle.nw'), n: t('shell.gallery.sample.handle.n'),
    ne: t('shell.gallery.sample.handle.ne'), e: t('shell.gallery.sample.handle.e'),
    se: t('shell.gallery.sample.handle.se'), s: t('shell.gallery.sample.handle.s'),
    sw: t('shell.gallery.sample.handle.sw'), w: t('shell.gallery.sample.handle.w'),
  };
}

export const GALLERY_ENTRIES_3: Partial<Record<F6Key, Renderer>> = {
  view: s => (
    <WorkView {...stateProps(s)} label={s.t('shell.gallery.sample.view')} view={VIEW} viewport={VIEWPORT}
      onPan={noop} onZoom={noop}>
      <Scene />
    </WorkView>
  ),
  'selection-frame': s => (
    <Surface><SelectionFrame {...stateProps(s)} bounds={SELECTED} view={VIEW} viewport={VIEWPORT} /></Surface>
  ),
  'transform-handles': s => (
    <Surface>
      <SelectionFrame bounds={SELECTED} view={VIEW} viewport={VIEWPORT} />
      <TransformHandles {...stateProps(s)} bounds={SELECTED} view={VIEW} viewport={VIEWPORT}
        label={s.t('shell.gallery.sample.handles')} labels={handleLabels(s.t)} onGrab={noop} onNudge={noop} />
    </Surface>
  ),
  guides: s => (
    <Surface>
      <Guides {...stateProps(s)} view={VIEW} viewport={VIEWPORT}
        guides={[{ id: 'east-a', axis: 'x', at_m: 12 }, { id: 'north-a', axis: 'y', at_m: 8 }]} />
    </Surface>
  ),
  rulers: s => (
    <Surface>
      <Rulers {...stateProps(s)} view={VIEW} viewport={VIEWPORT} unit={s.t('shell.gallery.sample.unit_m')}
        format={(value, decimals) => formatNumber(value, s.lang, decimals)} />
    </Surface>
  ),
  minimap: s => (
    <Minimap {...stateProps(s)} label={s.t('shell.gallery.sample.minimap')} outlines={OUTLINES} size={MINIMAP}
      view={ZOOMED} viewport={VIEWPORT} onRecenter={noop} />
  ),
};
