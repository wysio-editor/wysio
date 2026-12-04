import {
  autoInit,
  createEditor,
  defineWysioElement,
  getEditor,
  registerPlugin,
  definePlugin,
} from '../src';
import '../src/markdown';
import { mount } from './helpers';

const formWith = (html: string) => {
  document.body.innerHTML = `<form>${html}</form>`;
  return document.querySelector('form')!;
};
const submitted = (form: HTMLFormElement) => Object.fromEntries(new FormData(form).entries());
const type = (editor: ReturnType<typeof createEditor>, text: string, pos = 1) =>
  editor.view.dispatch(editor.view.state.tr.insertText(text, pos));

describe('name option', () => {
  it('keeps a hidden input in sync for plain HTML forms', () => {
    const form = formWith('<div id="ed"></div>');
    const editor = createEditor('#ed', { name: 'body', content: '<p>Hello</p>' });
    const input = form.querySelector<HTMLInputElement>('input[type=hidden][name=body]')!;
    expect(input.parentElement).toBe(editor.dom);
    expect(submitted(form)).toEqual({ body: '<p>Hello</p>' });
    type(editor, 'Oh, ');
    expect(submitted(form)).toEqual({ body: '<p>Oh, Hello</p>' });
    editor.setContent('<h2>New</h2>');
    expect(submitted(form)).toEqual({ body: '<h2>New</h2>' });
  });

  it('submits an empty string for an empty editor', () => {
    const form = formWith('<div id="ed"></div>');
    createEditor('#ed', { name: 'body' });
    expect(submitted(form)).toEqual({ body: '' });
  });

  it.each([
    [
      'json',
      '{"type":"doc","content":[{"type":"paragraph","attrs":{"align":null},"content":[{"type":"text","text":"Hi"}]}]}',
    ],
    ['markdown', '**Hi**'],
  ])('submits the %s format', (format, expected) => {
    const form = formWith('<div id="ed"></div>');
    createEditor('#ed', {
      name: 'body',
      format,
      plugins: ['markdown'],
      // String content is read in the editor's format.
      content: expected,
    });
    expect(submitted(form)).toEqual({ body: expected });
  });

  it('names a textarea target instead of adding an input', () => {
    const form = formWith('<textarea id="ta"><p>a</p></textarea>');
    createEditor('#ta', { name: 'content' });
    expect(form.querySelectorAll('input[type=hidden]')).toHaveLength(0);
    expect(submitted(form)).toEqual({ content: '<p>a</p>' });
  });

  it('writes the format back to a textarea on destroy', () => {
    formWith('<textarea id="ta"># Title</textarea>');
    const textarea = document.querySelector<HTMLTextAreaElement>('#ta')!;
    const editor = createEditor(textarea, { format: 'markdown', plugins: ['markdown'] });
    type(editor, '!', 6);
    editor.destroy();
    expect(textarea.value).toBe('# Title!');
  });

  it('restores the initial content when the form is reset', async () => {
    const form = formWith('<div id="ed"></div>');
    const editor = createEditor('#ed', { name: 'body', content: '<p>start</p>' });
    const onChange = vi.fn();
    editor.on('change', onChange);
    type(editor, 'changed ');
    form.reset();
    await Promise.resolve();
    expect(editor.getHTML()).toBe('<p>start</p>');
    expect(submitted(form)).toEqual({ body: '<p>start</p>' });
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('removes the input on destroy', () => {
    const form = formWith('<div id="ed"></div>');
    createEditor('#ed', { name: 'body', content: '<p>x</p>' }).destroy();
    expect(form.querySelector('input')).toBeNull();
  });
});

describe('initial content', () => {
  it("reads an element's HTML as HTML, even with another format", () => {
    const form = formWith('<div id="ed"><p>Some <strong>HTML</strong></p></div>');
    createEditor('#ed', { name: 'body', format: 'markdown', plugins: ['markdown'] });
    expect(submitted(form)).toEqual({ body: 'Some **HTML**' });
  });
});

describe('plugins by name', () => {
  it('resolves registered plugins and warns about unknown ones', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    registerPlugin('shout', () =>
      definePlugin({
        name: 'shout',
        toolbarItems: () => ({ shout: { label: 'Shout', icon: '!' } }),
      }),
    );
    const { editor, el } = mount({ plugins: ['shout', 'nope'], toolbar: ['shout'] });
    expect(editor.hasPlugin('shout')).toBe(true);
    expect(el.querySelector('[data-item=shout]')).not.toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"nope"'));
    warn.mockRestore();
  });

  it('has markdown registered once wysio/markdown is imported', () => {
    const { editor } = mount({ plugins: ['markdown'], content: '<p><em>x</em></p>' });
    expect(editor.getMarkdown()).toBe('*x*');
  });
});

describe('autoInit', () => {
  it('creates editors from data-wysio elements with JSON options', () => {
    const form = formWith(`
      <div data-wysio data-wysio-options='{"name":"intro","locale":"nl","toolbar":["bold","italic"]}'><p>Hallo</p></div>
      <textarea name="body" data-wysio data-wysio-options='{"format":"markdown","plugins":["markdown"]}'># Title</textarea>
      <div class="not-me"></div>`);
    const editors = autoInit();
    expect(editors).toHaveLength(2);
    const [intro, body] = editors;
    expect(intro!.locale).toBe('nl');
    expect(intro!.dom.querySelectorAll('[role=toolbar] [data-item]')).toHaveLength(2);
    expect(body!.getHTML()).toBe('<h1>Title</h1>');
    expect(submitted(form)).toEqual({ intro: '<p>Hallo</p>', body: '# Title' });
    expect(getEditor(form.querySelector('[data-wysio]')!)).toBe(intro);
    expect(getEditor(form.querySelector('.not-me')!)).toBeNull();
  });

  it('reads palettes from JSON options', () => {
    document.body.innerHTML = `<div data-wysio data-wysio-options='${JSON.stringify({
      content: '<p><span class="wysio-color-brand">a</span><mark>b</mark></p>',
      textColors: [{ name: 'brand', value: '#0a7' }],
      highlightColors: [{ name: 'soft', value: '#fafafa' }],
    })}'></div>`;
    const [editor] = autoInit();
    expect(editor!.getHTML()).toBe(
      '<p><span class="wysio-color-brand">a</span><mark class="wysio-highlight-soft">b</mark></p>',
    );
  });

  it('is safe to call again, and picks up new elements', () => {
    document.body.innerHTML = '<div data-wysio></div>';
    expect(autoInit()).toHaveLength(1);
    expect(autoInit()).toHaveLength(0);
    document.body.insertAdjacentHTML('beforeend', '<div data-wysio></div>');
    expect(autoInit()).toHaveLength(1);
  });

  it('merges defaults (for what JSON cannot hold) under the element options', () => {
    document.body.innerHTML =
      '<div data-wysio data-wysio-options=\'{"placeholder":"From JSON","messages":{"bold":"B!"}}\'></div>';
    const upload = vi.fn();
    const [editor] = autoInit((el) => ({
      upload,
      placeholder: 'Default',
      ariaLabel: `Editor for ${el.tagName}`,
      messages: { italic: 'I!' },
    }));
    expect(editor!.options.upload).toBe(upload);
    expect(editor!.options.placeholder).toBe('From JSON');
    expect(editor!.view.dom.getAttribute('aria-label')).toBe('Editor for DIV');
    expect(editor!.t('bold')).toBe('B!');
    expect(editor!.t('italic')).toBe('I!');
  });

  it('keeps going when one element fails', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    document.body.innerHTML =
      '<div data-wysio data-wysio-options=\'{"format":"nope"}\'><p>x</p></div><textarea data-wysio data-wysio-options=\'{"format":"nope"}\'>x</textarea><div data-wysio></div>';
    const editors = autoInit();
    expect(editors).toHaveLength(2);
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  it('skips elements with invalid JSON', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    document.body.innerHTML =
      '<div data-wysio data-wysio-options="{oops"></div><div data-wysio></div>';
    expect(autoInit()).toHaveLength(1);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('forgets destroyed editors', () => {
    document.body.innerHTML = '<div data-wysio></div>';
    const [editor] = autoInit();
    const el = document.querySelector('[data-wysio]')!;
    editor!.destroy();
    expect(getEditor(el)).toBeNull();
    expect(autoInit()).toHaveLength(1);
  });

  it('limits itself to a root', () => {
    document.body.innerHTML =
      '<section id="a"><div data-wysio></div></section><div data-wysio></div>';
    expect(autoInit({}, document.querySelector('#a')!)).toHaveLength(1);
  });
});

describe('<wysio-editor> in forms', () => {
  beforeAll(() => defineWysioElement());

  it('falls back to a hidden input without ElementInternals.setFormValue', () => {
    // jsdom lacks setFormValue, like older browsers.
    const form = formWith('<wysio-editor name="body" value="<p>x</p>"></wysio-editor>');
    expect(form.querySelector('wysio-editor input[type=hidden][name=body]')).not.toBeNull();
    expect(submitted(form)).toEqual({ body: '<p>x</p>' });
  });

  it('supports format and plugins attributes', () => {
    const form = formWith(
      '<wysio-editor name="body" format="markdown" plugins="markdown" value="**bold**"></wysio-editor>',
    );
    const el = form.querySelector('wysio-editor')!;
    expect(el.editor!.getHTML()).toBe('<p><strong>bold</strong></p>');
    expect(el.value).toBe('**bold**');
    expect(submitted(form)).toEqual({ body: '**bold**' });
  });
});

describe('labels and size', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('is named and focused by a <label for> pointing at the id option', () => {
    document.body.innerHTML = '<label for="body">Body</label><div id="ed"></div>';
    const editor = createEditor('#ed', { id: 'body' });
    const label = document.querySelector('label')!;
    expect(editor.view.dom.id).toBe('body');
    expect(label.id).toBe('body-label');
    expect(editor.view.dom.getAttribute('aria-labelledby')).toBe('body-label');
    expect(editor.view.dom.hasAttribute('aria-label')).toBe(false);

    label.click();
    expect(editor.view.hasFocus()).toBe(true);

    editor.destroy();
    editor.view.dom.blur();
    const focus = vi.spyOn(editor.view, 'focus');
    label.click();
    expect(focus).not.toHaveBeenCalled();
  });

  it("links labels of a textarea target, keeping a label's own id", () => {
    document.body.innerHTML =
      '<label id="mine" for="ta">Text</label><label for="ta">Help</label><textarea id="ta"></textarea>';
    const editor = createEditor('#ta');
    expect(editor.view.dom.getAttribute('aria-labelledby')).toBe('mine ta-label-2');
  });

  it('prefers ariaLabel and ariaLabelledby over labels', () => {
    document.body.innerHTML = '<label for="a">A</label><div id="ed1"></div><div id="ed2"></div>';
    const named = createEditor('#ed1', { id: 'a', ariaLabel: 'Named' });
    expect(named.view.dom.getAttribute('aria-label')).toBe('Named');
    expect(named.view.dom.hasAttribute('aria-labelledby')).toBe(false);
    const linked = createEditor('#ed2', { ariaLabelledby: 'heading' });
    expect(linked.view.dom.getAttribute('aria-labelledby')).toBe('heading');
    expect(linked.view.dom.hasAttribute('aria-label')).toBe(false);
  });

  it('keeps the generic name without labels', () => {
    document.body.innerHTML = '<div id="ed"></div>';
    const editor = createEditor('#ed');
    expect(editor.view.dom.id).toMatch(/^wysio-\d+$/);
    expect(editor.view.dom.getAttribute('aria-label')).toBe('Rich text editor');
  });

  it('sets --wysio-min-height from minHeight, and removes it on destroy', () => {
    document.body.innerHTML = '<div id="a"></div><div id="b"></div>';
    const px = createEditor('#a', { minHeight: 300 });
    const css = createEditor('#b', { minHeight: '20rem' });
    expect(px.dom.style.getPropertyValue('--wysio-min-height')).toBe('300px');
    expect(css.dom.style.getPropertyValue('--wysio-min-height')).toBe('20rem');
    px.destroy();
    expect(px.dom.style.getPropertyValue('--wysio-min-height')).toBe('');
  });
});

describe('attributes', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('adds extra attributes to the editing area, keeping its own', () => {
    document.body.innerHTML = '<div id="ed"></div>';
    const editor = createEditor('#ed', {
      id: 'body',
      attributes: {
        'aria-invalid': 'true',
        'aria-describedby': 'body-error',
        spellcheck: 'false',
        class: 'my-field',
        id: 'ignored',
        role: 'ignored',
        contenteditable: 'false',
        'aria-label': 'ignored',
        onfocus: 'alert(1)',
        OnClick: 'alert(1)',
      },
    });
    const dom = editor.view.dom;
    expect(dom.getAttribute('aria-invalid')).toBe('true');
    expect(dom.getAttribute('aria-describedby')).toBe('body-error');
    expect(dom.getAttribute('spellcheck')).toBe('false');
    expect(dom.className).toContain('wysio-content');
    expect(dom.className).toContain('my-field');
    expect(dom.id).toBe('body');
    expect(dom.getAttribute('role')).toBe('textbox');
    expect(dom.getAttribute('contenteditable')).toBe('true');
    expect(dom.getAttribute('aria-label')).toBe('Rich text editor');
    expect(dom.hasAttribute('onfocus')).toBe(false);
    expect(dom.hasAttribute('onclick')).toBe(false);
  });

  it('changes and removes them with setAttributes()', () => {
    document.body.innerHTML = '<div id="ed"></div>';
    const editor = createEditor('#ed', { attributes: { spellcheck: 'false' } });
    const dom = editor.view.dom;
    editor.setAttributes({ 'aria-invalid': 'true', 'aria-describedby': 'err' });
    expect(dom.getAttribute('aria-invalid')).toBe('true');
    expect(dom.getAttribute('spellcheck')).toBe('false');

    editor.setAttributes({ 'aria-invalid': null, 'aria-describedby': null, role: 'button' });
    expect(dom.hasAttribute('aria-invalid')).toBe(false);
    expect(dom.hasAttribute('aria-describedby')).toBe(false);
    expect(dom.getAttribute('role')).toBe('textbox');
    // Still there after the content changes (attributes are re-applied on every update).
    type(editor, 'x');
    expect(dom.getAttribute('spellcheck')).toBe('false');
    expect(dom.hasAttribute('aria-invalid')).toBe(false);
  });
});
