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
  table: svg(
    '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/>',
  ),
  tableRowBefore: svg('<path d="M3 14h18v6H3zM3 17h18M12 3v7M8.5 6.5h7"/>'),
  tableRowAfter: svg('<path d="M3 4h18v6H3zM3 7h18M12 14v7M8.5 17.5h7"/>'),
  tableColumnBefore: svg('<path d="M14 3h6v18h-6zM17 3v18M3 12h7M6.5 8.5v7"/>'),
  tableColumnAfter: svg('<path d="M4 3h6v18H4zM7 3v18M14 12h7M17.5 8.5v7"/>'),
  tableDeleteRow: svg('<path d="M3 9h18v6H3zM9 9v6M15 9v6M8 4l8 0M8 20h8"/>'),
  tableDeleteColumn: svg('<path d="M9 3h6v18H9zM9 9h6M9 15h6M4 8v8M20 8v8"/>'),
  tableHeaderRow: svg(
    '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10M15 10v10"/><path d="M3 6h18" stroke-width="4"/>',
  ),
  tableDelete: svg(
    '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m9 9 6 6M15 9l-6 6"/>',
  ),
  alignLeft: svg('<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>'),
  alignCenter: svg('<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>'),
  alignRight: svg('<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>'),
  alignJustify: svg('<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>'),
  textColor: svg(
    '<path d="m6 16 6-12 6 12M8.5 11h7"/><path d="M4 20h16" stroke-width="3" stroke="var(--wysio-icon-accent, currentColor)"/>',
  ),
  highlight: svg(
    '<path d="m9 11-5 5v3h3l5-5M9 11l4-4 4 4-4 4zM13 7l2-2a1.4 1.4 0 0 1 2 0l2 2a1.4 1.4 0 0 1 0 2l-2 2"/><path d="M14 20h6" stroke-width="3" stroke="var(--wysio-icon-accent, currentColor)"/>',
  ),
  clearFormatting: svg('<path d="M6 5h11M11.5 5 8 19M4 4l16 16"/><path d="M12 19h3"/>'),
  source: svg(
    '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m10 9-3 3 3 3M14 9l3 3-3 3"/>',
  ),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};
