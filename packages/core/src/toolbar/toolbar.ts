import type { EditorState } from 'prosemirror-state';
import type { Editor } from '../editor';
import type { ToolbarButton, ToolbarItem, ToolbarSelect } from '../plugin';

export const SEPARATOR = '|';

type Control =
  | { kind: 'button'; item: ToolbarButton; el: HTMLButtonElement }
  | { kind: 'select'; item: ToolbarSelect; el: HTMLSelectElement };

const isMac = () =>
  typeof navigator !== 'undefined' && /Mac|iP(hone|[oa]d)/.test(navigator.platform);

/** `Mod-Shift-z` → `Ctrl+Shift+Z` (or `⌘⇧Z` on macOS). */
export function formatShortcut(shortcut: string): string {
  const mac = isMac();
  const parts = shortcut.split('-').map((part) => {
    switch (part) {
      case 'Mod':
        return mac ? '⌘' : 'Ctrl';
      case 'Shift':
        return mac ? '⇧' : 'Shift';
      case 'Alt':
        return mac ? '⌥' : 'Alt';
      case 'Ctrl':
        return mac ? '⌃' : 'Ctrl';
      default:
        return part.length === 1 ? part.toUpperCase() : part;
    }
  });
  return parts.join(mac ? '' : '+');
}

/**
 * Accessible toolbar: role="toolbar", a single tab stop with arrow-key navigation
 * (roving tabindex), aria-pressed on toggles and aria-disabled on unavailable items.
 */
export class Toolbar {
  readonly dom: HTMLElement;
  private controls: Control[] = [];

  constructor(
    private editor: Editor,
    names: readonly string[],
    registry: ReadonlyMap<string, ToolbarItem>,
    { warnUnknown = true } = {},
  ) {
    const doc = editor.dom.ownerDocument;
    this.dom = doc.createElement('div');
    this.dom.className = 'wysio-toolbar';
    this.dom.setAttribute('role', 'toolbar');
    // UI language, so screen readers pronounce the labels correctly on any page.
    if (editor.locale) this.dom.lang = editor.locale;
    this.dom.setAttribute('aria-label', editor.t('toolbar'));
    this.dom.setAttribute('aria-controls', editor.view.dom.id);

    let lastWasSeparator = true;
    for (const name of names) {
      if (name === SEPARATOR) {
        if (lastWasSeparator) continue;
        const sep = doc.createElement('span');
        sep.className = 'wysio-separator';
        sep.setAttribute('role', 'separator');
        sep.setAttribute('aria-orientation', 'vertical');
        this.dom.appendChild(sep);
        lastWasSeparator = true;
        continue;
      }
      const item = registry.get(name);
      if (!item) {
        if (warnUnknown) console.warn(`[wysio] Unknown toolbar item "${name}".`);
        continue;
      }
      const control =
        item.type === 'select' ? this.createSelect(name, item) : this.createButton(name, item);
      this.controls.push(control);
      this.dom.appendChild(control.el);
      lastWasSeparator = false;
    }
    const last = this.dom.lastElementChild;
    if (last?.classList.contains('wysio-separator')) last.remove();

    this.dom.addEventListener('keydown', this.onKeyDown);
    this.dom.addEventListener('focusin', this.onFocusIn);
    this.controls[0]?.el.setAttribute('tabindex', '0');
  }

  private createButton(name: string, item: ToolbarButton): Control {
    const el = this.editor.dom.ownerDocument.createElement('button');
    el.type = 'button';
    el.className = 'wysio-tool';
    el.dataset.item = name;
    el.tabIndex = -1;
    el.innerHTML = item.icon;
    el.setAttribute('aria-label', item.label);
    el.title = item.shortcut ? `${item.label} (${formatShortcut(item.shortcut)})` : item.label;
    if (item.isActive) el.setAttribute('aria-pressed', 'false');
    // Keep the editor selection (and focus) when clicking with the mouse.
    el.addEventListener('mousedown', (e) => e.preventDefault());
    el.addEventListener('click', () => {
      if (el.getAttribute('aria-disabled') === 'true') return;
      if (item.run) {
        item.run(this.editor);
      } else if (item.command) {
        this.editor.exec(item.command);
      }
    });
    return { kind: 'button', item, el };
  }

  private createSelect(name: string, item: ToolbarSelect): Control {
    const doc = this.editor.dom.ownerDocument;
    const el = doc.createElement('select');
    el.className = 'wysio-select';
    el.dataset.item = name;
    el.tabIndex = -1;
    el.setAttribute('aria-label', item.label);
    el.title = item.label;
    const blank = doc.createElement('option');
    blank.value = '';
    blank.hidden = true;
    blank.textContent = '—';
    el.appendChild(blank);
    for (const option of item.options) {
      const opt = doc.createElement('option');
      opt.value = option.value;
      opt.textContent = option.label;
      el.appendChild(opt);
    }
    el.addEventListener('change', () => {
      if (el.value) item.onSelect(this.editor, el.value);
    });
    return { kind: 'select', item, el };
  }

  update(state: EditorState): void {
    const editable = this.editor.isEditable;
    const wysiwyg = this.editor.mode === 'wysiwyg';
    for (const control of this.controls) {
      const { item, el } = control;
      let enabled = item.availableInSourceMode || (editable && wysiwyg);
      if (enabled) {
        if (item.isEnabled) enabled = item.isEnabled(state, this.editor);
        else if (control.kind === 'button' && control.item.command)
          enabled = control.item.command(state);
      }
      if (control.kind === 'select') {
        control.el.disabled = !enabled;
        control.el.value = control.item.getValue(state);
      } else {
        el.setAttribute('aria-disabled', String(!enabled));
        if (control.item.isActive) {
          // In source mode only items that work there show a pressed state.
          const active = (wysiwyg || !!item.availableInSourceMode) && control.item.isActive(state);
          el.setAttribute('aria-pressed', String(active));
        }
      }
    }
  }

  /** Moves focus into the toolbar (Alt+F10 from the editor). */
  focus(): void {
    const current = this.controls.find((c) => c.el.tabIndex === 0) ?? this.controls[0];
    current?.el.focus();
  }

  destroy(): void {
    this.dom.remove();
  }

  private focusable(): HTMLElement[] {
    return this.controls
      .map((c) => c.el)
      .filter((el) => !(el instanceof HTMLSelectElement && el.disabled));
  }

  private onFocusIn = (e: FocusEvent) => {
    const target = e.target as HTMLElement;
    if (!this.controls.some((c) => c.el === target)) return;
    for (const c of this.controls) c.el.tabIndex = c.el === target ? 0 : -1;
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      this.editor.focus();
      return;
    }
    const items = this.focusable();
    if (!items.length) return;
    const index = items.indexOf(e.target as HTMLElement);
    let next: number | null = null;
    if (e.key === 'ArrowRight') next = (index + 1) % items.length;
    else if (e.key === 'ArrowLeft') next = (index - 1 + items.length) % items.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = items.length - 1;
    if (next === null) return;
    e.preventDefault();
    items[next]?.focus();
  };
}
