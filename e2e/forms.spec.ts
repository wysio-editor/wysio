import { expect, test } from '@playwright/test';

test('submits a plain HTML form with the name option (autoInit, Markdown)', async ({ page }) => {
  await page.goto('/');
  const form = page.locator('#plain-form');
  const content = form.locator('.wysio-content');
  await expect(content).toContainText('Stored as Markdown');

  await content.click();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('- added');
  await form.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByTestId('plain-output')).toHaveText(
    JSON.stringify(
      { title: 'My page', body: 'Stored as **Markdown** in a hidden input.\n\n- added' },
      null,
      2,
    ),
  );

  await form.getByRole('button', { name: 'Reset' }).click();
  await expect(content).not.toContainText('added');
  await form.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByTestId('plain-output')).toContainText(
    '"body": "Stored as **Markdown** in a hidden input."',
  );
});

test('the web component resets with its form', async ({ page }) => {
  await page.goto('/');
  const wc = page.locator('wysio-editor .wysio-content');
  await wc.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('Changed');
  await page.locator('#form').getByRole('button', { name: 'Reset' }).click();
  await expect(wc).toContainText('This is the web component');
});

test('the web component is named and focused by its <label for>', async ({ page }) => {
  await page.goto('/');
  const editor = page.getByRole('textbox', { name: 'Message' });
  await expect(editor).toHaveClass(/wysio-content/);
  await page.getByText('Message', { exact: true }).click();
  await expect(editor).toBeFocused();
});
