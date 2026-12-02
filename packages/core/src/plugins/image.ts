import type { Node as PMNode, NodeType } from 'prosemirror-model';
import { NodeSelection, Plugin, PluginKey, type EditorState } from 'prosemirror-state';
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view';
import type { Editor } from '../editor';
import { icons } from '../icons';
import { definePlugin, type WysioPlugin } from '../plugin';
import { createForm, getPopover, Popover, query } from '../ui/popover';
import { normalizeUserUrl, sanitizeImageUrl } from '../url';

export const IMAGE_ALIGNMENTS = ['left', 'center', 'right'] as const;
export type ImageAlign = (typeof IMAGE_ALIGNMENTS)[number];

export interface ImageAttrs {
  src: string;
  alt?: string | null;
  title?: string | null;
  width?: number | null;
  height?: number | null;
  /** Rendered as the class `wysio-image-{align}`. */
  align?: ImageAlign | null;
}

export interface ImageOptions {
  /**
   * Allow base64 raster `data:image/*` URLs as `src` (pasted HTML, upload results).
   * Off by default: they bloat the stored HTML.
   */
  allowDataUrls?: boolean;
  /** MIME types accepted for upload. Defaults to PNG, JPEG, GIF, WebP and AVIF. */
  types?: readonly string[];
}

export interface UploadContext {
  editor: Editor;
  /** Aborted when the upload is cancelled (e.g. the editor is destroyed). */
  signal: AbortSignal;
  /** Report progress between 0 and 1. */
  onProgress: (fraction: number) => void;
}

export type UploadResult =
  string | { url: string; alt?: string; title?: string; width?: number; height?: number };

/** Uploads a file and resolves with its public URL. Rejecting removes the placeholder and emits `error`. */
export type UploadHandler = (file: File, context: UploadContext) => Promise<UploadResult>;

export const DEFAULT_IMAGE_TYPES: readonly string[] = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/avif',
];

const toDimension = (value: unknown): number | null => {
  const text =
    typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '';
  if (!/^\d+$/.test(text)) return null;
  const n = Number(text);
  return n > 0 && n <= 10000 ? n : null;
};

const toText = (value: unknown): string | null => (typeof value === 'string' ? value : null);

const toAlign = (value: unknown): ImageAlign | null =>
  IMAGE_ALIGNMENTS.includes(value as ImageAlign) ? (value as ImageAlign) : null;

/** Reads alignment from our class, TinyMCE-style inline styles or the legacy `align` attribute. */
function parseAlign(el: HTMLElement): ImageAlign | null {
  for (const align of IMAGE_ALIGNMENTS) {
    if (el.classList.contains(`wysio-image-${align}`)) return align;
  }
  const float = el.style.cssFloat || el.style.getPropertyValue('float');
  if (float === 'left' || float === 'right') return float;
  if (
    el.style.display === 'block' &&
    el.style.marginLeft === 'auto' &&
    el.style.marginRight === 'auto'
  ) {
    return 'center';
  }
  const attr = el.getAttribute('align')?.toLowerCase();
  if (attr === 'left' || attr === 'right') return attr;
  if (attr === 'middle' || attr === 'center') return 'center';
  return null;
}

interface ResolvedOptions {
  allowDataUrls: boolean;
  types: readonly string[];
}

const editorOptions = new WeakMap<Editor, ResolvedOptions>();
const optionsFor = (editor: Editor): ResolvedOptions =>
  editorOptions.get(editor) ?? { allowDataUrls: false, types: DEFAULT_IMAGE_TYPES };

function cleanAttrs(input: ImageAttrs, options: ResolvedOptions): Record<string, unknown> | null {
  const src = sanitizeImageUrl(input.src, options);
  if (!src) return null;
  return {
    src,
    alt: toText(input.alt),
    title: toText(input.title),
    width: toDimension(input.width),
    height: toDimension(input.height),
    align: toAlign(input.align),
  };
}

// --- Uploads ------------------------------------------------------------------

interface UploadMeta {
  add?: { id: object; pos: number; dom: HTMLElement };
  remove?: { id: object };
}

const uploadKey = new PluginKey<DecorationSet>('wysio-upload');
const uploads = new WeakMap<Editor, Set<AbortController>>();

function findPlaceholder(state: EditorState, id: object): number | null {
  const found = uploadKey.getState(state)?.find(undefined, undefined, (spec) => spec.id === id);
  return found?.length ? found[0]!.from : null;
}

