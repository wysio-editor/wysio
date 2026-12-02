import type { EditorState } from 'prosemirror-state';
import type { Editor } from '../editor';
import { Popover } from './popover';

export interface MenuItem {
  id: string;
  label: string;
  /** Trusted HTML. */
  icon?: string;
  run: (editor: Editor) => void;
  isActive?: (state: EditorState) => boolean;
  isEnabled?: (state: EditorState) => boolean;
}

/** A vertical list of actions in a popover, navigable with the arrow keys. */
export class MenuPopover extends Popover {
  private buttons: { button: HTMLButtonElement; item: MenuItem }[] = [];

  constructor(editor: Editor, label: string, items: MenuItem[]) {
    super(editor, label);
    const doc = editor.dom.ownerDocument;
    const list = doc.createElement('div');
    list.className = 'wysio-menu';
    for (const item of items) {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'wysio-menu-item';
      button.dataset.action = item.id;
      button.innerHTML = item.icon ?? '';
      button.append(doc.createTextNode(item.label));
      if (item.isActive) button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => {
        this.close(false);
        item.run(this.editor);
      });
      list.appendChild(button);
      this.buttons.push({ button, item });
    }
    list.addEventListener('keydown', this.onKey);
    this.dom.appendChild(list);
  }

  open(): void {
    const { state } = this.editor.view;
    for (const { button, item } of this.buttons) {
      button.disabled = item.isEnabled ? !item.isEnabled(state) : false;
      if (item.isActive) button.setAttribute('aria-pressed', String(item.isActive(state)));
    }
    const enabled = this.buttons.filter((b) => !b.button.disabled);
    const focus =
      enabled.find((b) => b.button.getAttribute('aria-pressed') === 'true') ?? enabled[0];
    this.show(state.selection.from, focus?.button ?? this.dom);
  }

  private onKey = (e: KeyboardEvent) => {
    const buttons = this.buttons.map((b) => b.button).filter((b) => !b.disabled);
    const index = buttons.indexOf(e.target as HTMLButtonElement);
    let next: number | null = null;
    if (e.key === 'ArrowDown') next = (index + 1) % buttons.length;
    else if (e.key === 'ArrowUp') next = (index - 1 + buttons.length) % buttons.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = buttons.length - 1;
    if (next === null) return;
    e.preventDefault();
    buttons[next]?.focus();
  };
}
