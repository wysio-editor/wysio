import { Plugin } from 'prosemirror-state';
import { definePlugin } from '../plugin';

/** Elements removed together with their content. */
const REMOVE = [
  'script, style, meta, link, title, xml, template, noscript',
  'object, embed, iframe, svg, canvas, video, audio',
  // Page UI that comes along when copying from websites.
  'button, input, select, textarea',
].join(', ');

const BLOCK = new Set(
  'P H1 H2 H3 H4 H5 H6 UL OL LI TABLE DIV BLOCKQUOTE HR PRE FIGURE SECTION ARTICLE HEADER FOOTER'.split(
    ' ',
  ),
);

/** Attributes the schema's parse rules may read. Everything else is dropped before parsing. */
const KEEP_ATTRIBUTES = new Set([
  'href',
  'target',
  'src',
  'alt',
  'title',
  'width',
  'height',
  'colspan',
  'rowspan',
  'start',
]);

const HEADING = 'h1, h2, h3, h4, h5, h6';

function unwrap(el: Element): void {
  el.replaceWith(...el.childNodes);
}

/** Wraps the children of `el` in the given tags (outermost first). */
function wrapChildren(el: Element, tags: string[]): void {
  if (!tags.length) return;
  const doc = el.ownerDocument;
  const outer = doc.createElement(tags[0]!);
  let inner = outer;
  for (const tag of tags.slice(1)) inner = inner.appendChild(doc.createElement(tag));
  inner.append(...el.childNodes);
  el.appendChild(outer);
}

/**
 * Formatting that Google Docs and browsers express only through inline styles,
 * turned into tags so it survives dropping `style`.
 */
function formattingTags(el: HTMLElement): string[] {
  const style = el.style;
  const tags: string[] = [];
  const weight = style.fontWeight;
  // Headings are bold already; links are underlined already.
  if (/^(bold(er)?|[6-9]\d\d)$/.test(weight) && !el.closest(HEADING)) tags.push('strong');
  if (style.fontStyle === 'italic' || style.fontStyle === 'oblique') tags.push('em');
  const decoration = `${style.textDecoration} ${style.getPropertyValue('text-decoration-line')}`;
  if (decoration.includes('underline') && !el.closest('a')) tags.push('u');
  if (decoration.includes('line-through')) tags.push('s');
  return tags;
}

const isWordListParagraph = (el: Element) =>
  /mso-list\s*:\s*l\d+/i.test(el.getAttribute('style') ?? '');

const isMarkerSpan = (el: Element) => /mso-list\s*:\s*ignore/i.test(el.getAttribute('style') ?? '');

/**
 * Word writes lists as paragraphs with `mso-list` styles and a marker span. Consecutive
 * ones become a flat <ul> or <ol> (numbered when the marker looks like "1." or "a)").
 * Nesting levels are not kept: free paste is clean, not faithful.
 */
function convertWordLists(body: HTMLElement): void {
  let list: HTMLElement | null = null;
  for (const p of [...body.querySelectorAll<HTMLElement>('p')].filter(isWordListParagraph)) {
    const markerSpan = [...p.querySelectorAll('span')].find(isMarkerSpan);
    const marker = (markerSpan?.textContent ?? '').replace(/[\s\u00a0]+/g, '');
    const tag = /^\(?(\d+|[a-z]{1,3})[.)]$/i.test(marker) ? 'OL' : 'UL';
    markerSpan?.remove();
    if (!list || list.tagName !== tag || p.previousElementSibling !== list) {
      list = p.ownerDocument.createElement(tag);
      p.before(list);
    }
    const li = p.ownerDocument.createElement('li');
    li.appendChild(p);
    list.appendChild(li);
  }
}

/** A <br> between blocks (Google Docs uses these for spacing), not inside text. */
function isBlockLevelBreak(br: Element): boolean {
  const sibling = (node: Node | null, dir: 'previousSibling' | 'nextSibling'): Node | null => {
    while (node && node.nodeType === Node.TEXT_NODE && isBlank(node.textContent)) node = node[dir];
    return node;
  };
  const isBlockOrEdge = (node: Node | null) => !node || BLOCK.has((node as Element).tagName);
  return (
    isBlockOrEdge(sibling(br.previousSibling, 'previousSibling')) &&
    isBlockOrEdge(sibling(br.nextSibling, 'nextSibling'))
  );
}

const isBlank = (text: string | null) => !(text ?? '').replace(/[\s\u00a0\u200b]/g, '');

