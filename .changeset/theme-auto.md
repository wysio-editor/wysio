---
'wysio': minor
---

Dark mode and palettes:

- `data-theme="auto"` (on the editor, `.wysio-prose` or an ancestor) follows the OS setting (`prefers-color-scheme`). `data-theme="dark"` still forces dark; without `data-theme` the editor stays light, as before.
- Highlights set a readable text colour for their background (`--wysio-highlight-fg`), so highlighted text no longer turns light-on-light in the dark theme. `paletteCSS('highlight', …)` includes it.
- The default text colours have lighter variants in the dark theme. Custom palette colours accept an optional `dark` value, which `paletteCSS()` and the editor's own palette CSS use for the dark theme.
