import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';
import corePkg from '../../packages/core/package.json' with { type: 'json' };

const core = (path: string) =>
  fileURLToPath(new URL(`../../packages/core/src/${path}`, import.meta.url));
const page = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// The demo runs against package *sources*, so changes show up without rebuilding.
export default defineConfig({
  plugins: [vue()],
  // The JSX runtime import is added by the compiler, so the dependency scan can't see it;
  // finding it on the first request reloads the open pages (and stalls parallel E2E runs).
  optimizeDeps: { include: ['react', 'react-dom/client', 'react/jsx-dev-runtime'] },
  define: { __WYSIO_VERSION__: JSON.stringify(corePkg.version) },
  resolve: {
    alias: [
      { find: /^wysio\/style\.css$/, replacement: core('style.css') },
      { find: /^wysio\/prose\.css$/, replacement: core('prose.css') },
      { find: /^wysio\/markdown$/, replacement: core('markdown/index.ts') },
      { find: /^wysio$/, replacement: core('index.ts') },
      {
        find: /^@wysio\/react$/,
        replacement: fileURLToPath(new URL('../../packages/react/src/index.ts', import.meta.url)),
      },
      {
        find: /^@wysio\/vue$/,
        replacement: fileURLToPath(new URL('../../packages/vue/src/index.ts', import.meta.url)),
      },
    ],
  },
  build: {
    rollupOptions: {
      input: { main: page('./index.html'), vue: page('./vue.html'), react: page('./react.html') },
    },
  },
  // Not Vite's default 5173, so it doesn't clash with other local projects.
  server: { port: 5180, strictPort: true },
  preview: { port: 5180, strictPort: true },
});
