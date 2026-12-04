import { expect, test, type Locator, type Page } from '@playwright/test';

// Runs only in the phone projects (iPhone 14 / WebKit, Pixel 7 / Chromium): touch and
// a narrow viewport.

const content = (page: Page) => page.locator('#editor .wysio-content');

async function setContent(page: Page, html: string) {
  await page.evaluate(
    (h) =>
      (
        window as unknown as { editor: { setContent(c: string, o: object): void } }
      ).editor.setContent(h, { emitChange: true }),
    html,
  );
}

/** A toolbar item, from the toolbar or, when it overflowed, from the More panel. */
async function tapItem(page: Page, name: string): Promise<void> {
  const inToolbar = page.locator(`#editor [role=toolbar] > [data-item="${name}"]`);
  if (await inToolbar.isVisible()) return inToolbar.tap();
  await page.locator('#editor .wysio-more').tap();
  await page.locator(`#editor [data-item="${name}"]:visible`).tap();
}

/** Fails when the element sticks out of the visible viewport horizontally. */
async function expectInsideViewport(page: Page, el: Locator, what: string) {
  const box = (await el.boundingBox())!;
  const width = await page.evaluate(() => window.visualViewport?.width ?? window.innerWidth);
  expect(box.x, `${what} starts inside the viewport`).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, `${what} ends inside the viewport`).toBeLessThanOrEqual(width + 1);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await setContent(page, '<p>Some text to format on a phone.</p>');
});

test('the page does not scroll sideways', async ({ page }) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await expectInsideViewport(page, page.locator('#editor [role=toolbar]'), 'the toolbar');
});

test('tapping a toolbar button formats the selection', async ({ page }) => {
  await content(page).tap();
  await page.keyboard.press('ControlOrMeta+a');
  await tapItem(page, 'bold');
  await expect(content(page).locator('strong')).toHaveText('Some text to format on a phone.');
});

for (const [item, dialog] of [
  ['link', 'Edit link'],
  ['textColor', 'Text color'],
  ['highlight', 'Highlight'],
  ['align', 'Alignment'],
  ['table', 'Table'],
  ['image', 'Image'],
] as const) {
  test(`the ${item} popover fits on the screen`, async ({ page }) => {
    await content(page).tap();
    // Images go at the cursor (the button is disabled with everything selected).
    if (item !== 'image') await page.keyboard.press('ControlOrMeta+a');
    await tapItem(page, item);
    const popover = page.getByRole('dialog', { name: dialog });
    await expect(popover).toBeVisible();
    await expectInsideViewport(page, popover, `the ${item} popover`);
  });
}

test('the More panel fits on the screen', async ({ page }) => {
  const more = page.locator('#editor .wysio-more');
  await expect(more).toBeVisible();
  await more.tap();
  const panel = page.locator('#editor .wysio-toolbar-panel');
  await expect(panel).toBeVisible();
  await expectInsideViewport(page, panel, 'the More panel');
});

test('toolbar targets are big enough to tap (24px, WCAG 2.2)', async ({ page }) => {
  const sizes = await page
    .locator('#editor [role=toolbar] > [data-item]:visible, #editor .wysio-more:visible')
    .evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { item: el.getAttribute('data-item') ?? 'more', w: r.width, h: r.height };
      }),
    );
  expect(sizes.length).toBeGreaterThan(0);
  expect(sizes.filter((s) => s.w < 24 || s.h < 24)).toEqual([]);
});

test('the sticky toolbar stays on screen while scrolling long content', async ({ page }) => {
  await setContent(page, '<p>Line</p>'.repeat(80));
  // Scroll to the middle of the editor (not past its end, where the toolbar leaves too).
  await page.evaluate(() => {
    const editor = document.querySelector('#editor')!.getBoundingClientRect();
    window.scrollTo(0, window.scrollY + editor.top + editor.height / 2);
  });
  const toolbar = page.locator('#editor [role=toolbar]');
  const box = (await toolbar.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(-1);
  expect(box.y).toBeLessThan(200);
});
