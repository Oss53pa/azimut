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

/**
 * Les identifiants que React engendre dépendent de la place de la cellule
 * dans l'arbre : ajouter une ligne les décalerait tous. On les renumérote
 * dans chaque cellule, par ordre d'apparition.
 */
function stableIds(cell: string): string {
  const seen = new Map<string, string>();
  return cell.replace(/:R[0-9a-zA-Z]+:/g, id => {
    const known = seen.get(id);
    if (known !== undefined) return known;
    const next = `:id${String(seen.size)}:`;
    seen.set(id, next);
    return next;
  });
}

/** Le balisage d'une cellule, isolé : un écart se lit à l'entrée et à l'état près. */
function cells(markup: string): Record<string, string> {
  const out: Record<string, string> = {};
  const parts = markup.split('data-f6-cell="').slice(1);
  for (const part of parts) {
    const end = part.indexOf('"');
    // Une cellule s'arrête où commence la suivante, ou la ligne suivante.
    const stops = ['<div role="cell"', '<div role="row"'].map(stop => part.indexOf(stop)).filter(at => at >= 0);
    const last = stops.length > 0 ? Math.min(...stops) : part.length;
    out[part.slice(0, end)] = stableIds(part.slice(end + 1, last));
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
          expect(byCell[`${key}:${state}`]).toMatchSnapshot(`${key}:${state}`);
        }
      }
    });
  }

  it('les deux langues ne rendent pas le même texte', () => {
    expect(render('fr')).not.toBe(render('en'));
  });
});
