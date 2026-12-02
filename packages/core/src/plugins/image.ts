import type { Node as PMNode, NodeType } from 'prosemirror-model';
import { NodeSelection, Plugin, PluginKey, type EditorState } from 'prosemirror-state';
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view';
import type { Editor } from '../editor';
import { icons } from '../icons';
import { definePlugin } from '../plugin';
import { createForm, getPopover, Popover, query } from '../ui/popover';
import { normalizeUserUrl, sanitizeImageUrl } from '../url';

export interface ImageAttrs {
  src: string;
  alt?: string | null;
  title?: string | null;
  width?: number | null;
  height?: number | null;
}

export interface UploadContext {
  editor: Editor;
  /** Aborted when the upload is cancelled (e.g. the editor is destroyed). */
  signal: AbortSignal;
  /** Report progress between 0 and 1. */
  onProgress: (fraction: number) => void;
}

/** Uploads an image and resolves with its URL (or attributes). Rejecting shows nothing and emits `uploadError`. */
export type UploadImageHandler = (
  file: File,
  context: UploadContext,
) => Promise<string | ImageAttrs>;

export const DEFAULT_IMAGE_TYPES = [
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

function imageAttrs(input: ImageAttrs): Record<string, unknown> | null {
  const src = sanitizeImageUrl(input.src);
  if (!src) return null;
  return {
    src,
    alt: toText(input.alt),
    title: toText(input.title),
    width: toDimension(input.width),
    height: toDimension(input.height),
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
  dom.setAttribute('aria-label', `${editor.t('image.uploading')} ${file.name}`);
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

function isImageFile(editor: Editor, file: File): boolean {
  return (editor.options.imageTypes ?? DEFAULT_IMAGE_TYPES).includes(file.type);
}

/**
 * Uploads image files through `options.uploadImage` and inserts them at `pos`
 * (default: the selection), showing a placeholder while uploading.
 */
export function uploadImages(editor: Editor, files: Iterable<File>, pos?: number): Promise<void>[] {
  const upload = editor.options.uploadImage;
  const type = editor.schema.nodes.image;
  if (!upload || !type || !editor.isEditable) return [];
  let controllers = uploads.get(editor);
  if (!controllers) {
    const created = new Set<AbortController>();
    uploads.set(editor, (controllers = created));
    editor.on('destroy', () => created.forEach((c) => c.abort()));
  }
  const active = controllers;

  return [...files].map(async (file) => {
    if (!isImageFile(editor, file)) {
      editor.emitUploadError(new Error(`Unsupported image type: ${file.type || 'unknown'}`), file);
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
      const attrs = imageAttrs(typeof result === 'string' ? { src: result } : result);
      if (!attrs) throw new Error('Upload handler returned an unsafe or empty image URL');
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
      editor.emitUploadError(error, file);
    } finally {
      active.delete(controller);
      placeholder.revoke();
    }
  });
}

function imageFiles(editor: Editor, list: FileList | null | undefined): File[] {
  return [...(list ?? [])].filter(
    (file) => file.type.startsWith('image/') && isImageFile(editor, file),
  );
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
        if (!editor.options.uploadImage) return false;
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
        if (moved || !editor.options.uploadImage) return false;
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

// --- Dialog -------------------------------------------------------------------

function selectedImage(state: EditorState, type: NodeType): PMNode | null {
  const { selection } = state;
  return selection instanceof NodeSelection && selection.node.type === type ? selection.node : null;
}

export function insertImage(editor: Editor, attrs: ImageAttrs): boolean {
  const type = editor.schema.nodes.image;
  const clean = imageAttrs(attrs);
  if (!type || !clean) return false;
  return editor.exec((state, dispatch) => {
    const existing = selectedImage(state, type);
    if (dispatch) {
      // When editing, only change the attributes that were passed in.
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

/** Opens the image popover (insert, or edit the selected image). */
export function openImageDialog(editor: Editor): void {
  if (!editor.isEditable || !editor.schema.nodes.image) return;
  getPopover(editor, 'image', () => new ImageDialog(editor)).open();
}

class ImageDialog extends Popover {
  private src: HTMLInputElement;
  private alt: HTMLInputElement;
  private error: HTMLElement;
  private file: HTMLInputElement;
  private uploadRow: HTMLElement;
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
      <label class="wysio-field" for="{id}-alt" data-text="image.alt"></label>
      <input class="wysio-input" id="{id}-alt" name="alt" type="text" aria-describedby="{id}-alt-hint">
      <p class="wysio-hint" id="{id}-alt-hint" data-text="image.altHint"></p>
      <div class="wysio-upload-row">
        <button type="button" class="wysio-button" data-action="upload" data-text="image.upload"></button>
        <input type="file" name="file" hidden>
      </div>
      <div class="wysio-actions">
        <button type="submit" class="wysio-button wysio-button-primary" data-text="dialog.apply"></button>
        <button type="button" class="wysio-button" data-action="cancel" data-text="dialog.cancel"></button>
      </div>`,
    );
    for (const el of form.querySelectorAll<HTMLElement>('[data-text]')) {
      el.textContent = editor.t(el.dataset.text!);
    }
    this.src = query(form, 'input[name=src]');
    this.alt = query(form, 'input[name=alt]');
    this.error = query(form, '.wysio-error');
    this.file = query(form, 'input[name=file]');
    this.file.accept = (editor.options.imageTypes ?? DEFAULT_IMAGE_TYPES).join(',');
    this.file.multiple = true;
    this.uploadRow = query(form, '.wysio-upload-row');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.apply();
    });
    query(form, '[data-action=cancel]').addEventListener('click', () => this.close());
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
    // Uploading replaces nothing, so offer it only when inserting.
    this.uploadRow.hidden = !this.editor.options.uploadImage || !!image;
    this.setError(false);
    this.show(this.pos, this.src);
    this.src.select();
  }

  private apply(): void {
    const typed = this.src.value.trim();
    const src =
      // Unchanged, a data URL, or a bare file name ("cat.png") is used as-is; anything
      // else goes through the same normalisation as links ("example.com/a.png" → https).
      typed === this.original ||
      /^data:/i.test(typed) ||
      /^[^/:]+\.(png|jpe?g|gif|webp|avif|svg|bmp)$/i.test(typed)
        ? sanitizeImageUrl(typed)
        : sanitizeImageUrl(normalizeUserUrl(typed));
    if (!src) {
      this.setError(true);
      this.src.focus();
      return;
    }
    this.close(false);
    insertImage(this.editor, { src, alt: this.alt.value.trim() });
  }

  private setError(show: boolean): void {
    this.error.hidden = !show;
    this.error.textContent = show ? this.editor.t('image.invalid') : '';
    this.src.setAttribute('aria-invalid', String(show));
  }
}

// --- Plugin -------------------------------------------------------------------

export const image = definePlugin({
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
        },
        parseDOM: [
          {
            tag: 'img[src]',
            getAttrs: (dom) => {
              const el = dom as HTMLElement;
              return (
                imageAttrs({
                  src: el.getAttribute('src') ?? '',
                  alt: el.getAttribute('alt'),
                  title: el.getAttribute('title'),
                  width: toDimension(el.getAttribute('width')),
                  height: toDimension(el.getAttribute('height')),
                }) ?? false
              );
            },
          },
        ],
        toDOM: (node) => {
          const attrs: Record<string, string> = {};
          const src = sanitizeImageUrl(node.attrs.src);
          if (src) attrs.src = src;
          if (typeof node.attrs.alt === 'string') attrs.alt = node.attrs.alt;
          if (typeof node.attrs.title === 'string') attrs.title = node.attrs.title;
          const width = toDimension(node.attrs.width);
          const height = toDimension(node.attrs.height);
          if (width) attrs.width = String(width);
          if (height) attrs.height = String(height);
          return ['img', attrs];
        },
      },
    },
  },
  prosemirrorPlugins: ({ editor }) => [uploadPlugin(editor)],
  toolbarItems: ({ schema, editor }) => {
    const type = schema.nodes.image!;
    return {
      image: {
        label: editor.t('image'),
        icon: icons.image,
        run: openImageDialog,
        isActive: (state) => !!selectedImage(state, type),
        isEnabled: (state) => {
          const { $from } = state.selection;
          return !!selectedImage(state, type) || $from.parent.inlineContent;
        },
      },
    };
  },
});
