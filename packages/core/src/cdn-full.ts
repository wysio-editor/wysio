// Entry for the full IIFE/CDN bundle: everything in wysio.iife.js plus Markdown
// (window.Wysio.markdown(), or plugins: ['markdown'] in JSON options).
// markdown-it adds roughly 45 kB gzip.
import { markdown } from './markdown';
import { registerPlugin } from './registry';
import { defineWysioElement } from './web-component';

export * from './index';
export { markdown, parseMarkdown, serializeMarkdown } from './markdown';

defineWysioElement();
registerPlugin('markdown', markdown);
