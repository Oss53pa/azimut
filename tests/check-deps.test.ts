import { describe, it, expect } from 'vitest';
import { findViolations, importedPackages, type PackageNode } from '../scripts/dependency-graph.js';

/**
 * T-0.1, A4.1 — le contrôle du graphe des dépendances, éprouvé sur des cas
 * où il doit refuser. Sans eux, un contrôle qui ne verrait rien passerait.
 */
const node = (name: string, over: Partial<PackageNode> = {}): PackageNode => ({
  name, kind: 'package', engine: name.startsWith('@azimut/engine-'), declared: [], imported: [], ...over,
});

const base: readonly PackageNode[] = [
  node('@azimut/core-model'),
  node('@azimut/rules', { declared: ['@azimut/core-model'], imported: ['@azimut/core-model'] }),
  node('@azimut/engine-graph', { declared: ['@azimut/core-model', '@azimut/rules'], imported: ['@azimut/core-model'] }),
  node('@azimut/engine-layout', { declared: ['@azimut/core-model'] }),
  node('@azimut/studio', { kind: 'app', declared: ['@azimut/engine-graph'], imported: ['@azimut/engine-graph'] }),
];

const replace = (name: string, over: Partial<PackageNode>): PackageNode[] =>
  base.map(p => (p.name === name ? { ...p, ...over } : p));

describe('T-0.1 — le graphe des dépendances (A4.1)', () => {
  it('un graphe conforme passe', () => {
    expect(findViolations(base)).toEqual([]);
  });

  it('un import non déclaré est refusé', () => {
    expect(findViolations(replace('@azimut/studio', { imported: ['@azimut/engine-graph', '@azimut/db'] })))
      .toEqual(['@azimut/studio imports @azimut/db without declaring it in package.json']);
  });

  it('un moteur qui importe un autre moteur est refusé, même déclaré', () => {
    const errors = findViolations(replace('@azimut/engine-graph', {
      declared: ['@azimut/core-model', '@azimut/engine-layout'], imported: ['@azimut/engine-layout'],
    }));
    expect(errors).toContain('@azimut/engine-graph depends on @azimut/engine-layout — engine-* may only depend on core-model and rules');
    expect(errors).toContain('@azimut/engine-graph must not depend on @azimut/engine-layout (cross-dependency between engines)');
  });

  it('core-model sans dépendance interne ; rules sans dépendance inverse', () => {
    expect(findViolations(replace('@azimut/core-model', { imported: ['@azimut/rules'], declared: ['@azimut/rules'] })))
      .toEqual(['@azimut/core-model must have no internal dependencies, but depends on @azimut/rules']);
    expect(findViolations(replace('@azimut/rules', { declared: ['@azimut/core-model', '@azimut/studio'] })))
      .toEqual(['@azimut/rules must not depend on @azimut/studio (reverse dependency)']);
  });

  it('les formes d’import reconnues', () => {
    expect(importedPackages([
      "import { a } from '@azimut/core-model';",
      "import type { B } from \"@azimut/db/mapping\";",
      "const m = await import('@azimut/engine-graph');",
      "export { c } from '@azimut/rules/loader';",
      "import x from '@other/pkg';",
      "// '@azimut/not-an-import'",
    ].join('\n'))).toEqual(['@azimut/core-model', '@azimut/db', '@azimut/engine-graph', '@azimut/rules']);
  });
});
