# Wysio Editor: project context for Claude

This file gives Claude Code everything needed to continue building Wysio Editor. Place it in the root of the monorepo (~/code/wysio/CLAUDE.md).

## What we are building

**Wysio Editor** (short name: **Wysio**) is a WYSIWYG rich-text editor, meant as a self-hosted replacement for TinyMCE / CKEditor with no external dependency and no usage-based license fees.

- Built on **ProseMirror** (MIT). We do not write our own contenteditable engine.
- Framework-agnostic TypeScript core, published on npm, with thin wrappers for Vue and React, a web component, and a first-class Laravel (Composer) package.
- Open-core business model: free MIT core + paid **Pro** plugins unlocked by a license key.
- Owner: Rens Verhaeven (Laravel/Vue developer), sold through his existing side business.
- Website: www.wysio-editor.com (and www.wysio-editor.eu, redirecting to .com).

Differentiators: MIT license (TinyMCE and CKEditor free tiers are GPL), flat pricing without editor-load metering, first-class Laravel / Livewire / Filament support.

## Names and accounts (already claimed)

| What | Name | Status |
| --- | --- | --- |
| npm package (core) | `wysio` | 1.0.0 published (2026-12-04) |
| npm package (alias) | `wysio-editor` | Placeholder 0.0.1, deprecated with a pointer to `wysio` |
| npm scope | `@wysio` (org) | Created; for `@wysio/vue`, `@wysio/react`, `@wysio/pro` etc. |
| Packagist | `wysio/laravel` | Published v0.0.1, auto-update webhook set |
| GitHub org | `wysio-editor` | Repos: `wysio` (this monorepo, public), `laravel` (public), `website` (private) |

Trademark check for "Wysio" (TMview, classes 9 and 42): done, no conflicts.

## Development environment

- Windows laptop with **WSL Ubuntu**; code lives in `~/code/` inside Ubuntu.
- **VS Code** connected to WSL. Docker is available.
- Package manager: **npm workspaces** (decided; do not switch to pnpm/yarn).
- Node: current LTS via nvm.
- If a tool needs to open a browser from WSL: `export BROWSER="/mnt/c/Windows/explorer.exe"` (already in ~/.bashrc).
- Composer/PHP are not installed in Ubuntu; run them through Docker when needed:
  `docker run --rm --user "$(id -u):$(id -g)" -e COMPOSER_HOME=/tmp/composer -v "$PWD":/app -w /app composer:2 <command>`

## Repositories

- `~/code/wysio` → GitHub `wysio-editor/wysio`. The JS monorepo (set up in phase 1). This file lives here as `CLAUDE.md`.
- `~/code/wysio-laravel` → GitHub `wysio-editor/laravel`. Composer package `wysio/laravel`. Has its own `CLAUDE.md` with the Laravel-package spec; built in phase 2, in parallel with this repo.

## Key decisions

| Topic | Decision |
| --- | --- |
| Engine | ProseMirror |
| Language / build | TypeScript, Vite library mode, ESM + UMD/IIFE (CDN) bundle, separate themeable CSS using CSS variables |
| Monorepo | npm workspaces, versioning with Changesets |
| Packages | `wysio` (core + web component), `@wysio/vue`, `@wysio/react`, `@wysio/pro` (private, later); Composer `wysio/laravel` in its own repo |
| Frameworks in v1 | Web component (covers vanilla, Angular, Svelte, plain HTML), Vue 3, React, Laravel. Official Angular/Svelte wrappers only on demand |
| Composer package | First-class Laravel package: v1 = assets + Blade component + server-side sanitiser; v1.x = Livewire binding + Filament field. Publishes its own JS/CSS only when the Blade component is used; Vue/Inertia apps load the editor from npm via Vite and use only the PHP helpers |
| Output formats | HTML, JSON (native ProseMirror doc) and Markdown (lossy for colours and merged cells) |
| License | Core MIT; Pro under a commercial EULA |
| Pricing | Per project (~€149/yr), Unlimited (~€299/yr), Agency/Business (~€799/yr); to validate |
| License enforcement | Offline signed license key (ed25519, domain list in key), no phone-home. Invalid key shows a small notice, never breaks the editor |
| Payments | Merchant of record (Paddle or Lemon Squeezy) for EU VAT |
| Selling entity | Existing side business |

## Free vs Pro feature split

Free (MIT): text formatting, headings, lists, blockquote, links, images (URL + pluggable upload adapter), basic tables, source/HTML view, undo/redo, keyboard shortcuts, clean paste from web, sanitised HTML output, themes, i18n, toolbar config, plugin API, all framework wrappers.

