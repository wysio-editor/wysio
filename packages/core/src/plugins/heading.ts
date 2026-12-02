import { setBlockType } from 'prosemirror-commands';
import { textblockTypeInputRule } from 'prosemirror-inputrules';
import type { Command } from 'prosemirror-state';
import { definePlugin } from '../plugin';

export const HEADING_LEVELS = [1, 2, 3, 4] as const;

const clampLevel = (level: unknown) => Math.min(4, Math.max(1, Math.trunc(Number(level)) || 1));

export const heading = definePlugin({
  name: 'heading',
  schema: {
    nodes: {
      heading: {
        attrs: { level: { default: 1, validate: 'number' } },
        content: 'inline*',
        group: 'block',
        defining: true,
        parseDOM: [
          ...HEADING_LEVELS.map((level) => ({ tag: `h${level}`, attrs: { level } })),
          { tag: 'h5', attrs: { level: 4 } },
          { tag: 'h6', attrs: { level: 4 } },
        ],
        toDOM: (node) => [`h${clampLevel(node.attrs.level)}`, 0],
      },
    },
  },
  keymap: ({ schema }) => {
    const keys: Record<string, Command> = { 'Mod-Alt-0': setBlockType(schema.nodes.paragraph!) };
    for (const level of HEADING_LEVELS) {
      keys[`Mod-Alt-${level}`] = setBlockType(schema.nodes.heading!, { level });
    }
    return keys;
  },
  inputRules: ({ schema }) => [
    textblockTypeInputRule(/^(#{1,4})\s$/, schema.nodes.heading!, (match) => ({
      level: match[1]!.length,
    })),
  ],
  toolbarItems: ({ schema, editor }) => {
    const { paragraph, heading } = schema.nodes as Required<typeof schema.nodes>;
    return {
      heading: {
        type: 'select',
        label: editor.t('heading'),
        options: [
          { value: 'p', label: editor.t('paragraph') },
          ...HEADING_LEVELS.map((level) => ({
            value: `h${level}`,
            label: editor.t(`heading${level}`),
          })),
        ],
        getValue: (state) => {
          const { $from, $to } = state.selection;
          const block = $from.parent;
          if (!$from.sameParent($to) && block !== $to.parent) return '';
          if (block.type === paragraph) return 'p';
          if (block.type === heading) return `h${block.attrs.level}`;
          return '';
        },
        isEnabled: (state) =>
          setBlockType(paragraph!)(state) || setBlockType(heading!, { level: 1 })(state),
        onSelect: (ed, value) => {
          const command =
            value === 'p'
              ? setBlockType(paragraph!)
              : setBlockType(heading!, { level: clampLevel(value.slice(1)) });
          ed.exec(command);
        },
      },
    };
  },
});
