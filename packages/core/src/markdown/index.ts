import MarkdownIt from 'markdown-it';
import type { Node as PMNode, Schema } from 'prosemirror-model';
import {
  defaultMarkdownSerializer,
  MarkdownParser,
  MarkdownSerializer,
  type MarkdownSerializerState,
  type ParseSpec,
} from 'prosemirror-markdown';
import { definePlugin, type WysioPlugin } from '../plugin';
import { registerPlugin } from '../registry';

type Tokenizer = InstanceType<typeof MarkdownIt>;
type Token = ReturnType<Tokenizer['parse']>[number];
type NodeSerializer = (
  state: MarkdownSerializerState,
  node: PMNode,
  parent: PMNode,
  index: number,
) => void;

/**
 * markdown-it with CommonMark + GFM tables and strikethrough. Raw HTML is off: it is
 * shown as text, never parsed.
 */
function createTokenizer(): Tokenizer {
  const md = new MarkdownIt('commonmark', { html: false, linkify: false }).enable([
    'table',
    'strikethrough',
  ]);
  // Adapt tokens to the schema: there is no code block node, and table cells hold
  // blocks rather than inline content.
  md.core.ruler.push('wysio', (state) => {
    const out: Token[] = [];
    const paragraph = (nesting: 1 | -1) => {
      const tok = new state.Token(
        nesting === 1 ? 'paragraph_open' : 'paragraph_close',
        'p',
        nesting,
      );
      tok.block = true;
      return tok;
    };
    for (const tok of state.tokens) {
      if (tok.type === 'fence' || tok.type === 'code_block') {
        // Each line becomes inline code, separated by hard breaks.
        const inline = new state.Token('inline', '', 0);
        inline.children = [];
        tok.content
          .replace(/\n$/, '')
          .split('\n')
          .forEach((line, i) => {
            if (i) inline.children!.push(new state.Token('hardbreak', 'br', 0));
            if (!line) return;
            const code = new state.Token('code_inline', 'code', 0);
            code.content = line;
            inline.children!.push(code);
          });
        out.push(paragraph(1), inline, paragraph(-1));
      } else if (tok.type === 'th_open' || tok.type === 'td_open') {
        out.push(tok, paragraph(1));
      } else if (tok.type === 'th_close' || tok.type === 'td_close') {
        out.push(paragraph(-1), tok);
      } else {
        out.push(tok);
      }
    }
    state.tokens = out;
  });
  return md;
}

/** Token mapping for the parts of the schema that exist; missing ones degrade gracefully. */
function parserTokens(schema: Schema): Record<string, ParseSpec> {
  const node = (name: string) => !!schema.nodes[name];
  const mark = (name: string) => !!schema.marks[name];
  const ignore: ParseSpec = { ignore: true };
  return {
    paragraph: { block: 'paragraph' },
    heading: node('heading')
      ? { block: 'heading', getAttrs: (tok) => ({ level: Math.min(4, Number(tok.tag.slice(1))) }) }
      : { block: 'paragraph' },
    blockquote: node('blockquote') ? { block: 'blockquote' } : ignore,
    bullet_list: node('bullet_list') ? { block: 'bullet_list' } : ignore,
    ordered_list: node('ordered_list')
      ? {
          block: 'ordered_list',
          getAttrs: (tok) => ({ start: Number(tok.attrGet('start')) || 1 }),
        }
      : ignore,
    list_item: node('list_item') ? { block: 'list_item' } : ignore,
    hr: node('horizontal_rule')
      ? { node: 'horizontal_rule' }
      : { ignore: true, noCloseToken: true },
    image: node('image')
      ? {
          node: 'image',
          getAttrs: (tok) => ({
            src: tok.attrGet('src') ?? '',
            alt: tok.content || null,
            title: tok.attrGet('title') || null,
          }),
        }
      : { ignore: true, noCloseToken: true },
    hardbreak: node('hard_break') ? { node: 'hard_break' } : { ignore: true, noCloseToken: true },
    table: node('table') ? { block: 'table' } : ignore,
    thead: ignore,
    tbody: ignore,
    tr: node('table_row') ? { block: 'table_row' } : ignore,
    th: node('table_header') ? { block: 'table_header' } : ignore,
    td: node('table_cell') ? { block: 'table_cell' } : ignore,
    em: mark('italic') ? { mark: 'italic' } : ignore,
    strong: mark('bold') ? { mark: 'bold' } : ignore,
    s: mark('strike') ? { mark: 'strike' } : ignore,
    // An unsafe href is left empty here and removed by the editor's sanitising.
    link: mark('link')
      ? { mark: 'link', getAttrs: (tok) => ({ href: tok.attrGet('href') ?? '' }) }
      : ignore,
    code_inline: mark('code')
      ? { mark: 'code', noCloseToken: true }
      : { ignore: true, noCloseToken: true },
  };
}

const blankMark = { open: '', close: '', mixable: true };

