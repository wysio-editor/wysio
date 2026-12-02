import type { MarkType } from 'prosemirror-model';
import type { Command, EditorState } from 'prosemirror-state';
import { getMarkRange, isMarkActive } from '../commands';
import type { Editor } from '../editor';
import { icons } from '../icons';
import { definePlugin } from '../plugin';
import { normalizeUserUrl, sanitizeUrl } from '../url';

export interface LinkAttrs {
  href: string;
  /** `'_blank'` to open in a new tab, otherwise `null`. */
  target?: string | null;
}

/** The range a link command acts on: the selection, or the whole link around the cursor. */
function linkRange(state: EditorState, type: MarkType) {
  const { from, to, empty, $from } = state.selection;
  if (!empty) return { from, to };
  const range = getMarkRange($from, type);
  return range ? { from: range.from, to: range.to } : null;
}

/** Sets a link on the selection (or the link around the cursor); inserts the URL as text when nothing is selected. */
export function setLink(type: MarkType, attrs: LinkAttrs): Command {
  return (state, dispatch) => {
    const href = sanitizeUrl(attrs.href);
    if (!href) return false;
    const mark = type.create({ href, target: attrs.target === '_blank' ? '_blank' : null });
    const range = linkRange(state, type);
    if (dispatch) {
      const tr = state.tr;
      if (range) {
        tr.removeMark(range.from, range.to, type).addMark(range.from, range.to, mark);
      } else {
        const { from } = state.selection;
        tr.insertText(href, from).addMark(from, from + href.length, mark);
      }
      dispatch(tr.scrollIntoView());
    }
    return true;
  };
}

export function removeLink(type: MarkType): Command {
  return (state, dispatch) => {
    const range = linkRange(state, type);
    if (!range || !state.doc.rangeHasMark(range.from, range.to, type)) return false;
    if (dispatch) dispatch(state.tr.removeMark(range.from, range.to, type).scrollIntoView());
    return true;
  };
}

const dialogs = new WeakMap<Editor, LinkDialog>();

/** Opens the link popover for this editor. */
export function openLinkDialog(editor: Editor): void {
  if (!editor.isEditable || !editor.schema.marks.link) return;
  let dialog = dialogs.get(editor);
  if (!dialog) {
    dialog = new LinkDialog(editor, editor.schema.marks.link);
    dialogs.set(editor, dialog);
    editor.on('destroy', () => {
      dialogs.get(editor)?.destroy();
      dialogs.delete(editor);
    });
  }
  dialog.open();
}

let dialogCount = 0;

class LinkDialog {
  readonly dom: HTMLElement;
  private form: HTMLFormElement;
  private input: HTMLInputElement;
  private newTab: HTMLInputElement;
  private error: HTMLElement;
  private removeButton: HTMLButtonElement;
  private range: { from: number; to: number } | null = null;
  private returnFocus: HTMLElement | null = null;

