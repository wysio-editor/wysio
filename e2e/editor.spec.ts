import { expect, test, type Page } from '@playwright/test';

const content = (page: Page) => page.locator('#editor .wysio-content');
const html = (page: Page) => page.getByTestId('html-output');
const tool = (page: Page, name: string) => page.locator(`#editor [data-item="${name}"]`);

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  // Start every test from an empty editor.
  await page.evaluate(() =>
    (window as unknown as { editor: { setContent(c: string, o: object): void } }).editor.setContent(
      '',
      { emitChange: true },
    ),
  );
  await content(page).click();
});

test('types text', async ({ page }) => {
  await page.keyboard.type('Hello world');
  await expect(html(page)).toHaveText('<p>Hello world</p>');
});

test('applies bold via the toolbar', async ({ page }) => {
  await tool(page, 'bold').click();
  await expect(tool(page, 'bold')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.type('bold');
  await expect(html(page)).toHaveText('<p><strong>bold</strong></p>');
});

test('applies bold via the keyboard shortcut', async ({ page }) => {
  await page.keyboard.type('make ');
  await page.keyboard.press('ControlOrMeta+b');
  await page.keyboard.type('this');
  await page.keyboard.press('ControlOrMeta+b');
  await page.keyboard.type(' bold');
  await expect(html(page)).toHaveText('<p>make <strong>this</strong> bold</p>');
});

test('creates lists with input rules', async ({ page }) => {
  await page.keyboard.type('- one');
  await page.keyboard.press('Enter');
  await page.keyboard.type('two');
  await expect(html(page)).toHaveText('<ul><li><p>one</p></li><li><p>two</p></li></ul>');
  await expect(tool(page, 'bulletList')).toHaveAttribute('aria-pressed', 'true');
});

test('creates a heading with an input rule', async ({ page }) => {
  await page.keyboard.type('## Title');
  await expect(html(page)).toHaveText('<h2>Title</h2>');
});

test('adds a link through the dialog', async ({ page }) => {
  await page.keyboard.type('Visit site');
  await page.keyboard.press('Shift+ArrowLeft');
  await page.keyboard.press('Shift+ArrowLeft');
  await page.keyboard.press('Shift+ArrowLeft');
  await page.keyboard.press('Shift+ArrowLeft');
  await page.keyboard.press('ControlOrMeta+k');

  const dialog = page.getByRole('dialog', { name: 'Edit link' });
  await expect(dialog).toBeVisible();
  const url = dialog.getByLabel('URL');
  await expect(url).toBeFocused();

  await url.fill('javascript:alert(1)');
  await url.press('Enter');
  await expect(dialog.getByRole('alert')).toBeVisible();

  await url.fill('example.com');
  await url.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(html(page)).toHaveText('<p>Visit <a href="https://example.com">site</a></p>');
  await expect(content(page)).toBeFocused();
});

test('undo and redo', async ({ page }) => {
  await page.keyboard.type('first');
  await expect(html(page)).toHaveText('<p>first</p>');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(html(page)).toHaveText('');
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect(html(page)).toHaveText('<p>first</p>');
  await tool(page, 'undo').click();
  await expect(html(page)).toHaveText('');
  await tool(page, 'redo').click();
  await expect(html(page)).toHaveText('<p>first</p>');
});

test('toolbar is keyboard accessible', async ({ page }) => {
  await page.keyboard.press('Alt+F10');
  await expect(page.locator('#editor [role=toolbar] [tabindex="0"]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(content(page)).toBeFocused();
});

test('web component submits its value with the form', async ({ page }) => {
  const wc = page.locator('wysio-editor .wysio-content');
  await wc.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('From the form');
  await page.locator('#form').getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByTestId('form-output')).toHaveText('body = <p>From the form</p>');
});
