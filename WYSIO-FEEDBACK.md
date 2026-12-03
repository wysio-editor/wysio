# Wysio feedback from the Indigo migration

Versions: `wysio` 0.2.0-alpha.2, `@wysio/vue` 0.1.0-alpha.0, `wysio/laravel` 0.1.0-alpha.2.
App: Laravel 13, Vue 3, Inertia v3, Tailwind v4 (`@tailwindcss/typography`), locales en/nl/fr.

---

## 1. `wysio` has no README on npm

- **Tried:** `npm view wysio@alpha readme` to read the docs before installing.
- **Happened:** `readme = ''`. The tarball does contain `README.md` (254 lines), so the npmjs.com page shows no docs either.
- **Expected:** the README on the registry, like `@wysio/vue` has.
- **Reproduce:** `npm view wysio@0.2.0-alpha.2 readme`
- **Likely cause:** the README is added to the package after `npm publish` reads it, or the publish runs from a folder without it (monorepo `packages/core` publishing).
- **Workaround:** `npm pack wysio@alpha` and read the README from the tarball.

## 2. `@wysio/vue` README links to `../core/README.md`

- **Tried:** following the link in the `options` row of the props table.
- **Happened:** the link is relative to the monorepo and is broken on npmjs.com and in `node_modules`.
- **Expected:** an absolute link (GitHub or wysio-editor.com docs), or "see the `wysio` package README".
- **Reproduce:** `npm view @wysio/vue@alpha readme | grep core/README`
- **Workaround:** none needed; read the `wysio` README.

## 3. "Toolbar items" list in the core README is incomplete

- **Tried:** building a toolbar from the list under *Toolbar items*.
- **Happened:** the list omits items documented elsewhere in the same README: `align`, `alignLeft`/`alignCenter`/`alignRight`/`alignJustify`, `textColor`, `highlight`, `clearFormatting` and the `table*` items.
- **Expected:** one complete list (or a pointer to `defaultToolbar` and the full set of registered item names).
- **Workaround:** collected the names from the other sections.

## 4. No French locale

- **Tried:** `locale` following the app locale (`en`, `nl`, `fr`).
- **Happened:** only `en` and `nl` are built in; `fr` falls back to English.
- **Expected:** `fr` built in (common for Belgian apps), or a documented community-locale path.
- **Workaround (planned):** `registerLocale('fr', messages)` in the app with our own strings, based on `defaultMessages`.

## 5. Dark mode only via `data-theme="dark"`, not `prefers-color-scheme`

- **Tried:** the editor and `.wysio-prose` in an app whose Tailwind `dark:` variant uses the default `prefers-color-scheme` media query (no `.dark` class, no toggle).
- **Happened:** `style.css` / `prose.css` only switch on `[data-theme='dark']`; there is no `@media (prefers-color-scheme: dark)` rule, so the editor stays light in a dark OS theme unless the app sets the attribute with JS.
- **Expected:** follow `prefers-color-scheme` by default, with `data-theme="light|dark"` to force either way (the common pattern).
- **Reproduce:** load `prose.css` in a page, set the OS to dark, inspect `--wysio-border` on `.wysio-prose`.
- **Workaround (planned):** map the `--wysio-*` dark values in app CSS under `@media (prefers-color-scheme: dark)`.

## 6. Palette colours have no dark-mode values

- **Happened:** `.wysio-color-*` and `.wysio-highlight-*` use one value for both themes (e.g. `.wysio-highlight-yellow { background-color: #ffec99 }`). In dark mode, light text on a light highlight fails contrast, and `.wysio-color-gray`/`-blue` are weak on dark backgrounds.
- **Expected:** dark variants (e.g. highlight sets `color` too, or `--wysio-highlight-*` variables with dark values), also from `paletteCSS()`.
- **Workaround (planned):** dark overrides in app CSS.

## 7. Lists have no bullets or numbers under Tailwind preflight

- **Happened:** Tailwind preflight sets `list-style: none` on `ul`/`ol`; `prose.css` sets margin and padding on `:is(.wysio-content, .wysio-prose) ul, ol` but no `list-style-type`.
- **Expected:** `list-style-type: disc` / `decimal` (and nested `circle` / `lower-alpha` if desired) in Wysio's CSS.
- **Workaround:** set `list-style-type` under `.wysio-content` and `.wysio-prose` in `app.css`.
