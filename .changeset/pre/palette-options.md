---
'wysio': minor
---

Palettes in editor options: `textColors` and `highlightColors` replace the default text colour and highlight palettes, so they can be set in JSON options (`data-wysio-options`, the Laravel Blade component). The editor adds the CSS for custom palettes to the page through a constructed stylesheet, which works with a strict Content Security Policy (older browsers get an inline `<style>`). A `textColor()` / `highlight()` plugin passed in `plugins` still takes precedence.
