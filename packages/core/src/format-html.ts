/** Elements that may contain other blocks and are printed with indented children. */
const CONTAINERS = new Set([
  'UL',
  'OL',
  'LI',
  'BLOCKQUOTE',
  'TABLE',
  'THEAD',
  'TBODY',
  'TR',
  'TD',
  'TH',
]);
const BLOCKS = new Set([
  ...CONTAINERS,
  'P',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'HR',
  'PRE',
  'DIV',
]);

const hasBlockChildren = (el: Element) => [...el.children].some((c) => BLOCKS.has(c.tagName));

/** `<tag attr="…">` for an element, using the browser's own serialisation. */
function openTag(el: Element): string {
  const shallow = (el.cloneNode(false) as Element).outerHTML;
  const close = shallow.lastIndexOf('</');
  return close === -1 ? shallow : shallow.slice(0, close);
}

const escapeText = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\u00a0/g, '&nbsp;');

/**
 * Pretty-prints editor HTML for the source view: one block per line, children of
 * lists, quotes and tables indented. Inline content is left untouched, so the
 * result parses back to the same document.
 *
 * The HTML is parsed in an inert document (no scripts run, no resources load), so
 * this is safe for untrusted input; it does not sanitise it, though: the output keeps
 * whatever the input had. Use the editor (`setContent` + `getHTML`) for that.
 */
export function formatHTML(html: string, indent = '  ', doc: Document = document): string {
  const Parser = doc.defaultView?.DOMParser ?? globalThis.DOMParser;
  const container = new Parser().parseFromString(html, 'text/html').body;
  const lines: string[] = [];

  const print = (node: Node, depth: number) => {
    const pad = indent.repeat(depth);
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent ?? '').trim();
      // Text directly inside a container (unusual in editor output): keep it.
      if (text) lines.push(pad + escapeText((node as Text).data.trim()));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    if (CONTAINERS.has(el.tagName) && hasBlockChildren(el)) {
      lines.push(pad + openTag(el));
      el.childNodes.forEach((child) => print(child, depth + 1));
      lines.push(`${pad}</${el.tagName.toLowerCase()}>`);
    } else {
      lines.push(pad + el.outerHTML);
    }
  };

  container.childNodes.forEach((child) => print(child, 0));
  return lines.join('\n');
}
