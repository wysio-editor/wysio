---
'wysio': minor
---

Display styles: new `.wysio-prose` class and `wysio/prose.css` (also `dist/prose.css` on the CDN) for pages that display stored content. It has the content typography, alignment, image and default palette rules, without the editing area's padding, minimum height and `white-space: break-spaces`. `style.css` still includes everything. The content variables (`--wysio-link`, `--wysio-border`, `--wysio-code-bg`, `--wysio-quote-border`, `--wysio-muted`) also work on `.wysio-prose`; table header cells now use `--wysio-table-header-bg`, which defaults to `--wysio-toolbar-bg` in the editor.
