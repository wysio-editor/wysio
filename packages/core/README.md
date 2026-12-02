# wysio

Core package of [Wysio Editor](https://www.wysio-editor.com): a ProseMirror-based WYSIWYG editor. MIT licensed.

> Under active development. Not ready for production use yet.

## Usage

```ts
import { createEditor } from 'wysio';
import 'wysio/style.css';

const editor = createEditor('#editor', {
  content: '<p>Hello</p>', // HTML string or ProseMirror JSON
  toolbar: [
    'bold',
    'italic',
    'underline',
    '|',
    'heading',
    'bulletList',
    'orderedList',
    '|',
    'link',
    '|',
    'undo',
    'redo',
  ],
  placeholder: 'Start writing…',
  onChange: (editor) => console.log(editor.getHTML()),
});

editor.getHTML(); // sanitised HTML ('' when empty)
editor.getJSON();
editor.setContent('<p>New</p>');
editor.on('focus', () => {});
editor.destroy();
```

Passing a `<textarea>` keeps its value in sync, so plain form posts work.

### Web component

```ts
import { defineWysioElement } from 'wysio';
defineWysioElement(); // registers <wysio-editor>
```

```html
<form>
  <wysio-editor name="body" value="<p>Hello</p>" toolbar="bold italic | link"></wysio-editor>
</form>
```

It is form-associated, has a `value` property and fires `change`. The CDN build (`wysio.iife.js`) registers it automatically and exposes `window.Wysio`.

### Images

```ts
createEditor(el, {
  // Optional upload adapter: used by the image dialog, paste and drop.
  upload: async (file, { signal, onProgress }) => {
    const body = new FormData();
    body.append('file', file);
    const res = await fetch('/uploads', { method: 'POST', body, signal });
    return { url: (await res.json()).url }; // or just the URL string
  },
});
editor.on('error', (editor, error, { source, file }) => {}); // failed uploads
```

Image `src` must be http(s) or relative. Base64 `data:` URLs are only accepted with `plugins: [image({ allowDataUrls: true })]`. Alignment is output as a class (`wysio-image-left|center|right`), and TinyMCE-style float/margin styles are read on input.

### Choosing plugins

```ts
createEditor(el, {
  removePlugins: ['image', 'horizontalRule'], // leave out built-ins
  plugins: [image({ types: ['image/png'] })], // same name as a built-in = replace it
});
```

### Toolbar items

`heading`, `bold`, `italic`, `underline`, `strike`, `code`, `bulletList`, `orderedList`, `blockquote`, `horizontalRule`, `link`, `unlink`, `image`, `undo`, `redo`, and `|` as separator. `toolbar: false` hides the toolbar. Alt+F10 moves focus to the toolbar; Escape returns to the text.

### Plugins

```ts
import { toggleMark } from 'prosemirror-commands';
import { definePlugin } from 'wysio';

const highlight = definePlugin({
  name: 'highlight',
  schema: { marks: { highlight: { parseDOM: [{ tag: 'mark' }], toDOM: () => ['mark', 0] } } },
  keymap: ({ schema }) => ({ 'Mod-Shift-h': toggleMark(schema.marks.highlight!) }),
  toolbarItems: ({ schema }) => ({
    highlight: {
      label: 'Highlight',
      icon: '<b>H</b>',
      command: toggleMark(schema.marks.highlight!),
    },
  }),
});

createEditor(el, { plugins: [highlight], toolbar: ['bold', 'highlight'] });
```

### Theming

Override any `--wysio-*` CSS variable. Dark mode: `data-theme="dark"` on the editor or any ancestor.
