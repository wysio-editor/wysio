import { toggleMark } from 'prosemirror-commands';
import type { MarkType } from 'prosemirror-model';
import { Plugin, type Command, type EditorState } from 'prosemirror-state';
import type { Editor } from '../editor';
import { icons } from '../icons';
import { definePlugin, type WysioPlugin } from '../plugin';
import { getPopover, Popover } from '../ui/popover';

export interface PaletteColor {
  /**
   * Identifier (`a-z`, digits, `-`): used in the class (`wysio-color-{name}`) and for the
   * label (`color.{name}` message, or the name itself).
   */
  name: string;
  /** Hex colour: `#rgb` or `#rrggbb`. */
  value: string;
  /**
   * Hex colour for the dark theme (`data-theme="dark"`, or `"auto"` with a dark OS
   * setting). Without it, `value` is used in both themes.
   */
  dark?: string;
  /** Label override. */
  label?: string;
}

export interface ColorOptions {
  /** The only colours that are accepted, in picker order. */
  colors?: readonly PaletteColor[];
}

export const DEFAULT_TEXT_COLORS: readonly PaletteColor[] = [
  { name: 'gray', value: '#868e96', dark: '#adb5bd' },
  { name: 'red', value: '#e03131', dark: '#ff6b6b' },
  { name: 'orange', value: '#e8590c', dark: '#ff922b' },
  { name: 'green', value: '#2f9e44', dark: '#51cf66' },
  { name: 'teal', value: '#0c8599', dark: '#22b8cf' },
  { name: 'blue', value: '#1971c2', dark: '#4dabf7' },
  { name: 'violet', value: '#6741d9', dark: '#9775fa' },
  { name: 'pink', value: '#c2255c', dark: '#f06595' },
];

export const DEFAULT_HIGHLIGHT_COLORS: readonly PaletteColor[] = [
  { name: 'yellow', value: '#ffec99' },
  { name: 'green', value: '#b2f2bb' },
  { name: 'blue', value: '#a5d8ff' },
  { name: 'pink', value: '#fcc2d7' },
  { name: 'orange', value: '#ffd8a8' },
  { name: 'violet', value: '#d0bfff' },
  { name: 'red', value: '#ffc9c9' },
  { name: 'gray', value: '#e9ecef' },
];

const hex2 = (n: number) => n.toString(16).padStart(2, '0');

/** `#abc`, `#aabbcc` or `rgb(…)`/`rgba(…, 1)` → `#aabbcc`; anything else → `null`. */
export function normalizeColor(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const v = value.trim().toLowerCase();
  let m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(v);
  if (m) return `#${m[1]}${m[1]}${m[2]}${m[2]}${m[3]}${m[3]}`;
  if (/^#[0-9a-f]{6}$/.test(v)) return v;
  m = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*(1|1\.0+)\s*)?\)$/.exec(v);
  if (m) {
    const parts = [m[1], m[2], m[3]].map(Number);
    if (parts.every((n) => n <= 255)) return `#${parts.map(hex2).join('')}`;
  }
  return null;
}

const NAME = /^[a-z][a-z0-9-]*$/;

function createPalette(colors: readonly PaletteColor[]) {
  const entries = colors.map((c) => {
    const value = normalizeColor(c.value);
    const dark = c.dark === undefined ? undefined : normalizeColor(c.dark);
    if (!value || dark === null || !NAME.test(c.name)) {
      throw new Error(`[wysio] Invalid palette colour "${c.name}" (${c.value}).`);
    }
    return { ...c, value, ...(dark ? { dark } : {}) };
  });
  const byName = new Map(entries.map((c) => [c.name, c]));
  const byValue = new Map(entries.map((c) => [c.value, c.name]));
  return {
    colors: entries,
    /** The palette name for a stored name, or null. */
    name: (value: unknown) => (typeof value === 'string' && byName.has(value) ? value : null),
    /** The palette name for a CSS colour value, or null when it is not in the palette. */
    fromCSS: (value: unknown) => byValue.get(normalizeColor(value) ?? '') ?? null,
    /** The palette name in a `{prefix}{name}` class on the element, or null. */
    fromClass: (el: HTMLElement, prefix: string) => {
      for (const cls of el.classList) {
        if (cls.startsWith(prefix) && byName.has(cls.slice(prefix.length))) {
          return cls.slice(prefix.length);
        }
      }
      return null;
    },
    value: (name: string) => byName.get(name)?.value ?? null,
  };
}

