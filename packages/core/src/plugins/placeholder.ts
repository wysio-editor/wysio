import { Plugin } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import { isDocEmpty } from '../content';
import { definePlugin } from '../plugin';

/** Shows `options.placeholder` while the document is empty. */
export const placeholder = definePlugin({
  name: 'placeholder',
  prosemirrorPlugins: ({ editor }) => [
    new Plugin({
      props: {
        decorations: (state) => {
          const text = editor.options.placeholder;
          const first = state.doc.firstChild;
          if (!text || !first || !isDocEmpty(state.doc)) return null;
          return DecorationSet.create(state.doc, [
            Decoration.node(0, first.nodeSize, {
              class: 'wysio-placeholder',
              'data-placeholder': text,
            }),
          ]);
        },
        attributes: (): Record<string, string> => {
          const text = editor.options.placeholder;
          return text ? { 'aria-placeholder': text } : {};
        },
      },
    }),
  ],
});
