import { TextSelection } from 'prosemirror-state';
import { createEditor, definePlugin, setLink } from '../src';
import { mount } from './helpers';

const selectAll = (editor: ReturnType<typeof mount>['editor']) => {
  const { state } = editor.view;
  editor.view.dispatch(
    state.tr.setSelection(TextSelection.create(state.doc, 1, state.doc.content.size - 1)),
  );
};

const typeText = (editor: ReturnType<typeof mount>['editor'], text: string) => {
  const { view } = editor;
  for (const char of text) {
    const { from, to } = view.state.selection;
    const handled = view.someProp('handleTextInput', (f) =>
      f(view, from, to, char, () => view.state.tr.insertText(char, from, to)),
    );
    if (!handled) view.dispatch(view.state.tr.insertText(char, from, to));
  }
};

describe('Editor', () => {
  it('uses the element HTML as initial content', () => {
    const el = document.createElement('div');
    el.innerHTML = '<p>from element</p>';
    const editor = createEditor(el);
    expect(editor.getHTML()).toBe('<p>from element</p>');
    expect(el.classList.contains('wysio')).toBe(true);
  });

  it('accepts a selector', () => {
    document.body.innerHTML = '<div id="target"></div>';
    const editor = createEditor('#target', { content: '<p>x</p>' });
    expect(editor.dom.id).toBe('target');
  });

  it('syncs a textarea and restores it on destroy', () => {
    const textarea = document.createElement('textarea');
    textarea.value = '<p>initial</p>';
    document.body.appendChild(textarea);
    const editor = createEditor(textarea);
    expect(textarea.hidden).toBe(true);
    editor.view.dispatch(editor.view.state.tr.insertText('more ', 1));
    expect(textarea.value).toBe('<p>more initial</p>');
    editor.destroy();
    expect(textarea.hidden).toBe(false);
    expect(textarea.value).toBe('<p>more initial</p>');
    expect(textarea.nextElementSibling?.classList.contains('wysio') ?? false).toBe(false);
  });

  it('emits change on edits but not on setContent', () => {
    const onChange = vi.fn();
    const { editor } = mount({ content: '<p>a</p>', onChange });
    const listener = vi.fn();
    editor.on('change', listener);
    editor.view.dispatch(editor.view.state.tr.insertText('b', 2));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(editor);
    editor.setContent('<p>new</p>');
    expect(listener).toHaveBeenCalledTimes(1);
    editor.setContent('<p>newer</p>', { emitChange: true });
    expect(listener).toHaveBeenCalledTimes(2);
    expect(editor.getHTML()).toBe('<p>newer</p>');
  });

  it('does not emit change for selection-only transactions', () => {
    const { editor } = mount({ content: '<p>abc</p>' });
    const listener = vi.fn();
    editor.on('change', listener);
    selectAll(editor);
    expect(listener).not.toHaveBeenCalled();
  });

  it('unsubscribes listeners', () => {
    const { editor } = mount();
    const listener = vi.fn();
    const off = editor.on('change', listener);
    off();
    editor.view.dispatch(editor.view.state.tr.insertText('x', 1));
    expect(listener).not.toHaveBeenCalled();
  });

  it('toggles editability', () => {
    const { editor } = mount({ content: '<p>a</p>', editable: false });
    expect(editor.view.dom.getAttribute('contenteditable')).toBe('false');
    editor.setEditable(true);
    expect(editor.view.dom.getAttribute('contenteditable')).toBe('true');
  });

  it('applies keyboard shortcuts through the keymap', () => {
    const { editor } = mount({ content: '<p>bold</p>' });
    selectAll(editor);
    const event = new KeyboardEvent('keydown', { key: 'b', ctrlKey: true });
    editor.view.someProp('handleKeyDown', (f) => f(editor.view, event));
    expect(editor.getHTML()).toBe('<p><strong>bold</strong></p>');
  });

  it.each([
    ['# ', '<h1>x</h1>'],
    ['### ', '<h3>x</h3>'],
    ['- ', '<ul><li><p>x</p></li></ul>'],
    ['* ', '<ul><li><p>x</p></li></ul>'],
    ['1. ', '<ol><li><p>x</p></li></ol>'],
    ['> ', '<blockquote><p>x</p></blockquote>'],
  ])('input rule %j', (prefix, html) => {
    const { editor } = mount();
    typeText(editor, `${prefix}x`);
    expect(editor.getHTML()).toBe(html);
  });

  it('sets links and refuses unsafe ones', () => {
    const { editor } = mount({ content: '<p>site</p>' });
    selectAll(editor);
    const type = editor.schema.marks.link!;
    expect(editor.exec(setLink(type, { href: 'javascript:alert(1)' }))).toBe(false);
    expect(editor.exec(setLink(type, { href: 'https://a.test', target: '_blank' }))).toBe(true);
    expect(editor.getHTML()).toBe(
      '<p><a href="https://a.test" target="_blank" rel="noopener noreferrer">site</a></p>',
    );
  });

  it('shows a placeholder only while empty', () => {
    const { editor } = mount({ placeholder: 'Start writing…' });
    expect(
      editor.view.dom.querySelector('.wysio-placeholder')?.getAttribute('data-placeholder'),
    ).toBe('Start writing…');
    editor.view.dispatch(editor.view.state.tr.insertText('x', 1));
    expect(editor.view.dom.querySelector('.wysio-placeholder')).toBeNull();
  });

  it('keeps the final HTML in the element after destroy', () => {
    const { el, editor } = mount({ content: '<p>keep</p>' });
    const onDestroy = vi.fn();
    editor.on('destroy', onDestroy);
    editor.destroy();
    expect(onDestroy).toHaveBeenCalled();
    expect(el.innerHTML).toBe('<p>keep</p>');
  });
});

describe('plugin API', () => {
  it('adds schema, toolbar items and keymaps from custom plugins', () => {
    const highlight = definePlugin({
      name: 'highlight',
      schema: { marks: { highlight: { parseDOM: [{ tag: 'mark' }], toDOM: () => ['mark', 0] } } },
      toolbarItems: ({ schema }) => ({
        highlight: {
          label: 'Highlight',
          icon: 'H',
          command: (state, dispatch) => {
            const { from, to } = state.selection;
            if (dispatch) dispatch(state.tr.addMark(from, to, schema.marks.highlight!.create()));
            return true;
          },
        },
      }),
    });
    const { el, editor } = mount({
      content: '<p><mark>hi</mark></p>',
      plugins: [highlight],
      toolbar: ['highlight'],
    });
    expect(editor.getHTML()).toBe('<p><mark>hi</mark></p>');
    expect(el.querySelector('[data-item=highlight]')).not.toBeNull();
  });

  it('rejects duplicate schema names', () => {
    const dup = definePlugin({ name: 'dup', schema: { marks: { bold: {} } } });
    expect(() => mount({ plugins: [dup] })).toThrow(/defined twice/);
  });
});
