import { baseKeymap } from 'prosemirror-commands';
import { inputRules, undoInputRule } from 'prosemirror-inputrules';
import { keymap } from 'prosemirror-keymap';
import type { Node as PMNode, Schema } from 'prosemirror-model';
import { EditorState, type Command, type Plugin, type Transaction } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import {
  createDoc,
  isDocEmpty,
  normalizeDoc,
  serializeHTML,
  type Content,
  type JSONContent,
} from './content';
import { Emitter } from './emitter';
import { findLocale, interpolate } from './i18n';
import { defaultMessages, type Messages } from './messages';
import type { ContentFormatHandler, PluginContext, ToolbarItem, WysioPlugin } from './plugin';
import { defaultPlugins, highlight, textColor, type PaletteColor } from './plugins';
import type { UploadHandler } from './plugins/image';
import { resolvePluginNames } from './registry';
import { buildSchema } from './schema';
import { Toolbar, type ToolbarMode } from './toolbar/toolbar';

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

/** Text formats for content: HTML, a ProseMirror JSON string, or one added by a plugin (`markdown`). */
export type ContentFormat = 'html' | 'json' | 'markdown' | (string & {});

export interface EditorOptions {
  /**
   * Initial content: a string in `format` (HTML by default) or a ProseMirror JSON object.
   * Defaults to the element's HTML (or a textarea's value).
   */
  content?: Content;
  /**
   * How string content (the `content` option, a textarea's value) is read, and what is
   * written to a textarea or the `name` input. `markdown` needs the markdown plugin.
   * Default `html`.
   */
  format?: ContentFormat;
  /**
   * Form field name. The editor keeps a hidden input with this name in sync (in
   * `format`), so it works in plain HTML forms. For a textarea target, this sets the
   * textarea's name instead. Resetting the form restores the initial content.
   */
  name?: string;
  /** Toolbar item names, with `'|'` as separator. `false` hides the toolbar. */
  toolbar?: readonly string[] | false;
  /**
   * Extra plugins, added after the built-in ones. A plugin with the same name as a
   * built-in replaces it (e.g. `image({ allowDataUrls: true })`). Strings are looked up
   * among registered plugins (see `registerPlugin`), e.g. `'markdown'`.
   */
  plugins?: readonly (WysioPlugin | string)[];
  /** Names of built-in plugins to leave out, e.g. `['image', 'horizontalRule']`. */
  removePlugins?: readonly string[];
  /**
   * Text colour palette, replacing the default 8 colours (same as
   * `textColor({ colors })`, but possible in JSON options). The editor adds the
   * CSS for these colours to the page; pages that display the content need
   * `paletteCSS('text', colors)`.
   */
  textColors?: readonly PaletteColor[];
  /** Highlight palette, replacing the default 8 colours. See `textColors`. */
  highlightColors?: readonly PaletteColor[];
  placeholder?: string;
  editable?: boolean;
  /**
   * Accessible name of the editing area. Without it (and without `ariaLabelledby`),
   * `<label for>` elements pointing at `id` name the editor; otherwise a generic
   * "Rich text editor".
   */
  ariaLabel?: string;
  /** Id(s) of the element(s) that name the editing area (`aria-labelledby`). */
  ariaLabelledby?: string;
  /**
   * Id of the editing area, so a `<label for="…">` names it and focuses it when
   * clicked (a textarea target's id works the same way). Default: a generated id.
   */
  id?: string;
  /**
   * Extra attributes for the editing area, e.g. `{ 'aria-invalid': 'true',
   * 'aria-describedby': 'body-error', spellcheck: 'false' }`. `class` is added to the
   * editor's own; `id`, `role`, `contenteditable` and the accessible name have their own
   * options and are ignored here. Change them later with `setAttributes()`.
   */
  attributes?: Record<string, string>;
  /**
   * Minimum height of the editing area: pixels, or any CSS length (`'20rem'`). Same as
   * setting `--wysio-min-height` on the editor or an ancestor. Default `10rem`.
   */
  minHeight?: number | string;
  /**
   * `overflow` (default): items that don't fit move into a "More" menu.
   * `wrap`: the toolbar wraps onto more rows.
   */
  toolbarMode?: ToolbarMode;
  /**
   * Keep the toolbar visible while scrolling long content. A number sets the distance
   * from the top of the viewport in pixels (e.g. below a fixed site header).
   */
  sticky?: boolean | number;
  /**
   * UI language: a code such as `nl` or `nl-BE` (built in: `en`, `nl`, `fr`; add more with
   * `registerLocale`), or a messages object. Missing strings fall back to English.
   */
  locale?: string | Messages;
  /** Overrides for individual UI strings, applied on top of `locale`. */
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
  private readonly input: HTMLInputElement | null = null;
  private readonly form: HTMLFormElement | null = null;
  private initialContent: JSONContent | null = null;
  private readonly plugins: readonly WysioPlugin[];
  private readonly messages: Messages;
  /** Resolved UI language code (e.g. `nl`), or `null` for a custom messages object. */
  readonly locale: string | null;
  private readonly formats = new Map<string, ContentFormatHandler>();
  private editable: boolean;
  private currentMode: EditorMode = 'wysiwyg';
  private destroyed = false;
  /** Ids `<label for>` can point at: the `id` option and a textarea target's id. */
  private readonly labelIds: string[] = [];
  /** The editing area's own attributes, and the extra ones from `attributes` / `setAttributes()`. */
  private readonly baseAttributes: Record<string, string>;
  private extraAttributes: Record<string, string> = {};

