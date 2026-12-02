import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const content = (page: Page) => page.locator('#editor .wysio-content');
const html = (page: Page) => page.getByTestId('html-output');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() =>
    (window as unknown as { editor: { setContent(c: string, o: object): void } }).editor.setContent(
      '',
      { emitChange: true },
    ),
  );
  await content(page).click();
});

test('inserts an image by URL with alt text', async ({ page }) => {
  await page.locator('#editor [data-item=image]').click();
  const dialog = page.getByRole('dialog', { name: 'Image' });
  await expect(dialog.getByLabel('Image URL')).toBeFocused();
  await dialog.getByLabel('Image URL').fill('example.com/cat.png');
  await dialog.getByLabel('Alternative text').fill('A cat');
  await dialog.getByLabel('Alignment').selectOption('center');
  await dialog.getByRole('button', { name: 'Apply' }).click();
  await expect(html(page)).toHaveText(
    '<p><img src="https://example.com/cat.png" alt="A cat" class="wysio-image-center"></p>',
  );
});

test('uploads an image through the upload adapter', async ({ page }) => {
  await page.locator('#editor [data-item=image]').click();
  const dialog = page.getByRole('dialog', { name: 'Image' });
  const chooser = page.waitForEvent('filechooser');
  await dialog.getByRole('button', { name: 'Upload from computer…' }).click();
  await (await chooser).setFiles(fileURLToPath(new URL('./fixtures/pixel.png', import.meta.url)));
  await expect(content(page).locator('.wysio-upload')).toBeVisible();
  await expect(html(page)).toHaveText(
    /^<p><img src="data:image\/png;base64,[^"]+" alt="pixel"><\/p>$/,
  );
  await expect(content(page).locator('.wysio-upload')).toHaveCount(0);
});
