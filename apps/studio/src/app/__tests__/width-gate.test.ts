import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../../i18n/index.js';
import { WidthGate } from '../WidthGate.js';
import { MIN_DESIGN_WIDTH_PX, isTooNarrow } from '../workstation.js';

/**
 * F12 — sous 1366 pixels, l'application de conception cède la place à un
 * message ; elle reste montée, masquée, pour ne rien perdre du travail en cours.
 */
function render(width: number): string {
  return renderToStaticMarkup(createElement(I18nProvider, null,
    createElement(WidthGate, { width, children: createElement('p', null, 'atelier') })));
}

describe('F12 — largeur minimale de l’application de conception', () => {
  it('vaut 1366 pixels, la valeur de F12', () => {
    expect(MIN_DESIGN_WIDTH_PX).toBe(1366);
    expect(isTooNarrow(1365)).toBe(true);
    expect(isTooNarrow(1366)).toBe(false);
  });

  it('montre l’application sans message à la largeur minimale', () => {
    const html = render(1366);
    expect(html).toContain('atelier');
    expect(html).not.toContain('Fenêtre trop étroite');
    expect(html).toContain('display:contents');
  });

  it('dit la contrainte en dessous, et garde l’application montée mais masquée', () => {
    const html = render(390);
    expect(html).toContain('Fenêtre trop étroite');
    expect(html).toContain('au moins 1366 pixels');
    expect(html).toContain('Largeur actuelle : 390 pixels');
    expect(html).toContain('atelier');
    expect(html).toContain('display:none');
    expect(html).toContain('aria-hidden="true"');
  });
});
