// Entry for the IIFE/CDN bundle: exposes `window.Wysio` and registers <wysio-editor>.
// Markdown is in the larger wysio.full.iife.js (see cdn-full.ts).
import { defineWysioElement } from './web-component';

export * from './index';

// Called explicitly in each CDN entry: the package is marked side-effect free, so a
// call in a re-exported module could be dropped by the bundler.
defineWysioElement();
