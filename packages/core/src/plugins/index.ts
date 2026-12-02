import { base } from './base';
import { blockquote, hardBreak, horizontalRule } from './blocks';
import { heading } from './heading';
import { history } from './history';
import { image } from './image';
import { link } from './link';
import { lists } from './lists';
import { bold, code, italic, strike, underline } from './marks';
import { placeholder } from './placeholder';

export {
  base,
  blockquote,
  bold,
  code,
  hardBreak,
  heading,
  history,
  horizontalRule,
  image,
  italic,
  link,
  lists,
  placeholder,
  strike,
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
  hardBreak,
  image(),
  link,
  bold,
  italic,
  underline,
  strike,
  code,
  history,
  placeholder,
];
