import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };

const src = (path: string) => fileURLToPath(new URL(`./src/${path}`, import.meta.url));

/** Ship the theme stylesheet as-is; it is imported separately via `wysio/style.css`. */
function emitStylesheet(): Plugin {
  return {
    name: 'wysio:emit-stylesheet',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'style.css',
        source: readFileSync(src('style.css')),
      });
    },
  };
}

const dependencies = Object.keys(
  (pkg as { dependencies?: Record<string, string> }).dependencies ?? {},
);

export default defineConfig(({ mode }) => {
  const iife = mode === 'iife';
  return {
    plugins: iife ? [] : [emitStylesheet()],
    define: { __WYSIO_VERSION__: JSON.stringify(pkg.version) },
    build: {
      // First (ESM) pass cleans dist/, the IIFE pass adds to it.
      emptyOutDir: !iife,
      sourcemap: true,
      target: 'es2022',
      lib: {
        entry: src(iife ? 'cdn.ts' : 'index.ts'),
        name: 'Wysio',
        // ESM keeps ProseMirror external so apps dedupe it; the IIFE (CDN) bundles everything.
        formats: iife ? ['iife'] : ['es'],
        fileName: () => (iife ? 'wysio.iife.js' : 'wysio.js'),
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
