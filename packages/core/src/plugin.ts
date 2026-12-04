import type { InputRule } from 'prosemirror-inputrules';
import type { MarkSpec, Node as PMNode, NodeSpec, Schema } from 'prosemirror-model';
import type { Command, EditorState, Plugin } from 'prosemirror-state';
import type { Editor } from './editor';

export interface PluginContext {
  schema: Schema;
  editor: Editor;
}

interface ToolbarItemBase {
  /** Accessible label and tooltip (already translated). Give this or `labelKey`. */
  label?: string;
  /** Message key for the label, translated by the toolbar (e.g. for custom items). */
  labelKey?: string;
  /** Whether the item can be used in the current state. Defaults to the command's dry run. */
  isEnabled?: (state: EditorState, editor: Editor) => boolean;
  /**
   * Keep the item usable in source mode and when the editor is read-only (e.g. the
   * source toggle itself). Other items are disabled then.
   */
  availableInSourceMode?: boolean;
}

export interface ToolbarButton extends ToolbarItemBase {
  type?: 'button';
  /** Trusted HTML (usually an inline SVG). */
  icon: string;
  /** Keyboard shortcut in ProseMirror notation, shown in the tooltip, e.g. `Mod-b`. */
  shortcut?: string;
  /** ProseMirror command to run. Focus returns to the editor afterwards. */
  command?: Command;
  /** Custom action, for items that open UI (e.g. the link dialog). */
  run?: (editor: Editor) => void;
  /** When given, the button is a toggle and reflects this state through `aria-pressed`. */
  isActive?: (state: EditorState) => boolean;
  /**
   * Key of the popover this button opens. The button then gets `aria-haspopup="dialog"`
   * and an `aria-expanded` that follows the popover.
   *
   * @internal For the built-in items; not covered by semver (see API.md).
   */
  popover?: string;
  /** Show a dropdown caret (for buttons that open a chooser). */
  dropdown?: boolean;
  /** Updates the button on every state change, e.g. to show the current colour. */
  render?: (state: EditorState, button: ToolbarButtonHandle) => void;
}

/** What `render` can change on a toolbar button. */
export interface ToolbarButtonHandle {
  readonly el: HTMLButtonElement;
  /** Replaces the icon (trusted HTML); a no-op when unchanged. */
  setIcon: (html: string) => void;
}

export interface ToolbarSelect extends ToolbarItemBase {
  type: 'select';
  options: { value: string; label: string }[];
  /** Current value, or `''` when the selection does not match any option. */
  getValue: (state: EditorState) => string;
  onSelect: (editor: Editor, value: string) => void;
}

export type ToolbarItem = ToolbarButton | ToolbarSelect;

/** A text format a plugin can read and write (e.g. Markdown). */
export interface ContentFormatHandler {
  /** Parses text into a document. The editor sanitises the result like HTML input. */
  parse: (text: string, schema: Schema) => PMNode;
  serialize: (doc: PMNode) => string;
}

export interface WysioPlugin {
  /** Unique name. */
  name: string;
  /** Nodes and marks this plugin adds to the schema. Order matters (see ProseMirror docs). */
  schema?: {
    nodes?: Record<string, NodeSpec>;
    marks?: Record<string, MarkSpec>;
    /**
     * Changes node specs defined by other plugins (e.g. adding an attribute to
     * `paragraph`). Applied after all nodes are collected; missing nodes are skipped.
     */
    extendNodes?: Record<string, (spec: NodeSpec) => NodeSpec>;
  };
  /** Toolbar items, keyed by the name used in the `toolbar` option. */
  toolbarItems?: (ctx: PluginContext) => Record<string, ToolbarItem>;
  /** Key bindings, in ProseMirror notation (`Mod-b`, `Shift-Enter`). */
  keymap?: (ctx: PluginContext) => Record<string, Command>;
  /** Markdown-style input rules. */
  inputRules?: (ctx: PluginContext) => InputRule[];
  /** Text formats this plugin adds, keyed by name (e.g. `markdown`). */
  formats?: (ctx: PluginContext) => Record<string, ContentFormatHandler>;
  /** Any other ProseMirror plugins. */
  prosemirrorPlugins?: (ctx: PluginContext) => Plugin[];
}

/** Identity helper that gives plugin definitions full type checking. */
export function definePlugin(plugin: WysioPlugin): WysioPlugin {
  return plugin;
}
