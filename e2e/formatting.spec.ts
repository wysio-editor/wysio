import { expect, test, type Page } from '@playwright/test';

const content = (page: Page) => page.locator('#editor .wysio-content');
const html = (page: Page) => page.getByTestId('html-output');
const tool = (page: Page, name: string) => page.locator(`#editor [data-item="${name}"]`);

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

test('aligns text with the menu and shortcuts', async ({ page }) => {
  await page.keyboard.type('Centered');
  await tool(page, 'align').click();
  await page
    .getByRole('dialog', { name: 'Alignment' })
    .getByRole('button', { name: 'Align center' })
    .click();
  await expect(html(page)).toHaveText('<p class="wysio-align-center">Centered</p>');
  await page.keyboard.press('ControlOrMeta+Shift+R');
  await expect(html(page)).toHaveText('<p class="wysio-align-right">Centered</p>');
  await page.keyboard.press('ControlOrMeta+Shift+L');
  await expect(html(page)).toHaveText('<p>Centered</p>');
});

test('colours and highlights text, then clears formatting', async ({ page }) => {
  await page.keyboard.type('Colourful');
  await page.keyboard.press('ControlOrMeta+a');
  await tool(page, 'textColor').click();
  await page
    .getByRole('dialog', { name: 'Text color' })
    .getByRole('button', { name: 'Blue' })
    .click();
  await tool(page, 'highlight').click();
  await page
    .getByRole('dialog', { name: 'Highlight' })
    .getByRole('button', { name: 'Yellow' })
    .click();
  await page.keyboard.press('ControlOrMeta+b');
  await expect(html(page)).toHaveText(
    '<p><strong><span class="wysio-color-blue"><mark class="wysio-highlight-yellow">Colourful</mark></span></strong></p>',
  );
  await tool(page, 'clearFormatting').click();
  await expect(html(page)).toHaveText('<p>Colourful</p>');
});

test('keeps formatting when copying within the editor', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Clipboard permissions are only grantable in Chromium');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(() =>
    (window as unknown as { editor: { setContent(c: string, o: object): void } }).editor.setContent(
      '<p class="wysio-align-center"><span class="wysio-color-red">red</span> text</p>',
      { emitChange: true },
    ),
  );
  await content(page).click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('ControlOrMeta+c');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ControlOrMeta+v');
  await expect(html(page)).toHaveText(
    '<p class="wysio-align-center"><span class="wysio-color-red">red</span> text</p><p class="wysio-align-center"><span class="wysio-color-red">red</span> text</p>',
  );
});

test('applies a custom palette from JSON options, with its CSS', async ({ page }) => {
  await page.goto('/');
  const editor = page.locator('#palette-editor');
  const content = editor.locator('.wysio-content');
  await content.click();
  await page.keyboard.press('ControlOrMeta+a');

  await editor.locator('[data-item="textColor"]').click();
  const swatches = page.getByRole('dialog', { name: 'Text color' }).locator('.wysio-swatch');
  await expect(swatches).toHaveCount(2);
  await swatches.first().click();
  const span = content.locator('span.wysio-color-brand');
  await expect(span).toHaveCSS('color', 'rgb(11, 114, 133)');
  // A constructed stylesheet (allowed by a strict CSP), not the inline <style> fallback.
  await expect(page.locator('style[data-wysio-palette]')).toHaveCount(0);

  await content.click();
  await page.keyboard.press('ControlOrMeta+a');
  await editor.locator('[data-item="highlight"]').click();
  await page
    .getByRole('dialog', { name: 'Highlight' })
    .getByRole('button', { name: 'Sun' })
    .click();
  await expect(content.locator('mark.wysio-highlight-sun')).toHaveCSS(
    'background-color',
    'rgb(255, 243, 191)',
  );
});

test('displays stored content with .wysio-prose, without editor chrome', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() =>
    (window as unknown as { editor: { setContent(c: string, o: object): void } }).editor.setContent(
      '<p class="wysio-align-center">c</p><blockquote><p>q</p></blockquote>' +
        '<p><img src="/x.png" alt="x" class="wysio-image-left"><code>k</code></p>' +
        '<table><tbody><tr><th><p>h</p></th></tr></tbody></table>',
      { emitChange: true },
    ),
  );
  const prose = page.getByTestId('prose-output');
  await expect(prose.locator('p.wysio-align-center')).toHaveCSS('text-align', 'center');
  await expect(prose.locator('img.wysio-image-left')).toHaveCSS('float', 'left');
  await expect(prose.locator('blockquote')).toHaveCSS('border-left-style', 'solid');
  await expect(prose.locator('code')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(prose.locator('th')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  // None of the editing area's chrome.
  await expect(prose).toHaveCSS('padding-top', '0px');
  await expect(prose).toHaveCSS('min-height', /^(0px|auto)$/);
  await expect(prose).toHaveCSS('white-space', 'normal');

  // The editing area itself looks the same as before.
  const content = page.locator('#editor .wysio-content');
  await expect(content.locator('img.wysio-image-left')).toHaveCSS('float', 'left');
  await expect(content).toHaveCSS('white-space', /break-spaces|pre-wrap/);
});

