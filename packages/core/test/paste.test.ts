import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TextSelection } from 'prosemirror-state';
import { cleanPastedHTML } from '../src';
import { mount } from './helpers';
import { paste } from './paste-helpers';

const FIXTURES = join(process.cwd(), 'test/fixtures/paste');
const fixtures = readdirSync(FIXTURES)
  .filter((f) => f.endsWith('.html') && !f.endsWith('.expected.html'))
  .map((f) => f.replace(/\.html$/, ''));

describe('paste corpus', () => {
  it('has fixtures', () => expect(fixtures.length).toBeGreaterThanOrEqual(7));

  it.each(fixtures)('%s', (name) => {
    const input = readFileSync(join(FIXTURES, `${name}.html`), 'utf8');
    const expected = readFileSync(join(FIXTURES, `${name}.expected.html`), 'utf8').trim();
    const { editor } = mount();
    paste(editor, { html: input });
    expect(editor.getHTML()).toBe(expected);
  });
});

describe('paste behaviour', () => {
  it('keeps formatting when copying and pasting within the editor', () => {
    const source = mount({
      content: '<p class="wysio-align-right">a <span class="wysio-color-red">red</span></p>',
    }).editor;
    const { dom, text } = source.view.serializeForClipboard(source.view.state.doc.slice(0));
    const { editor } = mount();
    paste(editor, { html: dom.innerHTML, text });
    expect(editor.getHTML()).toBe(source.getHTML());
  });

  it('pastes plain text with Shift held (Mod-Shift-V)', () => {
    const { editor } = mount();
    paste(
      editor,
      {
        html: '<h1 style="color:red">Title</h1><p><strong>bold</strong></p>',
        text: 'Title\n\nbold',
      },
      { shift: true },
    );
    expect(editor.getHTML()).toBe('<p>Title</p><p>bold</p>');
  });

  it('pastes plain text when there is no HTML', () => {
    const { editor } = mount();
    paste(editor, { text: 'line one\n\nline two' });
    expect(editor.getHTML()).toBe('<p>line one</p><p>line two</p>');
  });

  it('pastes into the current paragraph', () => {
    const { editor } = mount({ content: '<p>ab</p>' });
    const { state } = editor.view;
    editor.view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, 2)));
    paste(editor, { html: '<span style="font-weight:700">X</span>' });
    expect(editor.getHTML()).toBe('<p>a<strong>X</strong>b</p>');
  });

  it('drops images when the image plugin is removed', () => {
    const { editor } = mount({ removePlugins: ['image'] });
    paste(editor, { html: '<p>a<img src="https://x.test/a.png">b</p>' });
    expect(editor.getHTML()).toBe('<p>ab</p>');
  });

  it('can be left out; the schema still sanitises', () => {
    const { editor } = mount({ removePlugins: ['paste'] });
    paste(editor, { html: '<p>x<span>&nbsp;</span>y<button>Copy</button></p>' });
    // Without the cleaner the &nbsp; and the button text stay, but no markup leaks.
    expect(editor.getHTML()).toBe('<p>x&nbsp;yCopy</p>');
  });
});

describe('cleanPastedHTML', () => {
  it('leaves HTML copied from a ProseMirror editor alone', () => {
    const input = '<ul data-pm-slice="1 1 []"><li><p class="wysio-align-center">a</p></li></ul>';
    expect(cleanPastedHTML(input)).toBe(input);
  });

  it('keeps wysio- classes from pages that display Wysio content', () => {
    expect(
      cleanPastedHTML(
        '<p class="wysio-align-center lead">a <span class="wysio-color-red x">b</span></p>',
      ),
    ).toBe('<p class="wysio-align-center">a <span class="wysio-color-red">b</span></p>');
  });

  it('removes comments, styles and attributes but keeps what the schema reads', () => {
    expect(
      cleanPastedHTML(
        '<!-- c --><p class="a" id="b" style="c" data-x="1" lang="en">x <a href="/y" target="_blank" class="z">y</a></p>',
      ),
    ).toBe('<p>x <a href="/y" target="_blank">y</a></p>');
  });

  it('keeps image attributes so the image plugin can read alignment', () => {
    expect(cleanPastedHTML('<img src="a.png" style="float:left" class="c">')).toBe(
      '<img src="a.png" style="float:left" class="c">',
    );
  });

  it('turns style-only formatting into tags, but not bold in headings or underline in links', () => {
    expect(
      cleanPastedHTML(
        '<p><span style="font-weight:600;font-style:italic">a</span></p><h2><span style="font-weight:700">h</span></h2><a href="/"><span style="text-decoration:underline">l</span></a>',
      ),
    ).toBe('<p><strong><em>a</em></strong></p><h2>h</h2><a href="/">l</a>');
  });

  it('keeps meaningful line breaks inside text', () => {
    expect(cleanPastedHTML('<p>a<br>b</p><br><p>c</p>')).toBe('<p>a<br>b</p><p>c</p>');
  });
});
