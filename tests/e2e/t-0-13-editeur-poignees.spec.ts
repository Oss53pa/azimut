import { test, expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

/**
 * T-0.13 — le cadre de sélection, les poignées et les guides, branchés dans
 * l'éditeur d'habillage.
 *
 * Les calculs sont essayés à part (`editor/__tests__/resize.test.ts`,
 * `snap-integration.test.ts`). Ce qui ne se prouve qu'à l'écran : la
 * sélection fait paraître cadre et poignées, une poignée étire la forme au
 * clavier du pas de E6.2 et au pointeur, l'annulation défait l'étirement,
 * et un tracé aligné sur un sommet voisin montre un guide.
 */
async function openEditor(page: Page): Promise<Locator> {
  await page.goto('/');
  await page.getByRole('button', { name: /^(Atelier de dessin|Drawing workshop)$/ }).first().click();
  const canvas = page.getByRole('group', { name: /Éditeur|Editor/ });
  await expect(canvas).toBeVisible();
  return canvas;
}

async function tool(page: Page, name: RegExp): Promise<void> {
  await page.getByRole('toolbar', { name: /./ }).getByRole('button', { name }).click();
  await expect(page.getByRole('button', { name, pressed: true })).toBeVisible();
}

/** Trace un rectangle à la souris et rend la forme d'habillage créée. */
async function drawRectangle(page: Page, canvas: Locator): Promise<Locator> {
  await tool(page, /^Rectangle/);
  const box = await canvas.boundingBox();
  if (box === null) throw new Error('canevas introuvable');
  const shapes = canvas.locator('[data-layer="decoration"] > g');
  const before = await shapes.count();
  const [x0, y0] = [box.x + box.width * 0.3, box.y + box.height * 0.3];
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  await page.mouse.move(x0 + 160, y0 + 90, { steps: 6 });
  await page.mouse.up();
  await expect(shapes).toHaveCount(before + 1);
  return shapes.last();
}

async function width(shape: Locator): Promise<number> {
  return Number(await shape.locator('rect').first().getAttribute('width'));
}

test.describe('T-0.13 — cadre de sélection, poignées et guides dans l’éditeur', () => {
  test('la sélection montre cadre et poignées ; une poignée étire au clavier, au pas de E6.2', async ({ page }) => {
    const canvas = await openEditor(page);
    const shape = await drawRectangle(page, canvas);
    await page.keyboard.press('Escape');
    await expect(canvas.locator('[data-selected="true"]')).toHaveCount(0);
    await expect(canvas.locator('[data-f6="selection-frame"]')).toHaveCount(0);

    await tool(page, /^(Sélection|Selection)$/);
    await shape.click();
    await expect(shape).toHaveAttribute('data-selected', 'true');
    await expect(canvas.locator('[data-f6="selection-frame"]')).toHaveCount(1);
    const east = page.getByRole('button', { name: /^(Côté est|East side)/ });
    await expect(page.getByRole('group', { name: /Poignées|handles/ }).getByRole('button')).toHaveCount(8);

    const w0 = await width(shape);
    await east.focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => width(shape)).toBeCloseTo(w0 + 0.01, 6);
    await page.keyboard.press('Shift+ArrowRight');
    await expect.poll(() => width(shape)).toBeCloseTo(w0 + 0.11, 6);
    await expect(page.getByText(/Sélection redimensionnée|Selection resized/)).toBeAttached();

    // Rétrécir au-delà du côté opposé retournerait la forme : refusé, et dit.
    for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowLeft');
    const narrow = await width(shape);
    const west = page.getByRole('button', { name: /^(Côté ouest|West side)/ });
    await west.focus();
    for (let i = 0; i < Math.ceil(narrow / 0.1) + 1; i++) await page.keyboard.press('Shift+ArrowRight');
    await expect(page.getByText(/Redimensionnement refusé|Resize refused/)).toBeAttached();
    expect(await width(shape)).toBeGreaterThan(0);
  });

  test('une poignée s’étire au pointeur en une seule annulation', async ({ page }) => {
    const canvas = await openEditor(page);
    const shape = await drawRectangle(page, canvas);
    await tool(page, /^(Sélection|Selection)$/);
    await shape.click();
    const w0 = await width(shape);

    const handle = await page.getByRole('button', { name: /^(Côté est|East side)/ }).boundingBox();
    if (handle === null) throw new Error('poignée introuvable');
    const [hx, hy] = [handle.x + handle.width / 2, handle.y + handle.height / 2];
    await page.mouse.move(hx, hy);
    await page.mouse.down();
    await page.mouse.move(hx + 60, hy, { steps: 6 });
    // Pendant le geste, seul le cadre suit ; la forme attend le relâchement.
    expect(await width(shape)).toBe(w0);
    await page.mouse.up();
    await expect.poll(() => width(shape)).toBeGreaterThan(w0);

    await page.keyboard.press('Control+z');
    await expect.poll(() => width(shape)).toBe(w0);
  });

  test('un tracé aligné sur le sommet d’un objet voisin montre un guide', async ({ page }) => {
    const canvas = await openEditor(page);
    await drawRectangle(page, canvas);
    await tool(page, /^Rectangle/);
    const guides = canvas.locator('[data-f6="guides"] line');
    const box = await canvas.boundingBox();
    if (box === null) throw new Error('canevas introuvable');
    // Le coin haut-gauche du rectangle tracé est en (0,3 ; 0,3) du canevas.
    // Loin en dessous, sur la même verticale à 2 px près : un guide vertical.
    await page.mouse.move(box.x + box.width * 0.3 + 2, box.y + box.height * 0.9);
    await expect(guides).toHaveCount(1);
    const line = guides.first();
    expect(await line.getAttribute('x1')).toBe(await line.getAttribute('x2'));
    // Hors de tout alignement, le guide disparaît.
    await page.mouse.move(box.x + box.width * 0.13, box.y + box.height * 0.77);
    await expect(guides).toHaveCount(0);
  });

  test('E6.2 — les flèches déplacent la sélection de 0,01 m, de 0,1 m avec Maj ; sur une poignée, elles l’étirent seulement', async ({ page }) => {
    const canvas = await openEditor(page);
    const shape = await drawRectangle(page, canvas);
    await tool(page, /^(Sélection|Selection)$/);
    await shape.click();
    const rect = shape.locator('rect').first();
    const x = async (): Promise<number> => Number(await rect.getAttribute('x'));
    const y = async (): Promise<number> => Number(await rect.getAttribute('y'));
    const [x0, y0, w0] = [await x(), await y(), await width(shape)];

    await page.keyboard.press('ArrowRight');
    await expect.poll(x).toBeCloseTo(x0 + 0.01, 6);
    await page.keyboard.press('Shift+ArrowRight');
    await expect.poll(x).toBeCloseTo(x0 + 0.11, 6);
    await page.keyboard.press('ArrowUp');
    await expect.poll(y).not.toBeCloseTo(y0, 6);
    await expect(page.getByText(/1 objet\(s\) déplacé\(s\)|1 object\(s\) moved/)).toBeAttached();
    expect(await width(shape)).toBe(w0);

    const xMoved = await x();
    await page.getByRole('button', { name: /^(Côté est|East side)/ }).focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => width(shape)).toBeCloseTo(w0 + 0.01, 6);
    expect(await x()).toBe(xMoved);

    await page.keyboard.press('Control+z');
    await page.keyboard.press('Control+z');
    await expect.poll(x).toBeCloseTo(x0 + 0.11, 6);
  });
});
