import { toggleMark } from 'prosemirror-commands';
import { Fragment, type MarkSpec } from 'prosemirror-model';
import { isMarkActive } from '../commands';
import { icons } from '../icons';
import { definePlugin, type WysioPlugin } from '../plugin';

/** Defines a plugin for a simple formatting mark with a toggle button and shortcut. */
function markPlugin(name: keyof typeof icons, spec: MarkSpec, shortcut: string): WysioPlugin {
  return definePlugin({
    name,
    schema: { marks: { [name]: spec } },
    keymap: ({ schema }) => ({ [shortcut]: toggleMark(schema.marks[name]!) }),
    toolbarItems: ({ schema, editor }) => {
      const type = schema.marks[name]!;
      return {
        [name]: {
          label: editor.t(name),
          icon: icons[name],
          shortcut,
          command: toggleMark(type),
          isActive: (state) => isMarkActive(state, type),
        },
      };
    },
  });
}

const hasDecoration = (value: string, decoration: string) => value.includes(decoration) && null;

export const bold = markPlugin(
  'bold',
  {
    parseDOM: [
      { tag: 'strong' },
      // Google Docs wraps everything in <b style="font-weight:normal">.
      { tag: 'b', getAttrs: (node) => (node as HTMLElement).style.fontWeight !== 'normal' && null },
      { style: 'font-weight=400', clearMark: (m) => m.type.name === 'bold' },
      {
        style: 'font-weight',
        getAttrs: (v) => /^(bold(er)?|[5-9]\d{2,})$/.test(v as string) && null,
      },
    ],
    toDOM: () => ['strong', 0],
  },
  'Mod-b',
);

export const italic = markPlugin(
  'italic',
  {
    parseDOM: [
      { tag: 'em' },
      { tag: 'i' },
      { style: 'font-style=italic' },
      { style: 'font-style=normal', clearMark: (m) => m.type.name === 'italic' },
    ],
    toDOM: () => ['em', 0],
  },
  'Mod-i',
);

export const underline = markPlugin(
  'underline',
  {
    parseDOM: [
      { tag: 'u' },
      // Not consuming: `text-decoration: underline line-through` is also a strike.
      {
        style: 'text-decoration',
        getAttrs: (v) => hasDecoration(v as string, 'underline'),
        consuming: false,
      },
      {
        style: 'text-decoration-line',
        getAttrs: (v) => hasDecoration(v as string, 'underline'),
        consuming: false,
      },
    ],
    toDOM: () => ['u', 0],
  },
  'Mod-u',
);

export const strike = markPlugin(
  'strike',
  {
    parseDOM: [
      { tag: 's' },
      { tag: 'del' },
      { tag: 'strike' },
      { style: 'text-decoration', getAttrs: (v) => hasDecoration(v as string, 'line-through') },
      {
        style: 'text-decoration-line',
        getAttrs: (v) => hasDecoration(v as string, 'line-through'),
      },
    ],
    toDOM: () => ['s', 0],
  },
  'Mod-Shift-x',
);

export const code = markPlugin(
  'code',
  {
    code: true,
    parseDOM: [
      {
        tag: 'code',
        // The text exactly as written: spaces and tabs are significant in code (the
        // default parser collapses them, which lost indentation in Markdown code blocks).
        getContent: (dom, schema) => {
          const text = (dom.textContent ?? '').replace(/\r\n?|\n/g, ' ');
          return text ? Fragment.from(schema.text(text)) : Fragment.empty;
        },
      },
    ],
    toDOM: () => ['code', 0],
  },
  'Mod-e',
);
