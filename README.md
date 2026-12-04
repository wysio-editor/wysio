# Wysio Editor

A self-hosted, MIT-licensed WYSIWYG rich-text editor built on [ProseMirror](https://prosemirror.net). Framework-agnostic core with wrappers for Vue, React, a web component and Laravel.

Website: https://www.wysio-editor.com

## Packages

| Path             | npm            | Description                                      |
| ---------------- | -------------- | ------------------------------------------------ |
| `packages/core`  | `wysio`        | Core editor + `<wysio-editor>` web component     |
| `packages/vue`   | `@wysio/vue`   | Vue 3 component (`<WysioEditor v-model>`)        |
| `packages/react` | `@wysio/react` | React component (`<WysioEditor value onChange>`) |
| `apps/demo`      | (private)      | Vite demo for manual testing                     |

## Development

Requires Node 22+ (see `.nvmrc`) and npm.

```sh
npm install
npm run dev         # demo app on http://localhost:5180 (Vue page: /vue.html)
npm run lint        # ESLint + Prettier check
npm run typecheck
npm test            # Vitest (jsdom)
npm run test:e2e    # Playwright (Chromium, Firefox, WebKit)
npm run build       # packages/*/dist: ESM, IIFE (core), .d.ts and CSS
npm run size        # bundle sizes
```

First time running e2e locally: `npx playwright install`.

### Releasing

Versioning uses [Changesets](https://github.com/changesets/changesets): run `npm run changeset` in a PR to describe the change; `npm run version-packages` bumps versions and changelogs.

## License

MIT © 2026 Rens Verhaeven
