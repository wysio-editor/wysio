---
'wysio': minor
---

Source view: optional `source` toolbar item (not in the default toolbar) that switches to a textarea with indented HTML. Edits are parsed through the schema as you type, so they are sanitised like `setContent()` and `getHTML()`, `change` and form sync stay current. New `editor.mode` (`'wysiwyg' | 'source'`) with `setMode()` and a `mode` event, `formatHTML()`, and an `availableInSourceMode` flag for toolbar items.
