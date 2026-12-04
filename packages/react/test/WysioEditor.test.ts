import { act, cleanup, render } from '@testing-library/react';
import { TextSelection } from 'prosemirror-state';
import { createElement, createRef, StrictMode, useState, type ReactElement } from 'react';
import type { Editor } from 'wysio';
import 'wysio/markdown';
import { sameConfig, WysioEditor, type WysioEditorProps, type WysioValue } from '../src';

const type = (editor: Editor, text: string, pos = 1) =>
  act(() => editor.view.dispatch(editor.view.state.tr.insertText(text, pos)));

/** Renders the component and returns the editor from onReady (the last one, after StrictMode). */
function setup(props: WysioEditorProps = {}, wrap = (el: ReactElement) => el) {
  const ready: Editor[] = [];
  const onReady = (ed: Editor) => ready.push(ed);
  const utils = render(wrap(createElement(WysioEditor, { onReady, ...props })));
  return {
    ...utils,
    ready,
    editor: () => ready.at(-1)!,
    rerender: (next: WysioEditorProps) =>
      utils.rerender(wrap(createElement(WysioEditor, { onReady, ...next }))),
  };
}

afterEach(() => cleanup());

describe('WysioEditor', () => {
  it('creates an editor with the value and calls onReady', () => {
    const { editor, container } = setup({ value: '<p>Hello</p>' });
    expect(editor().getHTML()).toBe('<p>Hello</p>');
    expect(container.querySelector('.wysio-react > .wysio [role=toolbar]')).not.toBeNull();
  });

  it('calls onChange with the new value on edits', () => {
    const onChange = vi.fn();
    const { editor } = setup({ value: '<p>a</p>', onChange });
    type(editor(), 'b', 2);
    expect(onChange).toHaveBeenCalledWith('<p>ab</p>', editor());
  });

  it('works controlled from a parent, without resetting the cursor', () => {
    const values: string[] = [];
    let setOutside: (v: string) => void = () => {};
    let ed: Editor | null = null;
    function Parent() {
      const [body, setBody] = useState('<p>start</p>');
      setOutside = setBody;
      values.push(body);
      return createElement(WysioEditor, {
        value: body,
        onChange: (v: WysioValue) => setBody(v as string),
        onReady: (e: Editor) => (ed = e),
      });
    }
    render(createElement(Parent));
    const editor = ed!;
    const setContent = vi.spyOn(editor, 'setContent');

    // Typing: the reported value comes back as the prop, and must not call setContent.
    act(() =>
      editor.view.dispatch(
        editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, 6)),
      ),
    );
    type(editor, '!', 6);
    expect(values.at(-1)).toBe('<p>start!</p>');
    expect(setContent).not.toHaveBeenCalled();
    expect(editor.view.state.selection.from).toBe(7);

    // An outside change does replace the content.
    act(() => setOutside('<h2>New</h2>'));
    expect(setContent).toHaveBeenCalledTimes(1);
    expect(editor.getHTML()).toBe('<h2>New</h2>');
  });

  it('ignores an older reported value arriving after faster typing (no cursor reset)', () => {
    const onChange = vi.fn();
    const { editor, rerender } = setup({ value: '<p>a</p>', onChange });
    const setContent = vi.spyOn(editor(), 'setContent');
    // Two keystrokes before React renders the first reported value.
    type(editor(), 'b', 2);
    type(editor(), 'c', 3);
    rerender({ value: '<p>ab</p>', onChange });
    expect(setContent).not.toHaveBeenCalled();
    expect(editor().getHTML()).toBe('<p>abc</p>');
    rerender({ value: '<p>abc</p>', onChange });
    expect(setContent).not.toHaveBeenCalled();

    // After those echoes, an outside value still replaces the content.
    rerender({ value: '<p>ab</p>', onChange });
    expect(setContent).toHaveBeenCalledTimes(1);
    expect(editor().getHTML()).toBe('<p>ab</p>');
  });

  it('is uncontrolled with defaultValue', () => {
    const { editor, rerender } = setup({ defaultValue: '<p>start</p>' });
    type(editor(), 'x', 1);
    rerender({ defaultValue: '<p>ignored</p>' });
    expect(editor().getHTML()).toBe('<p>xstart</p>');
  });

  it('does not recreate the editor when a parent re-renders inline arrays and objects', () => {
    const props = () => ({
      value: '<p>a</p>',
      toolbar: ['bold', 'italic'],
      plugins: ['markdown'],
      options: { sticky: true, messages: { bold: 'B' } },
    });
    const { ready, rerender } = setup(props());
    rerender(props());
    rerender(props());
    expect(ready).toHaveLength(1);
  });

  it('recreates the editor for locale and toolbar changes, keeping the content', () => {
    const { ready, editor, rerender, container } = setup({ defaultValue: '<p>a</p>' });
    type(editor(), 'b', 2);
    rerender({ defaultValue: '<p>a</p>', locale: 'nl', toolbar: ['bold'] });
    expect(ready).toHaveLength(2);
    expect(ready[0]!.view.isDestroyed).toBe(true);
    expect(editor().getHTML()).toBe('<p>ab</p>');
    expect(container.querySelectorAll('.wysio-content')).toHaveLength(1);
    expect(container.querySelector('[data-item=bold]')!.getAttribute('aria-label')).toBe('Vet');
  });

  it('works in StrictMode: one live editor, with the content', () => {
    const { ready, editor, container } = setup({ defaultValue: '<p>strict</p>' }, (el) =>
      createElement(StrictMode, null, el),
    );
    expect(ready.filter((e) => !e.view.isDestroyed)).toHaveLength(1);
    expect(editor().getHTML()).toBe('<p>strict</p>');
    expect(container.querySelectorAll('.wysio-content')).toHaveLength(1);
  });

  it('treats null and empty values as an empty editor', () => {
    const { editor, rerender } = setup({ value: null });
    expect(editor().isEmpty).toBe(true);
    rerender({ value: '<p>x</p>' });
    rerender({ value: '' });
    expect(editor().isEmpty).toBe(true);
  });

  it('uses Markdown as the value with format="markdown"', () => {
    const onChange = vi.fn();
    const { editor } = setup({
      value: '# Title',
      format: 'markdown',
      plugins: ['markdown'],
      onChange,
    });
    expect(editor().getHTML()).toBe('<h1>Title</h1>');
    type(editor(), '!', 6);
    expect(onChange).toHaveBeenLastCalledWith('# Title!', editor());
  });

  it('uses a JSON object as the value with format="json"', () => {
    const doc = {
      type: 'doc',
      content: [
        { type: 'paragraph', attrs: { align: null }, content: [{ type: 'text', text: 'json' }] },
      ],
    };
    const onChange = vi.fn();
    const { editor, rerender } = setup({ value: doc, format: 'json', onChange });
    expect(editor().getHTML()).toBe('<p>json</p>');
    const setContent = vi.spyOn(editor(), 'setContent');
    rerender({ value: structuredClone(doc), format: 'json', onChange });
    expect(setContent).not.toHaveBeenCalled();
    type(editor(), '!', 5);
    expect(onChange.mock.lastCall![0]).toEqual({
      type: 'doc',
      content: [
        { type: 'paragraph', attrs: { align: null }, content: [{ type: 'text', text: 'json!' }] },
      ],
    });
  });

  it('applies editable without recreating the editor', () => {
    const { ready, editor, rerender } = setup({ value: '<p>a</p>', editable: false });
    expect(editor().view.dom.getAttribute('contenteditable')).toBe('false');
    rerender({ value: '<p>a</p>', editable: true });
    expect(editor().view.dom.getAttribute('contenteditable')).toBe('true');
    expect(ready).toHaveLength(1);
  });

  it('applies attributes, and updates them without recreating the editor', () => {
    const { ready, editor, rerender } = setup({
      value: '<p>a</p>',
      attributes: { spellcheck: 'false' },
    });
    const dom = editor().view.dom;
    expect(dom.getAttribute('spellcheck')).toBe('false');
    rerender({
      value: '<p>a</p>',
      attributes: { 'aria-invalid': 'true', 'aria-describedby': 'err' },
    });
    expect(dom.getAttribute('aria-invalid')).toBe('true');
    expect(dom.hasAttribute('spellcheck')).toBe(false);
    // Same content in a new object: nothing to do.
    rerender({
      value: '<p>a</p>',
      attributes: { 'aria-invalid': 'true', 'aria-describedby': 'err' },
    });
    rerender({ value: '<p>a</p>' });
    expect(dom.hasAttribute('aria-invalid')).toBe(false);
    expect(ready).toHaveLength(1);
  });

  it('passes options through, with props taking precedence', () => {
    const { editor } = setup({
      value: '<p>a</p>',
      placeholder: 'From prop',
      options: { placeholder: 'From options', sticky: 64, messages: { bold: 'B!' } },
    });
    expect(editor().options.placeholder).toBe('From prop');
    expect(editor().options.sticky).toBe(64);
    expect(editor().t('bold')).toBe('B!');
  });

  it('passes id and minHeight, so <label htmlFor> works', () => {
    const ready: Editor[] = [];
    render(
      createElement(
        'div',
        null,
        createElement('label', { htmlFor: 'body' }, 'Body'),
        createElement(WysioEditor, { id: 'body', minHeight: 400, onReady: (e) => ready.push(e) }),
      ),
    );
    const editor = ready[0]!;
    expect(editor.view.dom.id).toBe('body');
    expect(editor.view.dom.getAttribute('aria-labelledby')).toBe('body-label');
    expect(editor.dom.style.getPropertyValue('--wysio-min-height')).toBe('400px');
  });

  it('calls onFocus, onBlur and onError', () => {
    const onFocus = vi.fn();
    const onBlur = vi.fn();
    const onError = vi.fn();
    const { editor } = setup({ value: '<p>a</p>', onFocus, onBlur, onError });
    act(() => editor().view.dom.dispatchEvent(new FocusEvent('focus')));
    act(() => editor().view.dom.dispatchEvent(new FocusEvent('blur')));
    expect(onFocus).toHaveBeenCalledWith(expect.any(FocusEvent), editor());
    expect(onBlur).toHaveBeenCalledWith(expect.any(FocusEvent), editor());
    const error = new Error('upload failed');
    act(() => editor().reportError(error, { source: 'upload' }));
    expect(onError).toHaveBeenCalledWith(error, { source: 'upload' });
  });

  it('gives the editor through a ref', () => {
    const ref = createRef<Editor | null>();
    let ready: Editor | null = null;
    render(
      createElement(WysioEditor, { ref, value: '<p>r</p>', onReady: (e: Editor) => (ready = e) }),
    );
    expect(ref.current).toBe(ready);
  });

  it('adds className to the wrapper, and destroys the editor on unmount', () => {
    const { editor, container, unmount } = setup({ value: '<p>a</p>', className: 'my-field' });
    expect(container.querySelector('.wysio-react.my-field')).not.toBeNull();
    const ed = editor();
    unmount();
    expect(ed.view.isDestroyed).toBe(true);
  });
});

describe('sameConfig', () => {
  it('compares arrays and plain objects by content, the rest by identity', () => {
    const fn = () => {};
    expect(sameConfig([1, { a: ['x'] }], [1, { a: ['x'] }])).toBe(true);
    expect(sameConfig({ a: 1 }, { a: 2 })).toBe(false);
    expect(sameConfig({ fn }, { fn })).toBe(true);
    expect(sameConfig({ fn }, { fn: () => {} })).toBe(false);
  });
});
