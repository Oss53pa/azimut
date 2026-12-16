import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../../../i18n/index.js';
import { Gallery } from '../../../app/gallery/Gallery.js';
import { F6_CATALOGUE, F6_STATES } from '../f6.js';

/**
 * T-0.13 — non-régression du balisage de la galerie, par état et par langue.
 *
 * Ce qui s'éprouve ici : la structure, les attributs d'état (désactivé,
 * erreur, chargement, survol, focus et actif forcés) et les textes, en
 * français et en anglais. Les teintes que la feuille d'états pose sont
 * comparées dans un navigateur (`tests/e2e/t-0-13-galerie-f6.spec.ts`).
 */
function render(lang: 'fr' | 'en'): string {
  return renderToStaticMarkup(createElement(I18nProvider, { defaultLang: lang, children: createElement(Gallery) }));
}

/** Le balisage d'une cellule, isolé : un écart se lit à l'entrée et à l'état près. */
function cells(markup: string): Record<string, string> {
  const out: Record<string, string> = {};
  const parts = markup.split('data-f6-cell="').slice(1);
  for (const part of parts) {
    const end = part.indexOf('"');
    out[part.slice(0, end)] = part.slice(end + 1);
  }
  return out;
}

describe('T-0.13 — galerie de F6, balisage', () => {
  const built = F6_CATALOGUE.filter(entry => entry.component !== null).map(entry => entry.key);

  for (const lang of ['fr', 'en'] as const) {
    it(`chaque composant construit, dans ses sept états, en ${lang}`, () => {
      const byCell = cells(render(lang));
      expect(Object.keys(byCell)).toHaveLength(built.length * F6_STATES.length);
      for (const key of built) {
        for (const state of F6_STATES) {
          expect(byCell[`${key}:${state}`], `${lang} ${key}:${state}`).toMatchSnapshot();
        }
      }
    });
  }

  it('les deux langues ne rendent pas le même texte', () => {
    expect(render('fr')).not.toBe(render('en'));
  });
});
