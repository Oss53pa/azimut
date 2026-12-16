import { type JSX } from 'react';
import { useI18n, type UiMessageKey } from '../../i18n/index.js';
import { F6_CATALOGUE, F6_STATES, type F6State } from '../../components/ui/f6.js';
import { LABEL_STYLE, SPACE, TEXT } from '../../components/ui/tokens.js';
import { GALLERY_ENTRIES } from './gallery-entries.js';

/**
 * T-0.13 — la galerie : chaque composant construit de la liste de F6, dans
 * ses sept états de F6.1, une ligne par composant, une colonne par état.
 *
 * Chaque cellule porte `data-f6-cell="<entrée>:<état>"`, que la
 * non-régression visuelle lit. Survol, focus et actif sont forcés par
 * `data-f6-force` sur la cellule, reporté par `markForced` sur un seul
 * élément — un geste réel n'atteint qu'un onglet, une entrée de menu, un
 * nœud — et que `states.css` traduit comme ce geste ; un
 * composant qui ne se manipule pas ne les force pas, il les montre identiques
 * au repos (ses parties, comme les boutons d'une boîte, ont leur propre ligne).
 *
 * Une boîte de dialogue se place en position fixe : la cellule qui la porte
 * est transformée, ce qui en fait le repère de la boîte (CSS Transforms).
 */
const FORCED: ReadonlySet<F6State> = new Set(['hover', 'focus', 'active']);
const CELL_WIDTH = 280;
const OVERLAY_HEIGHT = 240;
/** La hauteur réservée aux entrées qui flottent hors du flux : la cellule est leur repère. */
const FLOATING_HEIGHT: Partial<Record<string, number>> = { 'context-menu': 130, tooltip: 64 };

/**
 * Le geste que la galerie montre vise le premier élément manipulable de la
 * cellule qui n'est pas déjà sélectionné : survoler l'outil actif ou
 * l'onglet courant ne changerait rien de visible. Cet élément est marqué dans
 * chaque cellule de la ligne (`data-f6-target`), pour que le geste réel et
 * l'état forcé se comparent sur le même ; l'état forcé n'est posé que là.
 */
const TARGET = '[data-f6][data-f6-interactive]';
const UNSELECTED = ':not([aria-pressed="true"]):not([aria-selected="true"]):not([aria-checked="true"]):not([aria-current])';

function markForced(cell: HTMLDivElement | null): void {
  if (cell === null || cell.dataset.f6Manipulable !== 'true') return;
  const target = cell.querySelector(`${TARGET}${UNSELECTED}`) ?? cell.querySelector(TARGET);
  if (target === null) return;
  target.setAttribute('data-f6-target', '');
  const state = cell.dataset.f6Force;
  if (state !== undefined) target.setAttribute('data-f6-forced', state);
}

export function Gallery(): JSX.Element {
  const { t, lang } = useI18n();
  const built = F6_CATALOGUE.filter(entry => GALLERY_ENTRIES[entry.key] !== undefined);
  return (
    <main style={{ padding: SPACE.xl, background: 'var(--surface-page)', minHeight: '100vh' }}>
      <h1 style={{ fontSize: TEXT.title, margin: `0 0 ${String(SPACE.lg)}px` }}>{t('shell.gallery.title')}</h1>
      <div
        role="table"
        aria-label={t('shell.gallery.title')}
        style={{
          display: 'grid',
          gridTemplateColumns: `180px repeat(${String(F6_STATES.length)}, ${String(CELL_WIDTH)}px)`,
          gap: SPACE.md,
          alignItems: 'start',
        }}
      >
        <div role="row" style={{ display: 'contents' }}>
          <span role="columnheader" style={LABEL_STYLE}>{t('shell.gallery.component')}</span>
          {F6_STATES.map(state => (
            <span key={state} role="columnheader" style={LABEL_STYLE}>{t(`shell.gallery.state.${state}` as UiMessageKey)}</span>
          ))}
        </div>
        {built.map(entry => {
          const render = GALLERY_ENTRIES[entry.key];
          if (render === undefined) return null;
          const overlay = entry.family === 'overlay';
          return (
            <div key={entry.key} role="row" style={{ display: 'contents' }}>
              <span role="rowheader" style={{ fontSize: TEXT.small, color: 'var(--text-secondary)' }}>
                {t(`shell.gallery.entry.${entry.key.replace(/-/g, '_')}` as UiMessageKey)}
              </span>
              {F6_STATES.map(state => (
                <div
                  key={state}
                  role="cell"
                  ref={markForced}
                  data-f6-cell={`${entry.key}:${state}`}
                  data-f6-manipulable={entry.interactive ? 'true' : 'false'}
                  data-f6-force={entry.interactive && FORCED.has(state) ? state : undefined}
                  style={{
                    minWidth: 0,
                    padding: SPACE.sm,
                    ...(overlay ? { position: 'relative', height: OVERLAY_HEIGHT, transform: 'translateZ(0)', overflow: 'hidden' } : {}),
                    ...(FLOATING_HEIGHT[entry.key] !== undefined ? { position: 'relative', height: FLOATING_HEIGHT[entry.key] } : {}),
                  }}
                >
                  {render({ state, t, lang })}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </main>
  );
}
