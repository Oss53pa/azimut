import { test, expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

/**
 * T-0.13 et E6.2 — la vue de F6, branchée dans les deux zones de travail, se
 * pilote au clavier : les flèches la déplacent, « + » la rapproche. Une flèche
 * frappée sur un objet de la vue appartient à l'objet, non à la vue.
 *
 * Ce qui s'observe : le tracé des objets, porté par la transformation unique,
 * bouge avec la vue ; les données, elles, ne bougent pas.
 */
const ZONE = /Zone de travail : tracez au stylet|Work area: draw with a stylus/;
const GRAPH_VIEW = /Graphe du niveau|Level graph/;

async function box(locator: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const b = await locator.boundingBox();
  if (b === null) throw new Error('élément introuvable');
  return b;
}

async function drawFootprint(page: Page): Promise<void> {
  const zone = await box(page.getByRole('img', { name: ZONE }));
  const x0 = zone.x + zone.width * 0.3;
  const y0 = zone.y + zone.height * 0.3;
  const corners = [[x0, y0], [x0 + 200, y0 + 4], [x0 + 203, y0 + 130], [x0 - 2, y0 + 127], [x0 + 1, y0 + 2]] as const;
  await page.mouse.move(corners[0][0], corners[0][1]);
  await page.mouse.down();
  for (const [x, y] of corners.slice(1)) await page.mouse.move(x, y, { steps: 12 });
  await page.mouse.up();
  await page.getByLabel(/Code de cellule|Unit code/).fill('K01');
  await page.getByRole('button', { name: /Fermer le polygone|Close polygon/ }).click();
  await expect(page.getByTestId('ink-footprint')).toHaveCount(1);
}

test('T-0.13 — la zone des empreintes se déplace aux flèches et se rapproche à « + »', async ({ page }) => {
  await page.goto('/sites/site-zone-clavier/levels/niveau-zone-clavier/footprints');
  await drawFootprint(page);
  const footprint = page.getByTestId('ink-footprint');
  const before = await box(footprint);

  await page.getByRole('img', { name: ZONE }).focus();
  await page.keyboard.press('ArrowLeft');
  // Voir plus à l'ouest : le contenu glisse vers la droite, sans changer de taille.
  await expect.poll(async () => (await box(footprint)).x).toBeGreaterThan(before.x + 1);
  const moved = await box(footprint);
  expect(Math.abs(moved.y - before.y)).toBeLessThan(1);
  expect(Math.abs(moved.width - before.width)).toBeLessThan(1);

  await page.keyboard.press('+');
  await expect.poll(async () => (await box(footprint)).width).toBeGreaterThan(moved.width + 1);
});

test('T-0.13 — une flèche frappée sur un nœud du graphe ne déplace pas la vue', async ({ page }) => {
  await page.goto('/sites/site-zone-clavier-graphe/levels/niveau-zone-clavier-graphe/graph');
  const view = page.getByRole('group', { name: GRAPH_VIEW });
  // Un clic dans la vue pose un nœud (outil par défaut de l'atelier).
  const area = await box(view);
  await page.mouse.click(area.x + area.width * 0.4, area.y + area.height * 0.5);
  const node = view.getByRole('button', { name: /Nœud|Node/ }).first();
  await expect(node).toBeVisible();
  const before = await box(node);

  await node.focus();
  await page.keyboard.press('ArrowLeft');
  const still = await box(node);
  expect(Math.abs(still.x - before.x)).toBeLessThan(1);

  await view.focus();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => (await box(node)).x).toBeGreaterThan(before.x + 1);
});
