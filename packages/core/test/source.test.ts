import { undo } from 'prosemirror-history';
import { TextSelection } from 'prosemirror-state';
import { createEditor, formatHTML } from '../src';
import { mount } from './helpers';

const sourceButton = (el: HTMLElement) =>
  el.querySelector<HTMLButtonElement>('[data-item=source]')!;
const textarea = (el: HTMLElement) =>
  el.querySelector<HTMLTextAreaElement>('textarea.wysio-source')!;

/** Types into the source textarea the way a user would (value + input event). */
function typeSource(el: HTMLElement, value: string) {
  const ta = textarea(el);
  ta.value = value;
  ta.dispatchEvent(new Event('input', { bubbles: true }));
}

const TOOLBAR = ['bold', 'heading', '|', 'source'];

describe('formatHTML', () => {
  it('prints untrusted markup as it is (not a sanitiser; e2e checks nothing runs)', () => {
    expect(formatHTML('<p><img src="x" onerror="alert(1)"></p>')).toBe(
      '<p><img src="x" onerror="alert(1)"></p>',
    );
  });

  it('keeps text in containers escaped', () => {
    expect(formatHTML('<blockquote>&lt;script&gt; &amp; <p>q</p></blockquote>')).toBe(
      ['<blockquote>', '  &lt;script&gt; &amp;', '  <p>q</p>', '</blockquote>'].join('\n'),
    );
  });

  it('puts blocks on their own lines and indents nested blocks', () => {
    expect(
      formatHTML(
        '<h2>Title</h2><p>Text <strong>bold</strong></p><ul><li><p>one</p><ul><li><p>two</p></li></ul></li></ul><hr><blockquote><p>q</p></blockquote>',
      ),
    ).toBe(
      [
        '<h2>Title</h2>',
        '<p>Text <strong>bold</strong></p>',
        '<ul>',
        '  <li>',
        '    <p>one</p>',
        '    <ul>',
        '      <li>',
        '        <p>two</p>',
        '      </li>',
        '    </ul>',
        '  </li>',
        '</ul>',
        '<hr>',
        '<blockquote>',
        '  <p>q</p>',
        '</blockquote>',
      ].join('\n'),
    );
  });

  it('keeps attributes and formats tables', () => {
    expect(
      formatHTML(
        '<ol start="3"><li><p class="wysio-align-center">a</p></li></ol><table><tbody><tr><td colspan="2"><p>c</p></td></tr></tbody></table>',
      ),
    ).toBe(
      [
        '<ol start="3">',
        '  <li>',
        '    <p class="wysio-align-center">a</p>',
        '  </li>',
        '</ol>',
        '<table>',
        '  <tbody>',
        '    <tr>',
        '      <td colspan="2">',
        '        <p>c</p>',
        '      </td>',
        '    </tr>',
        '  </tbody>',
        '</table>',
      ].join('\n'),
    );
  });

  it('round-trips through the editor unchanged', () => {
    const html =
      '<h1>T</h1><ul><li><p>a <a href="https://x.test">b</a></p></li></ul><table><tbody><tr><th><p>h</p></th></tr></tbody></table><p>x<br>y</p>';
    const { editor } = mount({ content: formatHTML(html) });
    expect(editor.getHTML()).toBe(html);
  });

  it('returns an empty string for empty input', () => expect(formatHTML('')).toBe(''));
});

