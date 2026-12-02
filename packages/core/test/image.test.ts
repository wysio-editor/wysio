import { Slice } from 'prosemirror-model';
import { undo } from 'prosemirror-history';
import { NodeSelection, TextSelection } from 'prosemirror-state';
import { uploadImages, type UploadImageHandler } from '../src';
import { mount, roundTrip } from './helpers';

const png = (name = 'cat.png', type = 'image/png') => new File(['x'], name, { type });

/** A promise whose resolution the test controls. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('image HTML', () => {
  it.each([
    '<p><img src="https://x.test/a.png" alt="A cat" title="Cat" width="100" height="50"></p>',
    '<p><img src="/uploads/a.png" alt=""></p>',
    '<p>text <img src="a.png"> text</p>',
    '<p><img src="data:image/png;base64,iVBORw0KGgo="></p>',
    '<p><a href="https://x.test"><img src="a.png" alt="linked"></a></p>',
  ])('round-trips %s', (html) => expect(roundTrip(html)).toBe(html));

  it.each([
    'javascript:alert(1)',
    'data:image/svg+xml;base64,PHN2Zz4=',
    'data:text/html;base64,PHNjcmlwdD4=',
    'mailto:a@b.test',
    'vbscript:x',
    '',
  ])('drops images with unsafe src %j', (src) => {
    expect(roundTrip(`<p>a<img src="${src}">b</p>`)).toBe('<p>ab</p>');
  });

  it('drops event handlers, styles and invalid dimensions', () => {
    expect(
      roundTrip(
        '<p><img src="a.png" onerror="alert(1)" style="x" class="y" width="100px" height="-1" srcset="b.png 2x"></p>',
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
            content: [{ type: 'image', attrs: { src: 'javascript:alert(1)' } }],
          },
        ],
      },
    });
    expect(editor.getHTML()).toBe('');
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
      submit: () => dialog.querySelector('form')!.requestSubmit(),
    };
  };

  it('inserts an image by URL with alt text', () => {
    const { el, editor } = mount({ content: '<p>text</p>' });
    editor.view.dispatch(
      editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, 5)),
    );
    const d = open(el);
    expect(d.dialog.hidden).toBe(false);
    d.src.value = 'example.com/cat.png';
    d.alt.value = 'A cat';
    d.submit();
    expect(d.dialog.hidden).toBe(true);
    expect(editor.getHTML()).toBe('<p>text<img src="https://example.com/cat.png" alt="A cat"></p>');
  });

  it('rejects unsafe URLs', () => {
    const { el, editor } = mount({ content: '<p>text</p>' });
    const d = open(el);
    d.src.value = 'javascript:alert(1)';
    d.submit();
    expect(d.dialog.querySelector<HTMLElement>('[role=alert]')!.hidden).toBe(false);
    expect(editor.getHTML()).toBe('<p>text</p>');
  });

  it('edits the selected image', () => {
    const { el, editor } = mount({ content: '<p><img src="a.png" alt="old" width="10"></p>' });
    editor.view.dispatch(
      editor.view.state.tr.setSelection(NodeSelection.create(editor.view.state.doc, 1)),
    );
    expect(el.querySelector('[data-item=image]')!.getAttribute('aria-pressed')).toBe('true');
    const d = open(el);
    expect(d.src.value).toBe('a.png');
    expect(d.alt.value).toBe('old');
    d.alt.value = 'new';
    d.submit();
    expect(editor.getHTML()).toBe('<p><img src="a.png" alt="new" width="10"></p>');
  });

  it('only offers upload when an upload handler is configured', () => {
    const without = open(mount().el);
    expect(without.dialog.querySelector<HTMLElement>('.wysio-upload-row')!.hidden).toBe(true);
    const withHandler = open(mount({ uploadImage: async () => 'a.png' }).el);
    expect(withHandler.dialog.querySelector<HTMLElement>('.wysio-upload-row')!.hidden).toBe(false);
  });
});

describe('image upload', () => {
  it('shows a placeholder, then inserts the uploaded image as one undo step', async () => {
    const pending = deferred<string>();
    const upload = vi.fn<UploadImageHandler>(() => pending.promise);
    const { editor } = mount({ content: '<p>ab</p>', uploadImage: upload });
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

    pending.resolve('https://cdn.test/cat.png');
    await done;
    expect(editor.view.dom.querySelector('.wysio-upload')).toBeNull();
    expect(editor.getHTML()).toBe('<p>a<img src="https://cdn.test/cat.png">b</p>');

    undo(editor.view.state, editor.view.dispatch);
    expect(editor.getHTML()).toBe('<p>ab</p>');
  });

  it('accepts attributes from the handler and sanitises them', async () => {
    const { editor } = mount({
      uploadImage: async () => ({
        src: '/img/a.png',
        alt: 'A',
        width: 640,
        height: 'x' as unknown as number,
      }),
    });
    await Promise.all(uploadImages(editor, [png()]));
    expect(editor.getHTML()).toBe('<p><img src="/img/a.png" alt="A" width="640"></p>');
  });

  it('removes the placeholder and emits uploadError on failure', async () => {
    const { editor } = mount({ uploadImage: () => Promise.reject(new Error('boom')) });
    const onError = vi.fn();
    editor.on('uploadError', onError);
    await Promise.all(uploadImages(editor, [png()]));
    expect(onError).toHaveBeenCalledWith(
      editor,
      expect.objectContaining({ message: 'boom' }),
      expect.any(File),
    );
    expect(editor.view.dom.querySelector('.wysio-upload')).toBeNull();
    expect(editor.getHTML()).toBe('');
  });

  it('refuses unsafe URLs returned by the handler', async () => {
    const { editor } = mount({ uploadImage: async () => 'javascript:alert(1)' });
    const onError = vi.fn();
    editor.on('uploadError', onError);
    await Promise.all(uploadImages(editor, [png()]));
    expect(onError).toHaveBeenCalled();
    expect(editor.getHTML()).toBe('');
  });

  it('rejects files with types that are not allowed', async () => {
    const upload = vi.fn<UploadImageHandler>(async () => 'a.svg');
    const { editor } = mount({ uploadImage: upload });
    const onError = vi.fn();
    editor.on('uploadError', onError);
    await Promise.all(uploadImages(editor, [png('x.svg', 'image/svg+xml')]));
    expect(upload).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalled();
  });

  it('aborts uploads when the editor is destroyed', async () => {
    const pending = deferred<string>();
    let signal: AbortSignal | undefined;
    const { editor } = mount({
      uploadImage: (_file, ctx) => {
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
    const upload = vi.fn<UploadImageHandler>(async () => 'pasted.png');
    const { editor } = mount({ uploadImage: upload });
    const paste = (html: string) => {
      const event = {
        clipboardData: { getData: (t: string) => (t === 'text/html' ? html : ''), files: [png()] },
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

describe('image dialog URL handling', () => {
  it.each([
    ['cat.png', 'cat.png'],
    ['/uploads/cat.png', '/uploads/cat.png'],
    ['example.com/cat.png', 'https://example.com/cat.png'],
    ['https://example.com/cat', 'https://example.com/cat'],
  ])('%s -> %s', (input, expected) => {
    const { el, editor } = mount();
    el.querySelector<HTMLButtonElement>('[data-item=image]')!.click();
    const dialog = el.querySelector<HTMLElement>('[role=dialog][aria-label=Image]')!;
    dialog.querySelector<HTMLInputElement>('input[name=src]')!.value = input;
    dialog.querySelector('form')!.requestSubmit();
    expect(editor.getHTML()).toBe(`<p><img src="${expected}" alt=""></p>`);
  });
});
