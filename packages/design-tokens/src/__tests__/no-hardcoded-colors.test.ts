import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hardcodedColors } from './color-literals.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..', '..', '..');
const DESIGN_TOKENS_DIR = resolve(ROOT, 'packages', 'design-tokens');

function walk(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(full));
    } else if (/\.(ts|tsx|css)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

describe('no hardcoded colors outside design-tokens (A2.4)', () => {
  it('finds no hex color literals in source files', () => {
    const violations: string[] = [];

    const dirs = [
      resolve(ROOT, 'packages'),
      resolve(ROOT, 'apps'),
    ];

    const STUDIO_DIR = resolve(ROOT, 'apps', 'studio', 'src');

    for (const dir of dirs) {
      for (const file of walk(dir)) {
        if (file.startsWith(DESIGN_TOKENS_DIR)) continue;

        // rgb()/rgba() is a legitimate content-colour form in the engines (PDF
        // and SVG produced from data). It is forbidden only as interface chrome,
        // which lives in the studio app. Test files may describe refused inputs.
        const scope = {
          chrome: file.startsWith(STUDIO_DIR),
          test: /\.test\.tsx?$/.test(file) || file.includes('/__tests__/'),
        };

        const content = readFileSync(file, 'utf-8');
        const lines = content.split('\n');
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (line === undefined) continue;
          const matches = hardcodedColors(line, scope);
          if (matches.length > 0) {
            const rel = relative(ROOT, file);
            violations.push(`${rel}:${i + 1}: ${matches.join(', ')}`);
          }
        }
      }
    }

    expect(
      violations,
      `Hardcoded colors found:\n${violations.join('\n')}`,
    ).toHaveLength(0);
  });
});

describe('la garde voit chaque forme de couleur écrite en dur', () => {
  const app = { chrome: true, test: false };
  const engine = { chrome: false, test: false };
  const test = { chrome: false, test: true };

  it('hex à 3, 4, 6 et 8 chiffres', () => {
    for (const hex of ['#fff', '#ffff', '#00ff00', '#00ff0080']) {
      expect(hardcodedColors(`const c = '${hex}';`, engine)).toEqual([hex]);
    }
  });

  it('un identifiant n’est pas une couleur', () => {
    expect(hardcodedColors('id(`${f.typology}#face:${f.side}`)', engine)).toEqual([]);
    expect(hardcodedColors('voir issue#1234', engine)).toEqual([]);
    expect(hardcodedColors("const c = '#abcde';", engine)).toEqual([]);
  });

  it('hsl() littéral partout, rgb() littéral dans l’interface seulement', () => {
    expect(hardcodedColors("fill: 'hsl(0, 100%, 50%)'", engine)).toHaveLength(1);
    expect(hardcodedColors("color: 'rgba(0,0,0,.5)'", engine)).toEqual([]);
    expect(hardcodedColors("color: 'rgba(0,0,0,.5)'", app)).toHaveLength(1);
    expect(hardcodedColors('rgb(c.r, c.g, c.b)', app)).toEqual([]);
  });

  it('couleur nommée en valeur de style, d’attribut ou de CSS', () => {
    for (const line of ["{ color: 'red' }", '<rect fill="white" />', 'border-color: navy;', "backgroundColor: 'RebeccaPurple'"]) {
      expect(hardcodedColors(line, app), line).toHaveLength(1);
    }
  });

  it('un mot de couleur hors style, et les fixtures d’essai, ne sont pas visés', () => {
    expect(hardcodedColors("const label = 'red';", app)).toEqual([]);
    expect(hardcodedColors("color: 'transparent', fill: 'currentColor'", app)).toEqual([]);
    expect(hardcodedColors('<rect fill="red" />', test)).toEqual([]);
  });
});
