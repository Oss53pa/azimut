import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Icon, ICON_SIZE_PX } from '../Icon.js';
import { ICON_PATHS, MODULE_ICONS, type IconName } from '../icon-paths.js';

/**
 * T-0.14 (F9) — le jeu d'icônes d'interface.
 *
 * F9.1 : tracé seul, épaisseur constante, jamais en aplat plein, jamais dans
 * une forme fermée pleine, jamais dans une couleur de sécurité. F9.2 : jeu
 * unique, taille de base 16 px, alignement sur la grille du pixel, incorporé,
 * jamais chargé depuis le réseau ; toute icône porte un texte de remplacement.
 *
 * La grille du pixel est vérifiée par un critère explicite : chaque coordonnée
 * est un multiple du demi-pixel, dans la grille de 16, sous un trait de 1 px.
 */
const HERE = dirname(fileURLToPath(import.meta.url));
const STUDIO_SRC = resolve(HERE, '..', '..');
const NAMES = Object.keys(ICON_PATHS) as IconName[];

/** Les commandes d'un tracé, et les nombres qu'elles portent. */
function commands(d: string): { readonly cmd: string; readonly args: readonly number[] }[] {
  const out: { cmd: string; args: number[] }[] = [];
  for (const token of d.match(/[A-Za-z]|-?\d*\.?\d+/g) ?? []) {
    if (/[A-Za-z]/.test(token)) out.push({ cmd: token, args: [] });
    else out[out.length - 1]?.args.push(Number(token));
  }
  return out;
}

/** Les coordonnées d'une commande absolue : tout, sauf rotation et drapeaux d'un arc. */
function coordinates(cmd: string, args: readonly number[]): readonly number[] {
  return cmd === 'A' ? [args[0] ?? 0, args[1] ?? 0, args[5] ?? 0, args[6] ?? 0] : args;
}

function render(name: IconName, label = 'Ouvrir'): string {
  return renderToStaticMarkup(createElement(Icon, { name, label }));
}

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '__tests__') continue;
    const full = resolve(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (/\.tsx$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe('T-0.14 — tracé seul, épaisseur constante, sans aplat ni couleur propre', () => {
  it.each(NAMES)('%s : trait seul, sans remplissage, dans la couleur du texte', name => {
    const svg = render(name);
    expect(svg).toMatch(/^<svg [^>]*fill="none"/);
    expect(svg).toContain('stroke="currentColor"');
    expect(svg).toContain('stroke-width="1"');
    // Aucun élément intérieur ne pose un remplissage, un trait ou une épaisseur.
    const inner = svg.slice(svg.indexOf('>') + 1);
    expect(inner).not.toMatch(/\b(fill|stroke|stroke-width|style|color)=/);
  });

  it('les tracés ne portent ni couleur, ni remplissage, ni courbe hors du jeu de commandes', () => {
    for (const name of NAMES) {
      for (const d of ICON_PATHS[name]) {
        expect(d, name).toMatch(/^[MLHVAZ0-9 .-]+$/);
      }
    }
  });
});

describe('T-0.14 — taille de base 16 px, sur la grille du pixel', () => {
  it('le dessin mesure 16 px et sa grille aussi', () => {
    expect(ICON_SIZE_PX).toBe(16);
    expect(render('home')).toMatch(/^<svg width="16" height="16" viewBox="0 0 16 16"/);
  });

  it.each(NAMES)('%s : chaque coordonnée est un demi-pixel de la grille de 16', name => {
    for (const d of ICON_PATHS[name]) {
      for (const { cmd, args } of commands(d)) {
        for (const v of coordinates(cmd, args)) {
          expect(Number.isInteger(v * 2), `${name} ${d}`).toBe(true);
          expect(v >= 0 && v <= ICON_SIZE_PX, `${name} ${d}`).toBe(true);
        }
      }
    }
  });

  it('aucun appel ne change la taille d’une icône', () => {
    const sized: string[] = [];
    for (const file of walk(STUDIO_SRC)) {
      for (const m of readFileSync(file, 'utf8').matchAll(/<Icon\b[^>]*>/g)) {
        if (/\bsize=/.test(m[0])) sized.push(`${relative(STUDIO_SRC, file)} : ${m[0]}`);
      }
    }
    expect(sized).toEqual([]);
  });
});

describe('T-0.14 — texte de remplacement et incorporation', () => {
  it('le texte de remplacement est porté par le dessin, échappé', () => {
    expect(render('search', 'Rechercher <un écran>')).toContain('<title>Rechercher &lt;un écran&gt;</title>');
  });

  it('chaque appel donne un texte de remplacement', () => {
    const unlabelled: string[] = [];
    for (const file of walk(STUDIO_SRC)) {
      for (const m of readFileSync(file, 'utf8').matchAll(/<Icon\b[^>]*>/g)) {
        if (!/\blabel=\{/.test(m[0])) unlabelled.push(`${relative(STUDIO_SRC, file)} : ${m[0]}`);
      }
    }
    expect(unlabelled).toEqual([]);
  });

  it('le jeu est dans le code : ni adresse, ni fichier, ni police d’icônes', () => {
    for (const file of ['Icon.tsx', 'icon-paths.ts']) {
      const text = readFileSync(resolve(HERE, '..', file), 'utf8');
      expect(text, file).not.toMatch(/https?:|url\(|<img|<use|href=|@font-face/);
    }
  });

  it('chaque module a une icône du jeu', () => {
    for (const icon of Object.values(MODULE_ICONS)) expect(NAMES).toContain(icon);
  });
});