describe('source view', () => {
  it('is not in the default toolbar', () => {
    const { el } = mount();
    expect(el.querySelector('[data-item=source]')).toBeNull();
  });

  it('switches to a textarea with formatted HTML and back', () => {
    const { el, editor } = mount({
      content: '<h2>Hi</h2><ul><li><p>a</p></li></ul>',
      toolbar: TOOLBAR,
    });
    const onMode = vi.fn();
    editor.on('mode', onMode);

    sourceButton(el).click();
    expect(editor.mode).toBe('source');
    expect(onMode).toHaveBeenLastCalledWith(editor, 'source');
    expect(el.dataset.mode).toBe('source');
    expect(textarea(el).hidden).toBe(false);
    expect(editor.view.dom.parentElement!.hidden).toBe(true);
    expect(textarea(el).value).toBe('<h2>Hi</h2>\n<ul>\n  <li>\n    <p>a</p>\n  </li>\n</ul>');
    expect(document.activeElement).toBe(textarea(el));
    expect(sourceButton(el).getAttribute('aria-pressed')).toBe('true');

    sourceButton(el).click();
    expect(editor.mode).toBe('wysiwyg');
    expect(textarea(el).hidden).toBe(true);
    expect(editor.view.dom.parentElement!.hidden).toBe(false);
    expect(sourceButton(el).getAttribute('aria-pressed')).toBe('false');
  });

  it('disables the other toolbar items in source mode', () => {
    const { el, editor } = mount({ content: '<p><strong>a</strong></p>', toolbar: TOOLBAR });
    editor.view.dispatch(
      editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, 2)),
    );
    expect(el.querySelector('[data-item=bold]')!.getAttribute('aria-pressed')).toBe('true');
    sourceButton(el).click();
    expect(el.querySelector('[data-item=bold]')!.getAttribute('aria-disabled')).toBe('true');
    expect(el.querySelector<HTMLSelectElement>('select[data-item=heading]')!.disabled).toBe(true);
    expect(el.querySelector('[data-item=bold]')!.getAttribute('aria-pressed')).toBe('false');
    expect(sourceButton(el).getAttribute('aria-disabled')).toBe('false');
    sourceButton(el).click();
    expect(el.querySelector('[data-item=bold]')!.getAttribute('aria-disabled')).toBe('false');
  });

  it('sanitises edits like setContent and keeps getHTML and change events up to date', () => {
    const onChange = vi.fn();
    const { el, editor } = mount({ content: '<p>a</p>', toolbar: TOOLBAR, onChange });
    sourceButton(el).click();
    typeSource(
      el,
      '<h1 onclick="x()">New</h1>\n<script>alert(1)</script>\n<p><a href="javascript:alert(2)">bad</a> <a href="https://ok.test">ok</a></p>\n<iframe src="https://evil.test"></iframe>',
    );
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(editor.getHTML()).toBe('<h1>New</h1><p>bad <a href="https://ok.test">ok</a></p>');
    // The textarea keeps what the user typed until they switch back.
    expect(textarea(el).value).toContain('<script>');

    sourceButton(el).click();
    expect(editor.view.dom.innerHTML).not.toContain('script');
    expect(editor.getHTML()).toBe('<h1>New</h1><p>bad <a href="https://ok.test">ok</a></p>');
  });

  it('does not reformat the textarea while typing', () => {
    const { el } = mount({ content: '<p>a</p>', toolbar: TOOLBAR });
    sourceButton(el).click();
    typeSource(el, '<p>a</p><p>b</p>');
    expect(textarea(el).value).toBe('<p>a</p><p>b</p>');
  });

  it('keeps a synced form textarea up to date while in source mode', () => {
    const form = document.createElement('textarea');
    form.value = '<p>a</p>';
    document.body.appendChild(form);
    const editor = createEditor(form, { toolbar: TOOLBAR });
    const root = editor.dom;
    sourceButton(root).click();
    typeSource(root, '<p>edited</p>');
    expect(form.value).toBe('<p>edited</p>');
  });

  it('makes source edits undoable', () => {
    const { el, editor } = mount({ content: '<p>a</p>', toolbar: TOOLBAR });
    sourceButton(el).click();
    typeSource(el, '<p>b</p>');
    sourceButton(el).click();
    undo(editor.view.state, editor.view.dispatch);
    expect(editor.getHTML()).toBe('<p>a</p>');
  });

  it('reflects setContent and read-only state while open', () => {
    const { el, editor } = mount({ content: '<p>a</p>', toolbar: TOOLBAR });
    sourceButton(el).click();
    editor.setContent('<p>from outside</p>');
    expect(textarea(el).value).toBe('<p>from outside</p>');
    editor.setEditable(false);
    expect(textarea(el).readOnly).toBe(true);
    // Viewing the source stays possible in a read-only editor.
    expect(sourceButton(el).getAttribute('aria-disabled')).toBe('false');
  });

  it('can be left out', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { el } = mount({ toolbar: TOOLBAR, removePlugins: ['source'] });
    expect(el.querySelector('[data-item=source]')).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('source'));
    warn.mockRestore();
  });
});
