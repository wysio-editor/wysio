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

test('creates and edits a table', async ({ page }) => {
  await page.locator('#editor [data-item=table]').click();
  const picker = page.getByRole('dialog', { name: 'Insert table' });
  await picker.getByRole('button', { name: '2 × 2' }).click();
  await expect(picker).toBeHidden();

  await page.keyboard.type('Name');
  await page.keyboard.press('Tab');
  await page.keyboard.type('Role');
  await page.keyboard.press('Tab');
  await page.keyboard.type('Rens');
  await page.keyboard.press('Tab');
  await page.keyboard.type('Dev');
  // Tab in the last cell adds a row.
  await page.keyboard.press('Tab');
  await page.keyboard.type('More');
  await expect(html(page)).toHaveText(
    '<table><tbody><tr><th><p>Name</p></th><th><p>Role</p></th></tr><tr><td><p>Rens</p></td><td><p>Dev</p></td></tr><tr><td><p>More</p></td><td><p></p></td></tr></tbody></table>',
  );

  await page.locator('#editor [data-item=table]').click();
  const menu = page.getByRole('dialog', { name: 'Table' });
  await menu.getByRole('button', { name: 'Delete row' }).click();
  await expect(html(page)).not.toContainText('More');

  await page.locator('#editor [data-item=table]').click();
  await menu.getByRole('button', { name: 'Insert column right' }).click();
  await expect(html(page)).toContainText('<td><p>Dev</p></td><td><p></p></td>');
});

test('picks a table size with the keyboard', async ({ page }) => {
  await page.locator('#editor [data-item=table]').click();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(html(page)).toHaveText(
    /^<table><tbody>(<tr>(<t[hd]><p><\/p><\/t[hd]>){3}<\/tr>){2}<\/tbody><\/table>$/,
  );
});
