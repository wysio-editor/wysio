# @wysio/react

## 0.1.0-alpha.0

### Minor Changes

- a8fa535: New package: `<WysioEditor>` for React 18 and 19. Controlled (`value` + `onChange`) or uncontrolled (`defaultValue`), with `format`, `toolbar`, `plugins`, `locale`, `placeholder`, `editable`, `id`, `minHeight`, `options` and `className` props, `onReady` / `onFocus` / `onBlur` / `onError`, and the editor instance through `ref`. StrictMode-safe; values the editor reported coming back late never reset the cursor.
