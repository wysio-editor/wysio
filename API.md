# Wysio 1.0: what is stable

From 1.0.0, `wysio`, `@wysio/vue` and `@wysio/react` follow [Semantic Versioning](https://semver.org/). This document lists what the version number protects. A breaking change to anything here needs a new major version; anything not listed here can change in a minor release.

The Laravel package (`wysio/laravel`) has its own list in its repository's `API.md`.

## 1. Stored content

Content saved with 1.0 loads, displays and saves unchanged in every 1.x release. This is the most important promise, because it lives in databases.

`test/stored-content.test.ts` enforces it with one document (`test/fixtures/stored/1.0.html` and `.json`) that uses everything below. A failing run of that test means the change needs a major version; don't update the fixture to make it pass.

### HTML

`getHTML()` writes only these elements, attributes and classes:

| Element                            | Attributes and classes                                                                    |
| ---------------------------------- | ----------------------------------------------------------------------------------------- |
| `p`, `h1`–`h4`                     | `class="wysio-align-center"`, `-right`, `-justify` (left is the default and has no class) |
| `strong`, `em`, `u`, `s`, `code`   | none                                                                                      |
| `a`                                | `href`; `target="_blank"` with `rel="noopener noreferrer"`                                |
| `span`                             | `class="wysio-color-{name}"` (text colour palette)                                        |
| `mark`                             | `class="wysio-highlight-{name}"` (highlight palette)                                      |
| `ul`, `ol`, `li`                   | `ol`: `start`                                                                             |
| `blockquote`, `hr`, `br`           | none                                                                                      |
| `img`                              | `src`, `alt`, `title`, `width`, `height`, `class="wysio-image-left"`, `-center`, `-right` |
| `table`, `tbody`, `tr`, `th`, `td` | `th`/`td`: `colspan`, `rowspan`                                                           |

Structure: list items, table cells and quotes contain paragraphs (`<li><p>…</p></li>`); marks nest in this order, outermost first: link, bold, italic, underline, strike, code, text colour, highlight. An empty document is `''`.

Within 1.x, `getHTML()` may write something new only when the content uses a new feature (a new node, mark or attribute value). Content without it is written exactly as before.

### JSON

`getJSON()` is the ProseMirror document. Node and mark names and their attributes are stable:

- Nodes: `doc`, `paragraph` (`align`), `heading` (`level` 1–4, `align`), `blockquote`, `bullet_list`, `ordered_list` (`start`), `list_item`, `horizontal_rule`, `hard_break`, `image` (`src`, `alt`, `title`, `width`, `height`, `align`), `table`, `table_row`, `table_header` and `table_cell` (`colspan`, `rowspan`, `colwidth`), `text`.
- Marks: `link` (`href`, `target`), `bold`, `italic`, `underline`, `strike`, `code`, `text_color` (`color`: palette name), `highlight` (`color`: palette name).
- `align` is `null` (left), `"center"`, `"right"` or `"justify"`.

New attributes in 1.x get a default, so 1.0 JSON stays valid.

### Markdown

`getMarkdown()` is CommonMark + GFM tables and strikethrough, and is lossy (underline, colours, alignment, link targets, image size and merged cells are dropped). Its exact output (escaping, list markers) may improve in a minor release; Markdown read by 1.0 is read the same way in 1.x.

## 2. JavaScript API (`wysio`)

### Stable

- `createEditor(target, options)`, the `Editor` class and every field of `EditorOptions`.
- `Editor` members: `dom`, `view`, `schema`, `state`, `options`, `locale`, `mode`, `isEditable`, `isEmpty`, `getHTML()`, `getJSON()`, `getMarkdown()`, `getText()`, `serialize()`, `setContent()`, `setEditable()`, `setAttributes()`, `setMode()`, `focus()`, `exec()`, `t()`, `hasPlugin()`, `reportError()`, `on()`, `off()`, `destroy()`.
- Events and their arguments: `change`, `focus`, `blur`, `transaction`, `mode`, `error`, `destroy`.
- `defaultToolbar`, the toolbar item names (README, _Toolbar items_), `'|'` as separator.
- Plugins: `defaultPlugins` and every built-in plugin export (`bold`, `image()`, `textColor()`, `clearFormattingPlugin`, …), with their names (as used in `removePlugins`) and options.
- The plugin API: `definePlugin`, `WysioPlugin`, `PluginContext`, `ToolbarItem`, `ToolbarButton` (except `popover`, see below), `ToolbarButtonHandle`, `ToolbarSelect`, `ContentFormatHandler`, `registerPlugin`.
- Commands and helpers for plugins: `isMarkActive`, `findAncestor`, `getMarkRange`, `toggleList`, `toggleWrap`, and the plugin-specific commands (`setLink`, `removeLink`, `insertImage`, `uploadImages`, `insertTable`, `setAlignment`, `setColorMark`, `clearFormatting`, `toggleSourceView`, …) with their types.
- Palettes: `DEFAULT_TEXT_COLORS`, `DEFAULT_HIGHLIGHT_COLORS`, `PaletteColor`, `paletteCSS()`, `normalizeColor()`, `highlightTextColor()`.
- URLs and HTML: `sanitizeUrl`, `sanitizeImageUrl`, `cleanPastedHTML`, `formatHTML`.
- Languages: `registerLocale`, `availableLocales`, `defaultMessages`, `nl`, `fr`, `MessageKey`, `Messages`. Message keys are stable; new keys may be added in a minor release (missing keys fall back to English).
- Forms and pages: `autoInit`, `getEditor`, the `data-wysio` and `data-wysio-options` attributes.
- `wysio/markdown`: `markdown()`, `parseMarkdown`, `serializeMarkdown`.
- `version`.
- The CDN builds `wysio.iife.js` and `wysio.full.iife.js`, the global `Wysio` with the same exports, and `style.css` / `prose.css` at the same paths.

`view`, `state`, `schema`, commands and the plugin API use ProseMirror's own types. A ProseMirror major version that changes them is a Wysio major version.

### Not covered

- `ToolbarButton.popover` and the popover and menu UI behind it: internal to the built-in items for now.
- Anything not exported from `wysio` or `wysio/markdown` (deep imports into `dist/` are not supported).
- The toolbar's DOM structure and the dialogs' markup.
- Exact default message wording (the keys are stable, the English text may improve).

## 3. Web component

`<wysio-editor>` (`defineWysioElement()`; registered automatically by the CDN builds):

- Attributes: `name`, `value`, `format`, `toolbar` (space- or comma-separated, or `false`), `plugins`, `placeholder`, `locale`, `aria-label`, `readonly`, `disabled`, and `options` (JSON `EditorOptions`, below the other attributes).
- Properties and methods: `value`, `editor`, `form`, `name`, `focus()`.
- Events: `change` (bubbles), `ready` (`detail.editor`), `error` (`detail.error`, `detail.info`).
- Labels: `<label for>` or a wrapping `<label>` names the editor and focuses it.
- Form-associated (submits `value` under `name`, supports reset, disabled fieldsets and state restore), with a hidden input where `ElementInternals` is missing.

## 4. CSS

Stable:

- `wysio/style.css` (editor) and `wysio/prose.css` (display pages).
- The `--wysio-*` variables in the README's _Theming_ table, and where they are read (`--wysio-min-height` and `--wysio-padding` also from an ancestor).
- `data-theme="light" | "dark" | "auto"` on the editor, `.wysio-prose` or an ancestor.
- Classes: `.wysio` (editor root), `.wysio-content` (editing area), `.wysio-prose` (display pages), the wrappers `.wysio-vue` and `.wysio-react`, and the content classes from section 1.

Not covered: every other `.wysio-*` class (toolbar, buttons, popovers, dialogs, placeholder). Style the editor through the variables; those classes may change in a minor release.

## 5. `@wysio/vue` and `@wysio/react`

- `@wysio/vue`: `WysioEditor` with the props, events and template-ref `editor` in its README; `sameConfig`.
- `@wysio/react`: `WysioEditor` with the props, callbacks and `ref` in its README; `sameConfig`, `WysioEditorProps`, `WysioValue`.
- Both: when the editor is recreated (same rules), and that an echoed value never resets the content.
- Supported framework versions: Vue `^3.3`, React `^18 || ^19`. Dropping a supported major version is a breaking change.

## 6. Browsers and runtimes

Current and previous major versions of Chrome, Edge, Firefox and Safari (desktop and iOS). Server-side rendering is supported to the extent that importing `wysio` does not touch the DOM; creating an editor needs one.

## Deprecations

Something that is going away is marked `@deprecated` in the types and keeps working until the next major version. The CHANGELOG lists every deprecation.
