import { expect, test } from '@playwright/test';

test('switches the UI language and keeps the content', async ({ page }) => {
  await page.goto('/');
  const bold = page.locator('#editor [data-item=bold]');
  await expect(bold).toHaveAttribute('aria-label', 'Bold');
  const before = await page.getByTestId('html-output').textContent();

  await page.getByLabel('Language').selectOption('nl');
  await expect(bold).toHaveAttribute('aria-label', 'Vet');
  await expect(page.getByRole('toolbar', { name: 'Opmaak' })).toHaveAttribute('lang', 'nl');
  await expect(page.getByTestId('html-output')).toHaveText(before ?? '');

  await page.locator('#editor .wysio-content p').first().click();
  await page.keyboard.press('ControlOrMeta+k');
  const dialog = page.getByRole('dialog', { name: 'Link bewerken' });
  await expect(dialog.getByRole('button', { name: 'Toepassen' })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.getByLabel('Language').selectOption('en');
  await expect(bold).toHaveAttribute('aria-label', 'Bold');
});
