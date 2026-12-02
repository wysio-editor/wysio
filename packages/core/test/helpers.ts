import { createEditor, type EditorOptions } from '../src';

export function mount(options: EditorOptions = {}) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const editor = createEditor(el, options);
  return { el, editor };
}

/** getHTML() for the given input, using a fresh editor. */
export function roundTrip(html: string): string {
  const { editor } = mount({ content: html, toolbar: false });
  const out = editor.getHTML();
  editor.destroy();
  return out;
}