Pro (later, separate private package, never locked code inside the free bundle): paste from Word / Google Docs with formatting, advanced tables (merge, resize, styling), media manager (Laravel backend), mentions, slash commands, templates/snippets, spell check, word count, accessibility checker, export to PDF/Word, Livewire + Filament extras, white-label. Later still and only with proven demand: comments, track changes, revision history, real-time collaboration, AI.

## Roadmap

1. **Core engine** (about 3 weeks): monorepo, ProseMirror schema, toolbar, basic formatting. **Completed.**
2. **Free MVP** (about 8 weeks): free plugins, clean paste, Vue + Laravel wrappers; replace TinyMCE in Rens's own projects. Gate: running in his own production projects. **Completed.**
3. **Public launch** (about 6 weeks): docs site, playground, npm + Packagist releases, React wrapper. Gate: outside users asking for features. **Completed** (1.0.0 released 2026-12-04; Rens closed the phase. The docs site, playground and website launch continue in the `website` repo, in parallel with phase 4).
4. **Pro + shop** (about 8 weeks): first Pro plugins, license service, customer portal, payments. Gate: first paying customer. ← **we are here** (not planned in detail yet)

## Phase 1: core engine (completed)

Status: **completed.** The spec below is kept as reference for what phase 1 set out to build. Where the actual code differs (names, API details, folder layout), the code is the source of truth: update this section rather than the code.

Goal: a working, tested core editor in a clean monorepo, with a demo page.

### 1. Monorepo setup

```
wysio/
  package.json            # private root, "workspaces": ["packages/*", "apps/*"]
  tsconfig.base.json
  .changeset/
  .github/workflows/ci.yml  # install, lint, typecheck, test, build
  packages/
    core/                 # npm name: "wysio"
  apps/
    demo/                 # Vite app that uses packages/core, for manual testing
  CLAUDE.md
  README.md
  LICENSE                 # MIT, Copyright (c) 2026 Rens Verhaeven
```

- TypeScript strict mode.
- ESLint (flat config) + Prettier.
- Vitest (jsdom) for unit tests; Playwright for browser tests (Chromium, Firefox, WebKit).
- Root scripts: `dev`, `build`, `test`, `test:e2e`, `lint`, `typecheck`.
- Keep `packages/core/package.json` name `wysio`, bump to `0.1.0-alpha.0` when ready; set `"files"`, `"exports"` (ESM + types + CSS), `"sideEffects": ["*.css"]`, MIT license, homepage https://www.wysio-editor.com, repository `wysio-editor/wysio`.

### 2. Core API (packages/core)

```ts
import { createEditor } from 'wysio';
import 'wysio/style.css';

const editor = createEditor(element, {
  content: '<p>Hello</p>',          // HTML string or ProseMirror JSON
  toolbar: ['bold', 'italic', 'underline', '|', 'heading', 'bulletList', 'orderedList', '|', 'link', '|', 'undo', 'redo'],
  placeholder: 'Start writing…',
  editable: true,
  onChange: (editor) => {},
});

editor.getHTML();      // sanitised HTML
editor.getJSON();      // ProseMirror JSON
editor.setContent(htmlOrJson);
editor.focus();
editor.destroy();
editor.on('change' | 'focus' | 'blur', handler);
```

Config shape should feel familiar to TinyMCE users (toolbar as a list of item names, plugins as a list).

### 3. Phase 1 features

- Schema: paragraph, heading (1 to 4), bold, italic, underline, strike, inline code, link, bullet list, ordered list, blockquote, hard break, horizontal rule.
- Toolbar UI: plain DOM, accessible (role="toolbar", arrow-key navigation, aria-pressed for active marks), active/disabled state updates on selection change.
- Keyboard shortcuts: Mod-B/I/U, Mod-Z / Mod-Shift-Z, Mod-K for link, markdown-style input rules (`# `, `- `, `1. `, `> `).
- Link dialog: simple inline popover (URL, open in new tab), validates URL, blocks `javascript:` URLs.
- History (prosemirror-history), placeholder plugin.
- HTML in/out via ProseMirror DOMParser/DOMSerializer; output only contains schema-allowed elements and attributes.
- Plugin API skeleton: `definePlugin({ name, schema?, toolbarItems?, keymap?, prosemirrorPlugins? })`; built-in features are implemented as plugins using this API.
- Theming: CSS variables (`--wysio-*`), light + dark.
- Web component: `<wysio-editor>` custom element wrapping `createEditor`, with `value` attribute/property and `change` event (form-associated if feasible).

### 4. Demo app (apps/demo)

Vite page showing the editor, live HTML and JSON output panes, a dark-mode toggle, and the web component variant.

### 5. Tests (acceptance criteria for phase 1)

