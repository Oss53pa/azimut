import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * T-1.2c — division et fusion de cellules, dans l'atelier des empreintes.
 *
 * Ce qui se prouve ici, et nulle part ailleurs : les deux outils sont dans
 * l'atelier, au clavier, chacun est un geste qu'une frappe annule, et un refus
 * se dit à l'écran. La géométrie et la règle des attributs sont éprouvées dans
 * `cell-split-merge.test.ts` et `cell-operations.test.ts`.
 */
const FOOTPRINTS = '/sites/site-division/levels/niveau-division/footprints';

const panel = (page: Page) => page.locator('section', { has: page.getByRole('heading', { name: /^(Diviser, fusionner, cloisonner|Divide, merge, partition)$/ }) });
const count = (page: Page, n: number) => expect(page.getByText(new RegExp(`Empreintes\\s*${String(n)}|Footprints\\s*${String(n)}`))).toBeVisible();

async function drawB01(page: Page): Promise<void> {
  await page.getByLabel(/Code de cellule|Unit code/).fill('B01');
  await page.getByRole('button', { name: /Fermer le polygone|Close polygon/ }).click();
  await count(page, 1);
}

async function divide(page: Page, x: string, code: string): Promise<void> {
  const p = panel(page);
  await p.getByLabel(/Empreinte à diviser|Footprint to divide/).selectOption({ label: 'B01' });
  await p.getByLabel(/Coupe, point 1 · X|Cut, point 1 · X/).fill(x);
  await p.getByLabel(/Coupe, point 1 · Y|Cut, point 1 · Y/).fill('-1');
  await p.getByLabel(/Coupe, point 2 · X|Cut, point 2 · X/).fill(x);
  await p.getByLabel(/Coupe, point 2 · Y|Cut, point 2 · Y/).fill('9');
  await p.getByLabel(/Code de la pièce nouvelle|Code of the new piece/).fill(code);
  await p.getByRole('button', { name: /^(Diviser|Divide)$/ }).click();
}

test.describe('T-1.2c — division et fusion dans l’atelier', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(FOOTPRINTS);
    await drawB01(page);
  });

  test('une cellule se divise d’un geste, et la pièce nouvelle porte son code', async ({ page }) => {
    await divide(page, '2', 'B02');
    await expect(panel(page).getByText(/Empreinte divisée/)).toBeVisible();
    await count(page, 2);
    await expect(panel(page).getByLabel(/Empreinte conservée/).locator('option', { hasText: 'B02' })).toHaveCount(1);
  });

  test('une coupe qui manque la cellule est refusée, et rien n’est écrit', async ({ page }) => {
    await divide(page, '30', 'B02');
    await expect(panel(page).getByText(/géométrie invalide|invalid geometry/i)).toBeVisible();
    await count(page, 1);
  });

  test('deux cellules se fusionnent, l’empreinte choisie reste ; Ctrl+Z annule le geste entier', async ({ page }) => {
    await divide(page, '2', 'B02');
    await count(page, 2);
    const p = panel(page);
    await p.getByLabel(/Empreinte conservée/).selectOption({ label: 'B01' });
    await p.getByLabel(/Empreinte absorbée/).selectOption({ label: 'B02' });
    await p.getByRole('button', { name: /^(Fusionner|Merge)$/ }).click();
    await expect(p.getByText(/Empreintes fusionnées/)).toBeVisible();
    await count(page, 1);
    await expect(p.getByLabel(/Empreinte conservée/).locator('option', { hasText: 'B02' })).toHaveCount(0);

    await page.locator('body').press('Control+z');
    await count(page, 2);
  });

  test('une cloison se trace par son axe et son épaisseur, et peut recevoir un volume', async ({ page }) => {
    const p = panel(page);
    await p.getByLabel(/Axe, début · X|Axis, start · X/).fill('2');
    await p.getByLabel(/Axe, début · Y|Axis, start · Y/).fill('0');
    await p.getByLabel(/Axe, fin · X|Axis, end · X/).fill('2');
    await p.getByLabel(/Axe, fin · Y|Axis, end · Y/).fill('4');
    await p.getByRole('button', { name: /^(Tracer la cloison|Draw partition)$/ }).click();
    await expect(p.getByText(/Indiquer l’épaisseur de la cloison/)).toBeVisible();
    await count(page, 1);

    await p.getByLabel(/^(Épaisseur|Thickness)/).fill('0.1');
    await p.getByRole('button', { name: /^(Tracer la cloison|Draw partition)$/ }).click();
    await expect(p.getByText(/Cloison tracée/)).toBeVisible();
    await count(page, 2);
    const volumes = page.locator('section', { has: page.getByRole('heading', { name: /^Volumes$/ }) });
    await expect(volumes.getByLabel(/^(Empreinte|Footprint)$/).locator('option', { hasText: 'Cloison sans code, nº 1' })).toHaveCount(1);
  });
});
