# Paste corpus

Each `name.html` is clipboard HTML as a browser delivers it on paste (`text/html`), and `name.expected.html` is the editor's `getHTML()` after pasting it into an empty editor. `test/paste.test.ts` and `e2e/paste.spec.ts` check every pair.

The current samples were written by hand to match how each source formats its clipboard HTML. To add a real one:

1. Copy content in the source app (Word, Google Docs, a website, …).
2. In a browser console on any page: `document.onpaste = (e) => console.log(e.clipboardData.getData('text/html'))`, then paste.
3. Save the logged HTML as `source-description.html` here, run the tests, review the actual output by hand and save it as `source-description.expected.html` (single line, trailing newline).

Prettier ignores this folder on purpose: reformatting would make the samples less realistic.
