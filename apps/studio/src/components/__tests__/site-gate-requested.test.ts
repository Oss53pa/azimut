import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../../i18n/index.js';
import { createRepository } from '../../data/index.js';
import type { AsyncState, SiteSummary } from '../../data/index.js';
import { RepositoryError } from '../../data/index.js';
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

  it('fond l’écran demandé et le dépôt vide en un seul bandeau', () => {
    const html = render('shell.shell.nav.home');
    expect(html).toContain('« Accueil » porte sur un site, et le dépôt n’en contient aucun.');
    expect(html).toContain('Dès qu’un site y est créé et ouvert, « Accueil » s’affiche.');
    expect(html).not.toContain('Le dépôt ne contient aucun site.');
    expect(html.match(/role="(status|alert)"/g)).toHaveLength(1);
  });

  it('garde le bandeau du dépôt vide quand rien n’a été demandé', () => {
    expect(render()).toContain('Le dépôt ne contient aucun site.');
  });

  it('décrit le dépôt lu, pas les sites de référence', () => {
    const html = renderToStaticMarkup(createElement(I18nProvider, null, createElement(SiteGate, {
      repository: createRepository({ VITE_AZIMUT_API_URL: 'https://exemple.test/rest/v1', VITE_AZIMUT_API_KEY: 'clef' }),
      siteState: { status: 'idle' },
      listState: EMPTY,
      onOpenSite: () => undefined,
      onRetry: () => undefined,
    })));
    expect(html).toContain('Les sites viennent du dépôt indiqué ci-dessus.');
    expect(html).not.toContain('sert les sites de référence');
  });

  it('garde la note des sites de référence sans dépôt configuré', () => {
    expect(render()).toContain('sert les sites de référence');
  });

  it('nomme l’écran demandé dans le bandeau de chargement, sans second bandeau', () => {
    const html = renderToStaticMarkup(createElement(I18nProvider, null, createElement(SiteGate, {
      repository: createRepository({}),
      siteState: { status: 'loading' },
      listState: { status: 'loading' },
      onOpenSite: () => undefined,
      onRetry: () => undefined,
      requestedLabelKey: 'shell.shell.nav.home',
    })));
    expect(html).toContain('Chargement depuis le dépôt');
    expect(html).toContain('« Accueil » s’affichera dès que le site sera chargé.');
    expect(html.match(/role="(status|alert)"/g)).toHaveLength(1);
  });

  it('garde le bandeau de chargement nu quand rien n’a été demandé', () => {
    const html = renderToStaticMarkup(createElement(I18nProvider, null, createElement(SiteGate, {
      repository: createRepository({}),
      siteState: { status: 'loading' },
      listState: { status: 'loading' },
      onOpenSite: () => undefined,
      onRetry: () => undefined,
    })));
    expect(html).toContain('Chargement depuis le dépôt');
    expect(html).not.toContain('s’affichera dès que');
  });

  it('nomme l’écran demandé dans le bandeau d’échec, après la consigne', () => {
    const html = renderToStaticMarkup(createElement(I18nProvider, null, createElement(SiteGate, {
      repository: createRepository({}),
      siteState: { status: 'failed', error: new RepositoryError('offline', 'site') },
      listState: EMPTY,
      onOpenSite: () => undefined,
      onRetry: () => undefined,
      requestedLabelKey: 'shell.shell.nav.home',
    })));
    expect(html).toContain('« Accueil » s’affichera dès qu’un site sera ouvert.');
    expect(html.match(/role="(status|alert)"/g)).toHaveLength(1);
  });
});
