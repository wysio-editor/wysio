---
'wysio': minor
---

Images: inline `image` node with sanitised `src` (http(s), relative, raster `data:image/*`), `alt`, `title`, `width` and `height`; image dialog (URL + alt text, edits the selected image); pluggable `uploadImage` adapter for the toolbar, paste and drop, with progress placeholders, abort on destroy and an `uploadError` event. The link dialog now shares a reusable popover.