/**
 * CSS rules for a custom palette, for pages that display editor content (and for the
 * editor itself). The default palettes are already in `wysio/style.css`.
 */
export function paletteCSS(kind: 'text' | 'highlight', colors: readonly PaletteColor[]): string {
  return paletteRules(kind, createPalette(colors)).join('\n');
}

/** Dark text on light highlights, light text on dark ones (WCAG relative luminance). */
export function highlightTextColor(background: string): string {
  const hex = normalizeColor(background) ?? '#ffffff';
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  // Contrast with #1f2328 (luminance ≈ 0.016) vs with white.
  return (luminance + 0.05) / 0.066 >= 1.05 / (luminance + 0.05) ? '#1f2328' : '#ffffff';
}

/** Selectors under which the dark theme applies, as in prose.css. */
const DARK_SCOPE = "[data-theme='dark']";
const AUTO_SCOPE = "[data-theme='auto']";
/** data-theme="light" inside a dark or auto theme: back to the light value. */
const LIGHT = "[data-theme='light']";

function paletteRules(kind: 'text' | 'highlight', palette: Palette): string[] {
  const declarations = (value: string) =>
    kind === 'text'
      ? `color: ${value};`
      : `background-color: ${value}; --wysio-highlight-fg: ${highlightTextColor(value)};`;
  const prefix = kind === 'text' ? 'wysio-color-' : 'wysio-highlight-';
  const rules = palette.colors.map((c) => `.${prefix}${c.name} { ${declarations(c.value)} }`);
  for (const c of palette.colors) {
    if (!c.dark) continue;
    rules.push(`${DARK_SCOPE} .${prefix}${c.name} { ${declarations(c.dark)} }`);
    rules.push(
      `@media (prefers-color-scheme: dark) { ${AUTO_SCOPE} .${prefix}${c.name} { ${declarations(c.dark)} } }`,
    );
  }
  for (const c of palette.colors) {
    if (!c.dark) continue;
    rules.push(`${DARK_SCOPE} ${LIGHT} .${prefix}${c.name} { ${declarations(c.value)} }`);
    rules.push(
      `@media (prefers-color-scheme: dark) { ${AUTO_SCOPE} ${LIGHT} .${prefix}${c.name} { ${declarations(c.value)} } }`,
    );
  }
  return rules;
}

interface PaletteSheet {
  rules: Set<string>;
  insert: (rule: string) => void;
}

const paletteSheets = new WeakMap<Document, PaletteSheet>();

/**
 * Adds CSS rules for a custom palette to the document, once per rule. Uses a
 * constructed stylesheet where supported, which a strict Content Security Policy
 * allows (unlike an inline <style>, the fallback for older browsers).
 */
function installPaletteRules(doc: Document, rules: readonly string[]): void {
  let sheet = paletteSheets.get(doc);
  if (!sheet) {
    const Sheet = doc.defaultView?.CSSStyleSheet;
    let insert: (rule: string) => void;
    if (Sheet && Array.isArray(doc.adoptedStyleSheets)) {
      const css = new Sheet();
      doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, css];
      insert = (rule) => css.insertRule(rule, css.cssRules.length);
    } else {
      const style = doc.createElement('style');
      style.dataset.wysioPalette = '';
      doc.head.append(style);
      insert = (rule) => style.append(`${rule}\n`);
    }
    sheet = { rules: new Set(), insert };
    paletteSheets.set(doc, sheet);
  }
  for (const rule of rules) {
    if (sheet.rules.has(rule)) continue;
    sheet.rules.add(rule);
    sheet.insert(rule);
  }
}

/**
 * Custom palettes need their CSS in the page; the default ones are in `wysio/style.css`.
 * Note that the rules are global: two editors that give the same name different
 * values share one of them.
 */
function paletteStyles(kind: 'text' | 'highlight', palette: Palette, custom: boolean): Plugin[] {
  if (!custom) return [];
  const rules = paletteRules(kind, palette);
  return [
    new Plugin({
      view: (view) => {
        installPaletteRules(view.dom.ownerDocument, rules);
        return {};
      },
    }),
  ];
}

type Palette = ReturnType<typeof createPalette>;

