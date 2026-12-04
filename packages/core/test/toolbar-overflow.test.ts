import { TextSelection } from 'prosemirror-state';
import { definePlugin } from '../src';
import { fitCount } from '../src/toolbar/toolbar';
import { mount } from './helpers';

/** jsdom has no layout: give elements a fixed geometry and drive ResizeObserver by hand. */
let resize: (() => void) | null = null;
class FakeResizeObserver {
  constructor(private callback: () => void) {
    resize = () => this.callback();
  }
  observe() {}
  disconnect() {}
}

function layoutRow(toolbar: HTMLElement, width: number, itemWidth = 32) {
  Object.defineProperty(toolbar, 'clientWidth', { configurable: true, get: () => width });
  Object.defineProperty(toolbar, 'scrollWidth', {
    configurable: true,
    get: () =>
      [...toolbar.children].filter(
        (c) => !(c as HTMLElement).hidden && !c.matches('.wysio-toolbar-panel'),
      ).length * itemWidth,
  });
  for (const el of toolbar.querySelectorAll<HTMLElement>(
    '.wysio-tool, .wysio-select, .wysio-separator',
  )) {
    Object.defineProperty(el, 'offsetWidth', { configurable: true, get: () => itemWidth });
    Object.defineProperty(el, 'offsetLeft', {
      configurable: true,
      get: () => [...toolbar.children].indexOf(el) * itemWidth,
    });
  }
}

const TOOLBAR = ['bold', 'italic', 'underline', '|', 'bulletList', 'orderedList', 'link'];

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
});
afterEach(() => {
  vi.unstubAllGlobals();
  resize = null;
});

describe('fitCount', () => {
  it('counts the leading items that fit', () => {
    expect(fitCount([30, 60, 90, 120], 95)).toBe(3);
    expect(fitCount([30, 60], 100)).toBe(2);
    expect(fitCount([30], 10)).toBe(0);
  });
});

describe('overflow toolbar', () => {
  function setup(width: number) {
    const { el, editor } = mount({ content: '<p>text</p>', toolbar: TOOLBAR });
    const toolbar = el.querySelector<HTMLElement>('[role=toolbar]')!;
    layoutRow(toolbar, width);
    resize!();
    return {
      el,
      editor,
      toolbar,
      more: toolbar.querySelector<HTMLButtonElement>('.wysio-more')!,
      panel: toolbar.querySelector<HTMLElement>('.wysio-toolbar-panel')!,
      item: (name: string) => toolbar.querySelector<HTMLElement>(`[data-item="${name}"]`)!,
    };
  }

  it('keeps everything in the row when it fits', () => {
    const { more, panel } = setup(1000);
    expect(more.hidden).toBe(true);
    expect(panel.children).toHaveLength(0);
  });

  it('moves items that do not fit into the More panel', () => {
    // 7 entries of 32px (incl. one separator) in 150px: room for 3 + the More button.
    const { more, panel, toolbar, item } = setup(150);
    expect(more.hidden).toBe(false);
    expect(more.getAttribute('aria-label')).toBe('More');
    expect(item('bold').parentElement).toBe(toolbar);
    expect(item('underline').parentElement).toBe(toolbar);
    expect(item('bulletList').parentElement).toBe(panel);
    expect(item('link').parentElement).toBe(panel);
    // The row doesn't end with a separator.
    expect(more.previousElementSibling).toBe(item('underline'));
  });

  it('puts everything back when there is room again', () => {
    const { more, panel, toolbar, item } = setup(150);
    layoutRow(toolbar, 1000);
    resize!();
    expect(more.hidden).toBe(true);
    expect(panel.children).toHaveLength(0);
    expect(item('link').parentElement).toBe(toolbar);
  });

  it('opens the panel as a disclosure, with arrow keys and Escape', () => {
    const { more, panel, item } = setup(150);
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(more.getAttribute('aria-controls')).toBe(panel.id);
    more.click();
    expect(panel.hidden).toBe(false);
    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(item('bulletList'));
    const press = (key: string) =>
      (document.activeElement as HTMLElement).dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true }),
      );
    press('ArrowRight');
    expect(document.activeElement).toBe(item('orderedList'));
    press('End');
    expect(document.activeElement).toBe(item('link'));
    press('Escape');
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(more);
  });

  it('runs an item from the panel and closes it', () => {
    const { more, panel, item, editor } = setup(150);
    more.click();
    item('bulletList').click();
    expect(panel.hidden).toBe(true);
    expect(editor.getHTML()).toBe('<ul><li><p>text</p></li></ul>');
  });

  it('includes the More button in the row keyboard navigation', () => {
    const { more, item } = setup(150);
    item('bold').focus();
    const press = (key: string) =>
      (document.activeElement as HTMLElement).dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true }),
      );
    press('End');
    expect(document.activeElement).toBe(more);
    expect(more.tabIndex).toBe(0);
    press('ArrowRight');
    expect(document.activeElement).toBe(item('bold'));
  });

  it('has no More button in wrap mode', () => {
    const { el } = mount({ toolbar: TOOLBAR, toolbarMode: 'wrap' });
    expect(el.querySelector('.wysio-more')).toBeNull();
    expect(el.querySelector<HTMLElement>('[role=toolbar]')!.dataset.mode).toBe('wrap');
  });
});

