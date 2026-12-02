import { TextSelection } from 'prosemirror-state';
import { mount } from './helpers';

const button = (el: HTMLElement, name: string) =>
  el.querySelector<HTMLButtonElement>(`[data-item="${name}"]`)!;

describe('Toolbar', () => {
  it('renders an accessible toolbar with the configured items', () => {
    const { el } = mount({ toolbar: ['bold', 'italic', '|', 'link', '|', '|', 'undo', '|'] });
    const toolbar = el.querySelector('[role=toolbar]')!;
    expect(toolbar.getAttribute('aria-label')).toBe('Formatting');
    const items = [...toolbar.querySelectorAll('[data-item]')].map((n) =>
      n.getAttribute('data-item'),
    );
    expect(items).toEqual(['bold', 'italic', 'link', 'undo']);
    expect(toolbar.querySelectorAll('[role=separator]')).toHaveLength(2);
    expect(button(el, 'bold').tabIndex).toBe(0);
    expect(button(el, 'italic').tabIndex).toBe(-1);
    expect(button(el, 'bold').getAttribute('aria-label')).toBe('Bold');
  });

  it('can be hidden', () => {
    const { el } = mount({ toolbar: false });
    expect(el.querySelector('[role=toolbar]')).toBeNull();
  });

  it('warns about unknown items', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mount({ toolbar: ['nope'] });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('nope'));
    warn.mockRestore();
  });

  it('applies marks and reflects state with aria-pressed', () => {
    const { el, editor } = mount({ content: '<p>text</p>' });
    const { state } = editor.view;
    editor.view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, 1, 5)));
    expect(button(el, 'bold').getAttribute('aria-pressed')).toBe('false');
    button(el, 'bold').click();
    expect(editor.getHTML()).toBe('<p><strong>text</strong></p>');
    expect(button(el, 'bold').getAttribute('aria-pressed')).toBe('true');
  });

  it('disables items that cannot run', () => {
    const { el, editor } = mount({ content: '<p>text</p>' });
    expect(button(el, 'undo').getAttribute('aria-disabled')).toBe('true');
    editor.view.dispatch(editor.view.state.tr.insertText('x', 1));
    expect(button(el, 'undo').getAttribute('aria-disabled')).toBe('false');
    editor.setEditable(false);
    expect(button(el, 'bold').getAttribute('aria-disabled')).toBe('true');
  });

  it('changes block type through the heading select', () => {
    const { el, editor } = mount({ content: '<p>text</p>' });
    const select = el.querySelector<HTMLSelectElement>('select[data-item=heading]')!;
    expect(select.value).toBe('p');
    select.value = 'h2';
    select.dispatchEvent(new Event('change'));
    expect(editor.getHTML()).toBe('<h2>text</h2>');
    expect(select.value).toBe('h2');
  });

  it('moves focus with arrow keys, Home and End', () => {
    const { el } = mount({ toolbar: ['bold', 'italic', 'underline'] });
    const [bold, italic, underline] = ['bold', 'italic', 'underline'].map((n) => button(el, n));
    const press = (target: HTMLElement, key: string) =>
      target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    bold!.focus();
    press(bold!, 'ArrowRight');
    expect(document.activeElement).toBe(italic);
    expect(italic!.tabIndex).toBe(0);
    expect(bold!.tabIndex).toBe(-1);
    press(italic!, 'End');
    expect(document.activeElement).toBe(underline);
    press(underline!, 'ArrowRight');
    expect(document.activeElement).toBe(bold);
    press(bold!, 'ArrowLeft');
    expect(document.activeElement).toBe(underline);
    press(underline!, 'Home');
    expect(document.activeElement).toBe(bold);
  });

  it('opens the link dialog, validates and applies a link', () => {
    const { el, editor } = mount({ content: '<p>site</p>' });
    const { state } = editor.view;
    editor.view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, 1, 5)));
    button(el, 'link').click();
    const dialog = el.querySelector<HTMLElement>('[role=dialog]')!;
    expect(dialog.hidden).toBe(false);
    const input = dialog.querySelector<HTMLInputElement>('input[name=href]')!;
    const form = dialog.querySelector('form')!;

    input.value = 'javascript:alert(1)';
    form.requestSubmit();
    expect(dialog.querySelector<HTMLElement>('[role=alert]')!.hidden).toBe(false);
    expect(editor.getHTML()).toBe('<p>site</p>');

    input.value = 'example.com';
    dialog.querySelector<HTMLInputElement>('input[name=newTab]')!.checked = true;
    form.requestSubmit();
    expect(dialog.hidden).toBe(true);
    expect(editor.getHTML()).toBe(
      '<p><a href="https://example.com" target="_blank" rel="noopener noreferrer">site</a></p>',
    );
  });
});

describe('popover focus', () => {
  it('closes a popover when focus moves outside it', () => {
    const { el, editor } = mount({ content: '<p>site</p>' });
    const { state } = editor.view;
    editor.view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, 1, 5)));
    el.querySelector<HTMLButtonElement>('[data-item=link]')!.click();
    const dialog = el.querySelector<HTMLElement>('[role=dialog]')!;
    const input = dialog.querySelector<HTMLInputElement>('input[name=href]')!;
    const outside = el.querySelector<HTMLButtonElement>('[data-item=bold]')!;
    input.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }));
    expect(dialog.hidden).toBe(true);
  });

  it('returns focus to the editor on Escape, even when opened from the toolbar', () => {
    const { el, editor } = mount({ content: '<p>site</p>' });
    const button = el.querySelector<HTMLButtonElement>('[data-item=table]')!;
    button.focus();
    button.click();
    const popover = el.querySelector<HTMLElement>('.wysio-popover-table')!;
    (document.activeElement as HTMLElement).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    expect(popover.hidden).toBe(true);
    expect(document.activeElement).toBe(editor.view.dom);
  });
});
