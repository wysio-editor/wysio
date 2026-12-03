import { image, type EditorOptions } from '../src';
import { markdown, parseMarkdown, serializeMarkdown } from '../src/markdown';
import { mount } from './helpers';

const fromMarkdown = (md: string, options: EditorOptions = {}) => {
  const { editor } = mount({ toolbar: false, plugins: [markdown()], ...options });
  editor.setContent(md, { format: 'markdown' });
  return editor;
};

const toMarkdown = (html: string, options: EditorOptions = {}) =>
  mount({ toolbar: false, content: html, plugins: [markdown()], ...options }).editor.getMarkdown();

describe('Markdown round-trip', () => {
  it.each([
    ['heading', '# One\n\n## Two\n\n### Three\n\n#### Four'],
    ['paragraphs', 'First paragraph.\n\nSecond paragraph.'],
    ['marks', 'Some **bold**, *italic*, ~~strike~~ and `code`.'],
    ['nested marks', '***both*** and **bold *with italic***'],
    ['link', 'A [link](https://example.com) and [relative](/docs#intro).'],
    ['autolink', 'See <https://example.com>.'],
    ['image', '![A cat](https://x.test/cat.png "Cat")'],
    ['hard break', 'Line one\\\nLine two'],
    ['bullet list', '- one\n- two\n  - nested\n- three'],
    ['ordered list', '1. one\n2. two'],
    ['ordered list start', '3. three\n4. four'],
    ['blockquote', '> quoted\n>\n> - with a list'],
    ['horizontal rule', 'above\n\n---\n\nbelow'],
    ['table', '| H1 | H2 |\n| --- | --- |\n| a | b |\n| c | d |'],
    ['escaping', '\\*not emphasis\\* and \\_not\\_ either'],
    ['html-like text', 'Text with \\<b\\>tags\\</b\\> and \\&copy; stays text'],
  ])('%s', (_name, md) => {
    expect(fromMarkdown(md).getMarkdown()).toBe(md);
  });
});

describe('Markdown input', () => {
  it('parses CommonMark and GFM into the schema', () => {
    expect(
      fromMarkdown(
        '# T\n\nA *b* ~~c~~\nsoft break\n\n* star list\n\n| a |\n|---|\n| b |',
      ).getHTML(),
    ).toBe(
      '<h1>T</h1><p>A <em>b</em> <s>c</s> soft break</p><ul><li><p>star list</p></li></ul><table><tbody><tr><th><p>a</p></th></tr><tr><td><p>b</p></td></tr></tbody></table>',
    );
  });

  it('maps h5 and h6 to h4', () => {
    expect(fromMarkdown('##### five\n\n###### six').getHTML()).toBe('<h4>five</h4><h4>six</h4>');
  });

  it('turns fenced and indented code into inline code lines', () => {
    expect(fromMarkdown('```js\nconst a = 1;\n\nreturn a;\n```').getHTML()).toBe(
      '<p><code>const a = 1;</code><br><br><code>return a;</code></p>',
    );
    expect(fromMarkdown('    indented code').getHTML()).toBe('<p><code>indented code</code></p>');
    // Indentation and runs of spaces are kept.
    expect(fromMarkdown('```\n#0 a.php(12)\n  #1   {main}\n\tx\n```').getHTML()).toBe(
      '<p><code>#0 a.php(12)</code><br><code>  #1   {main}</code><br><code>\tx</code></p>',
    );
  });

  it('keeps raw HTML as text', () => {
    const editor = fromMarkdown('<script>alert(1)</script>\n\n<b onclick="x()">b</b>');
    expect(editor.getHTML()).toBe(
      '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p><p>&lt;b onclick="x()"&gt;b&lt;/b&gt;</p>',
    );
  });

  it.each([
    '[x](javascript:alert(1))',
    '[x](JAVASCRIPT:alert(1))',
    '[x](vbscript:msgbox(1))',
    '[x](data:text/html,<script>alert(1)</script>)',
  ])('does not create unsafe links from %s', (md) => {
    expect(fromMarkdown(md).getHTML()).not.toContain('<a');
  });

  it('applies the image rules: no data URLs unless enabled', () => {
    const md = '![x](data:image/png;base64,iVBORw0KGgo=)';
    expect(fromMarkdown(md).getHTML()).toBe('');
    expect(
      fromMarkdown(md, { plugins: [markdown(), image({ allowDataUrls: true })] }).getHTML(),
    ).toBe('<p><img src="data:image/png;base64,iVBORw0KGgo=" alt="x"></p>');
  });

  it('degrades gracefully when plugins are removed', () => {
    const editor = fromMarkdown('# H\n\n- a\n\n> q\n\n| t |\n|---|\n| c |\n\n![i](/i.png) **b**', {
      removePlugins: ['heading', 'lists', 'blockquote', 'table', 'image', 'bold'],
    });
    expect(editor.getHTML()).toBe('<p>H</p><p>a</p><p>q</p><p>t</p><p>c</p><p>b</p>');
  });
});

