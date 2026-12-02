import type { EditorState } from 'prosemirror-state';
import type { Editor } from '../editor';
import type { ToolbarButton, ToolbarItem, ToolbarSelect } from '../plugin';

export const SEPARATOR = '|';

/** `overflow`: items that don't fit go into a "More" panel. `wrap`: items wrap to more rows. */
export type ToolbarMode = 'overflow' | 'wrap';

type Control =
  | { kind: 'button'; item: ToolbarButton; el: HTMLButtonElement; icon: HTMLElement }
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
 * How many items fit in a row: the number of leading items whose right edge
 * (offsetLeft + offsetWidth) is within `limit`.
 */
export function fitCount(rightEdges: readonly number[], limit: number): number {
  let count = 0;
  while (count < rightEdges.length && rightEdges[count]! <= limit) count++;
  return count;
}

const CARET =
  '<svg class="wysio-caret" viewBox="0 0 10 10" width="8" height="8" aria-hidden="true" focusable="false"><path d="m2 3.5 3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

let toolbarCount = 0;

/**
 * Accessible toolbar: role="toolbar", a single tab stop with arrow-key navigation
 * (roving tabindex), aria-pressed on toggles, aria-disabled on unavailable items and
 * aria-expanded on buttons that open popovers. In `overflow` mode, items that don't
 * fit move into a "More" disclosure panel.
 */
export class Toolbar {
  readonly dom: HTMLElement;
  private controls: Control[] = [];
  /** Controls and separators in configured order. */
  private entries: HTMLElement[] = [];
  private more: HTMLButtonElement | null = null;
  private panel: HTMLElement | null = null;
  private observer: ResizeObserver | null = null;

  constructor(
    private editor: Editor,
    names: readonly string[],
    registry: ReadonlyMap<string, ToolbarItem>,
    { warnUnknown = true, mode = 'overflow' as ToolbarMode } = {},
  ) {
    const doc = editor.dom.ownerDocument;
    this.dom = doc.createElement('div');
    this.dom.className = 'wysio-toolbar';
    this.dom.dataset.mode = mode;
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
        this.entries.push(sep);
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
      this.entries.push(control.el);
      lastWasSeparator = false;
    }
    if (this.entries.at(-1)?.classList.contains('wysio-separator')) this.entries.pop();
    this.dom.append(...this.entries);

    if (mode === 'overflow') this.setUpOverflow();