function createPlaceholder(editor: Editor, file: File): { dom: HTMLElement; revoke: () => void } {
  const doc = editor.dom.ownerDocument;
  const dom = doc.createElement('span');
  dom.className = 'wysio-upload';
  dom.setAttribute('role', 'status');
  dom.setAttribute('aria-label', editor.t('image.uploading', { name: file.name }));
  dom.style.setProperty('--wysio-progress', '0');
  let url = '';
  if (typeof URL.createObjectURL === 'function') {
    url = URL.createObjectURL(file);
    const img = doc.createElement('img');
    img.src = url;
    img.alt = '';
    dom.appendChild(img);
  }
  const bar = doc.createElement('span');
  bar.className = 'wysio-upload-bar';
  dom.appendChild(bar);
  return { dom, revoke: () => url && URL.revokeObjectURL(url) };
}

/**
 * Uploads image files through the `upload` option and inserts them at `pos`
 * (default: the selection), showing a placeholder while uploading.
 */
export function uploadImages(editor: Editor, files: Iterable<File>, pos?: number): Promise<void>[] {
  const upload = editor.options.upload;
  const type = editor.schema.nodes.image;
  if (!upload || !type || !editor.isEditable) return [];
  const options = optionsFor(editor);
  let controllers = uploads.get(editor);
  if (!controllers) {
    const created = new Set<AbortController>();
    uploads.set(editor, (controllers = created));
    editor.on('destroy', () => created.forEach((c) => c.abort()));
  }
  const active = controllers;

  return [...files].map(async (file) => {
    if (!options.types.includes(file.type)) {
      editor.reportError(new Error(`Unsupported image type: ${file.type || 'unknown'}`), {
        source: 'upload',
        file,
      });
      return;
    }
    const { view } = editor;
    const id = {};
    const placeholder = createPlaceholder(editor, file);
    const tr = view.state.tr;
    if (pos === undefined && !tr.selection.empty) tr.deleteSelection();
    const at = pos ?? tr.selection.from;
    view.dispatch(
      tr
        .setMeta(uploadKey, { add: { id, pos: at, dom: placeholder.dom } } satisfies UploadMeta)
        .setMeta('addToHistory', false),
    );
    const controller = new AbortController();
    active.add(controller);
    try {
      const result = await upload(file, {
        editor,
        signal: controller.signal,
        onProgress: (fraction) =>
          placeholder.dom.style.setProperty(
            '--wysio-progress',
            String(Math.min(1, Math.max(0, fraction))),
          ),
      });
      if (controller.signal.aborted) return;
      const { url, ...rest } = typeof result === 'string' ? { url: result } : result;
      const attrs = cleanAttrs({ ...rest, src: url }, options);
      if (!attrs) throw new Error('Upload handler returned an unsafe or empty URL');
      const at = findPlaceholder(editor.view.state, id);
      if (at === null) return; // The placeholder was deleted while uploading.
      editor.view.dispatch(
        editor.view.state.tr
          .insert(at, type.create(attrs))
          .setMeta(uploadKey, { remove: { id } } satisfies UploadMeta),
      );
    } catch (error) {
      if (controller.signal.aborted) return;
      if (findPlaceholder(editor.view.state, id) !== null) {
        editor.view.dispatch(
          editor.view.state.tr
            .setMeta(uploadKey, { remove: { id } } satisfies UploadMeta)
            .setMeta('addToHistory', false),
        );
      }
      editor.reportError(error, { source: 'upload', file });
    } finally {
      active.delete(controller);
      placeholder.revoke();
    }
  });
}

function imageFiles(editor: Editor, list: FileList | null | undefined): File[] {
  const { types } = optionsFor(editor);
  return [...(list ?? [])].filter((file) => types.includes(file.type));
}

function uploadPlugin(editor: Editor): Plugin {
  return new Plugin<DecorationSet>({
    key: uploadKey,
    state: {
      init: () => DecorationSet.empty,
      apply(tr, set) {
        let next = set.map(tr.mapping, tr.doc);
        const meta = tr.getMeta(uploadKey) as UploadMeta | undefined;
        if (meta?.add) {
          next = next.add(tr.doc, [
            Decoration.widget(meta.add.pos, meta.add.dom, { id: meta.add.id }),
          ]);
        }
        if (meta?.remove) {
          const { id } = meta.remove;
          next = next.remove(next.find(undefined, undefined, (spec) => spec.id === id));
        }
        return next;
      },
    },
    props: {
      decorations: (state) => uploadKey.getState(state),
      handlePaste: (_view, event) => {
        if (!editor.options.upload) return false;
        const data = event.clipboardData;
        // Office and browsers put an image rendering next to the HTML; prefer the HTML.
        if (!data || data.getData('text/html') || data.getData('text/plain')) return false;
        const files = imageFiles(editor, data.files);
        if (!files.length) return false;
        event.preventDefault();
        void uploadImages(editor, files);
        return true;
      },
      handleDrop: (view: EditorView, event, _slice, moved) => {
        if (moved || !editor.options.upload) return false;
        const files = imageFiles(editor, event.dataTransfer?.files);
        if (!files.length) return false;
        event.preventDefault();
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
        void uploadImages(editor, files, pos ?? view.state.selection.from);
        return true;
      },
    },
  });
}

