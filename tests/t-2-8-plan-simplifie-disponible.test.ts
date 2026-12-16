import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * T-2.8 et A11.3 — « vue en plan simplifié obligatoire partout où
 * l'isométrie est proposée ».
 *
 * Proposer l'isométrie, c'est appeler le rendu isométrique (`renderIsoView`,
 * `renderIsometric`). Tout fichier de production qui le fait doit aussi
 * proposer le plan simplifié (`renderSimplifiedPlan`) : sans cela, l'écran ou
 * le livrable offrirait la seule vue que A11.3 interdit d'offrir seule.
 *
 * Aujourd'hui, aucune application n'appelle le rendu isométrique ; l'essai
 * le vérifie, et rougira le jour où l'une le fera sans le plan simplifié.
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ISO_CALL = /\brender(IsoView|Isometric)\s*\(/;
const SIMPLIFIED = /\brenderSimplifiedPlan\b/;

function sources(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', '__tests__', 'e2e'].includes(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sources(full));
    else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) out.push(full);
  }
  return out;
}

/** Les fichiers de production, hors du moteur isométrique lui-même. */
function production(): string[] {
  return ['apps', 'packages']
    .flatMap(d => sources(join(ROOT, d)))
    .filter(f => !relative(ROOT, f).startsWith(join('packages', 'engine-iso')));
}

describe('T-2.8 — le plan simplifié est proposé partout où l’isométrie l’est', () => {
  it('tout appel du rendu isométrique a le plan simplifié à côté de lui', () => {
    const alone = production().filter(f => {
      const text = readFileSync(f, 'utf8');
      return ISO_CALL.test(text) && !SIMPLIFIED.test(text);
    });
    expect(alone.map(f => relative(ROOT, f))).toEqual([]);
  });

  it('la garde lit bien un appel isométrique', () => {
    expect(ISO_CALL.test('const svg = renderIsoView(scene, level);')).toBe(true);
    expect(ISO_CALL.test('renderIsoViewport(x)')).toBe(false);
  });

  it('la garde parcourt les sources des applications et des moteurs', () => {
    const files = production().map(f => relative(ROOT, f));
    expect(files.some(f => f.startsWith(join('apps', 'studio')))).toBe(true);
    expect(files.some(f => f.startsWith(join('packages', 'engine-layout')))).toBe(true);
  });
});
