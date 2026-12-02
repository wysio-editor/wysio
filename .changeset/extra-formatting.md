---
'wysio': minor
---

Extra formatting: text alignment on paragraphs and headings (`wysio-align-*` classes; menu, toolbar items and Ctrl/Cmd+Shift+L/E/R/J), text colour and highlight limited to configurable palettes (`wysio-color-*` / `wysio-highlight-*` classes; palette picker; `paletteCSS()` for custom palettes) and clear formatting (Ctrl/Cmd+\). New plugin API option `schema.extendNodes`. Paste: HTML copied from a ProseMirror editor is no longer cleaned (fixes losing formatting and slice information when copying within the editor), and `wysio-*` classes survive pasting. The demo runs on port 5180.
