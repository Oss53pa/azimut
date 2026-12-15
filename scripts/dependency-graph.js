/**
 * A4.1 — les règles du graphe des dépendances internes, en fonction pure
 * pour être éprouvées sur des cas connus (T-0.1).
 *
 * Une dépendance interne d'un paquet est ce que déclare son `package.json`
 * ET ce qu'importe son code source hors essais : un import non déclaré passe
 * l'installation dans un espace de travail pnpm, et la règle serait tournée
 * sans que le manifeste le dise.
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ALLOWED_ENGINE_DEPS = new Set(['@azimut/core-model', '@azimut/rules']);

// `from '@azimut/x'`, `from '@azimut/x/sous-chemin'`, `import('@azimut/x')`.
const IMPORT = /(?:from\s+|import\s*\(\s*)['"](@azimut\/[a-z0-9-]+)(?:\/[^'"]*)?['"]/g;

/** Les paquets internes qu'importe un texte source. */
export function importedPackages(source) {
  const found = new Set();
  for (const match of source.matchAll(IMPORT)) found.add(match[1]);
  return [...found].sort();
}

function isTestPath(path) {
  return /(^|\/)__tests__\//.test(path) || /\.test\.tsx?$/.test(path) || /\.spec\.tsx?$/.test(path);
}

/** Les imports internes du code source d'un paquet, essais exclus. */
export function scanSourceImports(srcDir) {
  const found = new Set();
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) { walk(full); continue; }
      if (!/\.(ts|tsx|js|mjs)$/.test(entry.name) || isTestPath(full)) continue;
      for (const name of importedPackages(readFileSync(full, 'utf-8'))) found.add(name);
    }
  };
  if (existsSync(srcDir)) walk(srcDir);
  return [...found].sort();
}

/**
 * @param {readonly { name: string, kind: 'package' | 'app', engine: boolean,
 *   declared: readonly string[], imported: readonly string[] }[]} packages
 * @returns {string[]} les violations, vides si le graphe est conforme
 */
export function findViolations(packages) {
  const engines = new Set(packages.filter(p => p.engine).map(p => p.name));
  const apps = new Set(packages.filter(p => p.kind === 'app').map(p => p.name));
  const errors = [];

  for (const pkg of packages) {
    const declared = new Set(pkg.declared.filter(d => d.startsWith('@azimut/')));
    for (const dep of pkg.imported) {
      if (dep !== pkg.name && !declared.has(dep)) {
        errors.push(`${pkg.name} imports ${dep} without declaring it in package.json`);
      }
    }
    const internal = [...new Set([...declared, ...pkg.imported])].filter(d => d !== pkg.name).sort();

    if (pkg.name === '@azimut/core-model') {
      for (const dep of internal) errors.push(`${pkg.name} must have no internal dependencies, but depends on ${dep}`);
    }
    if (pkg.engine) {
      for (const dep of internal) {
        if (!ALLOWED_ENGINE_DEPS.has(dep)) {
          errors.push(`${pkg.name} depends on ${dep} — engine-* may only depend on core-model and rules`);
        }
      }
    }
    if (pkg.name === '@azimut/core-model' || pkg.name === '@azimut/rules') {
      for (const dep of internal) {
        if (engines.has(dep) || apps.has(dep)) errors.push(`${pkg.name} must not depend on ${dep} (reverse dependency)`);
      }
    }
    if (pkg.engine) {
      for (const dep of internal) {
        if (engines.has(dep)) errors.push(`${pkg.name} must not depend on ${dep} (cross-dependency between engines)`);
      }
    }
  }
  return errors;
}
