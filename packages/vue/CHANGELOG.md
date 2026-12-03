# @wysio/vue

## 0.1.0-alpha.2

### Minor Changes

- 2812e18: Field options:

  - `id` sets the editing area's id. A `<label for>` pointing at it (or at a textarea target's id) names the editor (`aria-labelledby`) and focuses it when clicked. New `ariaLabelledby` option.
  - `minHeight` (pixels or a CSS length) sets the editing area's minimum height. `--wysio-min-height` and `--wysio-padding` are now read with a fallback, so they can also be set on an ancestor.
  - `@wysio/vue`: `id` and `minHeight` props.
  - README: a table of the supported `--wysio-*` variables. The `locale` doc comment lists `fr`.

### Patch Changes

- Updated dependencies [2812e18]
- Updated dependencies [7333451]
  - wysio@0.2.0-alpha.5

## 0.1.0-alpha.1

### Patch Changes

- fada46f: Docs: the `wysio` README lists every built-in toolbar item (alignment, colour, clear formatting and table items were missing) and the default toolbar. The `@wysio/vue` README links to the `wysio` README on npm instead of a monorepo path.
- Updated dependencies [729cf30]
- Updated dependencies [fada46f]
- Updated dependencies [b54c323]
  - wysio@0.2.0-alpha.4

## 0.1.0-alpha.0

### Minor Changes

- e69bac6: First version of the Vue 3 component: `<WysioEditor v-model>` with `format` (html, markdown, json), `toolbar`, `plugins`, `locale`, `placeholder`, `editable` and `options` props; `update:modelValue`, `focus`, `blur`, `ready` and `error` events; the editor exposed through a template ref. v-model never resets the cursor while typing, and configuration changes recreate the editor with its content.

### Patch Changes

- Updated dependencies [9304555]
- Updated dependencies [f9a237b]
- Updated dependencies [862b5e8]
- Updated dependencies [d645bd2]
- Updated dependencies [9ba51b7]
- Updated dependencies [7fe9ec2]
- Updated dependencies [45645ba]
- Updated dependencies [4edecfd]
- Updated dependencies [10b7bc9]
- Updated dependencies [63faa68]
  - wysio@0.2.0-alpha.0
