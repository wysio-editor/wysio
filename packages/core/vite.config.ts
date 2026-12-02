import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };

const src = (path: string) => fileURLToPath(new URL(`./src/${path}`, import.meta.url));

/**
 * Ships the stylesheets as-is: `wysio/style.css` (editor + content) and
 * `wysio/prose.css` (content only, for pages that display stored HTML). The
 * `@import` of prose.css in style.css is inlined, so style.css stays one file.
 */
function emitStylesheets(): Plugin {
  return {
    name: 'wysio:emit-stylesheets',
    generateBundle() {
      const prose = readFileSync(src('prose.css'), 'utf8');
      const style = readFileSync(src('style.css'), 'utf8');
      const importRule = "@import './prose.css';";
      if (!style.includes(importRule)) throw new Error(`style.css must contain ${importRule}`);
      this.emitFile({ type: 'asset', fileName: 'prose.css', source: prose });
      this.emitFile({
        type: 'asset',
        fileName: 'style.css',
        source: style.replace(importRule, prose),
      });
    },
  };
}

const dependencies = Object.keys(
  (pkg as { dependencies?: Record<string, string> }).dependencies ?? {},
);

export default defineConfig(({ mode }) => {
  // Modes: default = ESM, `iife` = CDN bundle, `iife-full` = CDN bundle with Markdown.
  const iife = mode === 'iife' || mode === 'iife-full';
  const full = mode === 'iife-full';
  return {
    plugins: iife ? [] : [emitStylesheets()],
    define: { __WYSIO_VERSION__: JSON.stringify(pkg.version) },
    build: {
      // First (ESM) pass cleans dist/, the IIFE pass adds to it.
      emptyOutDir: !iife,
      sourcemap: true,
      target: 'es2022',
      lib: {
        // ESM: the core plus opt-in entries (wysio/markdown), so apps only load what
        // they import. The IIFE (CDN) bundles everything, Markdown included.
        entry: iife
          ? src(full ? 'cdn-full.ts' : 'cdn.ts')
          : { wysio: src('index.ts'), markdown: src('markdown/index.ts') },
        name: 'Wysio',
        // ESM keeps dependencies external so apps dedupe them.
        formats: iife ? ['iife'] : ['es'],
        fileName: (_format, entry) =>
          iife ? (full ? 'wysio.full.iife.js' : 'wysio.iife.js') : `${entry}.js`,
      },
      rollupOptions: {
        external: iife ? [] : (id) => dependencies.some((d) => id === d || id.startsWith(`${d}/`)),
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      include: ['test/**/*.test.ts'],
      setupFiles: ['test/setup.ts'],
    },
  };
});
