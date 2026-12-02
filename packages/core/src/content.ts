import { DOMParser, DOMSerializer, Node as PMNode, type Schema } from 'prosemirror-model';

/** ProseMirror JSON document. */
export interface JSONContent {
  type: string;
  attrs?: Record<string, unknown>;
  content?: JSONContent[];
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  text?: string;
}

/** Content accepted by the editor: an HTML string or a ProseMirror JSON document. */
export type Content = string | JSONContent | null | undefined;

function getDocument(doc?: Document): Document {
  const d = doc ?? globalThis.document;
  if (!d) throw new Error('[wysio] A DOM document is required.');
  return d;
}

/**
 * Parses HTML into a document. The HTML is parsed in an inert document (no scripts run,
 * no resources load); only what the schema's parse rules accept is kept.
 */
export function parseHTML(schema: Schema, html: string, doc?: Document): PMNode {
  const d = getDocument(doc);
  const view = d.defaultView;
  const Parser = view?.DOMParser ?? globalThis.DOMParser;
  const body = new Parser().parseFromString(html, 'text/html').body;
  return DOMParser.fromSchema(schema).parse(body);
}

export function serializeHTML(schema: Schema, node: PMNode, doc?: Document): string {
  const d = getDocument(doc);
  const container = d.createElement('div');
  container.appendChild(
    DOMSerializer.fromSchema(schema).serializeFragment(node.content, { document: d }),
  );
  return container.innerHTML;
}

/**
 * Passes a document through the HTML serializer and parser, so content that did not
 * come from HTML (JSON, Markdown) is held to exactly the same rules as HTML input
 * (e.g. unsafe link URLs are dropped).
 */
export function normalizeDoc(schema: Schema, node: PMNode, doc?: Document): PMNode {
  const d = getDocument(doc);
  const container = d.createElement('div');
  container.appendChild(
    DOMSerializer.fromSchema(schema).serializeFragment(node.content, { document: d }),
  );
  return DOMParser.fromSchema(schema).parse(container);
}

/** Loads a JSON document, sanitised like HTML input. */
export function parseJSON(schema: Schema, json: JSONContent, doc?: Document): PMNode {
  const node = PMNode.fromJSON(schema, json);
  node.check();
  return normalizeDoc(schema, node, doc);
}

export function createDoc(schema: Schema, content: Content, doc?: Document): PMNode {
  if (content == null || content === '') return schema.topNodeType.createAndFill()!;
  if (typeof content === 'string') return parseHTML(schema, content, doc);
  return parseJSON(schema, content, doc);
}

export function isDocEmpty(node: PMNode): boolean {
  const first = node.firstChild;
  return (
    node.childCount === 0 ||
    (node.childCount === 1 && !!first?.isTextblock && first.content.size === 0)
  );
}
