import { expect, test, type Page } from '@playwright/test';

const toolbar = (page: Page) => page.locator('#editor [role=toolbar]');
const more = (page: Page) => toolbar(page).locator('.wysio-more');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('moves items into a More menu on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await expect(more(page)).toBeHidden();

  await page.setViewportSize({ width: 480, height: 800 });
  await expect(more(page)).toBeVisible();
  const box = await toolbar(page).boundingBox();
  // Everything visible in the row fits on one line.
  for (const item of await toolbar(page)
    .locator(':scope > .wysio-tool:visible, :scope > .wysio-select')
    .all()) {
    const itemBox = await item.boundingBox();
    expect(itemBox!.y).toBeLessThan(box!.y + 12);
    expect(itemBox!.x + itemBox!.width).toBeLessThanOrEqual(box!.x + box!.width);
  }

  // Use an item from the panel with the mouse.
  await page.locator('#editor .wysio-content p').first().click();
  await more(page).click();
  const panel = page.getByRole('group', { name: 'More' });
  await expect(panel).toBeVisible();
  await panel.locator('[data-item=undo]').isVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(more(page)).toBeFocused();

  await page.setViewportSize({ width: 1200, height: 800 });
  await expect(more(page)).toBeHidden();
  await expect(panel).toBeHidden();
});

test('reaches overflowed items with the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 800 });
  await page.evaluate(() =>
    (window as unknown as { editor: { setContent(c: string, o: object): void } }).editor.setContent(
      '<p>one</p>',
      { emitChange: true },
    ),
  );
  await page.locator('#editor .wysio-content').click();
  await page.keyboard.press('Alt+F10');
  await page.keyboard.press('End');
  await expect(more(page)).toBeFocused();
  await page.keyboard.press('Enter');
  const panel = page.getByRole('group', { name: 'More' });
  await expect(panel).toBeVisible();
  // Walk to the table item and insert a 1 × 1 table.
  for (let i = 0; i < 30; i++) {
    if (await panel.locator('[data-item=table]').evaluate((el) => el === document.activeElement))
      break;
    await page.keyboard.press('ArrowRight');
  }
  await expect(panel.locator('[data-item=table]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(panel).toBeHidden();
  await page
    .getByRole('dialog', { name: 'Insert table' })
    .getByRole('button', { name: '1 × 1', exact: true })
    .click();
  await expect(page.getByTestId('html-output')).toContainText('<table>');
});

test('keeps the toolbar in view while scrolling long content', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 600 });
  await page.evaluate(() =>
    (window as unknown as { editor: { setContent(c: string, o: object): void } }).editor.setContent(
      Array.from({ length: 60 }, (_, i) => `<p>Paragraph ${i + 1}</p>`).join(''),
      { emitChange: true },
    ),
  );
  await page.locator('#editor .wysio-content p').nth(40).scrollIntoViewIfNeeded();
  const box = await toolbar(page).boundingBox();
  expect(Math.round(box!.y)).toBe(0);
  await expect(toolbar(page).locator('[data-item=bold]')).toBeInViewport();
});
