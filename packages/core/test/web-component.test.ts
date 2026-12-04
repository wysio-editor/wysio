import { defineWysioElement, type WysioEditorElement } from '../src';

defineWysioElement();

describe('<wysio-editor>', () => {
  it('renders an editor with the value attribute', () => {
    document.body.innerHTML =
      '<wysio-editor value="<p>Hi</p>" toolbar="bold italic"></wysio-editor>';
    const el = document.querySelector('wysio-editor')!;
    expect(el.editor).not.toBeNull();
    expect(el.value).toBe('<p>Hi</p>');
    expect(el.querySelectorAll('[role=toolbar] [data-item]')).toHaveLength(2);
  });

  it('accepts a value property set before connecting', () => {
    const el = document.createElement('wysio-editor') as WysioEditorElement;
    el.value = '<p><strong>set</strong></p>';
    document.body.appendChild(el);
    expect(el.editor!.getHTML()).toBe('<p><strong>set</strong></p>');
  });

  it('dispatches change events on edits', () => {
    const el = document.createElement('wysio-editor');
    document.body.appendChild(el);
    const onChange = vi.fn();
    el.addEventListener('change', onChange);
    el.editor!.view.dispatch(el.editor!.view.state.tr.insertText('typed', 1));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(el.value).toBe('<p>typed</p>');
  });

  it('respects readonly', () => {
    document.body.innerHTML = '<wysio-editor readonly></wysio-editor>';
    const el = document.querySelector('wysio-editor')!;
    expect(el.editor!.isEditable).toBe(false);
    el.removeAttribute('readonly');
    expect(el.editor!.isEditable).toBe(true);
  });

  it('keeps its value when moved', () => {
    const el = document.createElement('wysio-editor');
    el.setAttribute('value', '<p>a</p>');
    document.body.appendChild(el);
    el.editor!.view.dispatch(el.editor!.view.state.tr.insertText('b', 2));
    const other = document.createElement('div');
    document.body.appendChild(other);
    other.appendChild(el);
    expect(el.value).toBe('<p>ab</p>');
  });

  it('reads other options from the options attribute (JSON), attributes winning', () => {
    document.body.innerHTML =
      '<wysio-editor placeholder="From attribute" options=\'{"placeholder":"From JSON","minHeight":300,"toolbar":["bold"],"attributes":{"aria-invalid":"true"}}\'></wysio-editor>';
    const el = document.querySelector('wysio-editor')!;
    expect(el.editor!.options.placeholder).toBe('From attribute');
    expect(el.editor!.options.minHeight).toBe(300);
    expect(el.querySelectorAll('[role=toolbar] [data-item]')).toHaveLength(1);
    expect(el.editor!.view.dom.getAttribute('aria-invalid')).toBe('true');
  });

  it('logs invalid options JSON and still works', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    document.body.innerHTML = '<wysio-editor options="{oops"></wysio-editor>';
    expect(document.querySelector('wysio-editor')!.editor).not.toBeNull();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('is named by its <label for>, and focuses the editing area when clicked', () => {
    document.body.innerHTML =
      '<label for="body">Body</label><wysio-editor id="body"></wysio-editor>';
    const el = document.querySelector('wysio-editor')!;
    expect(el.editor!.view.dom.getAttribute('aria-label')).toBe('Body');
    el.click();
    expect(el.editor!.view.hasFocus()).toBe(true);
    (document.activeElement as HTMLElement).blur();
    el.focus();
    expect(el.editor!.view.hasFocus()).toBe(true);
  });

  it('uses the text of a wrapping label, and keeps an explicit aria-label', () => {
    document.body.innerHTML =
      '<label>Notes <wysio-editor></wysio-editor></label><label for="x">Ignored</label><wysio-editor id="x" aria-label="Explicit"></wysio-editor>';
    const [wrapped, explicit] = document.querySelectorAll('wysio-editor');
    // jsdom has no ElementInternals.labels: a wrapping label is only found in browsers.
    expect(['Notes', 'Rich text editor']).toContain(
      wrapped!.editor!.view.dom.getAttribute('aria-label'),
    );
    expect(explicit!.editor!.view.dom.getAttribute('aria-label')).toBe('Explicit');
  });

  it('dispatches ready and error events', () => {
    const el = document.createElement('wysio-editor') as WysioEditorElement;
    const onReady = vi.fn();
    const onError = vi.fn();
    el.addEventListener('ready', onReady);
    el.addEventListener('error', onError);
    document.body.appendChild(el);
    expect((onReady.mock.calls[0]![0] as CustomEvent).detail.editor).toBe(el.editor);
    const error = new Error('upload failed');
    el.editor!.reportError(error, { source: 'upload' });
    expect((onError.mock.calls[0]![0] as CustomEvent).detail).toEqual({
      error,
      info: { source: 'upload' },
    });
  });
});
