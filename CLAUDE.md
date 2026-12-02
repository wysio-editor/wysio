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
| npm package (core) | `wysio` | Placeholder 0.0.1 published |
| npm package (alias) | `wysio-editor` | Placeholder 0.0.1 published |
| npm scope | `@wysio` (org) | Created; for `@wysio/vue`, `@wysio/react`, `@wysio/pro` etc. |
| Packagist | `wysio/laravel` | Published v0.0.1, auto-update webhook set |
| GitHub org | `wysio-editor` | Repos: `wysio` (this monorepo, private for now), `laravel` (public), `website` (private) |

Trademark check for "Wysio" (TMview, classes 9 and 42) is still to do; not a blocker for development.

## Development environment

- Windows laptop with **WSL Ubuntu**; code lives in `~/code/` inside Ubuntu.
- **VS Code** connected to WSL. Docker is available.
- Package manager: **npm workspaces** (decided; do not switch to pnpm/yarn).
- Node: current LTS via nvm.
- If a tool needs to open a browser from WSL: `export BROWSER="/mnt/c/Windows/explorer.exe"` (already in ~/.bashrc).
- Composer/PHP are not installed in Ubuntu; run them through Docker when needed:
  `docker run --rm --user "$(id -u):$(id -g)" -e COMPOSER_HOME=/tmp/composer -v "$PWD":/app -w /app composer:2 <command>`

## Repositories

- `~/code/wysio` → GitHub `wysio-editor/wysio`. The JS monorepo. Currently contains only the npm placeholder (`package.json`, `index.js`, `README.md`). Turn it into the monorepo; the placeholder becomes `packages/core`. Check `git remote -v`; if no remote is set, connect it to `git@github.com:wysio-editor/wysio.git`.
- `~/code/wysio-laravel` → GitHub `wysio-editor/laravel`. Composer package `wysio/laravel`. Placeholder only (composer.json, README, MIT LICENSE, empty `src/`). Not part of phase 1.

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

1. **Core engine** (about 3 weeks): monorepo, ProseMirror schema, toolbar, basic formatting. ← **we are here**
2. **Free MVP** (about 8 weeks): free plugins, clean paste, Vue + Laravel wrappers; replace TinyMCE in Rens's own projects. Gate: running in his own production projects.
3. **Public launch** (about 6 weeks): docs site, playground, npm + Packagist releases, React wrapper. Gate: outside users asking for features.
4. **Pro + shop** (about 8 weeks): first Pro plugins, license service, customer portal, payments. Gate: first paying customer.

## Phase 1: what to build now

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
