import { test, expect, type Page } from '@playwright/test';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * T-0.13 — « chaque composant existe dans ses sept états, avec non-régression
 * visuelle par état et par langue. […] L'indicateur de focus est distinct de
 * l'indicateur de sélection. » F16 : « Non-régression visuelle sur chaque
 * composant, dans chacun de ses états, dans les deux langues. »
 *
 * La comparaison porte sur ce que le navigateur calcule, élément par élément,
 * cellule par cellule : teintes, tracés, contour, opacité, pointeur, texte.
 * Ce sont les valeurs que les jetons et la feuille d'états produisent ; elles
 * ne dépendent ni de la pixellisation des polices ni du poste, et une image
 * qui en dépendrait échouerait d'un poste à l'autre sans régression.
 *
 * La référence est écrite par `AZIMUT_WRITE_F6_GALLERY=1`, relue ensuite.
 */
const HERE = dirname(fileURLToPath(import.meta.url));
const baselinePath = (lang: string): string => resolve(HERE, `t-0-13-galerie-f6.${lang}.json`);
const WRITE = process.env['AZIMUT_WRITE_F6_GALLERY'] === '1';

/**
 * Les entrées que la galerie montre, lues sur la page : chaque cellule dit son
 * entrée, son état, et si l'entrée se manipule. Que la galerie montre toutes
 * les entrées construites de F6 et elles seules, l'essai
 * `f6-liste-fermee.test.ts` l'éprouve.
 */
type Entry = { readonly key: string; readonly interactive: boolean };
async function entries(page: Page): Promise<readonly Entry[]> {
  return page.evaluate(() => {
    const seen = new Map<string, boolean>();
    for (const cell of document.querySelectorAll<HTMLElement>('[data-f6-cell]')) {
      const key = (cell.dataset['f6Cell'] ?? '').split(':')[0] ?? '';
      seen.set(key, cell.dataset['f6Manipulable'] === 'true');
    }
    return [...seen].map(([key, interactive]) => ({ key, interactive }));
  });
}

type ElementStyle = Readonly<Record<string, string>>;
type Cell = { readonly text: string; readonly elements: readonly ElementStyle[] };
type Snapshot = Readonly<Record<string, Cell>>;

async function capture(page: Page): Promise<Snapshot> {
  return page.evaluate(() => {
    const props = [
      'background-color', 'color', 'opacity', 'cursor',
      'border-top-color', 'border-top-style', 'border-left-color', 'border-left-style',
      'outline-style', 'outline-color', 'outline-width',
      // La zone de travail se dessine en SVG : ses états passent par le trait et le remplissage.
      'stroke', 'fill', 'stroke-dasharray',
    ];
    const out: Record<string, { text: string; elements: Record<string, string>[] }> = {};
    for (const cell of document.querySelectorAll<HTMLElement>('[data-f6-cell]')) {
      const elements = [...cell.querySelectorAll<HTMLElement>('[data-f6]')].map(el => {
        const style = getComputedStyle(el);
        const entry: Record<string, string> = { f6: el.dataset['f6'] ?? '' };
        for (const prop of props) entry[prop] = style.getPropertyValue(prop);
        return entry;
      });
      out[cell.dataset['f6Cell'] ?? ''] = { text: cell.innerText, elements };
    }
    return out;
  });
}

async function open(page: Page, lang: 'fr' | 'en'): Promise<readonly Entry[]> {
  // F11 : le mode à animation réduite coupe les transitions ; un style lu
  // pendant une transition serait une valeur intermédiaire.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`/galerie.html?lang=${lang}`);
  await expect(page.locator('[data-f6-cell]').first()).toBeVisible();
  const shown = await entries(page);
  expect(shown.length).toBeGreaterThan(0);
  await expect(page.locator('[data-f6-cell]')).toHaveCount(shown.length * 7);
  return shown;
}

for (const lang of ['fr', 'en'] as const) {
  test(`T-0.13 — galerie de F6, non-régression par état, en ${lang}`, async ({ page }) => {
    await open(page, lang);
    const snapshot = await capture(page);
    if (WRITE) {
      writeFileSync(baselinePath(lang), `${JSON.stringify(snapshot, null, 1)}\n`);
    }
    expect(existsSync(baselinePath(lang)), 'référence absente : AZIMUT_WRITE_F6_GALLERY=1').toBe(true);
    const baseline = JSON.parse(readFileSync(baselinePath(lang), 'utf-8')) as Snapshot;
    for (const key of Object.keys(baseline)) {
      expect(snapshot[key], `${lang} ${key}`).toEqual(baseline[key]);
    }
    expect(Object.keys(snapshot).sort()).toEqual(Object.keys(baseline).sort());
  });
}