/** Colours the bar under the toolbar icon with the colour at the selection. */
function showColor(el: HTMLElement, palette: Palette, name: string | null): void {
  const value = name ? palette.value(name) : null;
  if (value) el.style.setProperty('--wysio-icon-accent', value);
  else el.style.removeProperty('--wysio-icon-accent');
}

export function setColorMark(type: MarkType, color: string): Command {
  return (state, dispatch) => {
    if (!toggleMark(type)(state)) return false;
    if (dispatch) {
      const mark = type.create({ color });
      const tr = state.tr;
      if (state.selection.empty) tr.addStoredMark(mark);
      else
        for (const { $from, $to } of state.selection.ranges) tr.addMark($from.pos, $to.pos, mark);
      dispatch(tr.scrollIntoView());
    }
    return true;
  };
}

export function removeColorMark(type: MarkType): Command {
  return (state, dispatch) => {
    if (dispatch) {
      const tr = state.tr;
      if (state.selection.empty) tr.removeStoredMark(type);
      else
        for (const { $from, $to } of state.selection.ranges)
          tr.removeMark($from.pos, $to.pos, type);
      dispatch(tr.scrollIntoView());
    }
    return true;
  };
}

/** The colour name of `type` at the selection, when it is the same everywhere. */
export function activeColor(state: EditorState, type: MarkType): string | null {
  const { empty, $from, from, to } = state.selection;
  if (empty)
    return (type.isInSet(state.storedMarks ?? $from.marks())?.attrs.color as string) ?? null;
  let color: string | null | undefined;
  let mixed = false;
  state.doc.nodesBetween(from, to, (node) => {
    if (!node.isText) return;
    const c = (type.isInSet(node.marks)?.attrs.color as string | undefined) ?? null;
    if (color === undefined) color = c;
    else if (color !== c) mixed = true;
  });
  return mixed ? null : (color ?? null);
}

const colorLabel = (editor: Editor, color: PaletteColor) => {
  if (color.label) return color.label;
  const key = `color.${color.name}`;
  const text = editor.t(key);
  return text === key ? color.name : text;
};

const COLUMNS = 4;

class PalettePopover extends Popover {
  private swatches: { button: HTMLButtonElement; value: string }[] = [];

  constructor(
    editor: Editor,
    label: string,
    private type: MarkType,
    palette: Palette,
    removeLabel: string,
    swatchStyle: 'text' | 'background',
  ) {
    super(editor, label);
    const doc = editor.dom.ownerDocument;
    const grid = doc.createElement('div');
    grid.className = 'wysio-palette';
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', label);
    for (const color of palette.colors) {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = `wysio-swatch wysio-swatch-${swatchStyle}`;
      button.style.setProperty('--wysio-swatch', color.value);
      button.setAttribute('aria-label', colorLabel(editor, color));
      button.title = colorLabel(editor, color);
      button.setAttribute('aria-pressed', 'false');
      button.tabIndex = -1;
      if (swatchStyle === 'text') button.textContent = 'A';
      button.addEventListener('click', () => this.apply(color.name));
      grid.appendChild(button);
      this.swatches.push({ button, value: color.name });
    }
    grid.addEventListener('keydown', this.onKey);

    const remove = doc.createElement('button');
    remove.type = 'button';
    remove.className = 'wysio-button wysio-palette-remove';
    remove.dataset.action = 'remove';
    remove.textContent = removeLabel;
    remove.addEventListener('click', () => {
      this.close(false);
      this.editor.exec(removeColorMark(this.type));
    });
    this.dom.append(grid, remove);
  }

  open(): void {
    const { state } = this.editor.view;
    const current = activeColor(state, this.type);
    let focus = this.swatches[0];
    for (const swatch of this.swatches) {
      const on = swatch.value === current;
      swatch.button.setAttribute('aria-pressed', String(on));
      if (on) focus = swatch;
    }
    for (const swatch of this.swatches) swatch.button.tabIndex = swatch === focus ? 0 : -1;
    this.show(state.selection.from, focus?.button ?? this.dom);
  }

  private apply(name: string): void {
    this.close(false);
    this.editor.exec(setColorMark(this.type, name));
  }

