import { Slice } from 'prosemirror-model';
import { undo } from 'prosemirror-history';
import { NodeSelection, TextSelection } from 'prosemirror-state';
import { image, uploadImages, type EditorOptions, type UploadHandler } from '../src';
import { mount } from './helpers';

const png = (name = 'cat.png', type = 'image/png') => new File(['x'], name, { type });
const DATA_PNG = 'data:image/png;base64,iVBORw0KGgo=';

const html = (input: string, options: EditorOptions = {}) => {
  const { editor } = mount({ content: input, toolbar: false, ...options });
  return editor.getHTML();
};

/** A promise whose resolution the test controls. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => (resolve = res));
  return { promise, resolve };
}

describe('image HTML', () => {
  it.each([
    '<p><img src="https://x.test/a.png" alt="A cat" title="Cat" width="100" height="50"></p>',
    '<p><img src="/uploads/a.png" alt=""></p>',
    '<p>text <img src="a.png"> text</p>',
    '<p><img src="a.png" class="wysio-image-left"></p>',
    '<p><img src="a.png" class="wysio-image-center"></p>',
    '<p><img src="a.png" class="wysio-image-right"></p>',
    '<p><a href="https://x.test"><img src="a.png" alt="linked"></a></p>',
  ])('round-trips %s', (input) => expect(html(input)).toBe(input));

  it.each([
    ['style="float: left"', 'left'],
    ['style="float:right; margin: 4px"', 'right'],
    ['style="display: block; margin-left: auto; margin-right: auto;"', 'center'],
    ['align="right"', 'right'],
    ['align="middle"', 'center'],
  ])('reads TinyMCE/legacy alignment %s', (attr, align) => {
    expect(html(`<p><img src="a.png" ${attr}></p>`)).toBe(
      `<p><img src="a.png" class="wysio-image-${align}"></p>`,
    );
  });

  it.each([
    'javascript:alert(1)',
    'data:image/svg+xml;base64,PHN2Zz4=',
    'data:text/html;base64,PHNjcmlwdD4=',
    DATA_PNG,
    'mailto:a@b.test',
    'vbscript:x',
    '',
  ])('drops images with unsafe or disallowed src %j', (src) => {
    expect(html(`<p>a<img src="${src}">b</p>`)).toBe('<p>ab</p>');
  });

  it('allows raster data URLs only when enabled', () => {
    const plugins = [image({ allowDataUrls: true })];
    expect(html(`<p><img src="${DATA_PNG}"></p>`, { plugins })).toBe(
      `<p><img src="${DATA_PNG}"></p>`,
    );
    expect(html('<p><img src="data:image/svg+xml;base64,PHN2Zz4="></p>', { plugins })).toBe('');
  });

  it('drops event handlers, styles, unknown classes and invalid dimensions', () => {
    expect(
      html(
        '<p><img src="a.png" onerror="alert(1)" style="border:1px" class="y" width="100px" height="-1" srcset="b.png 2x"></p>',
      ),
    ).toBe('<p><img src="a.png"></p>');
  });

  it('sanitises image src from JSON input', () => {
    const { editor } = mount({
      content: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'image', attrs: { src: 'javascript:alert(1)', align: 'evil' } }],
          },
        ],
      },
    });
    expect(editor.getHTML()).toBe('');
  });
});

describe('plugin configuration', () => {
  it('can leave out the image plugin', () => {
    const { el, editor } = mount({
      content: '<p>a<img src="a.png">b</p>',
      removePlugins: ['image'],
    });
    expect(editor.schema.nodes.image).toBeUndefined();
    expect(editor.hasPlugin('image')).toBe(false);
    expect(editor.getHTML()).toBe('<p>ab</p>');
    // The default toolbar silently skips items of removed plugins.
    expect(el.querySelector('[data-item=image]')).toBeNull();
  });

  it('replaces a built-in with a same-name plugin', () => {
    const { editor } = mount({ plugins: [image({ allowDataUrls: true })] });
    expect(editor.hasPlugin('image')).toBe(true);
    expect(() => mount({ removePlugins: ['base'] })).toThrow(/cannot be removed/);
  });
});

describe('image dialog', () => {
  const open = (el: HTMLElement) => {
    el.querySelector<HTMLButtonElement>('[data-item=image]')!.click();
    const dialog = el.querySelector<HTMLElement>('[role=dialog][aria-label=Image]')!;
    return {
      dialog,
      src: dialog.querySelector<HTMLInputElement>('input[name=src]')!,
      alt: dialog.querySelector<HTMLInputElement>('input[name=alt]')!,
      align: dialog.querySelector<HTMLSelectElement>('select[name=align]')!,
      remove: dialog.querySelector<HTMLButtonElement>('[data-action=remove]')!,
      submit: () => dialog.querySelector('form')!.requestSubmit(),
    };
  };
  const selectImage = (editor: ReturnType<typeof mount>['editor'], pos = 1) =>
    editor.view.dispatch(
      editor.view.state.tr.setSelection(NodeSelection.create(editor.view.state.doc, pos)),
    );

  it('inserts an image by URL with alt text and alignment', () => {
    const { el, editor } = mount({ content: '<p>text</p>' });
    editor.view.dispatch(
      editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, 5)),
    );
    const d = open(el);
    expect(d.dialog.hidden).toBe(false);
    expect(d.remove.hidden).toBe(true);
    d.src.value = 'example.com/cat.png';
    d.alt.value = 'A cat';
    d.align.value = 'right';
    d.submit();
    expect(d.dialog.hidden).toBe(true);
    expect(editor.getHTML()).toBe(
      '<p>text<img src="https://example.com/cat.png" alt="A cat" class="wysio-image-right"></p>',
    );
  });

  it('rejects unsafe URLs', () => {
    const { el, editor } = mount({ content: '<p>text</p>' });
    const d = open(el);
    d.src.value = 'javascript:alert(1)';
    d.submit();
    expect(d.dialog.querySelector<HTMLElement>('[role=alert]')!.hidden).toBe(false);
    expect(editor.getHTML()).toBe('<p>text</p>');
  });

  it('edits the selected image and keeps other attributes', () => {
    const { el, editor } = mount({
      content: '<p><img src="a.png" alt="old" width="10" class="wysio-image-left"></p>',
    });
    selectImage(editor);
    expect(el.querySelector('[data-item=image]')!.getAttribute('aria-pressed')).toBe('true');
    const d = open(el);
    expect(d.src.value).toBe('a.png');
    expect(d.alt.value).toBe('old');
    expect(d.align.value).toBe('left');
    d.alt.value = 'new';
    d.align.value = '';
    d.submit();
    expect(editor.getHTML()).toBe('<p><img src="a.png" alt="new" width="10"></p>');
  });

  it('removes the selected image', () => {
    const { el, editor } = mount({ content: '<p>a<img src="a.png">b</p>' });
    selectImage(editor, 2);
    const d = open(el);
    expect(d.remove.hidden).toBe(false);
    d.remove.click();
    expect(editor.getHTML()).toBe('<p>ab</p>');
  });

  it('only offers upload when an upload adapter is configured', () => {
    const without = open(mount().el);
    expect(without.dialog.querySelector<HTMLElement>('.wysio-upload-row')!.hidden).toBe(true);
    const withAdapter = open(mount({ upload: async () => ({ url: 'a.png' }) }).el);
    expect(withAdapter.dialog.querySelector<HTMLElement>('.wysio-upload-row')!.hidden).toBe(false);
  });

  it.each([
    ['cat.png', 'cat.png'],
    ['/uploads/cat.png', '/uploads/cat.png'],
    ['example.com/cat.png', 'https://example.com/cat.png'],
    ['https://example.com/cat', 'https://example.com/cat'],
  ])('URL %s -> %s', (input, expected) => {
    const { el, editor } = mount();
    const d = open(el);
    d.src.value = input;
    d.submit();
    expect(editor.getHTML()).toBe(`<p><img src="${expected}" alt=""></p>`);
  });
});

describe('image upload', () => {
  it('shows a placeholder, then inserts the uploaded image as one undo step', async () => {
    const pending = deferred<{ url: string; alt?: string }>();
    const upload = vi.fn<UploadHandler>(() => pending.promise);
    const { editor } = mount({ content: '<p>ab</p>', upload });
    editor.view.dispatch(
      editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, 2)),
    );

    const [done] = uploadImages(editor, [png()]);
    expect(upload).toHaveBeenCalledWith(
      expect.any(File),
      expect.objectContaining({ editor, signal: expect.any(AbortSignal) }),
    );
    expect(editor.view.dom.querySelector('.wysio-upload')).not.toBeNull();
    expect(editor.getHTML()).toBe('<p>ab</p>');

    pending.resolve({ url: 'https://cdn.test/cat.png', alt: 'Cat' });
    await done;
    expect(editor.view.dom.querySelector('.wysio-upload')).toBeNull();
    expect(editor.getHTML()).toBe('<p>a<img src="https://cdn.test/cat.png" alt="Cat">b</p>');

    undo(editor.view.state, editor.view.dispatch);
    expect(editor.getHTML()).toBe('<p>ab</p>');
  });

  it('accepts a plain URL string and sanitises extra attributes', async () => {
    const { editor } = mount({ upload: async () => '/img/a.png' });
    await Promise.all(uploadImages(editor, [png()]));
    expect(editor.getHTML()).toBe('<p><img src="/img/a.png"></p>');

    const second = mount({
      upload: async () => ({ url: '/b.png', width: 640, height: 'x' as unknown as number }),
    }).editor;
    await Promise.all(uploadImages(second, [png()]));
    expect(second.getHTML()).toBe('<p><img src="/b.png" width="640"></p>');
  });

  it('removes the placeholder and emits error on failure', async () => {
    const { editor } = mount({ upload: () => Promise.reject(new Error('boom')) });
    const onError = vi.fn();
    editor.on('error', onError);
    await Promise.all(uploadImages(editor, [png()]));
    expect(onError).toHaveBeenCalledWith(editor, expect.objectContaining({ message: 'boom' }), {
      source: 'upload',
      file: expect.any(File),
    });
    expect(editor.view.dom.querySelector('.wysio-upload')).toBeNull();
    expect(editor.getHTML()).toBe('');
  });

  it('logs to the console when nobody listens for errors', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { editor } = mount({ upload: () => Promise.reject(new Error('boom')) });
    await Promise.all(uploadImages(editor, [png()]));
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  it('refuses data URLs from the adapter unless enabled', async () => {
    const onError = vi.fn();
    const blocked = mount({ upload: async () => DATA_PNG }).editor;
    blocked.on('error', onError);
    await Promise.all(uploadImages(blocked, [png()]));
    expect(onError).toHaveBeenCalled();
    expect(blocked.getHTML()).toBe('');

    const allowed = mount({
      upload: async () => DATA_PNG,
      plugins: [image({ allowDataUrls: true })],
    }).editor;
    await Promise.all(uploadImages(allowed, [png()]));
    expect(allowed.getHTML()).toBe(`<p><img src="${DATA_PNG}"></p>`);
  });

  it('rejects files with types that are not allowed', async () => {
    const upload = vi.fn<UploadHandler>(async () => 'a.svg');
    const { editor } = mount({ upload });
    const onError = vi.fn();
    editor.on('error', onError);
    await Promise.all(uploadImages(editor, [png('x.svg', 'image/svg+xml')]));
    expect(upload).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalled();
  });

  it('aborts uploads when the editor is destroyed', async () => {
    const pending = deferred<string>();
    let signal: AbortSignal | undefined;
    const { editor } = mount({
      upload: (_file, ctx) => {
        signal = ctx.signal;
        return pending.promise;
      },
    });
    const [done] = uploadImages(editor, [png()]);
    editor.destroy();
    expect(signal?.aborted).toBe(true);
    pending.resolve('a.png');
    await expect(done).resolves.toBeUndefined();
  });

  it('uploads pasted image files but leaves HTML pastes alone', async () => {
    const upload = vi.fn<UploadHandler>(async () => 'pasted.png');
    const { editor } = mount({ upload });
    const paste = (htmlData: string) => {
      const event = {
        clipboardData: {
          getData: (t: string) => (t === 'text/html' ? htmlData : ''),
          files: [png()],
        },
        preventDefault: vi.fn(),
      } as unknown as ClipboardEvent;
      return editor.view.someProp('handlePaste', (f) => f(editor.view, event, Slice.empty));
    };
    expect(paste('<p>from word</p>')).toBeFalsy();
    expect(upload).not.toHaveBeenCalled();
    expect(paste('')).toBe(true);
    expect(upload).toHaveBeenCalledTimes(1);
  });
});