test('T-0.13 — chaque état se distingue du repos, sauf ceux qu’un composant inerte n’a pas', async ({ page }) => {
  const built = await open(page, 'fr');
  const snapshot = await capture(page);
  // Un état se voit à ses teintes ou à son texte : une erreur peut n'ajouter qu'un message.
  const styles = (key: string): string => JSON.stringify(snapshot[key] ?? null);
  for (const entry of built) {
    const rest = styles(`${entry.key}:rest`);
    for (const state of ['disabled', 'error', 'loading'] as const) {
      expect(styles(`${entry.key}:${state}`), `${entry.key}:${state}`).not.toBe(rest);
    }
    for (const state of ['hover', 'focus', 'active'] as const) {
      const same = styles(`${entry.key}:${state}`) === rest;
      expect(same, `${entry.key}:${state}`).toBe(!entry.interactive);
    }
    if (entry.interactive) {
      const focused = snapshot[`${entry.key}:focus`]?.elements ?? [];
      expect(focused.some(el => el['outline-style'] === 'solid'), `${entry.key}:focus`).toBe(true);
    }
  }
});

test('T-0.13 — le survol, l’appui et le focus forcés sont ceux du geste réel', async ({ page }) => {
  const built = await open(page, 'fr');
  for (const entry of built.filter(e => e.interactive)) {
    const target = page.locator(`[data-f6-cell="${entry.key}:rest"] [data-f6-target]`);
    const forced = (state: string) => page.locator(`[data-f6-cell="${entry.key}:${state}"] [data-f6-target]`);
    const tones = (locator: typeof target) => locator.evaluate(el => {
      const s = getComputedStyle(el);
      return [s.backgroundColor, s.borderTopColor, s.fill, s.stroke].join(' | ');
    });
    // Le focus se définit par son contour (F6.1) : c'est lui qui se compare.
    const outline = (locator: typeof target) => locator.evaluate(el => {
      const s = getComputedStyle(el);
      return [s.outlineStyle, s.outlineColor, s.outlineWidth, s.outlineOffset].join(' | ');
    });
    const read = (locator: typeof target) => locator.evaluate(el => {
      const s = getComputedStyle(el);
      return [s.backgroundColor, s.borderTopColor, s.fill, s.stroke, s.outlineStyle, s.outlineColor].join(' | ');
    });

    await target.hover();
    expect(await read(target), `${entry.key} survol`).toBe(await read(forced('hover')));
    // L'appui donne aussi le focus à un champ, qui montre alors son contour :
    // seules les teintes de l'appui se comparent ici.
    await page.mouse.down();
    expect(await tones(target), `${entry.key} appui`).toBe(await tones(forced('active')));
    await page.mouse.up();
    // Un sélecteur ouvre sa liste à l'appui : l'échappement la referme.
    await page.keyboard.press('Escape');
    await page.mouse.move(0, 0);

    const focusable = await target.evaluate(el => el.matches('button, input, select, [tabindex]'));
    if (focusable) {
      // Une frappe au clavier d'abord : `:focus-visible` suit la modalité du dernier geste.
      await page.keyboard.press('Shift');
      await target.focus();
      expect(await outline(target), `${entry.key} focus`).toBe(await outline(forced('focus')));
      await target.blur();
    }
  }
});

test('T-0.13 — l’indicateur de focus est distinct de celui de la sélection (F6.1)', async ({ page }) => {
  await open(page, 'fr');
  const selected = page.locator('[data-f6-cell="data-table:rest"] tr[aria-selected="true"]');
  const other = page.locator('[data-f6-cell="data-table:rest"] tr[aria-selected="false"]');
  const read = (locator: typeof selected) => locator.evaluate(el => {
    const s = getComputedStyle(el);
    return { background: s.backgroundColor, outline: s.outlineStyle };
  });
  const before = { selected: await read(selected), other: await read(other) };
  expect(before.selected.background).not.toBe(before.other.background);
  expect(before.selected.outline).toBe('none');

  await page.keyboard.press('Shift');
  await other.focus();
  const focused = await read(other);
  // Le focus est un contour, la sélection un fond : l'un ne prend pas l'autre.
  expect(focused.outline).toBe('solid');
  expect(focused.background).toBe(before.other.background);
});
