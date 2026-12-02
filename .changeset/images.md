---
'wysio': minor
---

Images: inline `image` node with sanitised `src` (http(s) and relative; base64 raster `data:` URLs only with `image({ allowDataUrls: true })`), `alt`, `title`, `width`, `height` and `align` (output as a `wysio-image-*` class; TinyMCE float styles are read on input). Image dialog for URL, alt text and alignment, which also edits or removes the selected image. `upload` adapter option for the dialog, paste and drop, with progress placeholders, abort on destroy and a new `error` event. New `removePlugins` option; a plugin in `plugins` with the same name as a built-in replaces it. The link dialog now shares a reusable popover.
