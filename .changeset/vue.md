---
'@wysio/vue': minor
---

First version of the Vue 3 component: `<WysioEditor v-model>` with `format` (html, markdown, json), `toolbar`, `plugins`, `locale`, `placeholder`, `editable` and `options` props; `update:modelValue`, `focus`, `blur`, `ready` and `error` events; the editor exposed through a template ref. v-model never resets the cursor while typing, and configuration changes recreate the editor with its content.
