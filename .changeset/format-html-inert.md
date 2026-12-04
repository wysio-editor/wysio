---
'wysio': patch
---

Security: `formatHTML()` parsed its input with `innerHTML` in the page, so event handlers in untrusted HTML (`<img onerror>`) ran. It now parses in an inert document. The editor itself only passed it its own sanitised output and was not affected. Text directly inside containers is now escaped in the output.
