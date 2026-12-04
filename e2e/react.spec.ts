import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/react.html');
});

test('the controlled value follows typing without moving the cursor', async ({ page }) => {
  const editor = page.locator('.wysio-react').first();
  const model = page.getByTestId('react-value');
  await editor.locator('h2').click();
  await page.keyboard.press('End');
  await page.keyboard.type(' world');
  await page.keyboard.type('!');
  await expect(model).toHaveText(
    '<h2>Hello from React world!</h2><p>This content is a <strong>controlled</strong> value.</p>',
  );
  await expect(page.getByTestId('word-count')).toHaveText('10 words');
});

test('outside changes to the value replace the content', async ({ page }) => {
  await page.getByRole('button', { name: 'Load sample' }).click();
  const editor = page.locator('.wysio-react').first();
  await expect(editor.locator('li')).toHaveText('Replaced from outside');
  await editor.locator('li').click();
  await page.keyboard.press('End');
  await page.keyboard.type(' and edited');
  await expect(page.getByTestId('react-value')).toHaveText(
    '<h2>Sample</h2><ul><li><p>Replaced from outside and edited</p></li></ul>',
  );
});

test('switching locale recreates the editors and keeps their content', async ({ page }) => {
  const editor = page.locator('.wysio-react').first();
  await editor.locator('p').click();
  await page.keyboard.press('End');
  await page.keyboard.type(' Extra.');
  await page.getByLabel('Language').selectOption('nl');
  await expect(editor.locator('[data-item=bold]')).toHaveAttribute('aria-label', 'Vet');
  await expect(editor.locator('p')).toContainText('Extra.');
  await page.getByLabel('Editable').uncheck();
  await expect(editor.locator('.wysio-content')).toHaveAttribute('contenteditable', 'false');
});

test('binds Markdown with format="markdown"', async ({ page }) => {
  const editor = page.locator('.wysio-react').nth(1);
  await expect(editor.locator('h1')).toHaveText('Notes');
  await editor.locator('li').click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('second');
  await expect(page.getByTestId('react-markdown')).toHaveText(
    '# Notes\n\n- stored as *Markdown*\n- second',
  );
});

test('the React page passes axe', async ({ page }) => {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  expect(
    violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
});

test('a <label for> names and focuses the editor; minHeight sets its height', async ({ page }) => {
  const editor = page.getByRole('textbox', { name: 'Notes (Markdown)' });
  await expect(editor).toHaveAttribute('id', 'react-notes');
  await expect(editor).toHaveCSS('min-height', '120px');
  await page.getByText('Notes (Markdown)', { exact: true }).click();
  await expect(editor).toBeFocused();
});
