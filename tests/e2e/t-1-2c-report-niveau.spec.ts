import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * T-1.2c — report de niveau dans l'atelier des empreintes : une circulation
 * tracée au RDC est recopiée au R+1 d'un geste, et s'y retrouve avec son code.
 * Un second report vers le même niveau est refusé, les codes y étant pris.
 *
 * Le site est `ref-multilevel`, site de référence du dépôt : RDC et R+1 d'un
 * même bâtiment. Aucune donnée client (A13.1).
 */
const RDC = '/sites/ref-multilevel/levels/lvl-ml-rdc/footprints';
const section = (page: Page, title: RegExp) => page.locator('section', { has: page.getByRole('heading', { name: title }) });
const report = (page: Page) => section(page, /^(Report de niveau|Copy to another level)$/);
const cells = (page: Page) => section(page, /^(Diviser, fusionner, cloisonner|Divide, merge, partition)$/);

test('une circulation reportée au R+1 s’y retrouve avec son code ; un second report est refusé', async ({ page }) => {
  await page.goto(RDC);
  await page.getByLabel(/Code de cellule|Unit code/).fill('CIRC-1');
  await page.getByLabel(/^(Nature|Kind)$/).selectOption('circulation');
  await page.getByRole('button', { name: /Fermer le polygone|Close polygon/ }).click();

  await report(page).getByLabel(/Niveau d’arrivée|Target level/).selectOption({ label: 'R+1' });
  await report(page).getByRole('button', { name: /Reporter vers ce niveau|Copy to this level/ }).click();
  await expect(report(page).getByText(/Circulations et noyaux reportés/)).toBeVisible();

  await report(page).getByRole('button', { name: /Reporter vers ce niveau|Copy to this level/ }).click();
  await expect(report(page).getByText(/Deux cellules portent le même code sur un niveau|Two cells share the same code/).first()).toBeVisible();
  await expect(report(page).getByText(/Circulations et noyaux reportés/)).toHaveCount(0);

  await page.getByRole('navigation', { name: /Niveaux|Levels/ }).getByRole('button', { name: 'R+1' }).click();
  await expect(page).toHaveURL(/\/levels\/lvl-ml-r1\/footprints$/);
  await expect(cells(page).getByLabel(/Empreinte à diviser|Footprint to divide/).locator('option', { hasText: 'CIRC-1' })).toHaveCount(1);
});