- Unit: HTML round-trip (input → getHTML) for every node and mark; `javascript:` links are stripped; disallowed tags/attributes are dropped; JSON round-trip.
- E2E (Playwright): type text, apply bold via toolbar and shortcut, create a list with input rule, add a link, undo/redo, in all three browsers.
- `npm run build` produces ESM + IIFE bundle + `.d.ts` + CSS; bundle size reported in CI.
- `npm run lint`, `typecheck` and `test` pass.

Not in phase 1: tables, images, paste handling beyond ProseMirror defaults, Vue/React wrappers, Laravel package, Markdown output, Pro features.

## Phase 3: Public launch (completed)

Goal: a 1.0.0 that outside developers can find, try and rely on. Gate: outside users asking for features.

**1.0.0 released on 2026-12-04:** `wysio`, `@wysio/vue`, `@wysio/react` 1.0.0 on npm; `wysio/laravel` 1.0.0 on Packagist. Running in Indigo. What 1.x keeps stable is in `API.md` (here and in wysio-laravel); `test/stored-content.test.ts` and `test/exports.test.ts` enforce it, and the wysio-laravel parity fixtures enforce `getHTML()` ↔ `Wysio::sanitize()`.

Done: repos public; trademark check; `@wysio/react`; API freeze (`API.md`); form-field options (`id`, `minHeight`, `attributes`); security review (`formatHTML` fix); mobile E2E (iPhone/Pixel projects); 1.0.0 release; `wysio-editor` deprecated.

Carried over (not blocking; phase 3 is closed):

1. **Docs site and playground**, in the `website` repo. `WEBSITE-NOTES.md` (local, untracked) was handed over with the editor-side details.
2. **Manual check on real phones**: on-screen keyboard over popovers, iOS selection handles, paste, autocorrect. Emulation can't cover these.
3. **Laravel 1.x**: image upload endpoint (deferred from phase 2), then Livewire binding and Filament field.

Rules for 1.x: follow semver per `API.md`. Anything listed there only changes in a major version. New features are minor releases, and fixes are patch releases. Releasing is described in `RELEASING.md`.

## Phase 2: Free MVP (completed)

Status: **completed** (wysio 0.2.0-alpha.6, @wysio/vue 0.1.0-alpha.2, wysio/laravel 0.1.0-alpha.7; TinyMCE replaced in Indigo, feedback rounds tracked in a local, untracked `WYSIO-FEEDBACK.md`). The spec below is kept as reference; the code is the source of truth.

Goal: a free editor complete enough to replace TinyMCE in Rens's own Laravel + Vue projects, plus the Vue wrapper. The Laravel package is built in parallel in `~/code/wysio-laravel` (see the CLAUDE.md there); it depends on items 9 and 12 below.

Before starting: read the actual phase 1 code and adjust names in this spec to match the real API. Every new feature is built as a plugin through the phase 1 plugin API and can be left out via config.

### 1. Images

- `image` node: `src`, `alt`, `title`, `width`, `align` (left, center, right; rendered as a class, not inline style).
- Toolbar button opens a dialog: URL, alt text, alignment.
- Upload adapter option: `upload: (file: File) => Promise<{ url: string; alt?: string }>`. When set, the dialog gets a file picker, and pasting or dropping image files calls the adapter. Show a placeholder while uploading; remove it on failure and emit an `error` event.
- Allowed `src`: `http:`, `https:` and relative URLs. `data:` URLs only when explicitly enabled.
- Select an image to edit alt text and alignment, or delete it.

### 2. Basic tables

- Use `prosemirror-tables` (MIT).
- Insert table with a rows x columns picker (max 10 x 10), optional header row.
- Add/remove row and column, delete table, toggle header row; Tab / Shift-Tab moves between cells.
- Not in free: merging cells, resizing columns, cell styling (Pro, phase 4).

### 3. Clean paste

- `transformPastedHTML` cleaner: drop `style`, `class`, `id`, `font`, empty `span`s, comments, `<o:p>` and other Office/Google Docs junk; then let the schema parse the rest.
- Keep headings, lists, links, bold/italic/underline, tables and images (images only if the image plugin is enabled).
- Paste as plain text with Mod-Shift-V.
- Note: faithful Word / Google Docs formatting import is a Pro feature (phase 4); free paste aims for clean, not faithful.
- Build a paste-test corpus in `packages/core/test/fixtures/paste/` (HTML snippets from Chrome, Safari, Word, Google Docs, common websites) with expected output.

### 4. Extra formatting

- Text alignment (left, center, right, justify) on paragraphs and headings, as an attribute rendered as a class.
- Text colour and highlight: marks restricted to a configurable palette (default 8 colours), rendered as classes or as a validated `style` with only palette values.
- Clear formatting: removes all marks and resets block attributes in the selection.

### 5. Source / HTML view

