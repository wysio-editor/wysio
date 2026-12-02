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

### Toolbar items

`heading`, `bold`, `italic`, `underline`, `strike`, `code`, `bulletList`, `orderedList`, `blockquote`, `horizontalRule`, `link`, `unlink`, `undo`, `redo`, and `|` as separator. `toolbar: false` hides the toolbar. Alt+F10 moves focus to the toolbar; Escape returns to the text.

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
