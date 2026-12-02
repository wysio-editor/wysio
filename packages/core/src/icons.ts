// Icons are trusted, static markup rendered into toolbar buttons.
const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;

export const icons = {
  bold: '<span class="wysio-glyph" style="font-weight:700">B</span>',
  italic: '<span class="wysio-glyph" style="font-style:italic;font-family:Georgia,serif">I</span>',
  underline: '<span class="wysio-glyph" style="text-decoration:underline">U</span>',
  strike: '<span class="wysio-glyph" style="text-decoration:line-through">S</span>',
  code: svg('<path d="m8 7-5 5 5 5M16 7l5 5-5 5"/>'),
  bulletList: svg(
    '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>',
  ),
  orderedList: svg(
    '<path d="M10 6h10M10 12h10M10 18h10"/><path d="M4 4h1.5v5M4 9h3" stroke-width="1.5"/><path d="M4 14.5c.4-.8 2.8-.9 2.8.6 0 1.2-2.8 2.2-2.8 3.4h3" stroke-width="1.5"/>',
  ),
  blockquote: svg('<path d="M4 7h5v5c0 3-2 4.5-4 5M14 7h5v5c0 3-2 4.5-4 5"/>'),
  horizontalRule: svg('<path d="M3 12h18"/>'),
  link: svg(
    '<path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1"/><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/>',
  ),
  unlink: svg(
    '<path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1"/><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/><path d="M3 3l18 18"/>',
  ),
  image: svg(
    '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  ),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};
