import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const content = (page: Page) => page.locator('#editor .wysio-content');
const tool = (page: Page, name: string) => page.locator(`#editor [data-item="${name}"]`);

/** Fails on any axe violation, with a readable summary. */
async function expectNoViolations(page: Page, state: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = violations.map(
    (v) => `${v.impact} ${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
  );
  expect(summary, `axe violations in "${state}"`).toEqual([]);
}

async function setContent(page: Page, html: string) {
  await page.evaluate(
    (h) =>
      (
        window as unknown as { editor: { setContent(c: string, o: object): void } }
      ).editor.setContent(h, { emitChange: true }),
    html,
  );
}

test.describe('axe', () => {
  // Many full-page scans; axe is slow in Firefox when all browsers run in parallel.
  test.describe.configure({ timeout: 120_000 });

  for (const theme of ['light', 'dark']) {
    test(`demo page and every popover pass axe (${theme})`, async ({ page }) => {
      await page.goto('/');
      if (theme === 'dark') await page.locator('#dark-mode').check();
      else await page.locator('#dark-mode').uncheck();
      await expectNoViolations(page, 'page');

      await setContent(
        page,
        '<p>Text with a <a href="https://example.com">link</a></p><p><img src="/x.png" alt="x"></p>',
      );
      await content(page).locator('a').click();
      await page.keyboard.press('ControlOrMeta+k');
      await expectNoViolations(page, 'link dialog');
      await page.keyboard.press('Escape');

      for (const item of ['image', 'table', 'align', 'textColor', 'highlight']) {
        await content(page).locator('p').first().click();
        await tool(page, item).click();
        await expectNoViolations(page, `${item} popover`);
        await page.keyboard.press('Escape');
      }

      await setContent(page, '<table><tr><th>a</th></tr><tr><td>b</td></tr></table>');
      await content(page).locator('td').click();
      await tool(page, 'table').click();
      await expectNoViolations(page, 'table menu');
      await page.keyboard.press('Escape');

      await tool(page, 'source').click();
      await expectNoViolations(page, 'source view');
      await tool(page, 'source').click();

      await page.setViewportSize({ width: 480, height: 900 });
      await page.locator('#editor .wysio-more').click();
      await expectNoViolations(page, 'More panel');
    });
  }

  test('Dutch UI passes axe', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Language').selectOption('nl');
    await expectNoViolations(page, 'Dutch');
  });
});

test.describe('keyboard', () => {
  test('every toolbar item is reachable with the arrow keys', async ({ page }) => {
    await page.goto('/');
    // In a plain paragraph every item is enabled (the heading select is disabled in lists).
    await setContent(page, '<p>Some text</p>');
    await content(page).click();
    await page.keyboard.press('Alt+F10');
    const expected = await page
      .locator('#editor [role=toolbar] > [data-item], #editor [role=toolbar] > .wysio-more:visible')
      .evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.item ?? 'more'));
    const visited: string[] = [];
    for (let i = 0; i < expected.length; i++) {
      visited.push(
        await page.evaluate(() => (document.activeElement as HTMLElement).dataset.item ?? 'more'),
      );
      await page.keyboard.press('ArrowRight');
    }
    expect(visited).toEqual(expected);
    // One tab stop: Tab leaves the toolbar.
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role=toolbar]'))).toBe(
      false,
    );
  });

  for (const [item, dialog] of [
    ['link', 'Edit link'],
    ['image', 'Image'],
    ['table', 'Insert table'],
    ['align', 'Alignment'],
    ['textColor', 'Text color'],
    ['highlight', 'Highlight'],
  ]) {
    test(`opens the ${item} popover from the keyboard; Escape returns to the editor`, async ({
      page,
    }) => {
      await page.goto('/');
      await setContent(page, '<p>Some text</p>');
      await content(page).click();
      await page.keyboard.press('Alt+F10');
      for (let i = 0; i < 40; i++) {
        if (await tool(page, item).evaluate((el) => el === document.activeElement)) break;
        await page.keyboard.press('ArrowRight');
      }
      await expect(tool(page, item)).toBeFocused();
      await expect(tool(page, item)).toHaveAttribute('aria-expanded', 'false');
      await page.keyboard.press('Enter');
      const popover = page.getByRole('dialog', { name: dialog, exact: true });
      await expect(popover).toBeVisible();
      await expect(tool(page, item)).toHaveAttribute('aria-expanded', 'true');
      expect(await popover.evaluate((el) => el.contains(document.activeElement))).toBe(true);
      await page.keyboard.press('Escape');
      await expect(popover).toBeHidden();
      await expect(tool(page, item)).toHaveAttribute('aria-expanded', 'false');
      await expect(content(page)).toBeFocused();
    });
  }

  test('tabbing out of a popover closes it', async ({ page }) => {
    await page.goto('/');
    await setContent(page, '<p>Some text</p>');
    await content(page).click();
    await page.keyboard.press('ControlOrMeta+k');
    const dialog = page.getByRole('dialog', { name: 'Edit link' });
    await expect(dialog).toBeVisible();
    // URL, new tab, Apply, Cancel (Remove is hidden): four Tabs leave the dialog.
    for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
    await expect(dialog).toBeHidden();
  });
});

test('pressed buttons stay visible in forced colours (Windows high contrast)', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'forced-colors emulation is Chromium-only');
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/');
  await setContent(page, '<p><strong>bold</strong></p>');
  await content(page).locator('strong').click();
  await expect(tool(page, 'bold')).toHaveAttribute('aria-pressed', 'true');
  const outline = await tool(page, 'bold').evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(outline).toBe('solid');
});
