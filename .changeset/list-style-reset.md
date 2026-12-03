---
'wysio': patch
---

Lists keep their bullets and numbers under CSS resets such as Tailwind's preflight (`list-style: none`): `.wysio-content` and `.wysio-prose` now set `list-style-type` explicitly (disc, then circle and square for nested bullet lists; decimal for ordered lists).
