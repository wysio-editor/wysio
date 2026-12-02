import { createEditor, type Editor, type EditorOptions } from './editor';

const editors = new WeakMap<Element, Editor>();

/** The editor created for an element by {@link autoInit} (or `null`). */
export function getEditor(element: Element): Editor | null {
  return editors.get(element) ?? null;
}

/**
 * Creates an editor for every element with a `data-wysio` attribute inside `root`
 * (default: the document). Options come from the element's `data-wysio-options`
 * JSON, on top of `defaults` (use those for what JSON can't hold, like `upload`).
 * Elements that already have an editor are skipped, so it is safe to call again
 * after the page changes. Returns the editors it created.
 */
export function autoInit(
  defaults: EditorOptions | ((element: HTMLElement) => EditorOptions) = {},
  root: ParentNode = document,
): Editor[] {
  const created: Editor[] = [];
  for (const element of root.querySelectorAll<HTMLElement>('[data-wysio]')) {
    if (editors.has(element)) continue;
    let options: EditorOptions;
    try {
      const json = element.dataset.wysioOptions;
      options = json ? (JSON.parse(json) as EditorOptions) : {};
    } catch (error) {
      console.error('[wysio] Invalid JSON in data-wysio-options:', element, error);
      continue;
    }
    const base = typeof defaults === 'function' ? defaults(element) : defaults;
    let editor: Editor;
    try {
      editor = createEditor(element, {
        ...base,
        ...options,
        plugins: [...(base.plugins ?? []), ...(options.plugins ?? [])],
        messages: { ...base.messages, ...options.messages },
      });
    } catch (error) {
      // One broken element must not stop the others on a server-rendered page.
      console.error('[wysio] Could not create an editor for', element, error);
      continue;
    }
    editors.set(element, editor);
    editor.on('destroy', () => editors.delete(element));
    created.push(editor);
  }
  return created;
}
