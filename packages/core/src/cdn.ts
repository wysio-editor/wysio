// Entry for the IIFE/CDN bundle: exposes `window.Wysio` and registers <wysio-editor>.
import { defineWysioElement } from './web-component';

export * from './index';

defineWysioElement();
