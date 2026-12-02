import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import corePkg from '../../packages/core/package.json' with { type: 'json' };

const core = (path: string) =>
  fileURLToPath(new URL(`../../packages/core/src/${path}`, import.meta.url));

// The demo runs against core *source*, so changes show up without rebuilding the package.
export default defineConfig({
  define: { __WYSIO_VERSION__: JSON.stringify(corePkg.version) },
  resolve: {
    alias: [
      { find: /^wysio\/style\.css$/, replacement: core('style.css') },
      { find: /^wysio\/markdown$/, replacement: core('markdown/index.ts') },
      { find: /^wysio$/, replacement: core('index.ts') },
    ],
  },
  // Not Vite's default 5173, so it doesn't clash with other local projects.
  server: { port: 5180, strictPort: true },
  preview: { port: 5180, strictPort: true },
});