- Optional toolbar button `source`: switches the editor to a textarea with formatted HTML.
- Switching back parses the HTML through the schema, so it is sanitised the same way as `setContent`.
- Off by default in the toolbar preset; easy to enable.

### 6. Markdown

- Use `prosemirror-markdown` (MIT).
- `editor.getMarkdown()` and `setContent(md, { format: 'markdown' })`.
- GFM tables in and out; colours, alignment and highlight are dropped (document this as lossy).

### 7. i18n

- All UI strings (toolbar labels, tooltips, dialogs, aria labels) go through `t(key)`.
- `locale` option accepts a language code or a full messages object; ship `en` and `nl`.
- Missing keys fall back to `en`.

### 8. Toolbar improvements

- Groups and separators from config (existing `'|'` syntax stays).
- Dropdowns: heading level, alignment, colours.
- Overflow menu: items that don't fit move into a "more" menu (ResizeObserver).
- Option `sticky: true` keeps the toolbar visible while scrolling long content.
- Custom toolbar items via the plugin API (`toolbarItems` with icon, label key, command, isActive, isEnabled).

### 9. Form integration (needed by the Laravel package)

- Option `name`: the editor keeps a hidden `<input type="hidden" name="...">` in sync with its value, so it works in plain HTML forms.
- Option `format: 'html' | 'json' | 'markdown'` decides what goes into that input (default `html`).
- `<wysio-editor>` web component is form-associated (ElementInternals) where supported, with the hidden input as fallback.
- Auto-init helper for server-rendered pages: `Wysio.autoInit()` initialises every element with `data-wysio` and reads its options from a `data-wysio-options` JSON attribute.

### 10. Accessibility pass

- Keyboard access to every toolbar item, dropdown and dialog; Escape closes dialogs and returns focus to the editor.
- Translated aria labels; `aria-pressed` / `aria-expanded` kept correct.
- Add `@axe-core/playwright` checks to the E2E suite for the demo page.

### 11. `@wysio/vue` (packages/vue)

```vue
<script setup>
import { WysioEditor } from '@wysio/vue';
import 'wysio/style.css';
const body = ref('<p>Hello</p>');
</script>

<template>
  <WysioEditor v-model="body" format="html" :toolbar="toolbar" locale="nl" @ready="onReady" />
</template>
```

- Props: `modelValue`, `format`, `toolbar`, `plugins`, `locale`, `placeholder`, `editable`, plus an `options` object passed through to `createEditor`.
- Emits: `update:modelValue`, `focus`, `blur`, `ready` (with the editor instance), `error`.
- Exposes the editor instance via template ref.
- Watches `modelValue` and only calls `setContent` when it differs from the current value (no cursor jumps while typing).
- `vue` as peerDependency (`^3.3`); built with Vite library mode; tests with `@vue/test-utils`.
- Add a Vue page to `apps/demo`.

### 12. Builds and releases

- Core still ships ESM, IIFE (global `Wysio`, used by the Laravel package and CDNs) and CSS.
- Use Changesets to release alphas to npm: `wysio@0.2.0-alpha.x`, `@wysio/vue@0.1.0-alpha.x` (scoped package: `npm publish --access public`; publishing needs Rens's 2FA, so prepare the release and let him run the publish).
- Keep a CHANGELOG per package.

### 13. Acceptance criteria for phase 2

- Unit tests for every new plugin, including HTML round-trips, Markdown round-trips and the paste corpus.
- E2E (all three browsers): insert image by URL and by upload (mock adapter), create and edit a table, paste messy HTML and get clean output, switch to source view and back, switch locale, use the Vue component with v-model, submit a plain HTML form with the `name` option.
- axe checks pass on the demo page with no serious violations.
- Bundle size of core (min + gzip) reported in CI and compared with phase 1.
- Rens has replaced TinyMCE in at least one of his own projects with the alpha.

Not in phase 2: React wrapper (phase 3), Livewire/Filament (later), any Pro feature (Word paste, merged cells, media manager, mentions, etc.).

## Conventions

- Small, focused commits with clear messages; open a PR per feature when working in branches.
- No dependencies with GPL or other copyleft licenses in the core (MIT/BSD/Apache only).
- Never put Pro code in the free packages; Pro lives in a separate private package.
- Security first for output: everything that leaves `getHTML()` must be safe to render.
- Ask before deleting or overwriting files.
- Communicate with Rens in English or Dutch; he is an experienced Laravel/Vue developer, so skip beginner explanations.

## Related documents

- Initial analysis (market, architecture, free/Pro split, website, roadmap, risks): https://claude.ai/code/artifact/9e7c3432-3058-440f-a143-ef8cb35acbb0
- Financial analysis: `wysio-financial-analysis.md` in the Claude project "Wysio" (costs, revenue scenarios, go/no-go criteria).
