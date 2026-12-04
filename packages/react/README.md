# @wysio/react

React component for [Wysio Editor](https://www.wysio-editor.com). MIT licensed. Works with React 18 and 19, including StrictMode.

> **Release candidate for 1.0.** The API is frozen: [API.md](https://github.com/wysio-editor/wysio/blob/main/API.md) lists what 1.x keeps stable.

```sh
npm install @wysio/react
```

```tsx
import { useRef, useState } from 'react';
import { WysioEditor } from '@wysio/react';
import type { Editor } from 'wysio';
import 'wysio/style.css';

const toolbar = ['heading', '|', 'bold', 'italic', '|', 'bulletList', 'link'];

export function PostForm() {
  const [body, setBody] = useState('<p>Hello</p>');
  const editor = useRef<Editor | null>(null);

  return (
    <>
      <label htmlFor="body">Body</label>
      <WysioEditor
        id="body"
        ref={editor}
        value={body}
        onChange={(value) => setBody(value as string)}
        toolbar={toolbar}
        locale="nl"
      />
    </>
  );
}
```

## Props

| Prop           | Type                                                                                                                               | Default             |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| `value`        | `string`, or a ProseMirror JSON object with `format="json"`; controlled                                                            |                     |
| `defaultValue` | the same, for an uncontrolled editor                                                                                               | `''`                |
| `onChange`     | `(value, editor) => void`, on every change made in the editor                                                                      |                     |
| `format`       | `'html' \| 'markdown' \| 'json'`                                                                                                   | `'html'`            |
| `toolbar`      | `string[] \| false`                                                                                                                | the default toolbar |
| `plugins`      | plugins or registered names, e.g. `['markdown']`                                                                                   |                     |
| `locale`       | `'en' \| 'nl' \| 'fr' \| …` or a messages object                                                                                   | `'en'`              |
| `placeholder`  | `string`                                                                                                                           |                     |
| `id`           | id of the editing area, so `<label htmlFor>` names and focuses it                                                                  |                     |
| `minHeight`    | pixels or a CSS length (`'20rem'`)                                                                                                 | `10rem`             |
| `attributes`   | extra attributes for the editing area, e.g. `{ 'aria-invalid': 'true', 'aria-describedby': 'body-error' }`; applied live           |                     |
| `editable`     | `boolean`                                                                                                                          | `true`              |
| `options`      | any other `createEditor` option from the [`wysio` README](https://www.npmjs.com/package/wysio) (`upload`, `sticky`, `messages`, …) | `{}`                |
| `className`    | class names for the wrapper (`.wysio-react`)                                                                                       |                     |
| `onReady`      | `(editor) => void`, when an editor is created                                                                                      |                     |
| `onFocus`      | `(event, editor) => void`                                                                                                          |                     |
| `onBlur`       | `(event, editor) => void`                                                                                                          |                     |
| `onError`      | `(error, { source, file }) => void`, e.g. a failed upload                                                                          |                     |

`editable` and `attributes` apply immediately. Changing `toolbar`, `plugins`, `locale`, `format`, `placeholder`, `id`, `minHeight` or `options` recreates the editor and keeps its content (`onReady` is called again). Inline arrays and objects are fine: only real changes count. Define functions such as `upload` outside the component (or with `useCallback`), since a new function counts as a change. The callbacks (`onChange`, `onFocus`, …) can change freely.

A controlled `value` only replaces the editor content when it is an outside change. The values the editor reported through `onChange` coming back (also an older one, while typing faster than React renders) never reset the cursor.

For Markdown, import `wysio/markdown` once (it registers the plugin) and use `format="markdown" plugins={['markdown']}`.

## Editor instance

The `ref` gives the `Editor` (`null` until it is created, and briefly while it is recreated); `onReady` passes it too:

```tsx
const editor = useRef<Editor | null>(null);
<WysioEditor ref={editor} defaultValue="<p>Hi</p>" />;
// editor.current?.getMarkdown(), .focus(), …
```

## Server-side rendering

The editor needs the DOM, so it is created in an effect: on the server, and in the first client render, the component renders an empty wrapper. In Next.js, use it in a Client Component (`'use client'`).
