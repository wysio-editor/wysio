# wysio

## 1.0.0

The first stable release. [`API.md`](https://github.com/wysio-editor/wysio/blob/main/API.md) lists what 1.x keeps stable: stored HTML and JSON, the JavaScript and plugin API, the web component, and CSS variables and classes. Content saved with 1.0 loads and saves unchanged in every 1.x release.

What's in it:

- **Editing:** headings 1–4, bold, italic, underline, strike, inline code, links, bulleted and numbered lists, quotes, horizontal rules, line breaks, images (URL or upload adapter), basic tables, text alignment, text colour and highlight palettes (with dark-theme values), clear formatting, undo/redo, Markdown-style input rules and keyboard shortcuts.
- **Input and output:** sanitised HTML, ProseMirror JSON, and Markdown (`wysio/markdown`); clean paste from Word, Google Docs and web pages; an HTML source view.
- **Integration:** `createEditor`, plain HTML forms (`name`, textarea targets, `autoInit()`), the form-associated `<wysio-editor>` web component, and CDN builds (`wysio.iife.js`, `wysio.full.iife.js`).
- **Interface:** an accessible toolbar with overflow and sticky modes, labels, `attributes` for error states, `minHeight`, and English, Dutch and French UI.
- **Styling:** CSS variables, light/dark/auto themes, and `prose.css` for display pages.
- **Plugins:** a plugin API, built-in plugins you can leave out, and `registerPlugin` for JSON configs.

The versions below are the pre-releases that led up to 1.0.0.

## 1.0.0-rc.0

### Major Changes

- First release candidate for 1.0. The API is frozen: [`API.md`](https://github.com/wysio-editor/wysio/blob/main/API.md) lists what 1.x keeps stable (stored HTML and JSON, the JavaScript and plugin API, the web component, CSS variables and classes, and the Vue and React components). Until 1.0.0 only fixes go in.

## 0.2.0-alpha.7

### Minor Changes

- 51886e3: Preparing the 1.0 API (see API.md, which lists what 1.0 keeps stable):

  - `highlightTextColor()` is exported (the readable text colour for a highlight background).
  - `fitCount` is no longer exported: it was an internal toolbar helper.
  - `ToolbarButton.popover` is documented as internal to the built-in items.

- 22876f8: Form fields:

  - New `attributes` option and `editor.setAttributes()` for extra attributes on the editing area, such as `aria-invalid` and `aria-describedby` for validation errors. `@wysio/vue` and `@wysio/react` get an `attributes` prop that applies changes without recreating the editor.
  - `<wysio-editor>`: an `options` attribute (JSON) for any other option; a `<label for>` or wrapping `<label>` names the editor and focuses it; `focus()` focuses the editing area; new `ready` and `error` events.

### Patch Changes

- e091b7c: Security: `formatHTML()` parsed its input with `innerHTML` in the page, so event handlers in untrusted HTML (`<img onerror>`) ran. It now parses in an inert document. The editor itself only passed it its own sanitised output and was not affected. Text directly inside containers is now escaped in the output.

## 0.2.0-alpha.6

### Patch Changes

- 3ef110c: Inline code keeps its text as written: runs of spaces and tabs are no longer collapsed, so Markdown code blocks keep their indentation (also in `.wysio-prose`, which now shows code with `white-space: break-spaces`). `text-decoration: underline line-through` now gives both underline and strikethrough.

## 0.2.0-alpha.5

### Minor Changes

- 2812e18: Field options:

  - `id` sets the editing area's id. A `<label for>` pointing at it (or at a textarea target's id) names the editor (`aria-labelledby`) and focuses it when clicked. New `ariaLabelledby` option.
  - `minHeight` (pixels or a CSS length) sets the editing area's minimum height. `--wysio-min-height` and `--wysio-padding` are now read with a fallback, so they can also be set on an ancestor.
  - `@wysio/vue`: `id` and `minHeight` props.
  - README: a table of the supported `--wysio-*` variables. The `locale` doc comment lists `fr`.

### Patch Changes

- 7333451: `data-theme="light"` inside a dark or `auto` theme now also restores the light palette colours (and, for `data-theme="dark"` ancestors, the light theme variables), so a white card in a dark page keeps readable text colours. `paletteCSS()` emits the matching rules for custom colours with a `dark` value.

## 0.2.0-alpha.4

### Minor Changes

- 729cf30: French: `locale: 'fr'` (also `fr-BE`, `fr-CA` etc.) is built in, next to English and Dutch, and exported as `fr`. Terminology follows the French versions of Word and Google Docs.
- b54c323: Dark mode and palettes:

  - `data-theme="auto"` (on the editor, `.wysio-prose` or an ancestor) follows the OS setting (`prefers-color-scheme`). `data-theme="dark"` still forces dark; without `data-theme` the editor stays light, as before.
  - Highlights set a readable text colour for their background (`--wysio-highlight-fg`), so highlighted text no longer turns light-on-light in the dark theme. `paletteCSS('highlight', …)` includes it.
  - The default text colours have lighter variants in the dark theme. Custom palette colours accept an optional `dark` value, which `paletteCSS()` and the editor's own palette CSS use for the dark theme.

### Patch Changes

- fada46f: Docs: the `wysio` README lists every built-in toolbar item (alignment, colour, clear formatting and table items were missing) and the default toolbar. The `@wysio/vue` README links to the `wysio` README on npm instead of a monorepo path.

## 0.2.0-alpha.3

### Patch Changes

- 135673d: Lists keep their bullets and numbers under CSS resets such as Tailwind's preflight (`list-style: none`): `.wysio-content` and `.wysio-prose` now set `list-style-type` explicitly (disc, then circle and square for nested bullet lists; decimal for ordered lists).

## 0.2.0-alpha.2

### Minor Changes

- aaacfd7: Display styles: new `.wysio-prose` class and `wysio/prose.css` (also `dist/prose.css` on the CDN) for pages that display stored content. It has the content typography, alignment, image and default palette rules, without the editing area's padding, minimum height and `white-space: break-spaces`. `style.css` still includes everything. The content variables (`--wysio-link`, `--wysio-border`, `--wysio-code-bg`, `--wysio-quote-border`, `--wysio-muted`) also work on `.wysio-prose`; table header cells now use `--wysio-table-header-bg`, which defaults to `--wysio-toolbar-bg` in the editor.

## 0.2.0-alpha.1

### Minor Changes

- d826127: Palettes in editor options: `textColors` and `highlightColors` replace the default text colour and highlight palettes, so they can be set in JSON options (`data-wysio-options`, the Laravel Blade component). The editor adds the CSS for custom palettes to the page through a constructed stylesheet, which works with a strict Content Security Policy (older browsers get an inline `<style>`). A `textColor()` / `highlight()` plugin passed in `plugins` still takes precedence.

## 0.2.0-alpha.0

### Minor Changes

- f9a237b: Clean paste: new `paste` plugin cleans pasted HTML from Word, Google Docs, Outlook and web pages before the schema parses it (removes Office markup, comments, scripts, styles, form controls, attributes and empty paragraphs; turns style-only formatting into tags; converts Word list paragraphs into flat lists). Exported as `cleanPastedHTML`. Ctrl/Cmd+Shift+V pastes plain text.
- 862b5e8: Extra formatting: text alignment on paragraphs and headings (`wysio-align-*` classes; menu, toolbar items and Ctrl/Cmd+Shift+L/E/R/J), text colour and highlight limited to configurable palettes (`wysio-color-*` / `wysio-highlight-*` classes; palette picker; `paletteCSS()` for custom palettes) and clear formatting (Ctrl/Cmd+\). New plugin API option `schema.extendNodes`. Paste: HTML copied from a ProseMirror editor is no longer cleaned (fixes losing formatting and slice information when copying within the editor), and `wysio-*` classes survive pasting.
- d645bd2: Form integration: `name` option keeps a hidden input (or names a textarea target) in sync in the editor's `format`, and form reset restores the initial content. `autoInit()` creates editors for `[data-wysio]` elements with JSON options from `data-wysio-options` (plus defaults), `getEditor()` finds them, and `registerPlugin()` lets JSON name plugins (`wysio/markdown` registers `markdown`). `<wysio-editor>` gets `format` and `plugins` attributes and falls back to a hidden input without `ElementInternals`. An element's existing HTML is always read as HTML.
- 9ba51b7: i18n: `locale` option with built-in English and Dutch (`'nl'`, also matching `'nl-BE'` etc.) or a custom messages object, falling back to English for missing strings; `messages` still overrides single strings. `registerLocale()` and `availableLocales()` add languages, `t()` supports `{name}` placeholders, the toolbar and dialogs get a `lang` attribute, and `<wysio-editor>` takes a `locale` attribute.
- 7fe9ec2: Images: inline `image` node with sanitised `src` (http(s) and relative; base64 raster `data:` URLs only with `image({ allowDataUrls: true })`), `alt`, `title`, `width`, `height` and `align` (output as a `wysio-image-*` class; TinyMCE float styles are read on input). Image dialog for URL, alt text and alignment, which also edits or removes the selected image. `upload` adapter option for the dialog, paste and drop, with progress placeholders, abort on destroy and a new `error` event. New `removePlugins` option; a plugin in `plugins` with the same name as a built-in replaces it. The link dialog now shares a reusable popover.
- 45645ba: Markdown: new `wysio/markdown` entry with a `markdown()` plugin, `parseMarkdown()` and `serializeMarkdown()`; `editor.getMarkdown()`, `setContent(md, { format: 'markdown' })` and a `format` option (`'html' | 'json' | 'markdown'`) for initial content and textarea sync. CommonMark + GFM tables and strikethrough; input is sanitised like HTML, raw HTML stays text; lossy as documented. Plugins can add text formats via `formats`. New CDN file `wysio.full.iife.js` includes Markdown; `wysio.iife.js` does not.
- 4edecfd: Source view: optional `source` toolbar item (not in the default toolbar) that switches to a textarea with indented HTML. Edits are parsed through the schema as you type, so they are sanitised like `setContent()` and `getHTML()`, `change` and form sync stay current. New `editor.mode` (`'wysiwyg' | 'source'`) with `setMode()` and a `mode` event, `formatHTML()`, and an `availableInSourceMode` flag for toolbar items.
- 10b7bc9: Basic tables: `table` plugin built on prosemirror-tables with a 10 × 10 size picker (optional header row), a table actions menu (add/delete rows and columns, toggle header row, delete table) and matching individual toolbar items. Tab / Shift-Tab move between cells; Tab in the last cell adds a row. `colspan`/`rowspan` are kept and validated; other table attributes are dropped. Adds the gap cursor and drop cursor to the base plugin.
- 63faa68: Toolbar: items that don't fit move into a "More" menu (`toolbarMode: 'overflow'`, the default; `'wrap'` keeps wrapping), `sticky` option (with optional offset), dropdown carets and current-state icons on the alignment and colour buttons, `aria-haspopup` / `aria-expanded` on buttons that open popovers (`wysio:popover` event), and `labelKey`, `popover`, `dropdown` and `render` for custom toolbar items.

### Patch Changes

- 9304555: Accessibility pass: Escape in a popover returns focus to the editor and moving focus out of a popover closes it; pressed menu items and the dark-mode primary button meet AA contrast (new `--wysio-button-primary-fg`); table size picker targets are 24px; pressed and selected states show outlines in forced-colors mode; the gap cursor and upload bar respect `prefers-reduced-motion`.

## 0.1.0-alpha.0

### Minor Changes

- ce00a31: First version of the core editor: ProseMirror schema (paragraph, headings 1–4, bold, italic, underline, strike, inline code, link, lists, blockquote, hard break, horizontal rule), accessible toolbar, link dialog, history, placeholder, input rules, plugin API, light/dark theme and the `<wysio-editor>` web component.