// --- Commands -----------------------------------------------------------------

function selectedImage(state: EditorState, type: NodeType): PMNode | null {
  const { selection } = state;
  return selection instanceof NodeSelection && selection.node.type === type ? selection.node : null;
}

/**
 * Inserts an image at the selection, or updates the selected image (only the
 * attributes given). Returns false when `src` is unsafe.
 */
export function insertImage(editor: Editor, attrs: ImageAttrs): boolean {
  const type = editor.schema.nodes.image;
  const clean = type && cleanAttrs(attrs, optionsFor(editor));
  if (!type || !clean) return false;
  return editor.exec((state, dispatch) => {
    const existing = selectedImage(state, type);
    if (dispatch) {
      const changed = Object.fromEntries(
        Object.entries(clean).filter(([key]) => attrs[key as keyof ImageAttrs] !== undefined),
      );
      const tr = existing
        ? state.tr.setNodeMarkup(state.selection.from, undefined, { ...existing.attrs, ...changed })
        : state.tr.replaceSelectionWith(type.create(clean));
      dispatch(tr.scrollIntoView());
    }
    return true;
  });
}

/** Deletes the selected image. */
export function removeImage(editor: Editor): boolean {
  const type = editor.schema.nodes.image;
  return editor.exec((state, dispatch) => {
    if (!type || !selectedImage(state, type)) return false;
    if (dispatch) dispatch(state.tr.deleteSelection().scrollIntoView());
    return true;
  });
}

// --- Dialog -------------------------------------------------------------------

/** Opens the image popover (insert, or edit the selected image). */
export function openImageDialog(editor: Editor): void {
  if (!editor.isEditable || !editor.schema.nodes.image) return;
  getPopover(editor, 'image', () => new ImageDialog(editor)).open();
}

class ImageDialog extends Popover {
  private src: HTMLInputElement;
  private alt: HTMLInputElement;
  private align: HTMLSelectElement;
  private error: HTMLElement;
  private file: HTMLInputElement;
  private uploadRow: HTMLElement;
  private removeButton: HTMLButtonElement;
  private pos = 0;
  private original = '';

  constructor(editor: Editor) {
    super(editor, editor.t('image.dialog'));
    const form = createForm(
      editor.dom.ownerDocument,
      this.uid,
      `<label class="wysio-field" for="{id}-src" data-text="image.url"></label>
      <input class="wysio-input" id="{id}-src" name="src" type="text" inputmode="url" autocomplete="off" spellcheck="false" aria-describedby="{id}-error">
      <p class="wysio-error" id="{id}-error" role="alert" hidden></p>
      <div class="wysio-upload-row">
        <button type="button" class="wysio-button" data-action="upload" data-text="image.upload"></button>
        <input type="file" name="file" hidden>
      </div>
      <label class="wysio-field" for="{id}-alt" data-text="image.alt"></label>
      <input class="wysio-input" id="{id}-alt" name="alt" type="text" aria-describedby="{id}-alt-hint">
      <p class="wysio-hint" id="{id}-alt-hint" data-text="image.altHint"></p>
      <label class="wysio-field" for="{id}-align" data-text="image.align"></label>
      <select class="wysio-input" id="{id}-align" name="align">
        <option value="" data-text="image.alignNone"></option>
        <option value="left" data-text="image.alignLeft"></option>
        <option value="center" data-text="image.alignCenter"></option>
        <option value="right" data-text="image.alignRight"></option>
      </select>
      <div class="wysio-actions">
        <button type="submit" class="wysio-button wysio-button-primary" data-text="dialog.apply"></button>
        <button type="button" class="wysio-button" data-action="remove" data-text="image.remove"></button>
        <button type="button" class="wysio-button" data-action="cancel" data-text="dialog.cancel"></button>
      </div>`,
    );
    for (const el of form.querySelectorAll<HTMLElement>('[data-text]')) {
      el.textContent = editor.t(el.dataset.text!);
    }
    this.src = query(form, 'input[name=src]');
    this.alt = query(form, 'input[name=alt]');
    this.align = query(form, 'select[name=align]');
    this.error = query(form, '.wysio-error');
    this.file = query(form, 'input[name=file]');
    this.file.accept = optionsFor(editor).types.join(',');
    this.file.multiple = true;
    this.uploadRow = query(form, '.wysio-upload-row');
    this.removeButton = query(form, '[data-action=remove]');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.apply();
    });
    query(form, '[data-action=cancel]').addEventListener('click', () => this.close());
    this.removeButton.addEventListener('click', () => {
      this.close(false);
      removeImage(this.editor);
    });
    query(form, '[data-action=upload]').addEventListener('click', () => this.file.click());
    this.file.addEventListener('change', () => {
      const files = [...(this.file.files ?? [])];
      this.file.value = '';
      if (!files.length) return;
      this.close(false);
      this.editor.focus();
      void uploadImages(this.editor, files, this.pos);
    });
    this.src.addEventListener('input', () => this.setError(false));
    this.dom.appendChild(form);
  }

  open(): void {
    const { state } = this.editor.view;
    const image = selectedImage(state, this.editor.schema.nodes.image!);
    this.pos = state.selection.from;
    this.original = (image?.attrs.src as string | undefined) ?? '';
    this.src.value = this.original;
    this.alt.value = (image?.attrs.alt as string | null | undefined) ?? '';
    this.align.value = (image?.attrs.align as string | null | undefined) ?? '';
    // Uploading inserts a new image, so offer it only when inserting.
    this.uploadRow.hidden = !this.editor.options.upload || !!image;
    this.removeButton.hidden = !image;
    this.setError(false);
    this.show(this.pos, this.src);
    this.src.select();
  }

  private apply(): void {
    const typed = this.src.value.trim();
    const options = optionsFor(this.editor);
    const src =
      // Unchanged, a data URL, or a bare file name ("cat.png") is used as-is; anything
      // else goes through the same normalisation as links ("example.com/a.png" → https).
      typed === this.original ||
      /^data:/i.test(typed) ||
      /^[^/:]+\.(png|jpe?g|gif|webp|avif|svg|bmp)$/i.test(typed)
        ? sanitizeImageUrl(typed, options)
        : sanitizeImageUrl(normalizeUserUrl(typed), options);
    if (!src) {
      this.setError(true);
      this.src.focus();
      return;
    }
    this.close(false);
    insertImage(this.editor, {
      src,
      alt: this.alt.value.trim(),
      align: toAlign(this.align.value),
    });
  }

  private setError(show: boolean): void {
    this.error.hidden = !show;
    this.error.textContent = show ? this.editor.t('image.invalid') : '';
    this.src.setAttribute('aria-invalid', String(show));
  }
}