  constructor(target: HTMLElement | string, options: EditorOptions = {}) {
    const element =
      typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
    if (!element) throw new Error(`[wysio] Element not found: ${String(target)}`);
    this.options = options;
    const { locale, messages } = resolveMessages(options.locale);
    this.locale = locale;
    this.messages = { ...defaultMessages, ...messages, ...options.messages };
    this.editable = options.editable ?? true;
    this.plugins = resolvePlugins(options);
    this.schema = buildSchema(this.plugins);

    let initial: Content = options.content;
    let initialFormat = options.format;
    if (element instanceof HTMLTextAreaElement) {
      this.textarea = element;
      initial ??= element.value;
      this.dom = element.ownerDocument.createElement('div');
      element.insertAdjacentElement('afterend', this.dom);
      element.hidden = true;
    } else {
      this.dom = element;
      if (initial === undefined) {
        // An element's existing content is HTML, whatever the storage format.
        initial = element.innerHTML.trim();
        initialFormat = 'html';
      }
      element.innerHTML = '';
    }
    this.dom.classList.add('wysio');
    const doc = this.dom.ownerDocument;

    const ctx: PluginContext = { schema: this.schema, editor: this };
    for (const plugin of this.plugins) {
      for (const [name, handler] of Object.entries(plugin.formats?.(ctx) ?? {})) {
        this.formats.set(name, handler);
      }
    }
    const mount = doc.createElement('div');
    mount.className = 'wysio-body';
    this.dom.appendChild(mount);

    const id = options.id || `wysio-${++editorCount}`;
    this.labelIds = [id, this.textarea?.id].filter((v): v is string => !!v);
    const labelledby = options.ariaLabel ? undefined : options.ariaLabelledby || this.labelLinks();
    this.baseAttributes = {
      id,
      class: 'wysio-content',
      role: 'textbox',
      'aria-multiline': 'true',
      ...(labelledby
        ? { 'aria-labelledby': labelledby }
        : { 'aria-label': options.ariaLabel ?? this.t('editor') }),
    };
    this.extraAttributes = Editor.allowedAttributes(options.attributes ?? {});
    this.view = new EditorView(mount, {
      state: EditorState.create({
        doc: this.parseContent(initial, initialFormat),
        plugins: this.createProseMirrorPlugins(ctx),
      }),
      editable: () => this.editable,
      attributes: () => this.contentAttributes(),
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
        mode: options.toolbarMode ?? 'overflow',
      });
      if (options.sticky) {
        this.dom.classList.add('wysio-sticky');
        const top = typeof options.sticky === 'number' ? options.sticky : 0;
        this.dom.style.setProperty('--wysio-sticky-top', `${top}px`);
      }
      this.dom.insertBefore(this.toolbar.dom, mount);
      this.toolbar.update(this.view.state);
    }

