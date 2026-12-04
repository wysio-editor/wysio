import { alignment } from './alignment';
import { base } from './base';
import { blockquote, hardBreak, horizontalRule } from './blocks';
import { clearFormattingPlugin } from './clear-formatting';
import { highlight, textColor } from './color';
import { heading } from './heading';
import { history } from './history';
import { image } from './image';
import { link } from './link';
import { lists } from './lists';
import { bold, code, italic, strike, underline } from './marks';
import { paste } from './paste';
import { placeholder } from './placeholder';
import { source } from './source';
import { table } from './table';

export {
  alignment,
  base,
  blockquote,
  bold,
  code,
  hardBreak,
  heading,
  highlight,
  history,
  horizontalRule,
  image,
  italic,
  link,
  lists,
  paste,
  placeholder,
  source,
  strike,
  table,
  textColor,
  underline,
};
export {
  DEFAULT_IMAGE_TYPES,
  IMAGE_ALIGNMENTS,
  insertImage,
  openImageDialog,
  removeImage,
  uploadImages,
  type ImageAlign,
  type ImageAttrs,
  type ImageOptions,
  type UploadContext,
  type UploadHandler,
  type UploadResult,
} from './image';
export { createTable, insertTable, MAX_TABLE_SIZE, openTableMenu, toggleHeaderRow } from './table';
export { cleanPastedHTML } from './paste';
export { toggleSourceView } from './source';
export {
  ALIGNMENTS,
  isAlignmentActive,
  openAlignmentMenu,
  setAlignment,
  type Alignment,
} from './alignment';
export {
  activeColor,
  DEFAULT_HIGHLIGHT_COLORS,
  DEFAULT_TEXT_COLORS,
  highlightTextColor,
  normalizeColor,
  paletteCSS,
  removeColorMark,
  setColorMark,
  type ColorOptions,
  type PaletteColor,
} from './color';
export { clearFormatting, clearFormattingPlugin, FORMATTING_ATTRIBUTES } from './clear-formatting';
export { openLinkDialog, removeLink, setLink, type LinkAttrs } from './link';

/**
 * Built-in plugins, in schema order. Mark order decides nesting in the output:
 * link is outermost, code innermost.
 */
export const defaultPlugins = [
  base,
  heading,
  blockquote,
  lists,
  horizontalRule,
  table,
  hardBreak,
  image(),
  link,
  bold,
  italic,
  underline,
  strike,
  code,
  textColor(),
  highlight(),
  alignment,
  clearFormattingPlugin,
  paste,
  source,
  history,
  placeholder,
];
