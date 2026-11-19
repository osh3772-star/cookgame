import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const rootDir = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: false
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: {
        main: resolve(rootDir, 'index.html'),
        story16: resolve(rootDir, 'fixtures/web/story-1-6/index.html'),
        campaign: resolve(rootDir, 'fixtures/web/campaign/index.html'),
        story16Online: resolve(rootDir, 'fixtures/web/story-1-6-online/index.html')
      }
    }
  }
});
