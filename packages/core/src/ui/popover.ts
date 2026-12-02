import type { Editor } from '../editor';

let popoverCount = 0;

/**
 * Small dialog anchored to a document position inside the editor. Handles Escape,
 * clicks outside, focus restore and positioning; subclasses provide the content.
 */
export class Popover {
  readonly dom: HTMLElement;
  /** Set by `getPopover`; toolbar buttons with the same `popover` key track it. */
  key = '';
  /** Unique prefix for element ids inside this popover. */
  protected readonly uid = `wysio-pop-${++popoverCount}`;

  constructor(
    protected readonly editor: Editor,
    label: string,
  ) {
    this.dom = editor.dom.ownerDocument.createElement('div');
    this.dom.className = 'wysio-popover';
    this.dom.setAttribute('role', 'dialog');
    if (editor.locale) this.dom.lang = editor.locale;
    this.dom.setAttribute('aria-label', label);
    this.dom.hidden = true;
    // Non-modal: tabbing (or clicking) out of the popover closes it.
    this.dom.addEventListener('focusout', (e) => {
      const next = e.relatedTarget as Node | null;
      if (next && !this.dom.contains(next)) this.close(false);
    });
    this.dom.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      }
    });
    editor.dom.appendChild(this.dom);
  }

  get isOpen(): boolean {
    return !this.dom.hidden;
  }

  /** Shows the popover below document position `pos` and focuses `focus`. */
  protected show(pos: number, focus: HTMLElement): void {
    this.dom.hidden = false;
    this.notify(true);
    this.position(pos);
    this.editor.dom.ownerDocument.addEventListener('mousedown', this.onOutside, true);
    focus.focus();
  }

  close(restoreFocus = true): void {
    if (!this.isOpen) return;
    this.dom.hidden = true;
    this.editor.dom.ownerDocument.removeEventListener('mousedown', this.onOutside, true);
    this.notify(false);
    // Back to the text, also when the popover was opened from the toolbar.
    if (restoreFocus) this.editor.focus();
  }

  /** Announces open/close on the editor root (`wysio:popover`), e.g. for aria-expanded. */
  private notify(open: boolean): void {
    this.editor.dom.dispatchEvent(
      new CustomEvent('wysio:popover', { detail: { key: this.key, open } }),
    );
  }

  destroy(): void {
    this.close(false);
    this.dom.remove();
  }

  private position(pos: number): void {
    const { view } = this.editor;
    try {
      const coords = view.coordsAtPos(Math.min(pos, view.state.doc.content.size));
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

const registry = new WeakMap<Editor, Map<string, Popover>>();

/** One popover instance per editor and key, destroyed together with the editor. */
export function getPopover<T extends Popover>(editor: Editor, key: string, create: () => T): T {
  let map = registry.get(editor);
  if (!map) {
    const created = new Map<string, Popover>();
    registry.set(editor, (map = created));
    editor.on('destroy', () => {
      for (const popover of created.values()) popover.destroy();
      registry.delete(editor);
    });
  }
  let popover = map.get(key) as T | undefined;
  if (!popover) {
    popover = create();
    popover.key = key;
    map.set(key, popover);
  }
  return popover;
}

/** Builds a form from trusted markup; `{id}` in the template is replaced by the popover uid. */
export function createForm(doc: Document, uid: string, template: string): HTMLFormElement {
  const form = doc.createElement('form');
  form.noValidate = true;
  form.innerHTML = template.replaceAll('{id}', uid);
  return form;
}

export function query<T extends Element>(root: ParentNode, selector: string): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`[wysio] Missing element ${selector}`);
  return el;
}
