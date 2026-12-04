# @wysio/vue

## 1.0.0

The first stable release of `<WysioEditor>` for Vue 3.3+:

- `v-model` in `html`, `markdown` or `json`;
- props for the toolbar, plugins, locale, placeholder, `editable`, `id`, `minHeight`, `attributes` and any other editor option;
- `ready`, `focus`, `blur` and `error` events, and the editor through a template ref.

The editor is only recreated for real configuration changes, and typing never resets the cursor. See [`API.md`](https://github.com/wysio-editor/wysio/blob/main/API.md) for what 1.x keeps stable.

The versions below are the pre-releases that led up to 1.0.0.

## 1.0.0-rc.0

### Major Changes

- First release candidate for 1.0. The API is frozen: [`API.md`](https://github.com/wysio-editor/wysio/blob/main/API.md) lists what 1.x keeps stable (stored HTML and JSON, the JavaScript and plugin API, the web component, CSS variables and classes, and the Vue and React components). Until 1.0.0 only fixes go in.

### Patch Changes

- Updated dependencies: wysio@1.0.0-rc.0

## 0.1.0-alpha.3

### Minor Changes

- 22876f8: Form fields:

  - New `attributes` option and `editor.setAttributes()` for extra attributes on the editing area, such as `aria-invalid` and `aria-describedby` for validation errors. `@wysio/vue` and `@wysio/react` get an `attributes` prop that applies changes without recreating the editor.
  - `<wysio-editor>`: an `options` attribute (JSON) for any other option; a `<label for>` or wrapping `<label>` names the editor and focuses it; `focus()` focuses the editing area; new `ready` and `error` events.

### Patch Changes

- Updated dependencies [51886e3]
- Updated dependencies [22876f8]
- Updated dependencies [e091b7c]
  - wysio@0.2.0-alpha.7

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