describe('Markdown output', () => {
  it('drops formatting Markdown cannot express', () => {
    expect(
      toMarkdown(
        '<h2 class="wysio-align-center">T</h2><p><u>u</u> <span class="wysio-color-red">red</span> <mark>hl</mark> <a href="/x" target="_blank">l</a></p><p><img src="/a.png" alt="a" width="10" class="wysio-image-left"></p>',
      ),
    ).toBe('## T\n\nu red hl [l](/x)\n\n![a](/a.png)');
  });

  it('writes GFM tables with a header row, flattened cells and padded merged cells', () => {
    expect(
      toMarkdown(
        '<table><tbody><tr><td><p>no</p><p>header</p></td><td colspan="2"><ul><li><p>x</p></li><li><p>y</p></li></ul></td></tr><tr><td><p>a<br>b</p></td><td><p>c | d</p></td><td><p>e</p></td></tr></tbody></table>',
      ),
    ).toBe('| no header | - x - y |  |\n| --- | --- | --- |\n| a b | c \\| d | e |');
  });

  it('nests tables in lists and quotes correctly', () => {
    expect(
      toMarkdown(
        '<blockquote><table><tbody><tr><th><p>h</p></th></tr><tr><td><p>c</p></td></tr></tbody></table></blockquote>',
      ),
    ).toBe('> | h |\n> | --- |\n> | c |');
  });

  it('escapes text that looks like HTML or entities', () => {
    expect(toMarkdown('<p>&lt;img src=x onerror=alert(1)&gt; &amp;copy;</p>')).toBe(
      '\\<img src=x onerror=alert(1)\\> \\&copy;',
    );
  });

  it('escapes text that would start a list or heading', () => {
    expect(toMarkdown('<p>1. not a list</p><p># not a heading</p><p>- not a bullet</p>')).toBe(
      '1\\. not a list\n\n\\# not a heading\n\n\\- not a bullet',
    );
  });

  it('is empty for an empty document', () => {
    expect(toMarkdown('')).toBe('');
  });
});

describe('markdown format in the editor', () => {
  it('needs the plugin, with a helpful error', () => {
    const { editor } = mount();
    expect(() => editor.getMarkdown()).toThrow(/wysio\/markdown/);
    expect(() => editor.setContent('# x', { format: 'markdown' })).toThrow(/markdown/);
  });

  it('reads the content option in the `format` option', () => {
    const { editor } = mount({ format: 'markdown', plugins: [markdown()], content: '**bold**' });
    expect(editor.getHTML()).toBe('<p><strong>bold</strong></p>');
  });

  it('syncs a textarea in markdown format', async () => {
    const { createEditor } = await import('../src');
    const textarea = document.createElement('textarea');
    textarea.value = '# Hello\n\n*world*';
    document.body.appendChild(textarea);
    const editor = createEditor(textarea, { format: 'markdown', plugins: [markdown()] });
    expect(editor.getHTML()).toBe('<h1>Hello</h1><p><em>world</em></p>');
    expect(textarea.value).toBe('# Hello\n\n*world*');
    editor.view.dispatch(editor.view.state.tr.insertText('!', 6));
    expect(textarea.value).toBe('# Hello!\n\n*world*');
  });

  it('supports json strings as a format too', () => {
    const { editor } = mount({ toolbar: false });
    editor.setContent(
      '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"j"}]}]}',
      {
        format: 'json',
      },
    );
    expect(editor.getHTML()).toBe('<p>j</p>');
    expect(JSON.parse(editor.serialize('json'))).toEqual(editor.getJSON());
  });

  it('exposes parse and serialize helpers', () => {
    const { editor } = mount({ toolbar: false });
    const doc = parseMarkdown('**x**', editor.schema);
    expect(serializeMarkdown(doc)).toBe('**x**');
  });
});