test('keeps list markers under a CSS reset like Tailwind preflight', async ({ page }) => {
  await page.goto('/');
  // Tailwind's preflight, unlayered and loaded after the editor's CSS.
  await page.addStyleTag({ content: 'ol, ul, menu { list-style: none; margin: 0; padding: 0; }' });
  await page.evaluate(() =>
    (window as unknown as { editor: { setContent(c: string, o: object): void } }).editor.setContent(
      '<ul><li><p>a</p><ul><li><p>b</p><ul><li><p>c</p></li></ul></li></ul></li></ul>' +
        '<ol><li><p>1</p><ul><li><p>x</p></li></ul></li></ol>',
      { emitChange: true },
    ),
  );

  for (const root of [page.getByTestId('prose-output'), page.locator('#editor .wysio-content')]) {
    await expect(root.locator('> ul')).toHaveCSS('list-style-type', 'disc');
    await expect(root.locator('> ul > li > ul')).toHaveCSS('list-style-type', 'circle');
    await expect(root.locator('> ul > li > ul > li > ul')).toHaveCSS('list-style-type', 'square');
    await expect(root.locator('> ol')).toHaveCSS('list-style-type', 'decimal');
    await expect(root.locator('> ol > li > ul')).toHaveCSS('list-style-type', 'circle');
  }
});

test('data-theme="auto" follows the OS colour scheme, also for palette colours', async ({
  page,
}) => {
  await page.goto('/');
  await page.evaluate(() =>
    (window as unknown as { editor: { setContent(c: string, o: object): void } }).editor.setContent(
      '<p><span class="wysio-color-red">r</span><mark class="wysio-highlight-yellow">h</mark></p>',
      { emitChange: true },
    ),
  );
  const editor = page.locator('#editor .wysio-content');
  const prose = page.getByTestId('prose-output');
  const cssVar = (name: string) =>
    editor.evaluate((el, n) => getComputedStyle(el).getPropertyValue(n).trim(), name);

  // auto + dark OS: the dark values, in the editor and in .wysio-prose.
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.evaluate(() => (document.documentElement.dataset.theme = 'auto'));
  expect(await cssVar('--wysio-bg')).toBe('#0d1117');
  await expect(prose).toHaveCSS('--wysio-border', '#30363d');
  await expect(prose.locator('.wysio-color-red')).toHaveCSS('color', 'rgb(255, 107, 107)');
  // Highlights keep dark text on their light background, whatever the theme.
  await expect(prose.locator('mark')).toHaveCSS('color', 'rgb(31, 35, 40)');
  await expect(editor.locator('mark')).toHaveCSS('color', 'rgb(31, 35, 40)');

  // auto + light OS: the light values.
  await page.emulateMedia({ colorScheme: 'light' });
  expect(await cssVar('--wysio-bg')).toBe('#ffffff');
  await expect(prose.locator('.wysio-color-red')).toHaveCSS('color', 'rgb(224, 49, 49)');

  // No data-theme: light, even with a dark OS setting (opt-in, so light-only apps are unaffected).
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.evaluate(() => delete document.documentElement.dataset.theme);
  expect(await cssVar('--wysio-bg')).toBe('#ffffff');
  await expect(prose.locator('.wysio-color-red')).toHaveCSS('color', 'rgb(224, 49, 49)');

  // data-theme="dark" still forces dark, including the palette's dark variants.
  await page.emulateMedia({ colorScheme: 'light' });
  await page.evaluate(() => (document.documentElement.dataset.theme = 'dark'));
  expect(await cssVar('--wysio-bg')).toBe('#0d1117');
  await expect(prose.locator('.wysio-color-red')).toHaveCSS('color', 'rgb(255, 107, 107)');

  // A nested data-theme="light" (a white card) gets the light values back, under dark and auto.
  await prose.evaluate((el) => (el.dataset.theme = 'light'));
  await editor.evaluate((el) => (el.closest<HTMLElement>('.wysio')!.dataset.theme = 'light'));
  for (const theme of ['dark', 'auto']) {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    expect(await cssVar('--wysio-bg')).toBe('#ffffff');
    await expect(prose).toHaveCSS('--wysio-border', '#d0d7de');
    await expect(prose.locator('.wysio-color-red')).toHaveCSS('color', 'rgb(224, 49, 49)');
    await expect(editor.locator('.wysio-color-red')).toHaveCSS('color', 'rgb(224, 49, 49)');
  }
});
