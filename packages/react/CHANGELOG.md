# @wysio/react

## 1.0.0

The first stable release of `<WysioEditor>` for React 18 and 19:

- controlled (`value` + `onChange`) or uncontrolled (`defaultValue`);
- props for the format, toolbar, plugins, locale, placeholder, `editable`, `id`, `minHeight`, `attributes`, `className` and any other editor option;
- `onReady`, `onFocus`, `onBlur` and `onError`, and the editor through `ref`.

It works in StrictMode. Values the editor reported coming back late never reset the cursor. See [`API.md`](https://github.com/wysio-editor/wysio/blob/main/API.md) for what 1.x keeps stable.

The versions below are the pre-releases that led up to 1.0.0.

## 1.0.0-rc.0

### Major Changes

- First release candidate for 1.0. The API is frozen: [`API.md`](https://github.com/wysio-editor/wysio/blob/main/API.md) lists what 1.x keeps stable (stored HTML and JSON, the JavaScript and plugin API, the web component, CSS variables and classes, and the Vue and React components). Until 1.0.0 only fixes go in.

### Patch Changes

- Updated dependencies: wysio@1.0.0-rc.0

## 0.1.0-alpha.1

### Minor Changes

- 22876f8: Form fields:

  - New `attributes` option and `editor.setAttributes()` for extra attributes on the editing area, such as `aria-invalid` and `aria-describedby` for validation errors. `@wysio/vue` and `@wysio/react` get an `attributes` prop that applies changes without recreating the editor.
  - `<wysio-editor>`: an `options` attribute (JSON) for any other option; a `<label for>` or wrapping `<label>` names the editor and focuses it; `focus()` focuses the editing area; new `ready` and `error` events.

### Patch Changes

- Updated dependencies [51886e3]
- Updated dependencies [22876f8]
- Updated dependencies [e091b7c]
  - wysio@0.2.0-alpha.7

## 0.1.0-alpha.0

### Minor Changes

- a8fa535: New package: `<WysioEditor>` for React 18 and 19. Controlled (`value` + `onChange`) or uncontrolled (`defaultValue`), with `format`, `toolbar`, `plugins`, `locale`, `placeholder`, `editable`, `id`, `minHeight`, `options` and `className` props, `onReady` / `onFocus` / `onBlur` / `onError`, and the editor instance through `ref`. StrictMode-safe; values the editor reported coming back late never reset the cursor.
