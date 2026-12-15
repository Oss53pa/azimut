#!/usr/bin/env node

/**
 * Validates the internal dependency graph per A4.1:
 * - engine-* depends only on core-model and rules
 * - core-model has no internal dependencies
 * - No cross-dependencies between engine-* packages
 * - No reverse dependencies from core-model/rules to engines/apps
 * - T-0.1: what the source imports counts, and must be declared
 *
 * The rules live in `dependency-graph.js`, tested on known cases.
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { findViolations, scanSourceImports } from './dependency-graph.js';

const ROOT = import.meta.dirname
  ? join(import.meta.dirname, '..')
  : process.cwd();

const packages = [];
for (const [dirName, kind] of [['packages', 'package'], ['apps', 'app']]) {
  const dir = join(ROOT, dirName);
  if (!existsSync(dir)) continue;
  for (const entry of readdirSync(dir).sort()) {
    const pkgPath = join(dir, entry, 'package.json');
    if (!existsSync(pkgPath)) continue;
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
    packages.push({
      name: pkg.name,
      kind,
      engine: entry.startsWith('engine-'),
      declared: Object.keys(pkg.dependencies ?? {}),
      imported: scanSourceImports(join(dir, entry, 'src')),
    });
  }
}

const errors = findViolations(packages);
if (errors.length > 0) {
  console.error('Dependency graph violations:');
  for (const e of errors) {
    console.error(`  - ${e}`);
  }
  process.exit(1);
} else {
  console.log('Dependency graph: OK');
}
