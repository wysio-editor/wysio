import { baseKeymap } from 'prosemirror-commands';
import { inputRules, undoInputRule } from 'prosemirror-inputrules';
import { keymap } from 'prosemirror-keymap';
import type { Schema } from 'prosemirror-model';
import { EditorState, type Command, type Plugin, type Transaction } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { createDoc, isDocEmpty, serializeHTML, type Content, type JSONContent } from './content';
import { Emitter } from './emitter';
import { defaultMessages, type Messages } from './messages';
import type { PluginContext, ToolbarItem, WysioPlugin } from './plugin';
import { defaultPlugins } from './plugins';
import type { UploadHandler } from './plugins/image';
import { buildSchema } from './schema';
import { Toolbar } from './toolbar/toolbar';

export const defaultToolbar = [
  'heading',
  '|',
  'bold',
  'italic',
  'underline',
  'strike',
  'code',
  '|',
  'textColor',
  'highlight',
  'clearFormatting',
  '|',
  'align',
  'bulletList',
  'orderedList',
  'blockquote',
  'horizontalRule',
  'table',
  '|',
  'link',
  'image',
  '|',
  'undo',
  'redo',
];

export interface EditorOptions {
  /** Initial content: HTML string or ProseMirror JSON. Defaults to the element's HTML (or a textarea's value). */
  content?: Content;
  /** Toolbar item names, with `'|'` as separator. `false` hides the toolbar. */
  toolbar?: readonly string[] | false;
  /**
   * Extra plugins, added after the built-in ones. A plugin with the same name as a
   * built-in replaces it (e.g. `image({ allowDataUrls: true })`).
   */
  plugins?: readonly WysioPlugin[];
  /** Names of built-in plugins to leave out, e.g. `['image', 'horizontalRule']`. */
  removePlugins?: readonly string[];
  placeholder?: string;
  editable?: boolean;
  /** Accessible name of the editing area. */
  ariaLabel?: string;
  /** Overrides for UI strings (i18n). */
  messages?: Messages;
  onChange?: (editor: Editor) => void;
  /**
   * Upload adapter for image files (dialog file picker, paste, drop). Resolves with the
   * public URL. Without it, images can only be added by URL.
   */
  upload?: UploadHandler;
}

export interface EditorErrorInfo {
  /** What failed. */
  source: 'upload';
  file?: File;
}

/** `wysiwyg` is normal editing; `source` is the HTML source view. */
export type EditorMode = 'wysiwyg' | 'source';

export interface EditorEvents extends Record<string, unknown[]> {
  /** The editor switched between WYSIWYG and source view. */
  mode: [editor: Editor, mode: EditorMode];
  change: [editor: Editor];
  focus: [editor: Editor, event: FocusEvent];
  blur: [editor: Editor, event: FocusEvent];
  /** Every state update, including selection changes. */
  transaction: [editor: Editor, transaction: Transaction];
  destroy: [editor: Editor];
  /** Something failed in the background (e.g. an upload). Logged to the console when nobody listens. */
  error: [editor: Editor, error: unknown, info: EditorErrorInfo];
}

let editorCount = 0;

export class Editor {
  /** Root element (gets the `wysio` class). */
  readonly dom: HTMLElement;
  readonly view: EditorView;
  readonly schema: Schema;
  readonly options: Readonly<EditorOptions>;
  private readonly emitter = new Emitter<EditorEvents>();
  private readonly toolbar: Toolbar | null = null;
  private readonly textarea: HTMLTextAreaElement | null = null;
  private readonly plugins: readonly WysioPlugin[];
  private editable: boolean;
  private currentMode: EditorMode = 'wysiwyg';
  private destroyed = false;

  constructor(target: HTMLElement | string, options: EditorOptions = {}) {
    const element =
      typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
    if (!element) throw new Error(`[wysio] Element not found: ${String(target)}`);
    this.options = options;
    this.editable = options.editable ?? true;
    this.plugins = resolvePlugins(options);
    this.schema = buildSchema(this.plugins);

    let initial: Content = options.content;
    if (element instanceof HTMLTextAreaElement) {
      this.textarea = element;
      initial ??= element.value;
      this.dom = element.ownerDocument.createElement('div');
      element.insertAdjacentElement('afterend', this.dom);
      element.hidden = true;
    } else {
      this.dom = element;
      initial ??= element.innerHTML.trim();
      element.innerHTML = '';
    }
    this.dom.classList.add('wysio');
    const doc = this.dom.ownerDocument;

    const ctx: PluginContext = { schema: this.schema, editor: this };
    const mount = doc.createElement('div');
    mount.className = 'wysio-body';
    this.dom.appendChild(mount);

    const id = `wysio-${++editorCount}`;
    this.view = new EditorView(mount, {
      state: EditorState.create({
        doc: createDoc(this.schema, initial, doc),
        plugins: this.createProseMirrorPlugins(ctx),
      }),
      editable: () => this.editable,
      attributes: {
        id,
        class: 'wysio-content',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': options.ariaLabel ?? this.t('editor'),
      },
      dispatchTransaction: (tr) => this.dispatch(tr),
      handleDOMEvents: {
        focus: (_view, event) => {
          this.emitter.emit('focus', this, event);
          return false;
        },
        blur: (_view, event) => {
          this.emitter.emit('blur', this, event);
          return false;
        },
      },
    });

    if (options.toolbar !== false) {
      const registry = new Map<string, ToolbarItem>();
      for (const plugin of this.plugins) {
        for (const [name, item] of Object.entries(plugin.toolbarItems?.(ctx) ?? {}))
          registry.set(name, item);
      }
      this.toolbar = new Toolbar(this, options.toolbar ?? defaultToolbar, registry, {
        warnUnknown: !!options.toolbar,
      });
      this.dom.insertBefore(this.toolbar.dom, mount);
      this.toolbar.update(this.view.state);
    }
    this.syncTextarea();
  }