describe('toolbar options and dropdowns', () => {
  it('makes the toolbar sticky, optionally with an offset', () => {
    expect(mount({ sticky: true }).el.classList.contains('wysio-sticky')).toBe(true);
    const { el, editor } = mount({ sticky: 64 });
    expect(el.style.getPropertyValue('--wysio-sticky-top')).toBe('64px');
    editor.destroy();
    expect(el.classList.contains('wysio-sticky')).toBe(false);
  });

  it('marks popover buttons with aria-haspopup and tracks aria-expanded', () => {
    const { el, editor } = mount({ content: '<p>text</p>' });
    const link = el.querySelector<HTMLButtonElement>('[data-item=link]')!;
    expect(link.getAttribute('aria-haspopup')).toBe('dialog');
    expect(link.getAttribute('aria-expanded')).toBe('false');
    editor.view.dispatch(
      editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, 1, 5)),
    );
    link.click();
    expect(link.getAttribute('aria-expanded')).toBe('true');
    const dialog = el.querySelector<HTMLElement>('[role=dialog][aria-label="Edit link"]')!;
    dialog.querySelector<HTMLButtonElement>('[data-action=cancel]')!.click();
    expect(link.getAttribute('aria-expanded')).toBe('false');
  });

  it('shows dropdown carets and the current state on chooser buttons', () => {
    const { el, editor } = mount({
      content: '<p class="wysio-align-right"><span class="wysio-color-red">red</span></p>',
    });
    editor.view.dispatch(
      editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, 2)),
    );
    const align = el.querySelector<HTMLElement>('[data-item=align]')!;
    const color = el.querySelector<HTMLElement>('[data-item=textColor]')!;
    expect(align.querySelector('.wysio-caret')).not.toBeNull();
    // The align button shows the right-align icon (its last line starts at x=10).
    expect(align.querySelector('.wysio-icon')!.innerHTML).toContain('M10 18h10');
    expect(color.style.getPropertyValue('--wysio-icon-accent')).toBe('#e03131');
  });

  it('translates labelKey for custom items', () => {
    const custom = definePlugin({
      name: 'custom',
      toolbarItems: () => ({ hello: { labelKey: 'greeting', icon: '👋', run: () => {} } }),
    });
    const { el } = mount({
      plugins: [custom],
      toolbar: ['hello'],
      messages: { greeting: 'Say hello' },
    });
    expect(el.querySelector('[data-item=hello]')!.getAttribute('aria-label')).toBe('Say hello');
  });
});