  private onKey = (e: KeyboardEvent) => {
    const buttons = this.swatches.map((s) => s.button);
    const index = buttons.indexOf(e.target as HTMLButtonElement);
    if (index === -1) return;
    const moves: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: COLUMNS,
      ArrowUp: -COLUMNS,
    };
    let next: number | null = null;
    if (e.key in moves) next = Math.min(buttons.length - 1, Math.max(0, index + moves[e.key]!));
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = buttons.length - 1;
    if (next === null) return;
    e.preventDefault();
    buttons.forEach((b, i) => (b.tabIndex = i === next ? 0 : -1));
    buttons[next]?.focus();
  };
}

/** Text colour, limited to a palette. Output: `<span class="wysio-color-{name}">`. */
export function textColor(options: ColorOptions = {}): WysioPlugin {
  const palette = createPalette(options.colors ?? DEFAULT_TEXT_COLORS);
  return definePlugin({
    name: 'textColor',
    prosemirrorPlugins: () => paletteStyles('text', palette, options.colors !== undefined),
    schema: {
      marks: {
        text_color: {
          attrs: { color: { validate: 'string' } },
          parseDOM: [
            {
              tag: 'span',
              getAttrs: (dom) => {
                const color = palette.fromClass(dom as HTMLElement, 'wysio-color-');
                return color ? { color } : false;
              },
            },
            {
              style: 'color',
              getAttrs: (value) => {
                const color = palette.fromCSS(value);
                return color ? { color } : false;
              },
            },
          ],
          toDOM: (mark) => {
            const color = palette.name(mark.attrs.color);
            return ['span', color ? { class: `wysio-color-${color}` } : {}, 0];
          },
        },
      },
    },
    toolbarItems: ({ schema, editor }) => {
      const type = schema.marks.text_color!;
      return {
        textColor: {
          label: editor.t('textColor'),
          icon: icons.textColor,
          popover: 'textColor',
          dropdown: true,
          render: (state, button) => showColor(button.el, palette, activeColor(state, type)),
          run: (ed) =>
            getPopover(
              ed,
              'textColor',
              () =>
                new PalettePopover(
                  ed,
                  ed.t('textColor'),
                  type,
                  palette,
                  ed.t('color.remove'),
                  'text',
                ),
            ).open(),
          isActive: (state) => activeColor(state, type) !== null,
          isEnabled: (state) => toggleMark(type)(state),
        },
      };
    },
  });
}

/** Highlight, limited to a palette. Output: `<mark class="wysio-highlight-{name}">`. */
export function highlight(options: ColorOptions = {}): WysioPlugin {
  const palette = createPalette(options.colors ?? DEFAULT_HIGHLIGHT_COLORS);
  const fallback = palette.colors[0]?.name;
  return definePlugin({
    name: 'highlight',
    prosemirrorPlugins: () => paletteStyles('highlight', palette, options.colors !== undefined),
    schema: {
      marks: {
        highlight: {
          attrs: { color: { validate: 'string' } },
          parseDOM: [
            {
              tag: 'mark',
              getAttrs: (dom) => {
                const el = dom as HTMLElement;
                const color =
                  palette.fromClass(el, 'wysio-highlight-') ??
                  palette.fromCSS(el.style.backgroundColor) ??
                  fallback;
                return color ? { color } : false;
              },
            },
            {
              style: 'background-color',
              getAttrs: (value) => {
                const color = palette.fromCSS(value);
                return color ? { color } : false;
              },
            },
          ],
          toDOM: (mark) => {
            const color = palette.name(mark.attrs.color);
            return ['mark', color ? { class: `wysio-highlight-${color}` } : {}, 0];
          },
        },
      },
    },
    toolbarItems: ({ schema, editor }) => {
      const type = schema.marks.highlight!;
      return {
        highlight: {
          label: editor.t('highlight'),
          icon: icons.highlight,
          popover: 'highlight',
          dropdown: true,
          render: (state, button) => showColor(button.el, palette, activeColor(state, type)),
          run: (ed) =>
            getPopover(
              ed,
              'highlight',
              () =>
                new PalettePopover(
                  ed,
                  ed.t('highlight'),
                  type,
                  palette,
                  ed.t('highlight.remove'),
                  'background',
                ),
            ).open(),
          isActive: (state) => activeColor(state, type) !== null,
          isEnabled: (state) => toggleMark(type)(state),
        },
      };
    },
  });
}