    // Plain HTML form support: a named textarea, or a hidden input next to the editor.
    if (options.name && this.textarea) {
      this.textarea.name = options.name;
    } else if (options.name) {
      this.input = doc.createElement('input');
      this.input.type = 'hidden';
      this.input.name = options.name;
      this.dom.appendChild(this.input);
    }
    this.form = (this.textarea ?? this.input)?.form ?? null;
    this.form?.addEventListener('reset', this.onFormReset);
    doc.addEventListener('click', this.onLabelClick);
    if (options.minHeight !== undefined && options.minHeight !== '') {
      const height = options.minHeight;
      this.dom.style.setProperty(
        '--wysio-min-height',
        typeof height === 'number' ? `${height}px` : height,
      );
    }
    this.initialContent = this.isEmpty ? null : this.getJSON();
    this.syncTextarea();
  }

  /** `<label for>` elements pointing at the editor, by their (given or added) ids. */
  private labelLinks(): string | undefined {
    const doc = this.dom.ownerDocument;
    const ids: string[] = [];
    for (const label of doc.querySelectorAll('label')) {
      if (!this.labelIds.includes(label.htmlFor)) continue;
      if (!label.id) label.id = `${label.htmlFor}-label${ids.length ? `-${ids.length + 1}` : ''}`;
      ids.push(label.id);
    }
    return ids.length ? ids.join(' ') : undefined;
  }

  /** A contenteditable isn't labelable, so clicking its `<label for>` does nothing by itself. */
  private readonly onLabelClick = (event: MouseEvent): void => {
    const label = (event.target as Element | null)?.closest?.('label');
    if (label && this.labelIds.includes(label.htmlFor)) this.focus();
  };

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

  /** Writes the content to the textarea target and/or the `name` input. */
  private syncTextarea(): void {
    if (!this.textarea && !this.input) return;
    const value = this.serialize(this.options.format ?? 'html');
    if (this.textarea) this.textarea.value = value;
    if (this.input) this.input.value = value;
  }

  private onFormReset = () => {
    // The reset event fires before the browser resets the fields; restore afterwards.
    queueMicrotask(() => {
      if (!this.destroyed) this.setContent(this.initialContent, { emitChange: true });
    });
  };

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
  /** Translated UI string, with `{name}` placeholders filled from `params`. */
  t(key: string, params?: Record<string, string | number>): string {
    return interpolate(this.messages[key] ?? key, params);
  }

  /** Sanitised HTML. Contains only elements and attributes the schema allows. Empty string when empty. */
  getHTML(): string {
    if (this.isEmpty) return '';
    return serializeHTML(this.schema, this.view.state.doc, this.dom.ownerDocument);
  }

  getJSON(): JSONContent {
    return this.view.state.doc.toJSON() as JSONContent;
  }

  /** Markdown (needs the markdown plugin from `wysio/markdown`). Lossy: see its docs. */
  getMarkdown(): string {
    return this.serialize('markdown');
  }

  /** The content as a string in the given format. */
  serialize(format: ContentFormat): string {
    if (format === 'html') return this.getHTML();
    if (format === 'json') return this.isEmpty ? '' : JSON.stringify(this.getJSON());
    const handler = this.formatHandler(format);
    return this.isEmpty ? '' : handler.serialize(this.view.state.doc);
  }

  private formatHandler(format: string): ContentFormatHandler {
    const handler = this.formats.get(format);
    if (!handler) {
      const hint =
        format === 'markdown'
          ? " Add it with: import { markdown } from 'wysio/markdown'; plugins: [markdown()]. On a CDN, use wysio.full.iife.js."
          : '';
      throw new Error(`[wysio] No plugin provides the "${format}" format.${hint}`);
    }
    return handler;
  }

  /** Builds a sanitised document from content: an object is JSON, a string is read as `format`. */
  private parseContent(content: Content, format: ContentFormat = 'html'): PMNode {
    const doc = this.dom.ownerDocument;
    if (typeof content !== 'string' || content === '' || format === 'html') {
      return createDoc(this.schema, content, doc);
    }
    if (format === 'json') return createDoc(this.schema, JSON.parse(content) as JSONContent, doc);
    return normalizeDoc(this.schema, this.formatHandler(format).parse(content, this.schema), doc);
  }

  getText(): string {
    const { doc } = this.view.state;
    return doc.textBetween(0, doc.content.size, '\n\n');
  }

  /**
   * Replaces the content and resets undo history. A string is read as `format`
   * (default: the editor's `format` option, else HTML). Emits `change` only when
   * `emitChange` is set.
   */
  setContent(
    content: Content,
    {
      emitChange = false,
      format = this.options.format,
    }: { emitChange?: boolean; format?: ContentFormat } = {},
  ): void {
    const state = EditorState.create({
      doc: this.parseContent(content, format),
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

  /**
   * Sets or removes (`null`) extra attributes on the editing area, e.g. after validation:
   * `setAttributes({ 'aria-invalid': 'true', 'aria-describedby': 'body-error' })`.
   * Same rules as the `attributes` option.
   */
  setAttributes(attributes: Record<string, string | null>): void {
    if (this.destroyed) return;
    const merged = { ...this.extraAttributes, ...attributes };
    const next = Object.fromEntries(
      Object.entries(merged).filter((entry): entry is [string, string] => entry[1] !== null),
    );
    this.extraAttributes = Editor.allowedAttributes(next);
    this.view.setProps({ attributes: () => this.contentAttributes() });
  }

  /**
   * Attributes with their own options (or set by the editor) can't be changed through
   * `attributes`, and event handlers (`on…`) are never set.
   */
  private static allowedAttributes(attributes: Record<string, string>): Record<string, string> {
    const reserved = [
      'id',
      'role',
      'contenteditable',
      'aria-multiline',
      'aria-label',
      'aria-labelledby',
    ];
    return Object.fromEntries(
      Object.entries(attributes).filter(
        ([name, value]) =>
          typeof value === 'string' &&
          !reserved.includes(name.toLowerCase()) &&
          // Event handlers never: options can come from JSON in the page (data-wysio-options).
          !/^on/i.test(name),
      ),
    );
  }

  private contentAttributes(): Record<string, string> {
    const extra = this.extraAttributes;
    return {
      ...extra,
      ...this.baseAttributes,
      class: extra.class ? `wysio-content ${extra.class}` : 'wysio-content',
    };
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
    const value = this.serialize(this.options.format ?? 'html');
    this.emitter.emit('destroy', this);
    this.destroyed = true;
    this.emitter.clear();
    this.view.destroy();
    this.toolbar?.destroy();
    this.form?.removeEventListener('reset', this.onFormReset);
    this.dom.ownerDocument.removeEventListener('click', this.onLabelClick);
    this.input?.remove();
    if (this.textarea) {
      this.textarea.value = value;
      this.textarea.hidden = false;
      this.dom.remove();
    } else {
      this.dom.classList.remove('wysio', 'wysio-sticky');
      this.dom.style.removeProperty('--wysio-sticky-top');
      if (this.options.minHeight !== undefined) this.dom.style.removeProperty('--wysio-min-height');
      delete this.dom.dataset.mode;
      this.dom.innerHTML = html;
    }
  }
}

function resolveMessages(locale: EditorOptions['locale']): {
  locale: string | null;
  messages: Messages;
} {
  if (locale == null) return { locale: 'en', messages: {} };
  if (typeof locale !== 'string') return { locale: null, messages: locale };
  const found = findLocale(locale);
  if (!found) {
    console.warn(
      `[wysio] Unknown locale "${locale}", using English. Add it with registerLocale().`,
    );
    return { locale: 'en', messages: {} };
  }
  return { locale: found.code, messages: found.messages };
}

/** Built-ins minus `removePlugins`, with same-name plugins from `plugins` replacing built-ins. */
function resolvePlugins(options: EditorOptions): WysioPlugin[] {
  const removed = new Set(options.removePlugins ?? []);
  if (removed.has('base')) throw new Error('[wysio] The "base" plugin cannot be removed.');
  const extra = resolvePluginNames(options.plugins ?? []);
  const plugins = defaultPlugins
    .filter((p) => !removed.has(p.name))
    .map((p) => configureBuiltIn(p, options))
    .map((builtIn) => {
      const index = extra.findIndex((p) => p.name === builtIn.name);
      return index === -1 ? builtIn : extra.splice(index, 1)[0]!;
    });
  return [...plugins, ...extra];
}

/** Built-ins with options that can be set in the editor options (and so in JSON). */
function configureBuiltIn(plugin: WysioPlugin, options: EditorOptions): WysioPlugin {
  if (plugin.name === 'textColor' && options.textColors) {
    return textColor({ colors: options.textColors });
  }
  if (plugin.name === 'highlight' && options.highlightColors) {
    return highlight({ colors: options.highlightColors });
  }
  return plugin;
}

export function createEditor(target: HTMLElement | string, options?: EditorOptions): Editor {
  return new Editor(target, options);
}
