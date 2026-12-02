import { Plugin, PluginKey } from 'prosemirror-state';
import type { Node as PMNode } from 'prosemirror-model';
import { createDoc } from '../content';
import type { Editor } from '../editor';
import { formatHTML } from '../format-html';
import { icons } from '../icons';
import { definePlugin } from '../plugin';

const sourceKey = new PluginKey('wysio-source');

/** Shows the HTML in a textarea and applies edits to the document as they are typed. */
class SourceView {
  readonly textarea: HTMLTextAreaElement;
  /** The last document produced from the textarea, to tell our own updates apart. */
  private ownDoc: PMNode | null = null;
  /** True while our own edit is being dispatched. */
  private applying = false;

  constructor(private editor: Editor) {
    const doc = editor.dom.ownerDocument;
    this.textarea = doc.createElement('textarea');
    this.textarea.className = 'wysio-source';
    this.textarea.spellcheck = false;
    this.textarea.hidden = true;
    this.textarea.setAttribute('aria-label', editor.t('source.label'));
    this.textarea.setAttribute('autocapitalize', 'off');
    this.textarea.setAttribute('autocomplete', 'off');
    this.textarea.addEventListener('input', () => this.apply());
    editor.view.dom.parentElement!.after(this.textarea);
  }

  private get body(): HTMLElement {
    return this.editor.view.dom.parentElement!;
  }

  open(): void {
    this.ownDoc = this.editor.view.state.doc;
    this.textarea.value = formatHTML(this.editor.getHTML(), '  ', this.editor.dom.ownerDocument);
    this.textarea.readOnly = !this.editor.isEditable;
    // Same height as the editing area, so the layout doesn't jump.
    const height = this.body.offsetHeight;
    if (height) this.textarea.style.height = `${height}px`;
    this.body.hidden = true;
    this.textarea.hidden = false;
    this.editor.setMode('source');
    this.textarea.focus();
    this.textarea.setSelectionRange(0, 0);
    this.textarea.scrollTop = 0;
  }

  close(): void {
    this.textarea.hidden = true;
    this.body.hidden = false;
    this.editor.setMode('wysiwyg');
    this.editor.focus();
  }

  /** Parses the textarea through the schema (same sanitising as setContent) and applies it. */
  private apply(): void {
    const { view, schema } = this.editor;
    const doc = createDoc(schema, this.textarea.value, this.editor.dom.ownerDocument);
    if (doc.eq(view.state.doc)) return;
    this.applying = true;
    try {
      view.dispatch(
        view.state.tr
          .replaceWith(0, view.state.doc.content.size, doc.content)
          .setMeta(sourceKey, true),
      );
    } finally {
      this.applying = false;
    }
    this.ownDoc = view.state.doc;
  }

  /** Called on every view update: reflect outside changes (setContent, read-only). */
  sync(): void {
    if (this.editor.mode !== 'source' || this.applying) return;
    this.textarea.readOnly = !this.editor.isEditable;
    const { doc } = this.editor.view.state;
    if (doc !== this.ownDoc) {
      this.ownDoc = doc;
      this.textarea.value = formatHTML(this.editor.getHTML(), '  ', this.editor.dom.ownerDocument);
    }
  }
}

const views = new WeakMap<Editor, SourceView>();

function sourceView(editor: Editor): SourceView {
  let view = views.get(editor);
  if (!view) views.set(editor, (view = new SourceView(editor)));
  return view;
}

/** Switches between the WYSIWYG editor and the HTML source view. */
export function toggleSourceView(editor: Editor): void {
  if (!editor.hasPlugin('source')) return;
  const view = sourceView(editor);
  if (editor.mode === 'source') view.close();
  else view.open();
}

export const source = definePlugin({
  name: 'source',
  prosemirrorPlugins: ({ editor }) => [
    new Plugin({
      key: sourceKey,
      view: () => {
        // setContent() creates a new state, which recreates plugin views: sync then too.
        views.get(editor)?.sync();
        return { update: () => views.get(editor)?.sync() };
      },
    }),
  ],
  toolbarItems: ({ editor }) => ({
    source: {
      label: editor.t('source'),
      icon: icons.source,
      run: toggleSourceView,
      isActive: () => editor.mode === 'source',
      isEnabled: () => true,
      availableInSourceMode: true,
    },
  }),
});
