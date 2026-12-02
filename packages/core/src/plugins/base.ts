import { dropCursor } from 'prosemirror-dropcursor';
import { gapCursor } from 'prosemirror-gapcursor';
import { definePlugin } from '../plugin';

/**
 * The document, paragraphs and text. Always first: paragraph is the default block.
 * Also adds the gap cursor (to reach positions next to tables, rules and images)
 * and the drop cursor.
 */
export const base = definePlugin({
  name: 'base',
  schema: {
    nodes: {
      doc: { content: 'block+' },
      paragraph: {
        content: 'inline*',
        group: 'block',
        parseDOM: [{ tag: 'p' }],
        toDOM: () => ['p', 0],
      },
      text: { group: 'inline' },
    },
  },
  prosemirrorPlugins: () => [gapCursor(), dropCursor({ class: 'wysio-dropcursor' })],
});
