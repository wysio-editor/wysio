import { TextSelection } from 'prosemirror-state';
import {
  clearFormatting,
  highlight,
  normalizeColor,
  paletteCSS,
  setAlignment,
  textColor,
  type EditorOptions,
} from '../src';
import { DEFAULT_HIGHLIGHT_COLORS, highlightTextColor } from '../src/plugins/color';
import { mount, roundTrip } from './helpers';

type TestEditor = ReturnType<typeof mount>['editor'];

const html = (input: string, options: EditorOptions = {}) =>
  mount({ content: input, toolbar: false, ...options }).editor.getHTML();

const selectAll = (editor: TestEditor) => {
  const { state } = editor.view;
  editor.view.dispatch(
    state.tr.setSelection(
      TextSelection.between(state.doc.resolve(0), state.doc.resolve(state.doc.content.size)),
    ),
  );
};

const key = (editor: TestEditor, init: KeyboardEventInit) =>
  editor.view.someProp('handleKeyDown', (f) => f(editor.view, new KeyboardEvent('keydown', init)));

const item = (el: HTMLElement, name: string) =>
  el.querySelector<HTMLButtonElement>(`[data-item="${name}"]`)!;

describe('alignment', () => {
  it.each([
    '<p class="wysio-align-center">x</p>',
    '<p class="wysio-align-right">x</p>',
    '<p class="wysio-align-justify">x</p>',
    '<h2 class="wysio-align-center">x</h2>',
    '<ul><li><p class="wysio-align-right">x</p></li></ul>',
    '<table><tbody><tr><td><p class="wysio-align-center">x</p></td></tr></tbody></table>',
  ])('round-trips %s', (input) => expect(roundTrip(input)).toBe(input));

  it.each([
    ['<p style="text-align: center;">x</p>', '<p class="wysio-align-center">x</p>'],
    ['<h3 style="text-align:right">x</h3>', '<h3 class="wysio-align-right">x</h3>'],
    ['<p align="justify">x</p>', '<p class="wysio-align-justify">x</p>'],
    ['<p style="text-align: left">x</p>', '<p>x</p>'],
    ['<p style="text-align: inherit" class="wysio-align-evil">x</p>', '<p>x</p>'],
  ])('reads %s', (input, expected) => expect(roundTrip(input)).toBe(expected));

  it('sets alignment on all selected blocks; left removes it', () => {
    const { editor } = mount({ content: '<h1>a</h1><p>b</p>' });
    selectAll(editor);
    editor.exec(setAlignment('center'));
    expect(editor.getHTML()).toBe(
      '<h1 class="wysio-align-center">a</h1><p class="wysio-align-center">b</p>',
    );
    editor.exec(setAlignment('left'));
    expect(editor.getHTML()).toBe('<h1>a</h1><p>b</p>');
  });

  it('has keyboard shortcuts', () => {
    const { editor } = mount({ content: '<p>a</p>' });
    key(editor, { key: 'E', keyCode: 69, ctrlKey: true, shiftKey: true });
    expect(editor.getHTML()).toBe('<p class="wysio-align-center">a</p>');
    key(editor, { key: 'L', keyCode: 76, ctrlKey: true, shiftKey: true });
    expect(editor.getHTML()).toBe('<p>a</p>');
  });

  it('offers a menu with the current alignment pressed', () => {
    const { el, editor } = mount({ content: '<p class="wysio-align-right">a</p>' });
    expect(item(el, 'align').getAttribute('aria-pressed')).toBe('true');
    item(el, 'align').click();
    const menu = el.querySelector<HTMLElement>('[role=dialog][aria-label=Alignment]')!;
    expect(menu.hidden).toBe(false);
    const right = menu.querySelector<HTMLButtonElement>('[data-action=alignRight]')!;
    expect(right.getAttribute('aria-pressed')).toBe('true');
    expect(document.activeElement).toBe(right);
    menu.querySelector<HTMLButtonElement>('[data-action=alignJustify]')!.click();
    expect(menu.hidden).toBe(true);
    expect(editor.getHTML()).toBe('<p class="wysio-align-justify">a</p>');
  });

  it('can be left out', () => {
    const { editor } = mount({
      content: '<h2 class="wysio-align-center">a</h2>',
      removePlugins: ['alignment'],
    });
    expect(editor.getHTML()).toBe('<h2>a</h2>');
    expect(editor.getJSON().content![0]!.attrs).toEqual({ level: 2 });
  });
});

