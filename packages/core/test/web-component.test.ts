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
});
