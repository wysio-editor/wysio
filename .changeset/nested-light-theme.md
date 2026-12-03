---
'wysio': patch
---

`data-theme="light"` inside a dark or `auto` theme now also restores the light palette colours (and, for `data-theme="dark"` ancestors, the light theme variables), so a white card in a dark page keeps readable text colours. `paletteCSS()` emits the matching rules for custom colours with a `dark` value.
