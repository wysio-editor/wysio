---
'wysio': patch
---

Inline code keeps its text as written: runs of spaces and tabs are no longer collapsed, so Markdown code blocks keep their indentation (also in `.wysio-prose`, which now shows code with `white-space: break-spaces`). `text-decoration: underline line-through` now gives both underline and strikethrough.
