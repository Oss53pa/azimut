import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * E3.1 — « Une transformation unique, exportée par un module dédié, convertit
 * dans les deux sens. Aucun composant d'interface ne calcule sa propre
 * conversion. »
 *
 * La transformation vit dans `core-model` ; le studio n'en a qu'une façade,
 * `viewport/view-transform.ts`. Partout ailleurs dans le studio, multiplier
 * ou diviser par l'échelle de vue, ou tourner par l'angle de vue, c'est
 * convertir soi-même : ce test le refuse.
 */
const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const FACADE = 'viewport/view-transform.ts';

const SCALED = /scale_px_per_m\s*[*/]|[*/]\s*[\w.]*scale_px_per_m/;
const ROTATED = /rotationDeg\s*\*\s*Math\.PI/;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = resolve(dir, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sources(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

describe('E3.1 — une seule transformation de vue dans le studio', () => {
  const files = sources(SRC)
    .map(path => ({ name: relative(SRC, path).split('\\').join('/'), text: readFileSync(path, 'utf-8') }))
    .filter(file => file.name !== FACADE);

  it('aucun module ne multiplie ni ne divise par l\'échelle de vue', () => {
    expect(files.filter(file => SCALED.test(file.text)).map(file => file.name)).toEqual([]);
  });

  it('aucun module ne tourne lui-même par l\'angle de vue', () => {
    expect(files.filter(file => ROTATED.test(file.text)).map(file => file.name)).toEqual([]);
  });

  it('la façade ne calcule rien elle-même non plus', () => {
    const facade = readFileSync(resolve(SRC, FACADE), 'utf-8');
    expect(SCALED.test(facade)).toBe(false);
    expect(ROTATED.test(facade)).toBe(false);
  });

  it('le test voit bien le studio entier', () => {
    expect(files.length).toBeGreaterThan(100);
  });
});
