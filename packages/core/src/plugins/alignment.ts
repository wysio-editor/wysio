import type { DOMOutputSpec, Node as PMNode, NodeSpec, TagParseRule } from 'prosemirror-model';
import type { Command, EditorState } from 'prosemirror-state';
import type { Editor } from '../editor';
import { icons } from '../icons';
import { definePlugin, type ToolbarButton } from '../plugin';
import { MenuPopover } from '../ui/menu';
import { getPopover } from '../ui/popover';

export const ALIGNMENTS = ['left', 'center', 'right', 'justify'] as const;
export type Alignment = (typeof ALIGNMENTS)[number];

/** Nodes that get an `align` attribute. */
const ALIGNABLE = ['paragraph', 'heading'];

/** Stored value: left is the default and stored as `null`. */
const toStored = (value: unknown): Exclude<Alignment, 'left'> | null =>
  value === 'center' || value === 'right' || value === 'justify' ? value : null;

/** Reads alignment from our class, an inline `text-align` (TinyMCE) or the legacy `align` attribute. */
function readAlign(dom: HTMLElement): Alignment | null {
  for (const align of ALIGNMENTS) {
    if (dom.classList.contains(`wysio-align-${align}`)) return align;
  }
  const value = (dom.style.textAlign || dom.getAttribute('align') || '').toLowerCase();
  return ALIGNMENTS.includes(value as Alignment) ? (value as Alignment) : null;
}

function addClass(out: DOMOutputSpec, className: string): DOMOutputSpec {
  if (!Array.isArray(out)) return out;
  const [tag, second, ...rest] = out as unknown[];
  const isAttrs =
    second !== null &&
    typeof second === 'object' &&
    !Array.isArray(second) &&
    !(typeof Node !== 'undefined' && second instanceof Node);
  if (isAttrs) {
    const attrs = { ...(second as Record<string, string>) };
    attrs.class = attrs.class ? `${attrs.class} ${className}` : className;
    return [tag, attrs, ...rest] as unknown as DOMOutputSpec;
  }
  return [
    tag,
    { class: className },
    ...(second === undefined ? [] : [second]),
    ...rest,
  ] as unknown as DOMOutputSpec;
}

/** Adds an `align` attribute to a textblock spec: parsed from HTML, output as a class. */
function withAlign(spec: NodeSpec): NodeSpec {
  const toDOM = spec.toDOM;
  return {
    ...spec,
    attrs: { ...spec.attrs, align: { default: null, validate: 'string|null' } },
    parseDOM: spec.parseDOM?.map((rule) => {
      if (!('tag' in rule)) return rule;
      const tagRule = rule as TagParseRule;
      return {
        ...tagRule,
        attrs: undefined,
        getAttrs: (dom: HTMLElement) => {
          const base = tagRule.getAttrs ? tagRule.getAttrs(dom) : null;
          if (base === false) return false;
          return { ...tagRule.attrs, ...base, align: toStored(readAlign(dom)) };
        },
      } as TagParseRule;
    }),
    toDOM: toDOM
      ? (node: PMNode) => {
          const out = toDOM(node);
          const align = toStored(node.attrs.align);
          return align ? addClass(out, `wysio-align-${align}`) : out;
        }
      : undefined,
  };
}

/** Textblocks in the selection that support alignment, with their positions. */
function alignableBlocks(state: EditorState): { node: PMNode; pos: number }[] {
  const blocks: { node: PMNode; pos: number }[] = [];
  for (const { $from, $to } of state.selection.ranges) {
    state.doc.nodesBetween($from.pos, $to.pos, (node, pos) => {
      if (node.isTextblock && 'align' in node.type.spec.attrs!) blocks.push({ node, pos });
      return !node.isTextblock;
    });
  }
  return blocks;
}

export function setAlignment(align: Alignment): Command {
  return (state, dispatch) => {
    const blocks = alignableBlocks(state);
    if (!blocks.length) return false;
    if (dispatch) {
      const tr = state.tr;
      const value = toStored(align);
      for (const { node, pos } of blocks)
        tr.setNodeMarkup(pos, undefined, { ...node.attrs, align: value });
      dispatch(tr.scrollIntoView());
    }
    return true;
  };
}

export function isAlignmentActive(state: EditorState, align: Alignment): boolean {
  const blocks = alignableBlocks(state);
  return (
    blocks.length > 0 &&
    blocks.every(({ node }) => (toStored(node.attrs.align) ?? 'left') === align)
  );
}

const SHORTCUTS: Record<Alignment, string> = {
  left: 'Mod-Shift-l',
  center: 'Mod-Shift-e',
  right: 'Mod-Shift-r',
  justify: 'Mod-Shift-j',
};

const itemName = (align: Alignment) => `align${align[0]!.toUpperCase()}${align.slice(1)}`;

/** Opens the alignment menu. */
export function openAlignmentMenu(editor: Editor): void {
  if (!editor.isEditable) return;
  getPopover(
    editor,
    'alignment',
    () =>
      new MenuPopover(
        editor,
        editor.t('align'),
        ALIGNMENTS.map((align) => ({
          id: itemName(align),
          label: editor.t(itemName(align)),
          icon: icons[itemName(align) as keyof typeof icons],
          run: (ed) => ed.exec(setAlignment(align)),
          isActive: (state) => isAlignmentActive(state, align),
          isEnabled: (state) => setAlignment(align)(state),
        })),
      ),
  ).open();
}

export const alignment = definePlugin({
  name: 'alignment',
  schema: {
    extendNodes: Object.fromEntries(ALIGNABLE.map((name) => [name, withAlign])),
  },
  keymap: () =>
    Object.fromEntries(ALIGNMENTS.map((align) => [SHORTCUTS[align], setAlignment(align)])),
  toolbarItems: ({ editor }) => {
    const items: Record<string, ToolbarButton> = {
      align: {
        label: editor.t('align'),
        icon: icons.alignLeft,
        run: openAlignmentMenu,
        popover: 'alignment',
        dropdown: true,
        // Show the current alignment, like word processors do.
        render: (state, button) => {
          const current = ALIGNMENTS.find((a) => isAlignmentActive(state, a)) ?? 'left';
          button.setIcon(icons[itemName(current) as keyof typeof icons]);
        },
        isActive: (state) => ALIGNMENTS.slice(1).some((a) => isAlignmentActive(state, a)),
        isEnabled: (state) => setAlignment('left')(state),
      },
    };
    for (const align of ALIGNMENTS) {
      items[itemName(align)] = {
        label: editor.t(itemName(align)),
        icon: icons[itemName(align) as keyof typeof icons],
        shortcut: SHORTCUTS[align],
        command: setAlignment(align),
        isActive: (state) => isAlignmentActive(state, align),
      };
    }
    return items;
  },
});