describe('text color and highlight', () => {
  it.each([
    [
      '<p><span class="wysio-color-red">x</span></p>',
      '<p><span class="wysio-color-red">x</span></p>',
    ],
    [
      '<p><span style="color: #e03131">x</span></p>',
      '<p><span class="wysio-color-red">x</span></p>',
    ],
    [
      '<p><span style="color: rgb(224, 49, 49)">x</span></p>',
      '<p><span class="wysio-color-red">x</span></p>',
    ],
    [
      '<p><span style="color:#E03131">x</span></p>',
      '<p><span class="wysio-color-red">x</span></p>',
    ],
    ['<p><span style="color: #123456">x</span></p>', '<p>x</p>'],
    ['<p><span style="color: red">x</span></p>', '<p>x</p>'],
    ['<p><span class="wysio-color-evil other">x</span></p>', '<p>x</p>'],
    [
      '<p><span style="color: #e03131; background-image: url(https://evil.test/x)">x</span></p>',
      '<p><span class="wysio-color-red">x</span></p>',
    ],
    ['<p><mark>x</mark></p>', '<p><mark class="wysio-highlight-yellow">x</mark></p>'],
    [
      '<p><mark class="wysio-highlight-blue">x</mark></p>',
      '<p><mark class="wysio-highlight-blue">x</mark></p>',
    ],
    [
      '<p><span style="background-color: #a5d8ff">x</span></p>',
      '<p><mark class="wysio-highlight-blue">x</mark></p>',
    ],
    [
      '<p><mark style="background-color: #000">x</mark></p>',
      '<p><mark class="wysio-highlight-yellow">x</mark></p>',
    ],
    [
      '<p><strong><span class="wysio-color-blue"><mark class="wysio-highlight-green">x</mark></span></strong></p>',
      '<p><strong><span class="wysio-color-blue"><mark class="wysio-highlight-green">x</mark></span></strong></p>',
    ],
  ])('%s', (input, expected) => expect(html(input)).toBe(expected));

  it('accepts only the configured palette', () => {
    const plugins = [
      textColor({ colors: [{ name: 'brand', value: '#123' }] }),
      highlight({ colors: [{ name: 'soft', value: '#fafafa', label: 'Soft' }] }),
    ];
    expect(
      html('<p><span style="color: #112233">a</span><span class="wysio-color-red">b</span></p>', {
        plugins,
      }),
    ).toBe('<p><span class="wysio-color-brand">a</span>b</p>');
    expect(html('<p><mark>a</mark></p>', { plugins })).toBe(
      '<p><mark class="wysio-highlight-soft">a</mark></p>',
    );
    expect(() => textColor({ colors: [{ name: 'bad', value: 'url(x)' }] })).toThrow(
      /Invalid palette/,
    );
    expect(() => textColor({ colors: [{ name: 'Bad Name', value: '#fff' }] })).toThrow(
      /Invalid palette/,
    );
    expect(paletteCSS('text', [{ name: 'brand', value: '#123' }])).toBe(
      '.wysio-color-brand { color: #112233; }',
    );
  });

  it('adds dark-theme rules for palette colours with a dark value', () => {
    expect(paletteCSS('text', [{ name: 'brand', value: '#123', dark: '#9cf' }])).toBe(
      [
        '.wysio-color-brand { color: #112233; }',
        "[data-theme='dark'] .wysio-color-brand { color: #99ccff; }",
        "@media (prefers-color-scheme: dark) { [data-theme='auto'] .wysio-color-brand { color: #99ccff; } }",
        // A nested data-theme="light" gets the light value back.
        "[data-theme='dark'] [data-theme='light'] .wysio-color-brand { color: #112233; }",
        "@media (prefers-color-scheme: dark) { [data-theme='auto'] [data-theme='light'] .wysio-color-brand { color: #112233; } }",
      ].join('\n'),
    );
    expect(() => textColor({ colors: [{ name: 'brand', value: '#123', dark: 'red' }] })).toThrow(
      /Invalid palette/,
    );
  });

  it('gives highlights a readable text colour for their background', () => {
    expect(paletteCSS('highlight', [{ name: 'sun', value: '#fff3bf' }])).toBe(
      '.wysio-highlight-sun { background-color: #fff3bf; --wysio-highlight-fg: #1f2328; }',
    );
    expect(highlightTextColor('#1c3d5a')).toBe('#ffffff');
    for (const { value } of DEFAULT_HIGHLIGHT_COLORS)
      expect(highlightTextColor(value)).toBe('#1f2328');
  });

  describe('palettes from editor options', () => {
    /** Palette CSS the editor added to the document (constructed sheet or <style> fallback). */
    const paletteRules = () =>
      [
        ...(document.adoptedStyleSheets ?? []).flatMap((s) =>
          [...s.cssRules].map((r) => r.cssText),
        ),
        ...[...document.querySelectorAll('style[data-wysio-palette]')].map(
          (s) => s.textContent ?? '',
        ),
      ].join('\n');

    it('replaces the default palettes', () => {
      const options = {
        textColors: [{ name: 'ink', value: '#123' }],
        highlightColors: [{ name: 'glow', value: '#ffeeaa', label: 'Glow' }],
      };
      expect(
        html(
          '<p><span style="color: #112233">a</span><span class="wysio-color-red">b</span></p>',
          options,
        ),
      ).toBe('<p><span class="wysio-color-ink">a</span>b</p>');
      expect(html('<p><mark>a</mark></p>', options)).toBe(
        '<p><mark class="wysio-highlight-glow">a</mark></p>',
      );

      const { el } = mount({ ...options, content: '<p>x</p>' });
      item(el, 'highlight').click();
      const swatches = el.querySelectorAll('[aria-label=Highlight] .wysio-swatch');
      expect([...swatches].map((s) => s.getAttribute('aria-label'))).toEqual(['Glow']);
    });

    it('lets an explicit plugin win over the option', () => {
      expect(
        html(
          '<p><span class="wysio-color-ink">a</span><span class="wysio-color-own">b</span></p>',
          {
            textColors: [{ name: 'ink', value: '#123' }],
            plugins: [textColor({ colors: [{ name: 'own', value: '#456' }] })],
          },
        ),
      ).toBe('<p>a<span class="wysio-color-own">b</span></p>');
    });

    it('is ignored when the plugin is removed', () => {
      expect(
        html('<p><span class="wysio-color-ink">a</span></p>', {
          textColors: [{ name: 'ink', value: '#123' }],
          removePlugins: ['textColor'],
        }),
      ).toBe('<p>a</p>');
    });

    it('adds CSS for custom palettes once per document', () => {
      mount({ textColors: [{ name: 'sea', value: '#0a7' }] });
      mount({ textColors: [{ name: 'sea', value: '#0a7' }] });
      mount({ highlightColors: [{ name: 'sand', value: '#f4e4c1' }] });

      const css = paletteRules();
      expect(css.match(/wysio-color-sea/g)).toHaveLength(1);
      expect(css).toMatch(/\.wysio-color-sea\s*\{\s*color:\s*(#00aa77|rgb\(0, 170, 119\))/);
      expect(css).toMatch(/\.wysio-highlight-sand\s*\{\s*background-color:/);
    });

    it('adds no CSS for the default palettes', () => {
      const before = paletteRules();
      mount();
      expect(paletteRules()).toBe(before);
    });

    it('rejects invalid colours', () => {
      expect(() => mount({ textColors: [{ name: 'x', value: 'url(evil)' }] })).toThrow(
        /Invalid palette/,
      );
    });
  });

  it('applies and removes colours through the picker', () => {
    const { el, editor } = mount({ content: '<p>text</p>' });
    selectAll(editor);
    item(el, 'textColor').click();
    const picker = el.querySelector<HTMLElement>('[role=dialog][aria-label="Text color"]')!;
    const swatches = picker.querySelectorAll<HTMLButtonElement>('.wysio-swatch');
    expect(swatches).toHaveLength(8);
    expect(swatches[1]!.getAttribute('aria-label')).toBe('Red');
    swatches[1]!.click();
    expect(editor.getHTML()).toBe('<p><span class="wysio-color-red">text</span></p>');
    expect(item(el, 'textColor').getAttribute('aria-pressed')).toBe('true');

    item(el, 'textColor').click();
    expect(swatches[1]!.getAttribute('aria-pressed')).toBe('true');
    expect(document.activeElement).toBe(swatches[1]);
    picker.querySelector<HTMLButtonElement>('[data-action=remove]')!.click();
    expect(editor.getHTML()).toBe('<p>text</p>');
  });

  it('moves through the palette with arrow keys', () => {
    const { el } = mount({ content: '<p>x</p>' });
    item(el, 'highlight').click();
    const swatches = [
      ...el.querySelectorAll<HTMLButtonElement>('[aria-label=Highlight] .wysio-swatch'),
    ];
    const press = (k: string) =>
      (document.activeElement as HTMLElement).dispatchEvent(
        new KeyboardEvent('keydown', { key: k, bubbles: true }),
      );
    expect(document.activeElement).toBe(swatches[0]);
    press('ArrowRight');
    press('ArrowDown');
    expect(document.activeElement).toBe(swatches[5]);
    press('End');
    expect(document.activeElement).toBe(swatches[7]);
  });

  it('sets a stored colour for the next typed text', () => {
    const { el, editor } = mount({ content: '<p>a</p>' });
    editor.view.dispatch(
      editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, 2)),
    );
    item(el, 'highlight').click();
    el.querySelector<HTMLButtonElement>('[aria-label=Highlight] .wysio-swatch')!.click();
    editor.view.dispatch(editor.view.state.tr.insertText('b'));
    expect(editor.getHTML()).toBe('<p>a<mark class="wysio-highlight-yellow">b</mark></p>');
  });
});

describe('normalizeColor', () => {
  it.each([
    ['#abc', '#aabbcc'],
    ['#AABBCC', '#aabbcc'],
    ['rgb(255, 0, 16)', '#ff0010'],
    ['rgba(1,2,3,1)', '#010203'],
    ['rgba(1, 2, 3, 0.5)', null],
    ['rgb(256, 0, 0)', null],
    ['red', null],
    ['url(x)', null],
    [42, null],
  ])('%j -> %j', (input, expected) => expect(normalizeColor(input)).toBe(expected));
});

describe('clear formatting', () => {
  const messy =
    '<p class="wysio-align-center"><strong>a</strong> <a href="/x"><em>b</em></a> <span class="wysio-color-red"><mark>c</mark></span> <code>d</code></p><h2 class="wysio-align-right"><u>e</u></h2>';

  it('removes marks (keeping links) and resets alignment in the selection', () => {
    const { editor } = mount({ content: messy });
    selectAll(editor);
    expect(editor.exec(clearFormatting)).toBe(true);
    expect(editor.getHTML()).toBe('<p>a <a href="/x">b</a> c d</p><h2>e</h2>');
  });

  it('resets the current block and stored marks with an empty selection', () => {
    const { editor } = mount({ content: '<p class="wysio-align-center">a</p>' });
    editor.view.dispatch(
      editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, 2)),
    );
    editor.view.dispatch(editor.view.state.tr.addStoredMark(editor.schema.marks.bold!.create()));
    expect(editor.exec(clearFormatting)).toBe(true);
    editor.view.dispatch(editor.view.state.tr.insertText('b'));
    expect(editor.getHTML()).toBe('<p>ab</p>');
  });

  it('is disabled when there is nothing to clear, and has a shortcut', () => {
    const { el, editor } = mount({ content: '<p>plain</p><p><strong>bold</strong></p>' });
    expect(item(el, 'clearFormatting').getAttribute('aria-disabled')).toBe('true');
    selectAll(editor);
    expect(item(el, 'clearFormatting').getAttribute('aria-disabled')).toBe('false');
    key(editor, { key: '\\', ctrlKey: true });
    expect(editor.getHTML()).toBe('<p>plain</p><p>bold</p>');
  });
});
