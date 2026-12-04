import { mount, type VueWrapper } from '@vue/test-utils';
import { TextSelection } from 'prosemirror-state';
import { defineComponent, h, nextTick, ref } from 'vue';
import type { Editor } from 'wysio';
import 'wysio/markdown';
import { sameConfig, WysioEditor } from '../src';

const editorOf = (wrapper: VueWrapper) => wrapper.emitted('ready')![0]![0] as Editor;
const type = (editor: Editor, text: string, pos = 1) =>
  editor.view.dispatch(editor.view.state.tr.insertText(text, pos));

afterEach(() => {
  document.body.innerHTML = '';
});

describe('WysioEditor', () => {
  it('creates an editor with the model value and emits ready', () => {
    const wrapper = mount(WysioEditor, {
      props: { modelValue: '<p>Hello</p>' },
      attachTo: document.body,
    });
    const editor = editorOf(wrapper);
    expect(editor.getHTML()).toBe('<p>Hello</p>');
    expect(wrapper.find('.wysio-vue [role=toolbar]').exists()).toBe(true);
  });

  it('emits update:modelValue on edits', () => {
    const wrapper = mount(WysioEditor, { props: { modelValue: '<p>a</p>' } });
    type(editorOf(wrapper), 'b', 2);
    expect(wrapper.emitted('update:modelValue')).toEqual([['<p>ab</p>']]);
  });

  it('works with v-model in a parent, without resetting the cursor', async () => {
    const body = ref('<p>start</p>');
    const Parent = defineComponent({
      setup: () => () =>
        h(WysioEditor, {
          modelValue: body.value,
          'onUpdate:modelValue': (v: unknown) => (body.value = v as string),
        }),
    });
    const wrapper = mount(Parent);
    const editor = editorOf(wrapper.findComponent(WysioEditor));
    const setContent = vi.spyOn(editor, 'setContent');

    // Typing: the emitted value comes back as the prop, and must not call setContent.
    editor.view.dispatch(
      editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, 6)),
    );
    type(editor, '!', 6);
    await nextTick();
    expect(body.value).toBe('<p>start!</p>');
    expect(setContent).not.toHaveBeenCalled();
    expect(editor.view.state.selection.from).toBe(7);

    // An outside change does replace the content.
    body.value = '<h2>New</h2>';
    await nextTick();
    expect(setContent).toHaveBeenCalledTimes(1);
    expect(editor.getHTML()).toBe('<h2>New</h2>');
  });

  it('does not recreate the editor when a parent re-renders inline arrays and objects', async () => {
    const body = ref('<p>a</p>');
    const Parent = defineComponent({
      setup: () => () =>
        h(WysioEditor, {
          modelValue: body.value,
          'onUpdate:modelValue': (v: unknown) => (body.value = v as string),
          // New array/object instances on every render, as templates produce.
          toolbar: ['bold', 'italic'],
          plugins: ['markdown'],
          options: { sticky: true, messages: { bold: 'B' } },
        }),
    });
    const wrapper = mount(Parent);
    const child = wrapper.findComponent(WysioEditor);
    const editor = editorOf(child);
    type(editor, 'x', 2);
    await nextTick();
    type(editor, 'y', 3);
    await nextTick();
    expect(body.value).toBe('<p>axy</p>');
    expect(child.emitted('ready')).toHaveLength(1);
  });

  it('treats null and empty values as an empty editor', async () => {
    const wrapper = mount(WysioEditor, { props: { modelValue: null } });
    const editor = editorOf(wrapper);
    expect(editor.isEmpty).toBe(true);
    await wrapper.setProps({ modelValue: '<p>x</p>' });
    await wrapper.setProps({ modelValue: '' });
    expect(editor.isEmpty).toBe(true);
  });

  it('uses Markdown as the model with format="markdown"', async () => {
    const wrapper = mount(WysioEditor, {
      props: { modelValue: '# Title', format: 'markdown', plugins: ['markdown'] },
    });
    const editor = editorOf(wrapper);
    expect(editor.getHTML()).toBe('<h1>Title</h1>');
    type(editor, '!', 6);
    expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual(['# Title!']);
  });

  it('uses a JSON object as the model with format="json"', async () => {
    const doc = {
      type: 'doc',
      content: [
        { type: 'paragraph', attrs: { align: null }, content: [{ type: 'text', text: 'json' }] },
      ],
    };
    const wrapper = mount(WysioEditor, { props: { modelValue: doc, format: 'json' } });
    const editor = editorOf(wrapper);
    expect(editor.getHTML()).toBe('<p>json</p>');
    const setContent = vi.spyOn(editor, 'setContent');
    await wrapper.setProps({ modelValue: structuredClone(doc) });
    expect(setContent).not.toHaveBeenCalled();
    type(editor, '!', 5);
    const emitted = wrapper.emitted('update:modelValue')!.at(-1)![0];
    expect(emitted).toEqual({
      type: 'doc',
      content: [
        { type: 'paragraph', attrs: { align: null }, content: [{ type: 'text', text: 'json!' }] },
      ],
    });
  });

  it('applies editable without recreating the editor', async () => {
    const wrapper = mount(WysioEditor, { props: { modelValue: '<p>a</p>', editable: false } });
    const editor = editorOf(wrapper);
    expect(editor.isEditable).toBe(false);
    await wrapper.setProps({ editable: true });
    expect(editor.isEditable).toBe(true);
    expect(wrapper.emitted('ready')).toHaveLength(1);
  });

  it('recreates the editor for locale and toolbar changes, keeping the content', async () => {
    const wrapper = mount(WysioEditor, {
      props: { modelValue: '<p>keep</p>', toolbar: ['bold'], locale: 'en' },
    });
    const first = editorOf(wrapper);
    type(first, 'still ', 1);
    await wrapper.setProps({ locale: 'nl' });
    const ready = wrapper.emitted('ready')!;
    expect(ready).toHaveLength(2);
    const second = ready[1]![0] as Editor;
    expect(second).not.toBe(first);
    expect(second.getHTML()).toBe('<p>still keep</p>');
    expect(wrapper.find('[data-item=bold]').attributes('aria-label')).toBe('Vet');
    await wrapper.setProps({ toolbar: ['bold', 'italic'] });
    expect(wrapper.findAll('[role=toolbar] [data-item]')).toHaveLength(2);
  });

  it('passes options through, with props taking precedence', () => {
    const wrapper = mount(WysioEditor, {
      props: {
        placeholder: 'From prop',
        options: { placeholder: 'From options', ariaLabel: 'Body', toolbar: ['italic'] },
      },
    });
    const editor = editorOf(wrapper);
    expect(editor.options.placeholder).toBe('From prop');
    expect(editor.view.dom.getAttribute('aria-label')).toBe('Body');
    expect(
      wrapper.findAll('[role=toolbar] [data-item]').map((b) => b.attributes('data-item')),
    ).toEqual(['italic']);
  });

  it('passes id and minHeight to the editor, so <label for> works', () => {
    document.body.innerHTML = '<label for="body">Body</label><div id="app"></div>';
    const wrapper = mount(WysioEditor, {
      props: { id: 'body', minHeight: 400 },
      attachTo: '#app',
    });
    const editor = editorOf(wrapper);
    expect(editor.view.dom.id).toBe('body');
    expect(editor.view.dom.getAttribute('aria-labelledby')).toBe('body-label');
    expect(wrapper.find('.wysio-vue').attributes('id')).toBeUndefined();
    expect(editor.dom.style.getPropertyValue('--wysio-min-height')).toBe('400px');
  });

  it('applies attributes, and updates them without recreating the editor', async () => {
    const wrapper = mount(WysioEditor, {
      props: { modelValue: '<p>a</p>', attributes: { spellcheck: 'false' } },
    });
    const editor = editorOf(wrapper);
    expect(editor.view.dom.getAttribute('spellcheck')).toBe('false');
    await wrapper.setProps({ attributes: { 'aria-invalid': 'true', 'aria-describedby': 'err' } });
    expect(editor.view.dom.getAttribute('aria-invalid')).toBe('true');
    expect(editor.view.dom.hasAttribute('spellcheck')).toBe(false);
    await wrapper.setProps({ attributes: undefined });
    expect(editor.view.dom.hasAttribute('aria-invalid')).toBe(false);
    expect(wrapper.emitted('ready')).toHaveLength(1);
  });

  it('re-emits focus, blur and error', async () => {
    const wrapper = mount(WysioEditor, {
      props: { options: { upload: () => Promise.reject(new Error('nope')) } },
      attachTo: document.body,
    });
    const editor = editorOf(wrapper);
    editor.view.dom.dispatchEvent(new FocusEvent('focus'));
    editor.view.dom.dispatchEvent(new FocusEvent('blur'));
    expect(wrapper.emitted('focus')).toHaveLength(1);
    expect(wrapper.emitted('blur')).toHaveLength(1);
    const { uploadImages } = await import('wysio');
    await Promise.all(uploadImages(editor, [new File(['x'], 'a.png', { type: 'image/png' })]));
    expect(wrapper.emitted('error')![0]![1]).toMatchObject({ source: 'upload' });
  });

  it('exposes the editor through a template ref', () => {
    const wrapper = mount(WysioEditor, { props: { modelValue: '<p>x</p>' } });
    expect((wrapper.vm as unknown as { editor: Editor }).editor).toBe(editorOf(wrapper));
  });

  it('destroys the editor on unmount', () => {
    const wrapper = mount(WysioEditor, { props: { modelValue: '<p>x</p>' } });
    const onDestroy = vi.fn();
    editorOf(wrapper).on('destroy', onDestroy);
    wrapper.unmount();
    expect(onDestroy).toHaveBeenCalled();
  });
});

describe('sameConfig', () => {
  const fn = () => {};
  it.each([
    [['a', 'b'], ['a', 'b'], true],
    [['a'], ['a', 'b'], false],
    [{ a: 1, b: { c: [1] } }, { a: 1, b: { c: [1] } }, true],
    [{ a: 1 }, { a: 2 }, false],
    [{ a: 1 }, { b: 1 }, false],
    [{ f: fn }, { f: fn }, true],
    [{ f: fn }, { f: () => {} }, false],
    [undefined, undefined, true],
    ['nl', 'en', false],
  ])('%j vs %j', (a, b, expected) => expect(sameConfig(a, b)).toBe(expected));
});