function createSerializer(schema: Schema): MarkdownSerializer {
  const nodes: Record<string, NodeSerializer> = {
    blockquote: defaultMarkdownSerializer.nodes.blockquote!,
    heading: (state, node) => {
      state.write(`${state.repeat('#', node.attrs.level as number)} `);
      state.renderInline(node, false);
      state.closeBlock(node);
    },
    horizontal_rule: (state, node) => {
      state.write('---');
      state.closeBlock(node);
    },
    bullet_list: (state, node) => state.renderList(node, '  ', () => '- '),
    ordered_list: (state, node) => {
      const start = (node.attrs.start as number) || 1;
      const width = String(start + node.childCount - 1).length;
      const space = state.repeat(' ', width + 2);
      state.renderList(node, space, (i) => {
        const n = String(start + i);
        return `${state.repeat(' ', width - n.length)}${n}. `;
      });
    },
    list_item: (state, node) => state.renderContent(node),
    paragraph: defaultMarkdownSerializer.nodes.paragraph!,
    image: (state, node) => {
      const alt = state.esc((node.attrs.alt as string | null) ?? '');
      const src = (node.attrs.src as string).replace(/[()\s]/g, (c) => encodeURIComponent(c));
      const title = node.attrs.title
        ? ` "${(node.attrs.title as string).replace(/"/g, '\\"')}"`
        : '';
      state.write(`![${alt}](${src}${title})`);
    },
    hard_break: defaultMarkdownSerializer.nodes.hard_break!,
    text: defaultMarkdownSerializer.nodes.text!,
    table: (state, node) => {
      const rows: string[][] = [];
      node.forEach((row) => {
        const cells: string[] = [];
        row.forEach((cell) => {
          cells.push(cellText(cell));
          // Merged cells are not supported by GFM: pad so the columns stay aligned.
          for (let i = 1; i < ((cell.attrs.colspan as number) || 1); i++) cells.push('');
        });
        rows.push(cells);
      });
      const columns = Math.max(...rows.map((r) => r.length));
      const line = (cells: string[]) =>
        `| ${Array.from({ length: columns }, (_, i) => cells[i] ?? '').join(' | ')} |`;
      // GFM tables always have a header row: the first row is used.
      const lines = [
        line(rows[0] ?? []),
        line(Array(columns).fill('---')),
        ...rows.slice(1).map(line),
      ];
      lines.forEach((text, i) => {
        if (i) state.ensureNewLine();
        state.write(text);
      });
      state.closeBlock(node);
    },
  };
  // Anything else (e.g. nodes from custom plugins): keep the text.
  for (const [name, type] of Object.entries(schema.nodes)) {
    if (nodes[name] || name === 'doc') continue;
    nodes[name] = type.isTextblock
      ? (state, node) => {
          state.renderInline(node);
          state.closeBlock(node);
        }
      : type.isLeaf
        ? () => {}
        : (state, node) => state.renderContent(node);
  }

  const emphasis = (open: string) => ({
    open,
    close: open,
    mixable: true,
    expelEnclosingWhitespace: true,
  });
  const marks: Record<string, (typeof defaultMarkdownSerializer.marks)[string]> = {
    italic: emphasis('*'),
    bold: emphasis('**'),
    strike: emphasis('~~'),
    code: defaultMarkdownSerializer.marks.code!,
    link: defaultMarkdownSerializer.marks.link!,
  };
  // Underline, colours, highlight and custom marks have no Markdown equivalent.
  for (const name of Object.keys(schema.marks)) marks[name] ??= blankMark;

  const serializer = new MarkdownSerializer(nodes, marks, {
    // Text that looks like HTML or an entity must stay text in any Markdown renderer,
    // including ones with raw HTML enabled.
    escapeExtraCharacters: /[<>&]/g,
  });

  /** A table cell's blocks as one line of inline Markdown. */
  function cellText(cell: PMNode): string {
    return serializer
      .serialize(cell, { tightLists: true })
      .replace(/\\\n/g, ' ')
      .replace(/\s*\n+\s*/g, ' ')
      .replace(/\|/g, '\\|')
      .trim();
  }

  return serializer;
}

const tokenizer = createTokenizer();
const cache = new WeakMap<Schema, { parser: MarkdownParser; serializer: MarkdownSerializer }>();

function forSchema(schema: Schema) {
  let entry = cache.get(schema);
  if (!entry) {
    entry = {
      parser: new MarkdownParser(schema, tokenizer, parserTokens(schema)),
      serializer: createSerializer(schema),
    };
    cache.set(schema, entry);
  }
  return entry;
}

/**
 * Parses Markdown (CommonMark + GFM tables and strikethrough) into a document. The
 * result is not sanitised yet: the editor does that, as for HTML input. Raw HTML in
 * the Markdown is kept as literal text.
 */
export function parseMarkdown(markdown: string, schema: Schema): PMNode {
  return forSchema(schema).parser.parse(markdown);
}

/**
 * Serialises a document to Markdown. Lossy: underline, colours, highlight, alignment,
 * link targets, image size/alignment and merged cells are dropped; GFM tables always
 * get a header row and cells are flattened to one line.
 */
export function serializeMarkdown(doc: PMNode): string {
  return forSchema(doc.type.schema).serializer.serialize(doc, { tightLists: true });
}

/** Adds the `markdown` format: `editor.getMarkdown()`, `setContent(md, { format: 'markdown' })`. */
export function markdown(): WysioPlugin {
  return definePlugin({
    name: 'markdown',
    formats: () => ({
      markdown: {
        parse: (text, schema) => parseMarkdown(text, schema),
        serialize: serializeMarkdown,
      },
    }),
  });
}

// Lets JSON configuration enable it by name: plugins: ['markdown'].
registerPlugin('markdown', markdown);