/**
 * Cleans pasted HTML from Word, Google Docs and web pages before the schema parses it:
 * removes comments, Office markup, scripts and styles; turns style-only bold/italic/
 * underline/strike into tags; drops `style`, `class`, `id` and other attributes; unwraps
 * `span`/`font`; removes empty paragraphs. The result is clean, not a faithful copy.
 */
export function cleanPastedHTML(html: string, doc: Document = document): string {
  // Copied from a ProseMirror editor (ours, or another one): already clean, and the
  // data-pm-slice attribute must survive for correct open-ended slices. The schema
  // still sanitises it.
  if (/<[^>]+\sdata-pm-slice=/.test(html)) return html;

  const Parser = doc.defaultView?.DOMParser ?? DOMParser;
  const parsed = new Parser().parseFromString(html, 'text/html');
  const body = parsed.body;

  // Comments, including Office conditional comments (<!--[if ...]> and <![if ...]>).
  const comments: Node[] = [];
  const walker = parsed.createTreeWalker(body, NodeFilter.SHOW_COMMENT);
  while (walker.nextNode()) comments.push(walker.currentNode);
  comments.forEach((c) => c.parentNode?.removeChild(c));

  body.querySelectorAll(REMOVE).forEach((el) => el.remove());
  body.querySelectorAll('br.Apple-interchange-newline').forEach((el) => el.remove());

  convertWordLists(body);

  // Remaining Word list markers (e.g. numbered headings) become plain text ("1. ").
  body.querySelectorAll<HTMLElement>('span[style]').forEach((el) => {
    if (isMarkerSpan(el)) {
      const marker = (el.textContent ?? '').replace(/[\s\u00a0]+/g, ' ').trim();
      el.replaceWith(parsed.createTextNode(marker ? `${marker} ` : ''));
    }
  });

  // Google Docs wraps everything in <b style="font-weight:normal" id="docs-internal-guid-…">.
  body.querySelectorAll<HTMLElement>('b, strong').forEach((el) => {
    if (/^(normal|[1-4]00)$/.test(el.style.fontWeight) || el.id.startsWith('docs-internal-guid')) {
      unwrap(el);
    }
  });

  // Browsers write spaces next to inline elements as <span>&nbsp;</span>.
  body.querySelectorAll('span').forEach((el) => {
    if (el.textContent && /^[\s\u00a0]+$/.test(el.textContent) && !el.children.length) {
      el.replaceWith(parsed.createTextNode(' '));
    }
  });

  // Style-only formatting → tags (deepest first, so wrapping doesn't disturb the walk).
  [...body.querySelectorAll<HTMLElement>('span[style], font[style]')]
    .reverse()
    .forEach((el) => wrapChildren(el, formattingTags(el)));

  for (const el of [...body.querySelectorAll('*')]) {
    // Keep images intact: their class/style/align carry alignment the image plugin reads.
    if (el.tagName === 'IMG') continue;
    // Our own formatting classes (alignment, colours) survive, e.g. when pasting from a
    // page that displays Wysio content.
    const ownClasses = [...el.classList].filter((c) => c.startsWith('wysio-'));
    for (const attr of [...el.attributes]) {
      if (!KEEP_ATTRIBUTES.has(attr.name.toLowerCase())) el.removeAttribute(attr.name);
    }
    if (ownClasses.length) el.setAttribute('class', ownClasses.join(' '));
  }

  // Wrappers without meaning: span, font and Office namespaced tags (<o:p>, <w:sdt>, …).
  [...body.querySelectorAll('*')].reverse().forEach((el) => {
    // Spans that still carry one of our classes (e.g. a colour) are kept.
    const plain = el.tagName === 'SPAN' || el.tagName === 'FONT';
    if ((plain && !el.hasAttribute('class')) || el.tagName.includes(':')) unwrap(el);
  });

  body.querySelectorAll('br').forEach((br) => {
    if (isBlockLevelBreak(br)) br.remove();
  });

  // Empty paragraphs (Word's <p><o:p>&nbsp;</o:p></p>, stray spacing).
  body.querySelectorAll('p').forEach((p) => {
    if (isBlank(p.textContent) && !p.querySelector('img, br, table, hr')) p.remove();
  });

  return body.innerHTML;
}

export const paste = definePlugin({
  name: 'paste',
  prosemirrorPlugins: ({ editor }) => [
    new Plugin({
      props: {
        transformPastedHTML: (html) => cleanPastedHTML(html, editor.dom.ownerDocument),
      },
    }),
  ],
});
