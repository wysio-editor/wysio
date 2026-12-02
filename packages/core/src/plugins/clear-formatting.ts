import type { Command } from 'prosemirror-state';
import { icons } from '../icons';
import { definePlugin } from '../plugin';

/** Block attributes that count as formatting and are reset by {@link clearFormatting}. */
export const FORMATTING_ATTRIBUTES = ['align'];

/** Marks that are content rather than formatting and are kept. */
const KEEP_MARKS = new Set(['link']);

/**
 * Removes all formatting marks (links are kept) and resets formatting attributes such
 * as alignment on the blocks in the selection. Returns false when there is nothing to clear.
 */
export const clearFormatting: Command = (state, dispatch) => {
  const tr = state.tr;
  let changed = false;
  const marks = Object.values(state.schema.marks).filter((type) => !KEEP_MARKS.has(type.name));

  const resetBlock = (pos: number) => {
    const node = tr.doc.nodeAt(pos);
    if (!node) return;
    const reset: Record<string, unknown> = {};
    for (const attr of FORMATTING_ATTRIBUTES) {
      if (attr in node.type.spec.attrs! && node.attrs[attr] != null) reset[attr] = null;
    }
    if (Object.keys(reset).length) {
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...reset });
      changed = true;
    }
  };

  for (const { $from, $to } of state.selection.ranges) {
    const from = $from.pos;
    const to = $to.pos;
    for (const type of marks) {
      if (from < to && state.doc.rangeHasMark(from, to, type)) {
        tr.removeMark(from, to, type);
        changed = true;
      }
    }
    if (from === to) {
      if ($from.depth > 0) resetBlock($from.before());
    } else {
      state.doc.nodesBetween(from, to, (node, pos) => {
        if (node.isTextblock) resetBlock(pos);
        return !node.isTextblock;
      });
    }
  }

  if (state.selection.empty) {
    const stored = state.storedMarks ?? state.selection.$from.marks();
    if (stored.some((m) => !KEEP_MARKS.has(m.type.name))) {
      tr.setStoredMarks(stored.filter((m) => KEEP_MARKS.has(m.type.name)));
      changed = true;
    }
  }

  if (!changed) return false;
  if (dispatch) dispatch(tr.scrollIntoView());
  return true;
};

export const clearFormattingPlugin = definePlugin({
  name: 'clearFormatting',
  keymap: () => ({ 'Mod-\\': clearFormatting }),
  toolbarItems: ({ editor }) => ({
    clearFormatting: {
      label: editor.t('clearFormatting'),
      icon: icons.clearFormatting,
      shortcut: 'Mod-\\',
      command: clearFormatting,
    },
  }),
});
