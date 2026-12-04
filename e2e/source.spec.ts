import { expect, test, type Page } from '@playwright/test';

const content = (page: Page) => page.locator('#editor .wysio-content');
const html = (page: Page) => page.getByTestId('html-output');
const sourceButton = (page: Page) => page.locator('#editor [data-item=source]');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() =>
    (window as unknown as { editor: { setContent(c: string, o: object): void } }).editor.setContent(
      '<h2>Title</h2><ul><li><p>item</p></li></ul>',
      { emitChange: true },
    ),
  );
  await content(page).click();
});

test('switches to source view, edits HTML and switches back', async ({ page }) => {
  await sourceButton(page).click();
  const source = page.getByRole('textbox', { name: 'HTML source' });
  await expect(source).toBeVisible();
  await expect(source).toBeFocused();
  await expect(content(page)).toBeHidden();
  await expect(source).toHaveValue('<h2>Title</h2>\n<ul>\n  <li>\n    <p>item</p>\n  </li>\n</ul>');
  await expect(page.locator('#editor [data-item=bold]')).toHaveAttribute('aria-disabled', 'true');

  await source.press('ControlOrMeta+End');
  await source.pressSequentially('\n<p>Added <em>here</em><script>alert(1)</script></p>');
  // getHTML() follows the source while typing, already sanitised.
  await expect(html(page)).toHaveText(
    '<h2>Title</h2><ul><li><p>item</p></li></ul><p>Added <em>here</em></p>',
  );

  await sourceButton(page).click();
  await expect(source).toBeHidden();
  await expect(content(page)).toBeVisible();
  await expect(content(page).locator('em')).toHaveText('here');
  await expect(content(page).locator('script')).toHaveCount(0);
});

test('formatHTML never runs handlers in untrusted input', async ({ page }) => {
  await page.goto('/');
  const ran = await page.evaluate(async () => {
    const w = window as unknown as { formatHTML(h: string): string; __ran?: boolean };
    w.formatHTML('<p><img src="/does-not-exist.png" onerror="window.__ran = true"></p>');
    await new Promise((resolve) => setTimeout(resolve, 500));
    return w.__ran ?? false;
  });
  expect(ran).toBe(false);
});
