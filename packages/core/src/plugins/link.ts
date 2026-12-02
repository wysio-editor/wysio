import type { MarkType } from 'prosemirror-model';
import type { Command, EditorState } from 'prosemirror-state';
import { getMarkRange, isMarkActive } from '../commands';
import type { Editor } from '../editor';
import { icons } from '../icons';
import { definePlugin } from '../plugin';
import { createForm, getPopover, Popover, query } from '../ui/popover';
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

/** Opens the link popover for this editor. */
export function openLinkDialog(editor: Editor): void {
  const type = editor.schema.marks.link;
  if (!editor.isEditable || !type) return;
  getPopover(editor, 'link', () => new LinkDialog(editor, type)).open();
}

class LinkDialog extends Popover {
  private input: HTMLInputElement;
  private newTab: HTMLInputElement;
  private error: HTMLElement;
  private removeButton: HTMLButtonElement;
  private range: { from: number; to: number } | null = null;

  constructor(
    editor: Editor,
    private type: MarkType,
  ) {
    super(editor, editor.t('link.dialog'));
    const form = createForm(
      editor.dom.ownerDocument,
      this.uid,
      `<label class="wysio-field" for="{id}-url"></label>
      <input class="wysio-input" id="{id}-url" name="href" type="text" inputmode="url" autocomplete="off" spellcheck="false" aria-describedby="{id}-error">
      <p class="wysio-error" id="{id}-error" role="alert" hidden></p>
      <label class="wysio-check"><input type="checkbox" name="newTab"> <span></span></label>
      <div class="wysio-actions">
        <button type="submit" class="wysio-button wysio-button-primary" data-action="apply"></button>
        <button type="button" class="wysio-button" data-action="remove"></button>
        <button type="button" class="wysio-button" data-action="cancel"></button>
      </div>`,
    );
    query(form, '.wysio-field').textContent = editor.t('link.url');
    query(form, '.wysio-check span').textContent = editor.t('link.newTab');
    query(form, '[data-action=apply]').textContent = editor.t('dialog.apply');
    const cancel = query<HTMLButtonElement>(form, '[data-action=cancel]');
    cancel.textContent = editor.t('dialog.cancel');
    this.removeButton = query(form, '[data-action=remove]');
    this.removeButton.textContent = editor.t('link.remove');
    this.input = query(form, 'input[name=href]');
    this.newTab = query(form, 'input[name=newTab]');
    this.error = query(form, '.wysio-error');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.apply();
    });
    this.removeButton.addEventListener('click', () => this.remove());
    cancel.addEventListener('click', () => this.close());
    this.input.addEventListener('input', () => this.setError(false));
    this.dom.appendChild(form);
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
    this.show(this.range.from, this.input);
    this.input.select();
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
        popover: 'link',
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
