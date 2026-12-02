import { chainCommands, exitCode } from 'prosemirror-commands';
import { InputRule, wrappingInputRule } from 'prosemirror-inputrules';
import type { Command } from 'prosemirror-state';
import { findAncestor, toggleWrap } from '../commands';
import { icons } from '../icons';
import { definePlugin } from '../plugin';

export const blockquote = definePlugin({
  name: 'blockquote',
  schema: {
    nodes: {
      blockquote: {
        content: 'block+',
        group: 'block',
        defining: true,
        parseDOM: [{ tag: 'blockquote' }],
        toDOM: () => ['blockquote', 0],
      },
    },
  },
  keymap: ({ schema }) => ({ 'Mod-Shift-b': toggleWrap(schema.nodes.blockquote!) }),
  inputRules: ({ schema }) => [wrappingInputRule(/^\s*>\s$/, schema.nodes.blockquote!)],
  toolbarItems: ({ schema, editor }) => {
    const type = schema.nodes.blockquote!;
    return {
      blockquote: {
        label: editor.t('blockquote'),
        icon: icons.blockquote,
        shortcut: 'Mod-Shift-b',
        command: toggleWrap(type),
        isActive: (state) => !!findAncestor(state, [type]),
      },
    };
  },
});

export const horizontalRule = definePlugin({
  name: 'horizontalRule',
  schema: {
    nodes: {
      horizontal_rule: {
        group: 'block',
        parseDOM: [{ tag: 'hr' }],
        toDOM: () => ['hr'],
      },
    },
  },
  inputRules: ({ schema }) => [
    new InputRule(/^(?:---|___|\*\*\*)$/, (state, _match, start, end) => {
      const $start = state.doc.resolve(start);
      const hr = schema.nodes.horizontal_rule!.create();
      if (!$start.parent.isTextblock || $start.parent.content.size !== end - start + 1) return null;
      return state.tr.replaceRangeWith($start.before(), $start.after(), hr).scrollIntoView();
    }),
  ],
  toolbarItems: ({ schema, editor }) => {
    const type = schema.nodes.horizontal_rule!;
    const insert: Command = (state, dispatch) => {
      if (
        !state.selection.$from.parent.canReplaceWith(0, 0, type) &&
        !state.selection.$from.parent.isTextblock
      ) {
        return false;
      }
      if (dispatch) dispatch(state.tr.replaceSelectionWith(type.create()).scrollIntoView());
      return true;
    };
    return {
      horizontalRule: {
        label: editor.t('horizontalRule'),
        icon: icons.horizontalRule,
        command: insert,
      },
    };
  },
});

export const hardBreak = definePlugin({
  name: 'hardBreak',
  schema: {
    nodes: {
      hard_break: {
        inline: true,
        group: 'inline',
        selectable: false,
        parseDOM: [{ tag: 'br' }],
        toDOM: () => ['br'],
      },
    },
  },
  keymap: ({ schema }) => {
    const type = schema.nodes.hard_break!;
    const insert: Command = (state, dispatch) => {
      if (dispatch) dispatch(state.tr.replaceSelectionWith(type.create()).scrollIntoView());
      return true;
    };
    const cmd = chainCommands(exitCode, insert);
    return { 'Shift-Enter': cmd, 'Mod-Enter': cmd };
  },
});
