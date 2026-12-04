import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import corePkg from '../core/package.json' with { type: 'json' };

const core = (path: string) => fileURLToPath(new URL(`../core/src/${path}`, import.meta.url));

export default defineConfig({
  build: {
    sourcemap: true,
    target: 'es2022',
    lib: {
      entry: fileURLToPath(new URL('./src/index.ts', import.meta.url)),
      formats: ['es'],
      fileName: () => 'wysio-react.js',
    },
    rollupOptions: {
      // React is a peer; wysio is resolved by the app so it is shared with its own imports.
      external: (id) =>
        id === 'react' ||
        id === 'react-dom' ||
        id.startsWith('react/') ||
        id === 'wysio' ||
        id.startsWith('wysio/'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['test/**/*.test.ts'],
    // Tests run against the core's source, before it is built.
    alias: [
      { find: /^wysio\/markdown$/, replacement: core('markdown/index.ts') },
      { find: /^wysio$/, replacement: core('index.ts') },
    ],
  },
  define: { __WYSIO_VERSION__: JSON.stringify(corePkg.version) },
});
