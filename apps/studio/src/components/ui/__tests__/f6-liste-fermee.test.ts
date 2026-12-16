import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ui from '../index.js';
import * as workspace from '../../../viewport/workspace/index.js';
import { F6_CATALOGUE, F6_FAMILIES, F6_INTERNAL_EXPORTS } from '../f6.js';
import { GALLERY_ENTRIES } from '../../../app/gallery/gallery-entries.js';

/**
 * T-0.13 — « Aucun composant hors de la liste » (F6, F15).
 *
 * `components/ui` n'exporte que les composants que la table de F6 nomme, plus
 * l'enveloppe commune des champs ; chaque fichier de composant n'y déclare que
 * ceux-là ; chaque composant construit a sa ligne dans la galerie, et la
 * galerie n'en montre aucun autre. La famille « zone de travail » vit sous
 * `viewport/workspace` (F15), tenue de la même façon, et nulle part ailleurs.
 */
const HERE = dirname(fileURLToPath(import.meta.url));
const UI_DIR = resolve(HERE, '..');
const WORKSPACE_DIR = resolve(HERE, '../../../viewport/workspace');
const WORKSPACE: ReadonlySet<string> = new Set(
  F6_CATALOGUE.flatMap(entry => (entry.family === 'workspace' && entry.component !== null ? [entry.component] : [])),
);
const NAMED: ReadonlySet<string> = new Set<string>([
  ...F6_CATALOGUE.flatMap(entry => (entry.component === null ? [] : [entry.component])),
  ...F6_INTERNAL_EXPORTS,
]);

/** Un composant React : un export dont le nom commence par une majuscule et qui est une fonction. */
const isComponentName = (name: string): boolean => /^[A-Z][a-z]/.test(name);

const exportedComponents = (module: Readonly<Record<string, unknown>>): readonly string[] => Object.entries(module)
  .filter(([name, value]) => isComponentName(name) && typeof value === 'function')
  .map(([name]) => name);

const declaredIn = (dir: string): readonly string[] => readdirSync(dir)
  .filter(file => file.endsWith('.tsx'))
  .flatMap(file => [...readFileSync(resolve(dir, file), 'utf-8')
    .matchAll(/^export function ([A-Z]\w*)/gm)].map(m => `${file}:${m[1] ?? ''}`));

describe('T-0.13 — la liste fermée de F6', () => {
  it('recopie F6 : six familles, trente-huit entrées, aucune en double', () => {
    const counts = F6_FAMILIES.map(family => F6_CATALOGUE.filter(entry => entry.family === family).length);
    expect(counts).toEqual([9, 8, 6, 6, 3, 6]);
    expect(new Set(F6_CATALOGUE.map(entry => entry.key)).size).toBe(F6_CATALOGUE.length);
  });

  it('components/ui n’exporte aucun composant hors de la liste, ni de la zone de travail', () => {
    const exported = exportedComponents(ui);
    expect(exported.filter(name => !NAMED.has(name) || WORKSPACE.has(name))).toEqual([]);
  });

  it('viewport/workspace n’exporte que les composants de la zone de travail', () => {
    expect([...exportedComponents(workspace)].sort()).toEqual([...WORKSPACE].sort());
  });

  it('aucun fichier de components/ui ni de viewport/workspace ne déclare de composant hors de la liste', () => {
    const declared = [...declaredIn(UI_DIR), ...declaredIn(WORKSPACE_DIR)];
    expect(declared.filter(entry => !NAMED.has(entry.split(':')[1] ?? ''))).toEqual([]);
  });

  it('chaque entrée construite désigne un export réel, à sa place (F15)', () => {
    const missing = F6_CATALOGUE
      .filter(entry => {
        if (entry.component === null) return false;
        const home: Readonly<Record<string, unknown>> = entry.family === 'workspace' ? workspace : ui;
        return typeof home[entry.component] !== 'function';
      })
      .map(entry => entry.key);
    expect(missing).toEqual([]);
  });

  it('la zone de travail ne convertit pas elle-même entre les repères (F15, E3.1)', () => {
    // Multiplier ou diviser par l'échelle, c'est convertir : cela n'appartient qu'à `view-transform`.
    const scaled = /scale_px_per_m\s*[*/]|[*/]\s*[\w.]*scale_px_per_m/;
    const offenders = readdirSync(WORKSPACE_DIR)
      .filter(file => /\.tsx?$/.test(file))
      .filter(file => scaled.test(readFileSync(resolve(WORKSPACE_DIR, file), 'utf-8')));
    expect(offenders).toEqual([]);
  });

  it('la galerie montre exactement les entrées construites', () => {
    const built = F6_CATALOGUE.filter(entry => entry.component !== null).map(entry => entry.key).sort();
    expect(Object.keys(GALLERY_ENTRIES).sort()).toEqual(built);
  });
});
