// Entry for the IIFE/CDN bundle: exposes `window.Wysio` and registers <wysio-editor>.
// Markdown is in the larger wysio.full.iife.js (see cdn-full.ts).
import { defineWysioElement } from './web-component';

export * from './index';

defineWysioElement();
