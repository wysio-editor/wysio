import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const fixture = (name: string) =>
  readFileSync(
    fileURLToPath(new URL(`../packages/core/test/fixtures/paste/${name}`, import.meta.url)),
    'utf8',
  ).trim();

const content = (page: Page) => page.locator('#editor .wysio-content');
const html = (page: Page) => page.getByTestId('html-output');

/** Dispatches a real ClipboardEvent with a DataTransfer, as the browser does on paste. */
async function paste(page: Page, data: { html?: string; text?: string }) {
  await content(page).evaluate((el, { html, text }) => {
    const dt = new DataTransfer();
    if (html) dt.setData('text/html', html);
    if (text) dt.setData('text/plain', text);
    const event = new ClipboardEvent('paste', {
      clipboardData: dt,
      bubbles: true,
      cancelable: true,
    });
    // Firefox ignores clipboardData in the constructor of synthetic events.
    if (!event.clipboardData?.types.length) {
      Object.defineProperty(event, 'clipboardData', { value: dt });
    }
    el.dispatchEvent(event);
  }, data);
}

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

for (const name of ['google-docs', 'word-365-windows']) {
  test(`pastes ${name} as clean HTML`, async ({ page }) => {
    await paste(page, { html: fixture(`${name}.html`), text: 'fallback' });
    await expect(html(page)).toHaveText(fixture(`${name}.expected.html`));
  });
}

test('pastes as plain text with Shift held', async ({ page }) => {
  await page.keyboard.down('Shift');
  await paste(page, { html: '<h1>Title</h1><p><strong>bold</strong></p>', text: 'Title\n\nbold' });
  await page.keyboard.up('Shift');
  await expect(html(page)).toHaveText('<p>Title</p><p>bold</p>');
});
