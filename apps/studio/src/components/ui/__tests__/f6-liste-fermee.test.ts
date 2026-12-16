import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ui from '../index.js';
import { F6_CATALOGUE, F6_FAMILIES, F6_INTERNAL_EXPORTS } from '../f6.js';
import { GALLERY_ENTRIES } from '../../../app/gallery/gallery-entries.js';

/**
 * T-0.13 — « Aucun composant hors de la liste » (F6, F15).
 *
 * `components/ui` n'exporte que les composants que la table de F6 nomme, plus
 * l'enveloppe commune des champs ; chaque fichier de composant n'y déclare que
 * ceux-là ; chaque composant construit a sa ligne dans la galerie, et la
 * galerie n'en montre aucun autre.
 */
const HERE = dirname(fileURLToPath(import.meta.url));
const UI_DIR = resolve(HERE, '..');
const NAMED: ReadonlySet<string> = new Set<string>([
  ...F6_CATALOGUE.flatMap(entry => (entry.component === null ? [] : [entry.component])),
  ...F6_INTERNAL_EXPORTS,
]);

/** Un composant React : un export dont le nom commence par une majuscule et qui est une fonction. */
const isComponentName = (name: string): boolean => /^[A-Z][a-z]/.test(name);

describe('T-0.13 — la liste fermée de F6', () => {
  it('recopie F6 : six familles, trente-huit entrées, aucune en double', () => {
    const counts = F6_FAMILIES.map(family => F6_CATALOGUE.filter(entry => entry.family === family).length);
    expect(counts).toEqual([9, 8, 6, 6, 3, 6]);
    expect(new Set(F6_CATALOGUE.map(entry => entry.key)).size).toBe(F6_CATALOGUE.length);
  });

  it('components/ui n’exporte aucun composant hors de la liste', () => {
    const exported = Object.entries(ui)
      .filter(([name, value]) => isComponentName(name) && typeof value === 'function')
      .map(([name]) => name);
    expect(exported.filter(name => !NAMED.has(name))).toEqual([]);
  });

  it('aucun fichier de components/ui ne déclare de composant hors de la liste', () => {
    const declared = readdirSync(UI_DIR)
      .filter(file => file.endsWith('.tsx'))
      .flatMap(file => [...readFileSync(resolve(UI_DIR, file), 'utf-8')
        .matchAll(/^export function ([A-Z]\w*)/gm)].map(m => `${file}:${m[1] ?? ''}`));
    expect(declared.filter(entry => !NAMED.has(entry.split(':')[1] ?? ''))).toEqual([]);
  });

  it('chaque entrée construite désigne un export réel', () => {
    const missing = F6_CATALOGUE
      .filter(entry => entry.component !== null && typeof (ui as Record<string, unknown>)[entry.component] !== 'function')
      .map(entry => entry.key);
    expect(missing).toEqual([]);
  });

  it('la galerie montre exactement les entrées construites', () => {
    const built = F6_CATALOGUE.filter(entry => entry.component !== null).map(entry => entry.key).sort();
    expect(Object.keys(GALLERY_ENTRIES).sort()).toEqual(built);
  });
});
