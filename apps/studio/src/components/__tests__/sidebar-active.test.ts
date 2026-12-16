import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../../i18n/index.js';
import { Sidebar } from '../Sidebar.js';
import type { ViewId } from '../../views.js';

/**
 * L'entrée active de la barre latérale dit ce qui est à l'écran. Sans site
 * ouvert, le choix du site occupe la zone principale : aucune entrée n'est
 * active, ni « Accueil » ni un module.
 */
function render(currentView: ViewId | null): string {
  return renderToStaticMarkup(createElement(I18nProvider, null, createElement(Sidebar, {
    currentView,
    onNavigate: () => undefined,
    collapsed: false,
    onToggleCollapsed: () => undefined,
    showMembers: true,
  })));
}

describe('Sidebar — entrée active', () => {
  it('marque l’accueil quand il est à l’écran', () => {
    expect(render('dashboard').match(/aria-current="page"/g)).toHaveLength(1);
  });

  it('ne marque aucune entrée quand aucune ne désigne l’écran', () => {
    const html = render(null);
    expect(html).not.toContain('aria-current');
    expect(html).not.toContain('var(--surface-sunken)');
  });

  it('marque les membres sans site ouvert', () => {
    expect(render('members').match(/aria-current="page"/g)).toHaveLength(1);
  });
});
