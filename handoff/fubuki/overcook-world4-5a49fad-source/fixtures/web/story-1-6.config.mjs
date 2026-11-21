import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  root: resolve('fixtures/web/story-1-6'),
  publicDir: resolve('public'),
  server: {
    host: '127.0.0.1',
    port: 5176,
    strictPort: true,
    fs: {
      allow: [resolve('.')]
    }
  },
  preview: {
    host: '127.0.0.1',
    port: 4176,
    strictPort: true
  },
  build: {
    outDir: resolve('build/assets/story-1-6/web'),
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 900
  }
});
