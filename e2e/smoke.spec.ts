import { expect, test } from '@playwright/test';

test('demo page loads the core package', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#version')).toHaveText(/^v\d+\.\d+\.\d+/);
  await expect(page.locator('#editor')).toBeVisible();
});
