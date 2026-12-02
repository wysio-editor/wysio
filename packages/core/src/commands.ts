import type { Mark, MarkType, NodeType, ResolvedPos } from 'prosemirror-model';
import { lift, wrapIn } from 'prosemirror-commands';
import { liftListItem, wrapInList } from 'prosemirror-schema-list';
import type { Command, EditorState } from 'prosemirror-state';

export function isMarkActive(state: EditorState, type: MarkType): boolean {
  const { from, to, empty, $from } = state.selection;
  if (empty) return !!type.isInSet(state.storedMarks ?? $from.marks());
  return state.doc.rangeHasMark(from, to, type);
}

/** Nearest ancestor of the selection start whose type is one of `types`. */
export function findAncestor(state: EditorState, types: readonly NodeType[]) {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (types.includes(node.type)) return { node, depth, pos: $from.before(depth) };
  }
  return null;
}

/** Toggles between `listType`, the other list type(s) and no list. */
export function toggleList(listType: NodeType, itemType: NodeType, listTypes: NodeType[]): Command {
  return (state, dispatch) => {
    const list = findAncestor(state, listTypes);
    if (!list) return wrapInList(listType)(state, dispatch);
    if (list.node.type === listType) return liftListItem(itemType)(state, dispatch);
    if (dispatch) dispatch(state.tr.setNodeMarkup(list.pos, listType).scrollIntoView());
    return true;
  };
}

export function toggleWrap(type: NodeType): Command {
  return (state, dispatch) =>
    findAncestor(state, [type]) ? lift(state, dispatch) : wrapIn(type)(state, dispatch);
}

/** The full extent of the mark of `type` around `$pos`, if any. */
export function getMarkRange(
  $pos: ResolvedPos,
  type: MarkType,
): { from: number; to: number; mark: Mark } | null {
  const parent = $pos.parent;
  let found = parent.childAfter($pos.parentOffset);
  let mark = found.node ? type.isInSet(found.node.marks) : undefined;
  if (!mark) {
    found = parent.childBefore($pos.parentOffset);
    mark = found.node ? type.isInSet(found.node.marks) : undefined;
    if (!mark || !found.node) return null;
  }
  const start = $pos.start();
  let startIndex = found.index;
  let from = start + found.offset;
  while (startIndex > 0 && mark.isInSet(parent.child(startIndex - 1).marks)) {
    startIndex--;
    from -= parent.child(startIndex).nodeSize;
  }
  let endIndex = found.index + 1;
  let to = start + found.offset + parent.child(found.index).nodeSize;
  while (endIndex < parent.childCount && mark.isInSet(parent.child(endIndex).marks)) {
    to += parent.child(endIndex).nodeSize;
    endIndex++;
  }
  return { from, to, mark };
}
