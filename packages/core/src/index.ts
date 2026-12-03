export {
  createEditor,
  defaultToolbar,
  Editor,
  type ContentFormat,
  type EditorErrorInfo,
  type EditorEvents,
  type EditorMode,
  type EditorOptions,
} from './editor';
export {
  definePlugin,
  type ContentFormatHandler,
  type PluginContext,
  type ToolbarButton,
  type ToolbarButtonHandle,
  type ToolbarItem,
  type ToolbarSelect,
  type WysioPlugin,
} from './plugin';
export type { Content, JSONContent } from './content';
export { defaultMessages, type MessageKey, type Messages } from './messages';
export { availableLocales, registerLocale } from './i18n';
export { registerPlugin } from './registry';
export { autoInit, getEditor } from './auto-init';
export { nl } from './locales/nl';
export { fr } from './locales/fr';
export { sanitizeImageUrl, sanitizeUrl } from './url';
export { formatHTML } from './format-html';
export { fitCount, type ToolbarMode } from './toolbar/toolbar';
export { isMarkActive, findAncestor, getMarkRange, toggleList, toggleWrap } from './commands';
export * from './plugins';
export { defineWysioElement, type WysioEditorElement } from './web-component';

/** Package version, injected at build time. */
export const version: string = __WYSIO_VERSION__;
