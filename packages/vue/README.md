# @wysio/vue

Vue 3 component for [Wysio Editor](https://www.wysio-editor.com). MIT licensed.

> **Release candidate for 1.0.** The API is frozen: [API.md](https://github.com/wysio-editor/wysio/blob/main/API.md) lists what 1.x keeps stable.

```sh
npm install @wysio/vue
```

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { WysioEditor } from '@wysio/vue';
import type { Editor } from 'wysio';
import 'wysio/style.css';

const body = ref('<p>Hello</p>');
const toolbar = ['heading', '|', 'bold', 'italic', '|', 'bulletList', 'link'];
const onReady = (editor: Editor) => console.log('ready', editor);
</script>

<template>
  <WysioEditor v-model="body" format="html" :toolbar="toolbar" locale="nl" @ready="onReady" />
</template>
```

## Props

| Prop                     | Type                                                                                                                               | Default             |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| `modelValue` (`v-model`) | `string`, or a ProseMirror JSON object with `format="json"`                                                                        | `''`                |
| `format`                 | `'html' \| 'markdown' \| 'json'`                                                                                                   | `'html'`            |
| `toolbar`                | `string[] \| false`                                                                                                                | the default toolbar |
| `plugins`                | plugins or registered names, e.g. `['markdown']`                                                                                   |                     |
| `locale`                 | `'en' \| 'nl' \| 'fr' \| …` or a messages object                                                                                   | `'en'`              |
| `placeholder`            | `string`                                                                                                                           |                     |
| `id`                     | id of the editing area, so `<label for>` names and focuses it                                                                      |                     |
| `minHeight`              | pixels or a CSS length (`'20rem'`)                                                                                                 | `10rem`             |
| `attributes`             | extra attributes for the editing area, e.g. `{ 'aria-invalid': 'true', 'aria-describedby': 'body-error' }`; applied live           |                     |
| `editable`               | `boolean`                                                                                                                          | `true`              |
| `options`                | any other `createEditor` option from the [`wysio` README](https://www.npmjs.com/package/wysio) (`upload`, `sticky`, `messages`, …) | `{}`                |

`editable` and `attributes` apply immediately. Changing `toolbar`, `plugins`, `locale`, `format`, `placeholder`, `id`, `minHeight` or `options` recreates the editor and keeps its content. Inline arrays and objects in templates are fine: only real changes count. Define functions such as `upload` outside the template, since a new function counts as a change.

`v-model` only replaces the editor content when the value differs from what the editor already holds, so typing never resets the cursor.

For Markdown, import `wysio/markdown` once (it registers the plugin) and use `format="markdown" :plugins="['markdown']"`.

## Events

`update:modelValue`, `focus` (FocusEvent), `blur` (FocusEvent), `ready` (the `Editor`), `error` (error, `{ source, file }`, e.g. a failed upload).

## Editor instance

`@ready` passes the editor, and a template ref exposes it as `.editor`:

```vue
<WysioEditor ref="wysio" v-model="body" />
<!-- wysio.value.editor.getMarkdown(), .focus(), … -->
```
