import { realpathSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const gameRoot = realpathSync.native(fileURLToPath(new URL('.', import.meta.url)));
const sharedSrc = realpathSync.native(fileURLToPath(new URL('../shared/src', import.meta.url)));

function preventDuplicateProjectModules(): Plugin {
  const seen = new Map<string, string>();
  return {
    name: 'prevent-duplicate-project-modules',
    buildStart() {
      seen.clear();
    },
    moduleParsed(info) {
      const id = info.id;
      if (!id || id.startsWith('\0') || id.includes('node_modules')) return;
      const cleanId = id.replace(/\\/g, '/').split('?')[0];
      const key = cleanId.toLowerCase();
      const existing = seen.get(key);
      if (existing && existing !== cleanId) {
        throw new Error(
          `Duplicate project module detected due to path casing mismatch:\n  first:  ${existing}\n  second: ${cleanId}`
        );
      }
      seen.set(key, cleanId);
    },
  };
}

export default defineConfig({
  root: gameRoot,
  base: './',
  plugins: [preventDuplicateProjectModules()],
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
  resolve: {
    alias: {
      '@shared': sharedSrc,
    },
  },
  server: {
    watch: {
      usePolling: true,
    },
    proxy: {
      '/api': {
        target: process.env.VITE_PROXY_TARGET || 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
    },
  },
});