    this.dom.addEventListener('keydown', this.onKeyDown);
    this.dom.addEventListener('focusin', this.onFocusIn);
    editor.dom.addEventListener('wysio:popover', this.onPopover);
    this.controls[0]?.el.setAttribute('tabindex', '0');
  }

  private label(name: string, item: ToolbarItem): string {
    return item.labelKey ? this.editor.t(item.labelKey) : (item.label ?? name);
  }

  private createButton(name: string, item: ToolbarButton): Control {
    const doc = this.editor.dom.ownerDocument;
    const el = doc.createElement('button');
    const label = this.label(name, item);
    el.type = 'button';
    el.className = 'wysio-tool';
    el.dataset.item = name;
    el.tabIndex = -1;
    const icon = doc.createElement('span');
    icon.className = 'wysio-icon';
    icon.innerHTML = item.icon;
    el.appendChild(icon);
    if (item.dropdown) el.insertAdjacentHTML('beforeend', CARET);
    el.setAttribute('aria-label', label);
    el.title = item.shortcut ? `${label} (${formatShortcut(item.shortcut)})` : label;
    if (item.isActive) el.setAttribute('aria-pressed', 'false');
    if (item.popover) {
      el.setAttribute('aria-haspopup', 'dialog');
      el.setAttribute('aria-expanded', 'false');
    }
    // Keep the editor selection (and focus) when clicking with the mouse.
    el.addEventListener('mousedown', (e) => e.preventDefault());
    el.addEventListener('click', () => {
      if (el.getAttribute('aria-disabled') === 'true') return;
      if (item.run) item.run(this.editor);
      else if (item.command) this.editor.exec(item.command);
    });
    return { kind: 'button', item, el, icon };
  }

  private createSelect(name: string, item: ToolbarSelect): Control {
    const doc = this.editor.dom.ownerDocument;
    const el = doc.createElement('select');
    const label = this.label(name, item);
    el.className = 'wysio-select';
    el.dataset.item = name;
    el.tabIndex = -1;
    el.setAttribute('aria-label', label);
    el.title = label;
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
        continue;
      }
      el.setAttribute('aria-disabled', String(!enabled));
      if (control.item.isActive) {
        // In source mode only items that work there show a pressed state.
        const active = (wysiwyg || !!item.availableInSourceMode) && control.item.isActive(state);
        el.setAttribute('aria-pressed', String(active));
      }
      const { icon } = control;
      control.item.render?.(state, {
        el: control.el,
        setIcon: (html) => {
          if (icon.innerHTML !== html) icon.innerHTML = html;
        },
      });
    }
  }

  /** Moves focus into the toolbar (Alt+F10 from the editor). */
  focus(): void {
    const items = this.focusable();
    (items.find((el) => el.tabIndex === 0) ?? items[0])?.focus();
  }

  destroy(): void {
    this.observer?.disconnect();
    this.closePanel(false);
    this.editor.dom.removeEventListener('wysio:popover', this.onPopover);
    this.dom.remove();
  }

  // --- Overflow -----------------------------------------------------------------

  private setUpOverflow(): void {
    const doc = this.editor.dom.ownerDocument;
    const id = `wysio-toolbar-more-${++toolbarCount}`;
    this.more = doc.createElement('button');
    this.more.type = 'button';
    this.more.className = 'wysio-tool wysio-more';
    this.more.tabIndex = -1;
    this.more.hidden = true;
    this.more.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><circle cx="5" cy="12" r="1.75" fill="currentColor"/><circle cx="12" cy="12" r="1.75" fill="currentColor"/><circle cx="19" cy="12" r="1.75" fill="currentColor"/></svg>';
    this.more.setAttribute('aria-label', this.editor.t('toolbar.more'));
    this.more.title = this.editor.t('toolbar.more');
    this.more.setAttribute('aria-expanded', 'false');
    this.more.setAttribute('aria-controls', id);
    this.more.addEventListener('mousedown', (e) => e.preventDefault());
    this.more.addEventListener('click', () => {
      if (this.panel?.hidden) this.openPanel();
      else this.closePanel(true);
    });

    this.panel = doc.createElement('div');
    this.panel.id = id;
    this.panel.className = 'wysio-toolbar-panel';
    this.panel.hidden = true;
    this.panel.setAttribute('role', 'group');
    this.panel.setAttribute('aria-label', this.editor.t('toolbar.more'));
    this.panel.addEventListener('keydown', this.onPanelKey);
    // Using an item closes the panel (select: after choosing).
    this.panel.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement).closest('button');
      if (target && target.getAttribute('aria-disabled') !== 'true') this.closePanel(false);
    });
    this.panel.addEventListener('change', () => this.closePanel(false));

    this.dom.append(this.more, this.panel);
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => this.layout());
      this.observer.observe(this.dom);
    }
  }

  /** Moves the items that don't fit into the "More" panel. Runs on every resize. */
  layout(): void {
    const { more, panel } = this;
    if (!more || !panel) return;
    const focused = this.editor.dom.ownerDocument.activeElement;
    for (const el of this.entries) this.dom.insertBefore(el, more);
    more.hidden = true;
    if (this.dom.scrollWidth <= this.dom.clientWidth) {
      this.closePanel(false);
      this.ensureTabStop();
      return;
    }
    more.hidden = false;
    const style = getComputedStyle(this.dom);
    const gap = parseFloat(style.columnGap) || 0;
    const limit =
      this.dom.clientWidth - (parseFloat(style.paddingRight) || 0) - more.offsetWidth - gap;
    let count = fitCount(
      this.entries.map((el) => el.offsetLeft + el.offsetWidth),
      limit,
    );
    // Don't end the row with a separator.
    while (count > 0 && this.entries[count - 1]!.classList.contains('wysio-separator')) count--;
    for (const el of this.entries.slice(count)) panel.appendChild(el);
    this.ensureTabStop();
    if (focused instanceof HTMLElement && this.dom.contains(focused)) focused.focus();
  }

  private openPanel(): void {
    const { more, panel } = this;
    if (!more || !panel) return;
    panel.hidden = false;
    more.setAttribute('aria-expanded', 'true');
    this.editor.dom.ownerDocument.addEventListener('mousedown', this.onOutside, true);
    this.panelItems()[0]?.focus();
  }

  private closePanel(focusMore: boolean): void {
    const { more, panel } = this;
    if (!more || !panel || panel.hidden) return;
    panel.hidden = true;
    more.setAttribute('aria-expanded', 'false');
    this.editor.dom.ownerDocument.removeEventListener('mousedown', this.onOutside, true);
    if (focusMore) more.focus();
  }

  private panelItems(): HTMLElement[] {
    if (!this.panel) return [];
    return this.controls
      .map((c) => c.el)
      .filter(
        (el) => this.panel!.contains(el) && !(el instanceof HTMLSelectElement && el.disabled),
      );
  }

  private onOutside = (e: MouseEvent) => {
    const target = e.target as Node;
    if (!this.panel?.contains(target) && !this.more?.contains(target)) this.closePanel(false);
  };

  private onPanelKey = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      this.closePanel(true);
      return;
    }
    if (e.target instanceof HTMLSelectElement && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      return; // Let the select change its value.
    }
    const items = this.panelItems();
    const index = items.indexOf(e.target as HTMLElement);
    let next: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (index + 1) % items.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp')
      next = (index - 1 + items.length) % items.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = items.length - 1;
    if (next === null) return;
    e.preventDefault();
    items[next]?.focus();
  };

  // --- Focus and popovers -----------------------------------------------------

  /** Row items plus the "More" button, in order. */
  private focusable(): HTMLElement[] {
    const row = this.controls
      .map((c) => c.el)
      .filter(
        (el) => el.parentElement === this.dom && !(el instanceof HTMLSelectElement && el.disabled),
      );
    return this.more && !this.more.hidden ? [...row, this.more] : row;
  }

  /** Keeps exactly one tab stop in the row, also after items moved into the panel. */
  private ensureTabStop(): void {
    const items = this.focusable();
    if (items.some((el) => el.tabIndex === 0)) return;
    for (const c of this.controls) c.el.tabIndex = -1;
    if (this.more) this.more.tabIndex = -1;
    if (items[0]) items[0].tabIndex = 0;
  }

  private onFocusIn = (e: FocusEvent) => {
    const target = e.target as HTMLElement;
    if (!this.focusable().includes(target)) return;
    for (const c of this.controls) c.el.tabIndex = c.el === target ? 0 : -1;
    if (this.more) this.more.tabIndex = this.more === target ? 0 : -1;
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
    if (index === -1) return;
    let next: number | null = null;
    if (e.key === 'ArrowRight') next = (index + 1) % items.length;
    else if (e.key === 'ArrowLeft') next = (index - 1 + items.length) % items.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = items.length - 1;
    if (next === null) return;
    e.preventDefault();
    items[next]?.focus();
  };

  private onPopover = (e: Event) => {
    const { key, open } = (e as CustomEvent<{ key: string; open: boolean }>).detail;
    for (const c of this.controls) {
      if (c.kind === 'button' && c.item.popover === key) {
        c.el.setAttribute('aria-expanded', String(open));
      }
    }
  };
}