  private createProseMirrorPlugins(ctx: PluginContext): Plugin[] {
    const rules = this.plugins.flatMap((p) => p.inputRules?.(ctx) ?? []);
    return [
      inputRules({ rules }),
      keymap({
        Backspace: undoInputRule,
        'Alt-F10': () => {
          this.toolbar?.focus();
          return !!this.toolbar;
        },
      }),
      ...this.plugins.flatMap((p) => (p.keymap ? [keymap(p.keymap(ctx))] : [])),
      keymap(baseKeymap),
      ...this.plugins.flatMap((p) => p.prosemirrorPlugins?.(ctx) ?? []),
    ];
  }

  private dispatch(tr: Transaction): void {
    if (this.destroyed) return;
    this.view.updateState(this.view.state.apply(tr));
    this.toolbar?.update(this.view.state);
    this.emitter.emit('transaction', this, tr);
    if (tr.docChanged) this.changed();
  }

  private changed(): void {
    this.syncTextarea();
    this.emitter.emit('change', this);
    this.options.onChange?.(this);
  }

  private syncTextarea(): void {
    if (this.textarea) this.textarea.value = this.getHTML();
  }

  get state(): EditorState {
    return this.view.state;
  }

  /** Current mode. Plugins (e.g. the source view) switch it with {@link setMode}. */
  get mode(): EditorMode {
    return this.currentMode;
  }

  /** Switches the mode flag; the plugin that owns the mode handles the UI. */
  setMode(mode: EditorMode): void {
    if (mode === this.currentMode) return;
    this.currentMode = mode;
    this.dom.dataset.mode = mode;
    this.toolbar?.update(this.view.state);
    this.emitter.emit('mode', this, mode);
  }

  get isEditable(): boolean {
    return this.editable;
  }

  get isEmpty(): boolean {
    return isDocEmpty(this.view.state.doc);
  }

  /** Translated UI string. */
  t(key: string): string {
    return this.options.messages?.[key] ?? (defaultMessages as Record<string, string>)[key] ?? key;
  }

  /** Sanitised HTML. Contains only elements and attributes the schema allows. Empty string when empty. */
  getHTML(): string {
    if (this.isEmpty) return '';
    return serializeHTML(this.schema, this.view.state.doc, this.dom.ownerDocument);
  }

  getJSON(): JSONContent {
    return this.view.state.doc.toJSON() as JSONContent;
  }

  getText(): string {
    const { doc } = this.view.state;
    return doc.textBetween(0, doc.content.size, '\n\n');
  }

  /** Replaces the content and resets undo history. Emits `change` only when `emitChange` is set. */
  setContent(content: Content, { emitChange = false } = {}): void {
    const state = EditorState.create({
      doc: createDoc(this.schema, content, this.dom.ownerDocument),
      plugins: this.view.state.plugins,
    });
    this.view.updateState(state);
    this.toolbar?.update(state);
    this.syncTextarea();
    if (emitChange) {
      this.emitter.emit('change', this);
      this.options.onChange?.(this);
    }
  }

  setEditable(editable: boolean): void {
    this.editable = editable;
    this.view.setProps({});
    this.toolbar?.update(this.view.state);
  }

  /** Runs a ProseMirror command and returns focus to the editor. */
  exec(command: Command): boolean {
    if (!this.editable) return false;
    const result = command(this.view.state, this.view.dispatch, this.view);
    this.focus();
    return result;
  }

  /** Reports a background error through the `error` event (or the console). */
  reportError(error: unknown, info: EditorErrorInfo): void {
    if (this.emitter.has('error')) this.emitter.emit('error', this, error, info);
    else console.error(`[wysio] ${info.source} failed:`, error);
  }

  /** Whether a plugin with this name is active. */
  hasPlugin(name: string): boolean {
    return this.plugins.some((p) => p.name === name);
  }

  focus(): void {
    if (!this.destroyed) this.view.focus();
  }

  on<E extends keyof EditorEvents>(
    event: E,
    handler: (...args: EditorEvents[E]) => void,
  ): () => void {
    return this.emitter.on(event, handler);
  }

  off<E extends keyof EditorEvents>(event: E, handler: (...args: EditorEvents[E]) => void): void {
    this.emitter.off(event, handler);
  }

  /** Removes the editor. A div target keeps the final HTML; a textarea is shown again with the final value. */
  destroy(): void {
    if (this.destroyed) return;
    const html = this.getHTML();
    this.emitter.emit('destroy', this);
    this.destroyed = true;
    this.emitter.clear();
    this.view.destroy();
    this.toolbar?.destroy();
    if (this.textarea) {
      this.textarea.value = html;
      this.textarea.hidden = false;
      this.dom.remove();
    } else {
      this.dom.classList.remove('wysio');
      this.dom.innerHTML = html;
    }
  }
}

/** Built-ins minus `removePlugins`, with same-name plugins from `plugins` replacing built-ins. */
function resolvePlugins(options: EditorOptions): WysioPlugin[] {
  const removed = new Set(options.removePlugins ?? []);
  if (removed.has('base')) throw new Error('[wysio] The "base" plugin cannot be removed.');
  const extra = [...(options.plugins ?? [])];
  const plugins = defaultPlugins
    .filter((p) => !removed.has(p.name))
    .map((builtIn) => {
      const index = extra.findIndex((p) => p.name === builtIn.name);
      return index === -1 ? builtIn : extra.splice(index, 1)[0]!;
    });
  return [...plugins, ...extra];
}

export function createEditor(target: HTMLElement | string, options?: EditorOptions): Editor {
  return new Editor(target, options);
}
