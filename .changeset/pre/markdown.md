---
'wysio': minor
---

Markdown: new `wysio/markdown` entry with a `markdown()` plugin, `parseMarkdown()` and `serializeMarkdown()`; `editor.getMarkdown()`, `setContent(md, { format: 'markdown' })` and a `format` option (`'html' | 'json' | 'markdown'`) for initial content and textarea sync. CommonMark + GFM tables and strikethrough; input is sanitised like HTML, raw HTML stays text; lossy as documented. Plugins can add text formats via `formats`. New CDN file `wysio.full.iife.js` includes Markdown; `wysio.iife.js` does not.
