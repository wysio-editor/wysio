import { wrappingInputRule } from 'prosemirror-inputrules';
import { liftListItem, sinkListItem, splitListItem } from 'prosemirror-schema-list';
import { findAncestor, toggleList } from '../commands';
import { icons } from '../icons';
import { definePlugin } from '../plugin';

const toStart = (value: unknown) => {
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) ? n : 1;
};

export const lists = definePlugin({
  name: 'lists',
  schema: {
    nodes: {
      bullet_list: {
        content: 'list_item+',
        group: 'block',
        parseDOM: [{ tag: 'ul' }],
        toDOM: () => ['ul', 0],
      },
      ordered_list: {
        attrs: { start: { default: 1, validate: 'number' } },
        content: 'list_item+',
        group: 'block',
        parseDOM: [
          {
            tag: 'ol',
            getAttrs: (dom) => ({
              start: toStart((dom as HTMLElement).getAttribute('start') ?? 1),
            }),
          },
        ],
        toDOM: (node) => {
          const start = toStart(node.attrs.start);
          return start === 1 ? ['ol', 0] : ['ol', { start: String(start) }, 0];
        },
      },
      list_item: {
        content: 'paragraph block*',
        defining: true,
        parseDOM: [{ tag: 'li' }],
        toDOM: () => ['li', 0],
      },
    },
  },
  keymap: ({ schema }) => {
    const item = schema.nodes.list_item!;
    const types = [schema.nodes.bullet_list!, schema.nodes.ordered_list!];
    return {
      Enter: splitListItem(item),
      Tab: sinkListItem(item),
      'Shift-Tab': liftListItem(item),
      'Mod-Shift-8': toggleList(types[0]!, item, types),
      'Mod-Shift-7': toggleList(types[1]!, item, types),
    };
  },
  inputRules: ({ schema }) => [
    wrappingInputRule(/^\s*([-+*])\s$/, schema.nodes.bullet_list!),
    wrappingInputRule(
      /^(\d+)\.\s$/,
      schema.nodes.ordered_list!,
      (match) => ({ start: toStart(match[1]) }),
      (match, node) => node.childCount + (node.attrs.start as number) === toStart(match[1]),
    ),
  ],
  toolbarItems: ({ schema, editor }) => {
    const item = schema.nodes.list_item!;
    const bullet = schema.nodes.bullet_list!;
    const ordered = schema.nodes.ordered_list!;
    const types = [bullet, ordered];
    const inList = (type: typeof bullet) => (state: Parameters<typeof findAncestor>[0]) =>
      findAncestor(state, types)?.node.type === type;
    return {
      bulletList: {
        label: editor.t('bulletList'),
        icon: icons.bulletList,
        shortcut: 'Mod-Shift-8',
        command: toggleList(bullet, item, types),
        isActive: inList(bullet),
      },
      orderedList: {
        label: editor.t('orderedList'),
        icon: icons.orderedList,
        shortcut: 'Mod-Shift-7',
        command: toggleList(ordered, item, types),
        isActive: inList(ordered),
      },
    };
  },
});
