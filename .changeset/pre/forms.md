---
'wysio': minor
---

Form integration: `name` option keeps a hidden input (or names a textarea target) in sync in the editor's `format`, and form reset restores the initial content. `autoInit()` creates editors for `[data-wysio]` elements with JSON options from `data-wysio-options` (plus defaults), `getEditor()` finds them, and `registerPlugin()` lets JSON name plugins (`wysio/markdown` registers `markdown`). `<wysio-editor>` gets `format` and `plugins` attributes and falls back to a hidden input without `ElementInternals`. An element's existing HTML is always read as HTML. Fixes `<wysio-editor>` not being registered by `wysio.full.iife.js` and `destroy()` writing HTML to a textarea in another format.
