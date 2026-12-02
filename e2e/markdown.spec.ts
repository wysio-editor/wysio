import { expect, test } from '@playwright/test';

test('shows Markdown output that follows the editor', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() =>
    (window as unknown as { editor: { setContent(c: string, o: object): void } }).editor.setContent(
      '',
      { emitChange: true },
    ),
  );
  await page.locator('#editor .wysio-content').click();
  await page.keyboard.type('## Notes');
  await page.keyboard.press('Enter');
  await page.keyboard.type('- first');
  await page.keyboard.press('Enter');
  await page.keyboard.type('second ');
  await page.keyboard.press('ControlOrMeta+b');
  await page.keyboard.type('bold');
  await expect(page.getByTestId('markdown-output')).toHaveText(
    '## Notes\n\n- first\n- second **bold**',
  );
});

test('loads Markdown content', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() =>
    (window as unknown as { editor: { setContent(c: string, o: object): void } }).editor.setContent(
      '# Title\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\n[link](https://example.com)',
      { format: 'markdown', emitChange: true },
    ),
  );
  await expect(page.getByTestId('html-output')).toHaveText(
    '<h1>Title</h1><table><tbody><tr><th><p>a</p></th><th><p>b</p></th></tr><tr><td><p>1</p></td><td><p>2</p></td></tr></tbody></table><p><a href="https://example.com">link</a></p>',
  );
  await expect(page.locator('#editor table th')).toHaveCount(2);
});
