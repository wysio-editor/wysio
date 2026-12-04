# wysio

Core package of [Wysio Editor](https://www.wysio-editor.com): a ProseMirror-based WYSIWYG editor. MIT licensed.

> Under active development. Not ready for production use yet.

> What 1.0 keeps stable (stored HTML and JSON, the JS API, CSS variables, the web component) is listed in [API.md](https://github.com/wysio-editor/wysio/blob/main/API.md).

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

### Forms

```ts
createEditor('#editor', { name: 'body' }); // hidden <input name="body"> kept in sync
createEditor('#editor', { name: 'body', format: 'markdown', plugins: [markdown()] }); // submit Markdown
```

`format` (`'html'` default, `'json'`, `'markdown'`) decides what is submitted; the `content` option and a textarea's value are read in that format, while an element's existing HTML is always read as HTML. With a `<textarea>` target, `name` names the textarea. Resetting the form restores the initial content.

Server-rendered pages can use `autoInit()`, which turns every `[data-wysio]` element into an editor with options from `data-wysio-options` (JSON). Pass what JSON can't hold, such as the upload adapter, as defaults:

```html
<form method="post">
  <div
    data-wysio
    data-wysio-options='{"name":"body","locale":"nl","toolbar":["bold","italic","|","link"]}'
  >
    <p>Existing content</p>
  </div>
  <textarea
    name="notes"
    data-wysio
    data-wysio-options='{"format":"markdown","plugins":["markdown"]}'
  ></textarea>
</form>
<script src="wysio.full.iife.js"></script>
<script>
  Wysio.autoInit({ upload: myUploadAdapter });
</script>
```

It skips elements that already have an editor (safe to call again after the page changes), logs and skips elements it cannot set up, and `getEditor(element)` returns an element's editor. Plugins can be named in JSON once registered with `registerPlugin(name, factory)`; importing `wysio/markdown` (or using `wysio.full.iife.js`) registers `markdown`.

#### Labels and size

```html
<label for="body">Body</label>
<div id="editor"></div>
<script type="module">
  createEditor('#editor', { id: 'body', minHeight: 300 });
</script>
```

`id` sets the editing area's id. A `<label for>` pointing at it (or at a textarea target's id) becomes the editor's accessible name (`aria-labelledby`), and clicking it focuses the editor. `ariaLabel` or `ariaLabelledby` override this; without any of them the editor is called "Rich text editor" (translated). Labels are looked up when the editor is created.

`minHeight` sets the editing area's minimum height: pixels or a CSS length (`'20rem'`, default `10rem`). It sets `--wysio-min-height`, which can also come from an ancestor (`<div style="--wysio-min-height: 400px">`). The editor grows with its content.

`attributes` adds attributes to the editing area, for example an error state: `attributes: { 'aria-invalid': 'true', 'aria-describedby': 'body-error' }`. Change them later with `editor.setAttributes({ 'aria-invalid': null })` (`null` removes one). `class` is added to the editor's own; `id`, `role`, `contenteditable` and the accessible name have their own options and are ignored there, and event handlers (`on…`) are never set.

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

It is form-associated (with a hidden input as fallback in browsers without `ElementInternals`), has a `value` property in its `format` attribute's format, and takes `name`, `format`, `locale`, `plugins`, `placeholder`, `toolbar`, `aria-label`, `readonly` and `disabled` attributes. Any other option goes in the `options` attribute as JSON (`options='{"minHeight":300,"sticky":true}'`); the attributes above win over it.

A `<label for>` pointing at the element (or a `<label>` around it) names the editor, and clicking it focuses the editing area, as does `element.focus()`. It fires `change` (bubbles), `ready` (`event.detail.editor`) and `error` (`event.detail.error`, `event.detail.info`, e.g. a failed upload). The CDN builds (`wysio.iife.js`, or `wysio.full.iife.js` with Markdown) register it automatically and expose `window.Wysio`.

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

### Tables

The `table` toolbar item opens a size picker (up to 10 × 10, optional header row) or, inside a table, a menu to add or delete rows and columns, toggle the header row (the table's first row) or delete the table. Tab / Shift-Tab move between cells; Tab in the last cell adds a row. The actions are also available as separate toolbar items: `tableAddRowBefore`, `tableAddRowAfter`, `tableAddColumnBefore`, `tableAddColumnAfter`, `tableDeleteRow`, `tableDeleteColumn`, `tableToggleHeaderRow`, `tableDelete`.

Output is plain `<table><tbody><tr><th|td>`; `colspan`/`rowspan` from pasted content are kept (integers 1–50), all styling attributes are dropped. Merging cells and resizing columns are not part of the free editor.

### Alignment, colours and clear formatting

- **Alignment** (`align` menu, or `alignLeft` / `alignCenter` / `alignRight` / `alignJustify`; Ctrl/Cmd+Shift+L/E/R/J) on paragraphs and headings, output as `class="wysio-align-center"` etc. TinyMCE's `style="text-align: …"` is read on input.
- **Text colour and highlight** (`textColor`, `highlight`) from a palette of 8 colours each, output as `<span class="wysio-color-red">` and `<mark class="wysio-highlight-yellow">`. Inline `color` / `background-color` styles that match a palette colour are read on input; other colours are dropped. Use your own palettes with the `textColors` / `highlightColors` options (also in JSON options), e.g. `textColors: [{ name: 'brand', value: '#0a7', label: 'Brand', dark: '#3dd6a3' }]` (`dark` is optional: the colour in the dark theme; the default text colours have lighter dark variants built in); the editor adds their CSS to the page itself, also under a strict Content Security Policy. Pages that display the content need the CSS from `paletteCSS('text', colors)` in their stylesheet. Highlights also set the text colour (dark or white, whichever contrasts with the highlight), so highlighted text stays readable in the dark theme.
- **Clear formatting** (`clearFormatting`, Ctrl/Cmd+\\) removes all marks except links and resets alignment.

All formatting is output as `wysio-*` classes (no inline styles), so stored HTML works with a strict Content Security Policy and a simple server-side allowlist.

### Displaying stored content

Wrap stored HTML in `.wysio-prose` and load `wysio/prose.css` (also on the CDN as `dist/prose.css`): the content typography, alignment, image and default palette rules, without the editor's chrome (padding, minimum height, toolbar). `style.css` already contains it.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/wysio@alpha/dist/prose.css" />
<div class="wysio-prose">…stored HTML…</div>
```

The content inherits your page's font and colour. Theme it with the same `--wysio-*` variables as the editor (`--wysio-link`, `--wysio-border`, `--wysio-code-bg`, `--wysio-quote-border`, `--wysio-muted`, `--wysio-table-header-bg`), set on `.wysio-prose` or an ancestor; `data-theme="dark"` on it or an ancestor switches to the dark values. Custom palettes still need `paletteCSS()`.

### Source view

Add `'source'` to the toolbar (it is not in the default set) to switch between the editor and a textarea with indented HTML:

```ts
import { createEditor, defaultToolbar } from 'wysio';
createEditor(el, { toolbar: [...defaultToolbar, '|', 'source'] });
```

Edits in the textarea are parsed through the schema as you type, so they are sanitised exactly like `setContent()`, and `getHTML()`, the `change` event and form sync stay current while the source view is open. Other toolbar items are disabled meanwhile. `editor.mode` is `'wysiwyg'` or `'source'`, with a `mode` event; `formatHTML(html)` is exported.

### Markdown

Markdown is an opt-in entry point, so apps that don't use it don't load `markdown-it`:

```ts
import { createEditor } from 'wysio';
import { markdown } from 'wysio/markdown';

const editor = createEditor(el, { plugins: [markdown()] });
editor.setContent('# Hello\n\n*world*', { format: 'markdown' });
editor.getMarkdown();

// Or read and write Markdown by default, also for a textarea:
createEditor(textarea, { plugins: [markdown()], format: 'markdown' });
```

CommonMark plus GFM tables and strikethrough. Markdown input is sanitised exactly like HTML input; raw HTML in Markdown is kept as literal text. The conversion is **lossy** in both directions:

- Output drops underline, text colour, highlight, alignment, link targets and image size/alignment. GFM tables always get a header row (the first row), cells are flattened to one line, and merged cells are padded with empty cells.
- Input has no code block node: fenced and indented code become a paragraph of inline code lines. Headings 5 and 6 become heading 4.

`parseMarkdown(md, schema)` and `serializeMarkdown(doc)` are exported too. On a CDN, use `wysio.full.iife.js` for Markdown (`Wysio.markdown()`); the default `wysio.iife.js` leaves it out (about 45 kB gzip smaller).

### Paste

Pasted HTML (Word, Google Docs, Outlook, web pages) is cleaned before the schema parses it: comments, Office markup, scripts, styles, form controls, `style`/`class`/`id` and empty paragraphs are removed, `span`/`font` are unwrapped, and bold/italic/underline/strike written as inline styles (Google Docs) become tags. Word list paragraphs become flat `<ul>`/`<ol>` lists. Headings, lists, links, tables and images (when the image plugin is enabled) are kept. The aim is clean output, not a faithful copy of the source formatting.

Paste as plain text with Ctrl/Cmd+Shift+V. Use `removePlugins: ['paste']` to skip the cleaner (the schema still sanitises), or `cleanPastedHTML(html)` to run it yourself.

### Choosing plugins

```ts
createEditor(el, {
  removePlugins: ['image', 'horizontalRule'], // leave out built-ins
  plugins: [image({ types: ['image/png'] })], // same name as a built-in = replace it
});
```

### Toolbar items

All built-in items, by plugin (`|` is a separator; `toolbar: false` hides the toolbar):

| Plugin                         | Items                                                                                                                                                                                                                         |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `heading`                      | `heading` (paragraph / heading 1–4 menu)                                                                                                                                                                                      |
| marks                          | `bold`, `italic`, `underline`, `strike`, `code`                                                                                                                                                                               |
| `textColor`, `highlight`       | `textColor`, `highlight` (palette pickers)                                                                                                                                                                                    |
| `clearFormatting`              | `clearFormatting`                                                                                                                                                                                                             |
| `alignment`                    | `align` (menu), `alignLeft`, `alignCenter`, `alignRight`, `alignJustify`                                                                                                                                                      |
| `lists`                        | `bulletList`, `orderedList`                                                                                                                                                                                                   |
| `blockquote`, `horizontalRule` | `blockquote`, `horizontalRule`                                                                                                                                                                                                |
| `table`                        | `table` (size picker, or the table menu inside a table), `tableAddRowBefore`, `tableAddRowAfter`, `tableAddColumnBefore`, `tableAddColumnAfter`, `tableDeleteRow`, `tableDeleteColumn`, `tableToggleHeaderRow`, `tableDelete` |
| `link`                         | `link`, `unlink`                                                                                                                                                                                                              |
| `image`                        | `image`                                                                                                                                                                                                                       |
| `source`                       | `source` (not in the default toolbar)                                                                                                                                                                                         |
| `history`                      | `undo`, `redo`                                                                                                                                                                                                                |

The default toolbar, exported as `defaultToolbar`: heading | bold, italic, underline, strike, code | textColor, highlight, clearFormatting | align, bulletList, orderedList, blockquote, horizontalRule, table | link, image | undo, redo.

An unknown name in a `toolbar` option logs a warning and is skipped. Items of a plugin removed with `removePlugins` disappear from the toolbar. Alt+F10 moves focus to the toolbar; Escape returns to the text.

On narrow screens, items that don't fit move into a **More** menu (`toolbarMode: 'wrap'` wraps them onto more rows instead). `sticky: true` keeps the toolbar visible while scrolling long content; a number offsets it, e.g. `sticky: 64` below a 64px fixed header.

Custom items come from plugins:

```ts
const wordCount = definePlugin({
  name: 'wordCount',
  toolbarItems: () => ({
    wordCount: {
      labelKey: 'wordCount', // translated via `messages` / the locale
      icon: '<svg …>…</svg>',
      run: (editor) => alert(editor.getText().split(/\s+/).filter(Boolean).length),
    },
  }),
});
createEditor(el, {
  plugins: [wordCount],
  toolbar: [...defaultToolbar, '|', 'wordCount'],
  messages: { wordCount: 'Word count' },
});
```

Items can also take `command`, `isActive`, `isEnabled`, `shortcut`, `popover` (for `aria-expanded`), `dropdown` (caret) and `render` (update the button, e.g. its icon, on every change).

### Plugins

Plugins can add nodes and marks, change nodes from other plugins (`schema.extendNodes`), and add toolbar items, key bindings, input rules and ProseMirror plugins.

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

### Languages

```ts
createEditor(el, { locale: 'nl' }); // built in: 'en' (default), 'nl' and 'fr'; 'nl-BE', 'fr-BE' etc. also match
createEditor(el, { locale: { bold: 'Fett', italic: 'Kursiv' } }); // your own strings
createEditor(el, { locale: 'nl', messages: { bold: 'Dikgedrukt' } }); // override single strings
```

Missing strings fall back to English. Add more languages with `registerLocale('de', messages)`; the full list of keys is in `defaultMessages` (and `nl` shows a complete translation). The web component takes a `locale` attribute. The language is set when the editor is created.

### Accessibility

- The toolbar is one tab stop (`role="toolbar"`): arrow keys, Home and End move between items, Alt+F10 jumps from the text to the toolbar and Escape goes back. Items that don't fit are in a **More** disclosure.
- Toggles use `aria-pressed`; buttons that open popovers use `aria-haspopup` / `aria-expanded`; unavailable items use `aria-disabled` and stay focusable.
- Dialogs and menus open with focus inside, support arrow keys where they have a list or grid, close on Escape (focus returns to the text) and close when focus leaves them.
- All labels are translated, and the toolbar and dialogs carry the UI language in `lang`.
- Colours meet WCAG AA contrast in light and dark mode; targets are at least 24px. In forced colours (Windows high contrast), pressed and selected states are shown with outlines; animations stop with `prefers-reduced-motion`.
- The E2E suite runs axe (WCAG 2.2 AA + best practices) on the demo with every popover open, in light, dark and Dutch.

### Theming

Override the `--wysio-*` CSS variables (check contrast when you change colours). Colours and fonts are set on `.wysio` and `.wysio-prose` themselves (per theme), so override them there (`.my-form .wysio { --wysio-accent: #0b7285; }`); the size variables are read with a fallback and can also be set on any ancestor.

| Variable                                                                                              | Default                    |                                                                   |
| ----------------------------------------------------------------------------------------------------- | -------------------------- | ----------------------------------------------------------------- |
| `--wysio-min-height`                                                                                  | `10rem`                    | Minimum height of the editing area (also the `minHeight` option). |
| `--wysio-padding`                                                                                     | `0.75rem 1rem`             | Padding of the editing area.                                      |
| `--wysio-font-family`, `--wysio-font-size`, `--wysio-line-height`                                     | system font, `1rem`, `1.6` | Editor text.                                                      |
| `--wysio-fg`, `--wysio-bg`                                                                            |                            | Text and background.                                              |
| `--wysio-border`, `--wysio-radius`                                                                    | `8px` radius               | Outer border and its radius; also table borders.                  |
| `--wysio-toolbar-bg`, `--wysio-tool-hover`, `--wysio-tool-active-bg`, `--wysio-tool-active-fg`        |                            | Toolbar.                                                          |
| `--wysio-accent`, `--wysio-focus-ring`, `--wysio-button-primary-fg`                                   |                            | Accent colour, focus outline, text on primary buttons.            |
| `--wysio-popover-bg`, `--wysio-shadow`                                                                |                            | Dialogs and menus.                                                |
| `--wysio-error`                                                                                       |                            | Validation messages in dialogs.                                   |
| `--wysio-link`, `--wysio-muted`, `--wysio-code-bg`, `--wysio-quote-border`, `--wysio-table-header-bg` |                            | Content (also on `.wysio-prose`).                                 |
| `--wysio-highlight-fg`                                                                                |                            | Text on a highlight; set by the highlight classes.                |

Dark mode, on the editor, `.wysio-prose` or any ancestor (e.g. `<html>`):

- `data-theme="dark"`: always dark.
- `data-theme="auto"`: follows the OS setting (`prefers-color-scheme`).
- No `data-theme` (or `"light"`): light. The default, because the editor has its own background and an automatic dark editor would look out of place in a light-only page.

`data-theme="light"` inside a dark or `auto` theme switches back to the light values, palette colours included: for a white card or a print preview in a dark page.

With Tailwind, use `data-theme="auto"` when its `dark:` variant follows `prefers-color-scheme` (the default), or set `data-theme="dark"` next to the `dark` class when the app switches with a class.
