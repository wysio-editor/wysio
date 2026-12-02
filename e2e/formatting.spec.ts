import { expect, test, type Page } from '@playwright/test';

const content = (page: Page) => page.locator('#editor .wysio-content');
const html = (page: Page) => page.getByTestId('html-output');
const tool = (page: Page, name: string) => page.locator(`#editor [data-item="${name}"]`);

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

test('aligns text with the menu and shortcuts', async ({ page }) => {
  await page.keyboard.type('Centered');
  await tool(page, 'align').click();
  await page
    .getByRole('dialog', { name: 'Alignment' })
    .getByRole('button', { name: 'Align center' })
    .click();
  await expect(html(page)).toHaveText('<p class="wysio-align-center">Centered</p>');
  await page.keyboard.press('ControlOrMeta+Shift+R');
  await expect(html(page)).toHaveText('<p class="wysio-align-right">Centered</p>');
  await page.keyboard.press('ControlOrMeta+Shift+L');
  await expect(html(page)).toHaveText('<p>Centered</p>');
});

test('colours and highlights text, then clears formatting', async ({ page }) => {
  await page.keyboard.type('Colourful');
  await page.keyboard.press('ControlOrMeta+a');
  await tool(page, 'textColor').click();
  await page
    .getByRole('dialog', { name: 'Text color' })
    .getByRole('button', { name: 'Blue' })
    .click();
  await tool(page, 'highlight').click();
  await page
    .getByRole('dialog', { name: 'Highlight' })
    .getByRole('button', { name: 'Yellow' })
    .click();
  await page.keyboard.press('ControlOrMeta+b');
  await expect(html(page)).toHaveText(
    '<p><strong><span class="wysio-color-blue"><mark class="wysio-highlight-yellow">Colourful</mark></span></strong></p>',
  );
  await tool(page, 'clearFormatting').click();
  await expect(html(page)).toHaveText('<p>Colourful</p>');
});

test('keeps formatting when copying within the editor', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Clipboard permissions are only grantable in Chromium');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(() =>
    (window as unknown as { editor: { setContent(c: string, o: object): void } }).editor.setContent(
      '<p class="wysio-align-center"><span class="wysio-color-red">red</span> text</p>',
      { emitChange: true },
    ),
  );
  await content(page).click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('ControlOrMeta+c');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ControlOrMeta+v');
  await expect(html(page)).toHaveText(
    '<p class="wysio-align-center"><span class="wysio-color-red">red</span> text</p><p class="wysio-align-center"><span class="wysio-color-red">red</span> text</p>',
  );
});

test('applies a custom palette from JSON options, with its CSS', async ({ page }) => {
  await page.goto('/');
  const editor = page.locator('#palette-editor');
  const content = editor.locator('.wysio-content');
  await content.click();
  await page.keyboard.press('ControlOrMeta+a');

  await editor.locator('[data-item="textColor"]').click();
  const swatches = page.getByRole('dialog', { name: 'Text color' }).locator('.wysio-swatch');
  await expect(swatches).toHaveCount(2);
  await swatches.first().click();
  const span = content.locator('span.wysio-color-brand');
  await expect(span).toHaveCSS('color', 'rgb(11, 114, 133)');
  // A constructed stylesheet (allowed by a strict CSP), not the inline <style> fallback.
  await expect(page.locator('style[data-wysio-palette]')).toHaveCount(0);

  await content.click();
  await page.keyboard.press('ControlOrMeta+a');
  await editor.locator('[data-item="highlight"]').click();
  await page
    .getByRole('dialog', { name: 'Highlight' })
    .getByRole('button', { name: 'Sun' })
    .click();
  await expect(content.locator('mark.wysio-highlight-sun')).toHaveCSS(
    'background-color',
    'rgb(255, 243, 191)',
  );
});