  constructor(
    private editor: Editor,
    private type: MarkType,
  ) {
    const doc = editor.dom.ownerDocument;
    const id = `wysio-link-${++dialogCount}`;
    this.dom = doc.createElement('div');
    this.dom.className = 'wysio-popover';
    this.dom.setAttribute('role', 'dialog');
    this.dom.setAttribute('aria-label', editor.t('link.dialog'));
    this.dom.hidden = true;

    this.form = doc.createElement('form');
    this.form.noValidate = true;
    this.form.innerHTML = `
      <label class="wysio-field" for="${id}-url"></label>
      <input class="wysio-input" id="${id}-url" name="href" type="text" inputmode="url" autocomplete="off" spellcheck="false" aria-describedby="${id}-error">
      <p class="wysio-error" id="${id}-error" role="alert" hidden></p>
      <label class="wysio-check"><input type="checkbox" name="newTab"> <span></span></label>
      <div class="wysio-actions">
        <button type="submit" class="wysio-button wysio-button-primary" data-action="apply"></button>
        <button type="button" class="wysio-button" data-action="remove"></button>
        <button type="button" class="wysio-button" data-action="cancel"></button>
      </div>`;
    const q = <T extends Element>(sel: string) => this.form.querySelector<T>(sel) as T;
    q<HTMLLabelElement>('.wysio-field').textContent = editor.t('link.url');
    q<HTMLElement>('.wysio-check span').textContent = editor.t('link.newTab');
    q<HTMLButtonElement>('[data-action=apply]').textContent = editor.t('link.apply');
    q<HTMLButtonElement>('[data-action=cancel]').textContent = editor.t('link.cancel');
    this.removeButton = q<HTMLButtonElement>('[data-action=remove]');
    this.removeButton.textContent = editor.t('link.remove');
    this.input = q('input[name=href]');
    this.newTab = q('input[name=newTab]');
    this.error = q('.wysio-error');

    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.apply();
    });
    this.removeButton.addEventListener('click', () => this.remove());
    q<HTMLButtonElement>('[data-action=cancel]').addEventListener('click', () => this.close());
    this.dom.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      }
    });
    this.input.addEventListener('input', () => this.setError(false));

    this.dom.appendChild(this.form);
    editor.dom.appendChild(this.dom);
  }

  get isOpen(): boolean {
    return !this.dom.hidden;
  }

  open(): void {
    const { state } = this.editor.view;
    const { from, to } = state.selection;
    const existing = getMarkRange(state.selection.$from, this.type);
    this.range =
      existing && (state.selection.empty || (existing.from <= from && existing.to >= to))
        ? { from: existing.from, to: existing.to }
        : { from, to };
    const mark = existing?.mark;
    this.input.value = (mark?.attrs.href as string | undefined) ?? '';
    this.newTab.checked = mark?.attrs.target === '_blank';
    this.removeButton.hidden = !mark && !isMarkActive(state, this.type);
    this.setError(false);
    this.returnFocus = this.editor.dom.ownerDocument.activeElement as HTMLElement | null;
    this.dom.hidden = false;
    this.position();
    this.editor.dom.ownerDocument.addEventListener('mousedown', this.onOutside, true);
    this.input.focus();
    this.input.select();
  }

  close(restoreFocus = true): void {
    if (!this.isOpen) return;
    this.dom.hidden = true;
    this.editor.dom.ownerDocument.removeEventListener('mousedown', this.onOutside, true);
    if (restoreFocus) {
      if (
        this.returnFocus &&
        this.returnFocus !== this.editor.view.dom &&
        this.editor.dom.contains(this.returnFocus)
      ) {
        this.returnFocus.focus();
      } else {
        this.editor.focus();
      }
    }
  }

  destroy(): void {
    this.close(false);
    this.dom.remove();
  }

  private apply(): void {
    const href = normalizeUserUrl(this.input.value);
    if (!href) {
      this.setError(true);
      this.input.focus();
      return;
    }
    const { view } = this.editor;
    const range = this.clampRange();
    const mark = this.type.create({ href, target: this.newTab.checked ? '_blank' : null });
    const tr = view.state.tr;
    if (range.from === range.to) {
      tr.insertText(href, range.from).addMark(range.from, range.from + href.length, mark);
    } else {
      tr.removeMark(range.from, range.to, this.type).addMark(range.from, range.to, mark);
    }
    view.dispatch(tr.scrollIntoView());
    this.close(false);
    this.editor.focus();
  }

  private remove(): void {
    const range = this.clampRange();
    const { view } = this.editor;
    view.dispatch(view.state.tr.removeMark(range.from, range.to, this.type));
    this.close(false);
    this.editor.focus();
  }

  /** The document may have changed while the dialog was open. */
  private clampRange() {
    const size = this.editor.view.state.doc.content.size;
    const from = Math.min(this.range?.from ?? 0, size);
    const to = Math.min(this.range?.to ?? from, size);
    return { from, to };
  }

  private setError(show: boolean): void {
    this.error.hidden = !show;
    this.error.textContent = show ? this.editor.t('link.invalid') : '';
    this.input.setAttribute('aria-invalid', String(show));
  }

  private position(): void {
    const { view } = this.editor;
    try {
      const coords = view.coordsAtPos(this.range?.from ?? view.state.selection.from);
      const box = this.editor.dom.getBoundingClientRect();
      const left = Math.max(0, Math.min(coords.left - box.left, box.width - this.dom.offsetWidth));
      this.dom.style.left = `${left}px`;
      this.dom.style.top = `${coords.bottom - box.top + 6}px`;
    } catch {
      // Layout is unavailable (e.g. jsdom); keep the CSS default position.
    }
  }

  private onOutside = (e: MouseEvent) => {
    if (!this.dom.contains(e.target as Node)) this.close(false);
  };
}

export const link = definePlugin({
  name: 'link',
  schema: {
    marks: {
      link: {
        attrs: {
          href: { validate: 'string' },
          target: { default: null, validate: 'string|null' },
        },
        inclusive: false,
        parseDOM: [
          {
            tag: 'a[href]',
            getAttrs: (dom) => {
              const el = dom as HTMLElement;
              const href = sanitizeUrl(el.getAttribute('href'));
              if (!href) return false;
              return { href, target: el.getAttribute('target') === '_blank' ? '_blank' : null };
            },
          },
        ],
        toDOM: (mark) => {
          const href = sanitizeUrl(mark.attrs.href);
          const attrs: Record<string, string> = {};
          if (href) attrs.href = href;
          if (mark.attrs.target === '_blank') {
            attrs.target = '_blank';
            attrs.rel = 'noopener noreferrer';
          }
          return ['a', attrs, 0];
        },
      },
    },
  },
  keymap: ({ editor }) => ({
    'Mod-k': (_state, dispatch) => {
      if (!editor.isEditable) return false;
      if (dispatch) openLinkDialog(editor);
      return true;
    },
  }),
  toolbarItems: ({ schema, editor }) => {
    const type = schema.marks.link!;
    return {
      link: {
        label: editor.t('link'),
        icon: icons.link,
        shortcut: 'Mod-k',
        run: openLinkDialog,
        isActive: (state) => isMarkActive(state, type),
        isEnabled: () => true,
      },
      unlink: {
        label: editor.t('unlink'),
        icon: icons.unlink,
        command: removeLink(type),
      },
    };
  },
});
