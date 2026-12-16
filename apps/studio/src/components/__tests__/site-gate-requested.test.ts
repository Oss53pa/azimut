import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../../i18n/index.js';
import { createRepository } from '../../data/index.js';
import type { AsyncState, SiteSummary } from '../../data/index.js';
import type { UiMessageKey } from '../../i18n/messages.js';
import { SiteGate } from '../SiteGate.js';

/**
 * Un écran demandé sans site ouvert n'est pas ignoré : le choix du site le
 * nomme, et dit ce qui se passera une fois un site ouvert.
 */
const EMPTY: AsyncState<readonly SiteSummary[]> = { status: 'ready', value: [] };

function render(requestedLabelKey?: UiMessageKey): string {
  return renderToStaticMarkup(createElement(I18nProvider, null, createElement(SiteGate, {
    repository: createRepository({}),
    siteState: { status: 'idle' },
    listState: EMPTY,
    onOpenSite: () => undefined,
    onRetry: () => undefined,
    requestedLabelKey,
  })));
}

describe('SiteGate — écran demandé', () => {
  it('ne dit rien quand rien n’a été demandé', () => {
    expect(render()).not.toContain('porte sur un site');
  });

  it('nomme l’écran demandé, et ce qui suivra l’ouverture d’un site', () => {
    const html = render('shell.shell.nav.home');
    expect(html).toContain('« Accueil » porte sur un site');
    expect(html).toContain('Dès qu’un site est ouvert, « Accueil » s’affiche');
  });
});
