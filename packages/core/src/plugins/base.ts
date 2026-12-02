import { definePlugin } from '../plugin';

/** The document, paragraphs and text. Always first: paragraph is the default block. */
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
});