// --- Plugin -------------------------------------------------------------------

/** Image support. Use `image({ ... })` in `plugins` to replace the default configuration. */
export function image(config: ImageOptions = {}): WysioPlugin {
  const options: ResolvedOptions = {
    allowDataUrls: config.allowDataUrls ?? false,
    types: config.types ?? DEFAULT_IMAGE_TYPES,
  };
  return definePlugin({
    name: 'image',
    schema: {
      nodes: {
        image: {
          inline: true,
          group: 'inline',
          draggable: true,
          attrs: {
            src: { validate: 'string' },
            alt: { default: null, validate: 'string|null' },
            title: { default: null, validate: 'string|null' },
            width: { default: null, validate: 'number|null' },
            height: { default: null, validate: 'number|null' },
            align: { default: null, validate: 'string|null' },
          },
          parseDOM: [
            {
              tag: 'img[src]',
              getAttrs: (dom) => {
                const el = dom as HTMLElement;
                return (
                  cleanAttrs(
                    {
                      src: el.getAttribute('src') ?? '',
                      alt: el.getAttribute('alt'),
                      title: el.getAttribute('title'),
                      width: toDimension(el.getAttribute('width')),
                      height: toDimension(el.getAttribute('height')),
                      align: parseAlign(el),
                    },
                    options,
                  ) ?? false
                );
              },
            },
          ],
          toDOM: (node) => {
            const attrs: Record<string, string> = {};
            const src = sanitizeImageUrl(node.attrs.src, options);
            if (src) attrs.src = src;
            if (typeof node.attrs.alt === 'string') attrs.alt = node.attrs.alt;
            if (typeof node.attrs.title === 'string') attrs.title = node.attrs.title;
            const width = toDimension(node.attrs.width);
            const height = toDimension(node.attrs.height);
            if (width) attrs.width = String(width);
            if (height) attrs.height = String(height);
            const align = toAlign(node.attrs.align);
            if (align) attrs.class = `wysio-image-${align}`;
            return ['img', attrs];
          },
        },
      },
    },
    prosemirrorPlugins: ({ editor }) => {
      editorOptions.set(editor, options);
      return [uploadPlugin(editor)];
    },
    toolbarItems: ({ schema, editor }) => {
      const type = schema.nodes.image!;
      return {
        image: {
          label: editor.t('image'),
          icon: icons.image,
          run: openImageDialog,
          popover: 'image',
          isActive: (state) => !!selectedImage(state, type),
          isEnabled: (state) =>
            !!selectedImage(state, type) || state.selection.$from.parent.inlineContent,
        },
      };
    },
  });
}
