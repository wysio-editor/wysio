---
'wysio': minor
'@wysio/vue': minor
---

Field options:

- `id` sets the editing area's id. A `<label for>` pointing at it (or at a textarea target's id) names the editor (`aria-labelledby`) and focuses it when clicked. New `ariaLabelledby` option.
- `minHeight` (pixels or a CSS length) sets the editing area's minimum height. `--wysio-min-height` and `--wysio-padding` are now read with a fallback, so they can also be set on an ancestor.
- `@wysio/vue`: `id` and `minHeight` props.
- README: a table of the supported `--wysio-*` variables. The `locale` doc comment lists `fr`.
